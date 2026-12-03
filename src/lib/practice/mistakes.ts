import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import { useMemo } from 'react';

import { readPackage } from './files';
import { isCorrect } from './grade';
import { useLocalAttempts, usePerson } from './hooks';
import type { LocalAttempt } from './local';
import type { Package, PackageQuestion, Subject } from './types';

// What the student's finished attempts say about each question: right or
// wrong, its domain and skill (the web app's lib/practice/mistakes.ts). Home's
// "Incorrect questions" and the Training Hall are built on it. A question
// that comes up in several tests (the bank repeats some) counts once, by its
// latest answer. Only tests whose package is on this phone can be read: an
// attempt made elsewhere joins in once its test is downloaded here.

export type Answered = {
  /** The question's id in the bank: the same question in two tests has one id. */
  id: string;
  attemptId: string;
  code: string;
  title: string;
  version: number;
  subject: Subject;
  module: number;
  position: number;
  domain: string;
  skill: string;
  difficulty: PackageQuestion['difficulty'];
  given: string | null;
  correct: boolean;
  /** When the attempt was finished. */
  at: string;
  question: PackageQuestion;
  /** The attempt's package, for drawing the question (images). */
  pkg: Package;
};

/** Every question of every finished attempt, latest answer per question. */
export function useAnswered() {
  const attempts = useLocalAttempts();
  const list = useMemo(() => (attempts.data ?? []).filter((a) => !a.rejected), [attempts.data]);
  // One package per test version the student has finished.
  const versions = useMemo(() => [...new Map(list.map((a) => [`${a.code}@${a.version}`, a])).values()], [list]);
  const packages = useQueries({
    queries: versions.map((a) => ({ queryKey: ['practice-package', a.code, a.version], queryFn: () => readPackage(a.code, a.version), staleTime: Infinity })),
  });
  const ready = packages.every((p) => !p.isPending);
  const pkgData = packages.map((p) => p.data);
  const key = pkgData.map((p) => (p ? `${p.code}@${p.version}` : '-')).join(',');

  const answered = useMemo(() => {
    const byVersion = new Map<string, Package>();
    for (const p of pkgData) if (p) byVersion.set(`${p.code}@${p.version}`, p);
    const latest = new Map<string, Answered>();
    // Oldest first, so a later attempt's answer replaces an earlier one.
    for (const a of [...list].sort((x, y) => x.finished_at.localeCompare(y.finished_at))) {
      const pkg = byVersion.get(`${a.code}@${a.version}`);
      if (pkg) for (const item of answersOf(a, pkg)) latest.set(item.id, item);
    }
    return [...latest.values()];
    // pkgData changes identity every render; `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, key]);

  return { answered, isPending: attempts.isPending || !ready, attempts: list };
}

function answersOf(a: LocalAttempt, pkg: Package): Answered[] {
  const given = new Map(a.answers.map((x) => [`${x.subject}-${x.module}-${x.position}`, x.answer]));
  const out: Answered[] = [];
  for (const section of pkg.sections) {
    if (!a.sections.includes(section.subject)) continue;
    for (const mod of section.modules) {
      for (const q of mod.questions) {
        const answer = given.get(`${section.subject}-${mod.module}-${q.position}`) ?? null;
        out.push({
          id: q.id,
          attemptId: a.id,
          code: a.code,
          title: a.title,
          version: a.version,
          subject: section.subject,
          module: mod.module,
          position: q.position,
          domain: q.domain || 'Other',
          skill: q.skill || 'Other',
          difficulty: q.difficulty,
          given: answer,
          correct: isCorrect(q, answer),
          at: a.finished_at,
          question: q,
          pkg,
        });
      }
    }
  }
  return out;
}

// Questions repaired in the Training Hall, kept on this phone per person:
// id → when. (Under the person's practice keys, so lib/auth/erase.ts forgets
// it with them.)
const resolvedStorage = (person: string) => `@makonbook/practice/${person}/resolved`;
const resolvedKey = (person: string) => ['practice-local', person, 'resolved'] as const;
const NONE: Record<string, string> = {};

async function readResolved(person: string): Promise<Record<string, string>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(resolvedStorage(person))) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/** The questions this person repaired, by id → when; and whether that is known yet. */
export function useResolved(): { resolved: Record<string, string>; ready: boolean } {
  const person = usePerson();
  const q = useQuery({ queryKey: resolvedKey(person), queryFn: () => readResolved(person), staleTime: Infinity });
  return { resolved: q.data ?? NONE, ready: !q.isPending };
}

/** Marks a question repaired, now: what the screens show at once, and on the phone. */
export function useMarkResolved() {
  const person = usePerson();
  const queryClient = useQueryClient();
  return (id: string) => {
    const next = { ...(queryClient.getQueryData<Record<string, string>>(resolvedKey(person)) ?? {}), [id]: new Date().toISOString() };
    queryClient.setQueryData(resolvedKey(person), next);
    AsyncStorage.setItem(resolvedStorage(person), JSON.stringify(next))
      // Screens asleep under the drill (Home, the Training Hall) didn't hear the change: marked
      // out of date, they read it again when they wake (useRefreshOnNavigation).
      .then(() => queryClient.invalidateQueries({ queryKey: resolvedKey(person), refetchType: 'none' }))
      .catch(() => {});
  };
}

/** A question to repair: answered wrong (or left blank) last time, and not repaired since. */
export function toRepair(answered: Answered[], resolved: Record<string, string>): Answered[] {
  return answered.filter((a) => !a.correct && !(resolved[a.id] && resolved[a.id]! >= a.at));
}

export type SkillSummary = {
  subject: Subject;
  domain: string;
  skill: string;
  seen: number;
  right: number;
  repair: Answered[];
  /** (right + repaired) / seen. */
  mastery: number;
};

export type DomainSummary = { subject: Subject; domain: string; skills: SkillSummary[]; seen: number; repair: number; mastery: number };

/** Per subject → domain → skill: how many seen, how many still to repair, the mastery. */
export function summarize(answered: Answered[], resolved: Record<string, string>): DomainSummary[] {
  const skills = new Map<string, SkillSummary>();
  const repair = new Set(toRepair(answered, resolved).map((a) => a.id));
  for (const a of answered) {
    const k = `${a.subject}|${a.domain}|${a.skill}`;
    const s = skills.get(k) ?? { subject: a.subject, domain: a.domain, skill: a.skill, seen: 0, right: 0, repair: [], mastery: 0 };
    s.seen++;
    if (repair.has(a.id)) s.repair.push(a);
    else s.right++;
    skills.set(k, s);
  }
  const domains = new Map<string, DomainSummary>();
  for (const s of skills.values()) {
    s.mastery = s.seen ? s.right / s.seen : 0;
    const k = `${s.subject}|${s.domain}`;
    const d = domains.get(k) ?? { subject: s.subject, domain: s.domain, skills: [], seen: 0, repair: 0, mastery: 0 };
    d.skills.push(s);
    d.seen += s.seen;
    d.repair += s.repair.length;
    domains.set(k, d);
  }
  for (const d of domains.values()) {
    d.mastery = d.seen ? (d.seen - d.repair) / d.seen : 0;
    d.skills.sort((a, b) => b.repair.length - a.repair.length || a.skill.localeCompare(b.skill));
  }
  return [...domains.values()].sort((a, b) => b.repair - a.repair || a.domain.localeCompare(b.domain));
}

// A drill session: the questions to repair, narrowed to a subject, a domain
// or a skill (none: every mistake), at most DRILL_SIZE.

export const DRILL_SIZE = 20;

export type DrillFilter = { subject?: Subject; domain?: string; skill?: string };

/** The drill's screen for a filter. */
export function drillHref(f: DrillFilter = {}): Href {
  const params: Record<string, string> = {};
  for (const k of ['subject', 'domain', 'skill'] as const) if (f[k]) params[k] = f[k]!;
  return { pathname: '/training/drill', params };
}

/** The questions of a drill session: to repair, matching the filter, grouped by skill. */
export function drillQueue(answered: Answered[], resolved: Record<string, string>, f: DrillFilter = {}): Answered[] {
  return toRepair(answered, resolved)
    .filter((a) => (!f.subject || a.subject === f.subject) && (!f.domain || a.domain === f.domain) && (!f.skill || a.skill === f.skill))
    .sort((a, b) => a.subject.localeCompare(b.subject) || a.domain.localeCompare(b.domain) || a.skill.localeCompare(b.skill) || b.at.localeCompare(a.at))
    .slice(0, DRILL_SIZE);
}

/** The skill with the most questions waiting, for Home's plan and Mako. */
export function topSkill(repair: Answered[]): { n: number; a: Answered } | undefined {
  const counts = new Map<string, { n: number; a: Answered }>();
  for (const a of repair) {
    const c = counts.get(a.skill) ?? { n: 0, a };
    c.n++;
    counts.set(a.skill, c);
  }
  return [...counts.values()].sort((x, y) => y.n - x.n)[0];
}
