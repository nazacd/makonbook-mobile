import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { ArrowUpRight, Bookmark, Check, ChevronDown, ChevronUp, Globe, MapPin, Minus, Plus, Star } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { CountryFlag } from '@/components/roadmap/Medallion';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { ScoreBar, UniBadge } from '@/components/universities/parts';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useGoals, useSaveGoals } from '@/lib/api/learning';
import { useMe } from '@/lib/api/queries';
import { countryName, satMinimum, satRange, useUniversity, type UniversitySAT } from '@/lib/api/universities';
import { fitOf, SAT_POLICY, useSaveUniversity, useSavedUniversities } from '@/lib/api/universitySection';
import { useNow } from '@/lib/clock';
import { schoolDate } from '@/lib/schedule';

// A university's page (the API's spec 24.5; the web's "/universities/:id"):
// what its record holds, section by section, each fact as collected and "not
// collected yet" where it isn't. The student saves it to their list, or makes
// it their dream. "Work while studying" is after the SATASHKENT app's.

// The record's shape (makonbook-universities README 3.1 and 3.2), every part
// optional: most universities are only partly collected.
type Money = { amount?: number | null; min?: number | null; max?: number | null; currency?: string; usd?: number | null; usd_min?: number | null; usd_max?: number | null; year?: string | null; note?: string | null } | null;
type UniRecord = {
  native_name?: string | null;
  type?: string | null;
  website?: string | null;
  admissions_url?: string | null;
  teaching_language?: string[] | null;
  english_bachelors?: 'all' | 'some' | 'none' | null;
  tuition?: Money;
  fees_extra?: Money;
  living_cost?: Money;
  region?: { name: string; note?: string } | null;
  location?: { lat: number; lng: number } | null;
  aid?: {
    need_based_international?: boolean | null;
    need_blind_international?: boolean | null;
    meets_full_need_international?: boolean | null;
    merit_scholarships_international?: boolean | null;
    scholarships?: { name: string; covers?: 'full' | 'tuition' | 'partial'; amount?: Money; url?: string }[];
    summary?: string | null;
  } | null;
  admissions?: {
    acceptance_rate?: { value: number; year?: string; scope?: string | null } | null;
    sat?: (UniversitySAT & { year?: string }) | null;
    act?: { policy?: string; p25?: number | null; p75?: number | null } | null;
    english?: { ielts?: { overall?: number | null; min_band?: number | null } | null; toefl_ibt?: { total?: number | null } | null; duolingo?: { total?: number | null } | null; note?: string | null } | null;
    interview?: string | null;
    application_system?: string | null;
    application_fee?: Money;
    deadlines?: { round: string; date: string; intake?: string }[];
  } | null;
  uzbek_students?: { count: number | string; year?: string } | null;
  sources?: { [path: string]: string };
  retrieved?: string;
};
type Country = {
  name?: string;
  currency?: string;
  study_visa?: { name?: string | null; official_url?: string | null; proof_of_funds?: Money; processing_days?: number | null; note?: string | null } | null;
  refusal_rate_uz?: { value: number; year?: string; visa_kind?: string } | null;
  work_rights?: { term_hours_per_week?: number | null; holidays_full_time?: boolean | null; note?: string | null; official_url?: string | null } | null;
  minimum_wage?: { hourly?: Money; note?: string | null } | null;
  post_study_work?: { name?: string; months?: number | null; official_url?: string | null } | null;
  retrieved?: string;
} | null;

const dollars = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** A money object in dollars, with the local amount beside it: "$5,246 (CHF 4,380)". */
function money(m: Money | undefined, per = '', withLocal = true): string | null {
  if (!m) return null;
  const local = (n: number) => `${m.currency ?? ''} ${n.toLocaleString('en-US')}`.trim();
  if (m.amount === 0 || (m.usd === 0 && m.amount == null)) return 'Free';
  if (m.usd != null) return `${dollars(m.usd)}${per}${withLocal && m.currency && m.currency !== 'USD' && m.amount != null ? ` (${local(m.amount)})` : ''}`;
  if (m.usd_min != null && m.usd_max != null) return `${dollars(m.usd_min)}–${dollars(m.usd_max)}${per}${withLocal && m.currency && m.currency !== 'USD' && m.min != null && m.max != null ? ` (${local(m.min)}–${m.max.toLocaleString('en-US')})` : ''}`;
  if (m.amount != null) return local(m.amount) + per;
  return null;
}
const top = (m: Money | undefined) => (m ? (m.usd ?? m.usd_max ?? null) : null);

const ROUND: { [round: string]: string } = {
  early_decision: 'Early decision',
  early_action: 'Early action',
  regular: 'Regular decision',
  ucas_oxbridge: 'UCAS (Oxford, Cambridge, medicine)',
  ucas_main: 'UCAS main deadline',
  main: 'Application deadline',
};
// A round the table doesn't know yet is still written in words, not as the record's key.
const roundName = (round: string) => ROUND[round] ?? round.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const SYSTEM: { [s: string]: string } = { common_app: 'Common App', ucas: 'UCAS', coalition: 'Coalition', uni_assist: 'uni-assist', direct: 'On the university’s own site' };
const INTERVIEW: { [s: string]: string } = { required: 'Required', by_invitation: 'By invitation', optional: 'Optional', none: 'None' };
// The languages the records name (the phone has no list of its own).
const LANGUAGE: { [code: string]: string } = { en: 'English', de: 'German', fr: 'French', it: 'Italian', es: 'Spanish', pt: 'Portuguese', nl: 'Dutch', sv: 'Swedish', no: 'Norwegian', da: 'Danish', fi: 'Finnish', pl: 'Polish', cs: 'Czech', hu: 'Hungarian', ru: 'Russian', uz: 'Uzbek', kk: 'Kazakh', tr: 'Turkish', ar: 'Arabic', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', ms: 'Malay', id: 'Indonesian', th: 'Thai', vi: 'Vietnamese', hi: 'Hindi' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "6 January 2026", from a date without a time. */
const day = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return `${dd} ${MONTHS[(m ?? 1) - 1]} ${y}`;
};
const intake = (s: string) => {
  const [y, term] = s.split('-');
  return term ? `${term[0]!.toUpperCase()}${term.slice(1)} ${y}` : s;
};
function english(e: NonNullable<UniRecord['admissions']>['english']): string | null {
  if (!e) return null;
  const parts = [e.ielts?.overall != null && `IELTS ${e.ielts.overall}${e.ielts.min_band != null ? ` (each part ${e.ielts.min_band})` : ''}`, e.toefl_ibt?.total != null && `TOEFL iBT ${e.toefl_ibt.total}`, e.duolingo?.total != null && `Duolingo ${e.duolingo.total}`].filter(Boolean);
  return parts.length ? parts.join(' · ') : e.note ? 'See the note' : null;
}
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] ?? url;
const visit = (url: string) => void Linking.openURL(url).catch(() => {});

export default function UniversityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const today = schoolDate(useNow());
  const me = useMe().data;
  const student = me?.kind === 'student';
  const query = useUniversity(id);
  const goals = useGoals(student);
  const saveGoals = useSaveGoals();
  const saved = useSavedUniversities(student);
  const save = useSaveUniversity();
  const u = query.data;

  if (query.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={240} radius={24} />
        <Skeleton height={200} radius={20} />
      </View>
    );
  }
  if (query.isError || !u) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        {query.error instanceof ApiError && query.error.status === 404 ? <EmptyState picture="emptySaved" title="No such university" message="It may have left the list." /> : <ErrorState title="Couldn’t load the university" message={describeError(query.error)} onRetry={() => void query.refetch()} retrying={query.isFetching} />}
      </View>
    );
  }

  const r = (u.details ?? {}) as UniRecord;
  const c = (u.country_details ?? null) as Country;
  const a = r.admissions ?? {};
  const range = satRange(u.sat);
  const min = satMinimum(u.sat);
  const target = goals.data?.target_total ?? null;
  const fit = fitOf(target, u.sat, a.acceptance_rate?.value);
  const isSaved = (saved.data ?? []).includes(u.id);
  const isDream = goals.data?.university_id === u.id;
  const deadlines = [...(a.deadlines ?? [])].sort((x, y) => x.date.localeCompare(y.date));
  const next = deadlines.find((d) => d.date >= today);
  const place = [u.city, r.region?.name ?? countryName(u.country)].filter(Boolean).join(', ');
  const parts = [top(r.tuition), top(r.fees_extra), top(r.living_cost)];
  const yearly = parts[0] != null && parts[2] != null ? parts.reduce<number>((s, n) => s + (n ?? 0), 0) : null;
  const full = r.admissions_url != null && r.tuition != null;
  const where = r.region?.name ?? c?.name ?? countryName(u.country);
  const wage = top(c?.minimum_wage?.hourly);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      {/* The university, on the night purple of the dream. */}
      <View style={{ borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.primaryDeep, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <UniBadge id={u.id} name={u.name} logo={u.logo_url} size={64} dream={isDream} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              {u.qs && (
                <View style={{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text variant="caption" style={{ color: '#ffffff' }}>
                    QS World #{u.qs.display.replace(/^=/, '')}
                  </Text>
                </View>
              )}
              {r.type && (
                <Text variant="micro" style={{ color: 'rgba(255,255,255,0.7)' }}>
                  {r.type}
                </Text>
              )}
            </View>
            {isDream && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Icon as={Star} size={12} color="#f5cf4a" fill="#f5cf4a" />
                <Text variant="caption" style={{ color: '#f5cf4a' }}>
                  Your dream university
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="title" accessibilityRole="header" style={{ color: '#ffffff' }}>
            {u.name}
          </Text>
          {!!r.native_name && r.native_name !== u.name && (
            <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.7)' }}>
              {r.native_name}
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
            <CountryFlag code={u.country} size={18} />
            <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.85)', flex: 1 }}>
              {place}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {student && (
            <Hero
              filled
              icon={Bookmark}
              fill={isSaved}
              label={isSaved ? 'On my list' : 'Save to my list'}
              onPress={() => {
                haptics.selection();
                save.mutate({ id: u.id, on: !isSaved });
              }}
            />
          )}
          {student && !isDream && goals.data && (
            <Hero
              icon={Star}
              label={saveGoals.isPending ? 'Saving…' : 'Make it my dream'}
              onPress={() => saveGoals.mutate({ target_math: goals.data!.target_math, target_rw: goals.data!.target_rw, exam_date: goals.data!.exam_date, university_id: u.id }, { onSuccess: () => haptics.success(), onError: () => haptics.error() })}
            />
          )}
          {r.website && <Hero icon={ArrowUpRight} label="Website" onPress={() => visit(r.website!)} />}
          {r.admissions_url && <Hero icon={ArrowUpRight} label="Admissions" onPress={() => visit(r.admissions_url!)} />}
        </View>
      </View>
      {saveGoals.isError && <Notice tone="error" message={describeError(saveGoals.error)} />}

      {!full && <Notice tone="info" message="Only the basics of this university are collected so far. Its costs, admissions and aid are being researched; until then, its own website is the place to check." />}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile label="Tuition a year" value={money(r.tuition, '', false)} note={r.tuition?.year ?? undefined} />
        <Tile label="Admitted" value={a.acceptance_rate ? `${Math.max(1, Math.round(a.acceptance_rate.value * 100))}%` : null} note={a.acceptance_rate?.year ? `of applicants, ${a.acceptance_rate.year}` : undefined} />
        <Tile label="SAT, middle 50%" value={range ? `${range.p25}–${range.p75}` : min != null ? `${min}+ minimum` : u.sat && u.sat.policy !== 'unknown' ? SAT_POLICY[u.sat.policy] : null} note={u.sat && (range || min != null) ? SAT_POLICY[u.sat.policy] : undefined} />
        <Tile label="Next deadline" value={next ? day(next.date) : null} note={next ? roundName(next.round) : undefined} />
      </View>

      {student && (
        <Section title="Your SAT and theirs">
          {range && <ScoreBar range={range} target={target} />}
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: range ? 12 : 0 }}>
            {fit ? fit.note : !target ? 'Set your target score in your goals to see where it sits.' : 'This university hasn’t published its admitted students’ SAT scores.'}
          </Text>
        </Section>
      )}

      <Section title="Admissions">
        <Row label="SAT">{u.sat ? SAT_POLICY[u.sat.policy] : null}</Row>
        {range && <Row label="Admitted students’ SAT">{`${range.p25}–${range.p75} (middle 50%)`}</Row>}
        {min != null && <Row label="Published minimum">{String(min)}</Row>}
        {a.act?.p25 != null && a.act.p75 != null && <Row label="ACT, middle 50%">{`${a.act.p25}–${a.act.p75}`}</Row>}
        <Row label="English test">{english(a.english)}</Row>
        {a.english?.note && <Note>{a.english.note}</Note>}
        <Row label="Interview">{a.interview ? (INTERVIEW[a.interview] ?? a.interview) : null}</Row>
        <Row label="How to apply">{a.application_system ? (SYSTEM[a.application_system] ?? a.application_system) : null}</Row>
        <Row label="Application fee">{money(a.application_fee ?? null)}</Row>
        <Row label="Bachelor’s in English" last>
          {r.english_bachelors === 'all' ? 'Every programme' : r.english_bachelors === 'some' ? 'Some programmes' : r.english_bachelors === 'none' ? `None: taught in ${(r.teaching_language ?? []).map((l) => LANGUAGE[l] ?? l).join(', ') || 'the local language'}` : null}
        </Row>
        {deadlines.length > 0 && (
          <View style={{ gap: 6, marginTop: 12 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              Deadlines{deadlines[0]?.intake ? ` for ${intake(deadlines[0].intake)}` : ''}
            </Text>
            {deadlines.map((d) => {
              const passed = d.date < today;
              return (
                <View key={`${d.round}-${d.date}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: passed ? colors.surface2 : colors.accentTint }}>
                  <Text variant="subhead" style={{ color: passed ? colors.ink3 : colors.ink, flex: 1 }}>
                    {roundName(d.round)}
                  </Text>
                  <Text variant="subhead" weight="bold" style={{ color: passed ? colors.ink3 : colors.ink, fontVariant: ['tabular-nums'] }}>
                    {day(d.date)}
                    {passed ? ' · passed' : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </Section>

      <Section title="Costs">
        <Row label="Tuition a year">{money(r.tuition)}</Row>
        {r.tuition?.note && <Note>{r.tuition.note}</Note>}
        {r.fees_extra && <Row label="Other fees">{money(r.fees_extra)}</Row>}
        <Row label="Living, the university’s estimate" last={yearly == null}>
          {money(r.living_cost)}
        </Row>
        {r.living_cost?.note && <Note>{r.living_cost.note}</Note>}
        {yearly != null && (
          <Row label="About a year in all" strong last>
            {dollars(yearly)}
          </Row>
        )}
        {wage != null && wage > 0 && yearly != null && yearly > 0 && <Work wage={wage} limit={c?.work_rights?.term_hours_per_week ?? null} yearly={yearly} where={where} />}
      </Section>

      <Section title="Aid and scholarships">
        {r.aid?.summary && (
          <Text variant="body" style={{ color: colors.ink, marginBottom: 8 }}>
            {r.aid.summary}
          </Text>
        )}
        <Row label="Need-based aid for internationals">{yesNo(r.aid?.need_based_international)}</Row>
        <Row label="Need-blind for internationals">{yesNo(r.aid?.need_blind_international)}</Row>
        <Row label="Meets full need">{yesNo(r.aid?.meets_full_need_international)}</Row>
        <Row label="Merit scholarships" last>
          {yesNo(r.aid?.merit_scholarships_international)}
        </Row>
        {(r.aid?.scholarships ?? []).map((s) => (
          <View key={s.name} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12, marginTop: 8, gap: 2 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              {s.name}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {s.covers === 'full' ? 'Covers everything' : s.covers === 'tuition' ? 'Covers tuition' : 'Covers part'}
              {s.amount && money(s.amount) ? ` · ${money(s.amount)}` : ''}
            </Text>
            {s.url && <Out label="Details" url={s.url} />}
          </View>
        ))}
      </Section>

      <Section title={`Studying in ${where}`}>
        {r.region?.note && <Notice tone="warning" message={r.region.note} />}
        {c && !r.region ? (
          <>
            <Row label="Student visa">{c.study_visa?.name ?? null}</Row>
            <Row label="Money to show">{money(c.study_visa?.proof_of_funds ?? null, ' a year')}</Row>
            <Row label="Usual wait">{c.study_visa?.processing_days ? `${c.study_visa.processing_days} days` : null}</Row>
            <Row label="Refused, Uzbek applicants">{c.refusal_rate_uz ? `${Math.round(c.refusal_rate_uz.value * 100)}%${c.refusal_rate_uz.year ? ` (${c.refusal_rate_uz.year})` : ''}` : null}</Row>
            <Row label="Work during studies">{c.work_rights?.term_hours_per_week ? `${c.work_rights.term_hours_per_week} h a week in term` : c.work_rights?.note ? 'See the note' : null}</Row>
            <Row label="Minimum wage">{money(c.minimum_wage?.hourly ?? null, ' an hour')}</Row>
            <Row label="Work visa after graduating" last>
              {c.post_study_work ? `${c.post_study_work.name ?? 'Yes'}${c.post_study_work.months ? `, ${c.post_study_work.months} months` : ''}` : null}
            </Row>
            {c.study_visa?.note && <Note>{c.study_visa.note}</Note>}
            {c.work_rights?.note && <Note>{c.work_rights.note}</Note>}
            {c.study_visa?.official_url && <Out label="The official visa page" url={c.study_visa.official_url} />}
          </>
        ) : !r.region ? (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Visa facts for this country aren’t collected yet.
          </Text>
        ) : null}
      </Section>

      {r.location && (
        <Card onPress={() => visit(`https://www.openstreetmap.org/?mlat=${r.location!.lat}&mlon=${r.location!.lng}#map=13/${r.location!.lat}/${r.location!.lng}`)} accessibilityLabel={`On the map: ${place}. Opens in the browser`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
              <Icon as={MapPin} size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="headline" style={{ color: colors.ink }}>
                On the map
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                {place}
              </Text>
            </View>
            <Icon as={ArrowUpRight} size={18} color={colors.ink3} />
          </View>
        </Card>
      )}
      {r.uzbek_students && (
        <Card>
          <Text variant="subhead" style={{ color: colors.ink }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              {r.uzbek_students.count}
            </Text>{' '}
            students from Uzbekistan study here{r.uzbek_students.year ? ` (${r.uzbek_students.year})` : ''}.
          </Text>
        </Card>
      )}
      {r.sources && Object.keys(r.sources).length > 0 && <Sources sources={r.sources} retrieved={r.retrieved} />}
    </ScrollView>
  );
}

/** A button on the university's purple: white for the main one, a wash of white for the rest. */
function Hero({ icon, label, onPress, filled = false, fill = false }: { icon: typeof Star; label: string; onPress: () => void; filled?: boolean; /** The icon drawn solid: saved. */ fill?: boolean }) {
  const ink = filled ? '#1a0b3d' : '#ffffff';
  return (
    <Tappable onPress={onPress} radius={12} rippleColor={filled ? 'rgba(26,11,61,0.15)' : 'rgba(255,255,255,0.2)'} surfaceStyle={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: filled ? '#ffffff' : 'rgba(255,255,255,0.15)' }} accessibilityRole="button" accessibilityLabel={label}>
      <Icon as={icon} size={16} color={ink} fill={fill ? ink : 'none'} />
      <Text variant="subhead" weight="bold" style={{ color: ink }}>
        {label}
      </Text>
    </Tappable>
  );
}

function Tile({ label, value, note }: { label: string; value: string | null; note?: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value ?? 'not collected yet'}${value && note ? `, ${note}` : ''}`} style={{ flexGrow: 1, flexBasis: '45%', borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}>
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {label}
      </Text>
      {value ? (
        <Text variant="title3" style={{ color: colors.ink, marginTop: 2, fontVariant: ['tabular-nums'] }}>
          {/* A range too long for the tile breaks after its dash, not inside a number (Android broke "$93,8 / 22"). */}
          {value.replace('–', '–\u200B')}
        </Text>
      ) : (
        <Text variant="subhead" style={{ color: colors.ink3, marginTop: 4 }}>
          Not collected yet
        </Text>
      )}
      {value && note && (
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 2 }}>
          {note}
        </Text>
      )}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <Card>
      <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, marginBottom: 6 }}>
        {title}
      </Text>
      {children}
    </Card>
  );
}

/** A fact and its value; what wasn't collected says so, never a guess. */
function Row({ label, children, strong = false, last = false }: { label: string; children: ReactNode; strong?: boolean; last?: boolean }) {
  const colors = useColors();
  const text = typeof children === 'string';
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line }}>
      <Text variant="subhead" style={{ color: colors.ink2, flexShrink: 1 }}>
        {label}
      </Text>
      {children == null ? (
        <Text variant="subhead" style={{ color: colors.ink3 }}>
          Not collected yet
        </Text>
      ) : text ? (
        <Text variant="subhead" weight={strong ? 'bold' : 'semiBold'} style={{ color: colors.ink, textAlign: 'right', flexShrink: 1, maxWidth: '62%' }}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

function Note({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <Text variant="footnote" style={{ color: colors.ink3, paddingVertical: 6 }}>
      {children}
    </Text>
  );
}

function yesNo(v: boolean | null | undefined): ReactNode {
  if (v == null) return null;
  return <YesNo yes={v} />;
}
function YesNo({ yes }: { yes: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon as={yes ? Check : Minus} size={15} color={yes ? colors.good : colors.ink2} strokeWidth={yes ? 2.6 : 2} />
      <Text variant="subhead" weight={yes ? 'bold' : 'medium'} style={{ color: yes ? colors.good : colors.ink2 }}>
        {yes ? 'Yes' : 'No'}
      </Text>
    </View>
  );
}

/** A link out of the app, to the university's or a government's own page. */
function Out({ label, url }: { label: string; url: string }) {
  const colors = useColors();
  return (
    <Pressable onPress={() => visit(url)} hitSlop={8} accessibilityRole="link" accessibilityLabel={`${label}. Opens ${host(url)} in the browser`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 36 }}>
      <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
        {label}
      </Text>
      <Icon as={ArrowUpRight} size={14} color={colors.accent} />
    </Pressable>
  );
}

// What a job beside the studies would pay: the country's minimum wage, for as
// many hours a week as the student picks (up to what a student visa allows,
// when that is known), over the weeks of a year, against a year's cost.
const WEEKS = 48;
function Work({ wage, limit, yearly, where }: { wage: number; limit: number | null; yearly: number; where: string }) {
  const colors = useColors();
  const most = limit && limit > 0 ? limit : 40;
  const [hours, setHours] = useState(Math.min(20, most));
  const earned = wage * hours * WEEKS;
  const share = Math.min(1, earned / yearly);
  const step = (by: number) => setHours((h) => Math.min(most, Math.max(0, h + by)));
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, padding: 14, marginTop: 12, gap: 8 }}>
      <Text variant="headline" style={{ color: colors.ink }}>
        Work while studying
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {dollars(wage)} an hour is the minimum wage in {where}
        {limit ? `; a student may work ${limit} h a week in term` : ''}.
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible accessibilityRole="adjustable" accessibilityLabel="Hours a week" accessibilityValue={{ min: 0, max: most, now: hours, text: `${hours} hours a week, about ${dollars(earned)} a year` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 5 : -5)}>
        <Round icon={Minus} label="Fewer hours" onPress={() => step(-5)} disabled={hours <= 0} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="title3" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {hours} h a week
          </Text>
          <Text variant="subhead" weight="bold" style={{ color: colors.good, fontVariant: ['tabular-nums'] }}>
            ≈ {dollars(earned)} a year
          </Text>
        </View>
        <Round icon={Plus} label="More hours" onPress={() => step(5)} disabled={hours >= most} />
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.track }}>
        <View style={{ width: `${share * 100}%`, height: 8, borderRadius: 4, backgroundColor: colors.good }} />
      </View>
      <Text variant="footnote" weight="bold" style={{ color: colors.good }}>
        Covers {Math.round(share * 100)}% of a year’s cost
      </Text>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        An estimate from the minimum wage over {WEEKS} weeks. A student visa limits the hours you may work.
      </Text>
    </View>
  );
}

function Round({ icon, label, onPress, disabled }: { icon: typeof Plus; label: string; onPress: () => void; disabled: boolean }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface : 'transparent', opacity: disabled ? 0.4 : 1 })}>
      <Icon as={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}

/** Where each fact came from, folded away until asked for. */
function Sources({ sources, retrieved }: { sources: { [path: string]: string }; retrieved?: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
        <Icon as={Globe} size={16} color={colors.ink3} />
        <Text variant="subhead" weight="bold" style={{ color: colors.ink, flex: 1 }}>
          Where these facts come from{retrieved ? ` · collected ${day(retrieved)}` : ''}
        </Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={18} color={colors.ink3} />
      </Pressable>
      {open && (
        <View style={{ gap: 2, marginTop: 8 }}>
          {Object.entries(sources).map(([path, src]) => (
            <View key={path} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
              <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink3, flex: 1 }}>
                {path}
              </Text>
              {/^https?:/.test(src) ? (
                <Out label={host(src)} url={src} />
              ) : (
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {src.toUpperCase()}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
