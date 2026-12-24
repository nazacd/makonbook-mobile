import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { ArrowRight, Lock, Repeat2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { extraStopsOf, lessonsById, lockOf, plainText, type FoundationMap, type LessonDetail, type Lock as LockReason } from '@/lib/api/foundation';
import { usePerson } from '@/lib/practice/hooks';

import { FREE_LIMIT, NOT_STARTED, STOP_NOT_STARTED, WAIT_FOR_CLASS } from './route';

// What the lesson's hub (foundation/lessons/[lessonId]) and its step screens
// (…/[part]) share: the parts of a lesson and their names, where the
// student stopped last time (kept on the phone), why a lesson didn't open,
// and what comes next: the lesson's extra stops (spec 42.5), else the next
// lesson.

/** A part of the lesson after its start: a step ("1", "2"…), the summary, or practice. */
export type Part = 'summary' | 'practice' | `${number}`;

export const partsOf = (d: LessonDetail): Part[] => [...d.lesson.steps.map((_, i) => `${i + 1}` as Part), 'summary', 'practice'];

export const partLabel = (p: Part | 'start') => (p === 'start' ? 'Start' : p === 'summary' ? 'Summary' : p === 'practice' ? 'Practice' : `Step ${p}`);

/** A link's `?step=` (the web's address for a part) as a part of this lesson, if it is one. */
export function asPart(d: LessonDetail, s: string | null | undefined): Part | null {
  return s && (partsOf(d) as string[]).includes(s) ? (s as Part) : null;
}

const savedKey = (person: string, lessonId: string) => `@makonbook/foundation/${person}/part/${lessonId}`;

/** The part this student was on last time in this lesson (read once), and the way to keep the one on screen. */
export function useSavedPart(lessonId: string) {
  const person = usePerson();
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(savedKey(person, lessonId))
      .catch(() => null)
      .then((v) => {
        if (live) setSaved(v);
      });
    return () => {
      live = false;
    };
  }, [person, lessonId]);
  return { saved, keep: (part: Part) => void AsyncStorage.setItem(savedKey(person, lessonId), part).catch(() => {}) };
}

/**
 * Why a lesson didn't open: the free limit, the teacher hasn't started it
 * (the 403's `fields.lock` says which; an older API leaves it out, and then
 * the map's lock does), the lesson before, gone, or an error.
 */
export function LessonError({ err, onRetry, lock }: { err: unknown; onRetry: () => void; lock?: LockReason | null }) {
  const code = err instanceof ApiError ? err.code : null;
  const status = err instanceof ApiError ? err.status : 0;
  const known = code === 'enrolled_only' || code === 'lesson_locked' || status === 404;
  const notStarted = code === 'lesson_locked' && lockOf(err, lock) === 'not_started';
  const text = code === 'enrolled_only' ? FREE_LIMIT : notStarted ? `${NOT_STARTED} It opens when your class starts it.` : code === 'lesson_locked' ? `This lesson is locked. ${WAIT_FOR_CLASS}` : status === 404 ? 'This lesson isn’t here. It may have moved in the course.' : describeError(err);
  return (
    <View style={{ gap: 12 }}>
      <Notice tone={known ? 'info' : 'error'} title={code === 'enrolled_only' ? 'Only for enrolled students' : notStarted ? 'Not started yet' : undefined} message={text} />
      {!known && <Button label="Try again" onPress={onRetry} />}
      <Button label="Back to the course" variant="secondary" onPress={() => router.navigate('/foundation')} />
    </View>
  );
}

/** What comes after this lesson: its extra stop not done yet, else the next lesson; a card to it, or why it isn't open yet. */
export function NextLesson({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  const colors = useColors();
  const byId = lessonsById(map);
  const here = byId.get(d.lesson.id);
  const stop = here ? extraStopsOf(here).find((s) => s.state !== 'done') : undefined;
  if (stop) {
    const locked = stop.state === 'locked';
    const body = (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: locked ? 0.8 : 1 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.watchTint }}>
          <Icon as={locked ? Lock : Repeat2} size={18} color={colors.watch} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            Next: a revision stop
          </Text>
          <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
            {stop.title}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {locked ? (stop.lock === 'not_started' ? STOP_NOT_STARTED : 'It opens after this lesson.') : 'What your group missed most, a fresh set and a new level check.'}
          </Text>
        </View>
      </View>
    );
    return locked ? (
      <Card>{body}</Card>
    ) : (
      <Card onPress={() => router.push({ pathname: '/foundation/extra-stops/[stopId]', params: { stopId: stop.id } })} accessibilityLabel={`Next: ${stop.title}`}>
        {body}
      </Card>
    );
  }
  if (!d.next) return null;
  const entry = byId.get(d.next);
  const locked = entry?.state === 'locked';
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: locked ? 0.8 : 1 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
        <Icon as={locked ? Lock : ArrowRight} size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="micro" style={{ color: colors.ink3 }}>
          Next lesson{entry ? `, lesson ${entry.number}` : ''}
        </Text>
        <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
          {entry ? plainText(entry.title) : 'The next lesson'}
        </Text>
        {locked && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {entry?.lock === 'enrolled_only' ? 'Opens for SATMAKON students' : entry?.lock === 'not_started' ? 'Opens when your teacher starts it, or marks this lesson done' : 'Opens when this lesson is done, or when your class reaches it'}
          </Text>
        )}
      </View>
    </View>
  );
  return locked ? (
    <Card>{body}</Card>
  ) : (
    <Card onPress={() => router.replace({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: d.next! } })} accessibilityLabel={`Next lesson: ${entry ? plainText(entry.title) : ''}`}>
      {body}
    </Card>
  );
}
