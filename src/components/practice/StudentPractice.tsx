import { ArrowDown, ArrowUp, BookOpen, CloudUpload } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, RefreshControl, useWindowDimensions, View, type ViewToken } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { ConnectionLine } from '@/components/ConnectionLine';
import { SectionHeading, Shortcuts } from '@/components/home/launch';
import { Icon } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { SECTIONS } from '@/components/shell/sections';
import { EmptyState, ErrorState } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { isDue, useMyAssignments } from '@/lib/api/assignments';
import { useConnection } from '@/lib/api/connection';
import { describeError } from '@/lib/api/errors';
import { useParked } from '@/lib/api/learning';
import { confirm } from '@/lib/confirm';
import { useCatalog, useDownloads, useLocalAttempts, useRuns, useRunStore, useUploadAttempts } from '@/lib/practice/hooks';
import type { LocalAttempt, Run } from '@/lib/practice/local';
import { toRepair, useAnswered, useResolved } from '@/lib/practice/mistakes';
import { testName } from '@/lib/practice/run';
import type { CatalogTest } from '@/lib/practice/types';
import { schoolDate } from '@/lib/schedule';

import { LockedTestCard, NewTestCard, PassedTestCard, RunTestCard, TestCardSkeleton, type OnPhone } from './TestCard';

// The student's Practice tab: the ways to practise, then the mock tests as
// the web shows them (its Practice page): All / In progress / Passed over
// cover cards. All is every test in the catalog's order as it stands for the
// student (new, in progress, done; the ones not open yet greyed at the end),
// with a pill to the first one still to do whenever it is out of view. A test
// in progress continues straight into the test; a finished one leads to its
// results or another try. (Teachers get TeacherPractice.)
//
// The phone's own, which the web has no need of: tests are downloaded and
// taken offline, so a card says what is on the phone, and with no connection
// the tests that are still show.

type Tab = 'all' | 'run' | 'passed';

type Item =
  | { kind: 'new'; code: string; title: string; test: CatalogTest }
  | { kind: 'locked'; code: string; title: string; test: CatalogTest }
  | { kind: 'run'; code: string; title: string; test?: CatalogTest; run: Run }
  | { kind: 'passed'; code: string; title: string; test?: CatalogTest; latest: LocalAttempt; attempts: number };

/** The tab chosen, for as long as the app runs: coming back to Practice finds it as it was left. */
let chosen: Tab | null = null;

/** Above this many tests a search is worth its room. */
const SEARCH_FROM = 7;
/** Two cards side by side from this width (a tablet, a phone on its side). */
const WIDE = 700;
const GAP = 14;
/** A card counts as in view once a third of it shows. */
const VIEWABLE = { itemVisiblePercentThreshold: 35 };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "5 Dec", in the school's time. */
function day(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const [, m, d] = schoolDate(t).split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}

export function StudentPractice() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const catalog = useCatalog();
  const downloads = useDownloads();
  const runs = useRuns();
  const attempts = useLocalAttempts();
  const upload = useUploadAttempts(true);
  const runStore = useRunStore();
  const { offline } = useConnection();
  const [pulling, setPulling] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Tab | null>(chosen);
  const padBottom = useTabBottomPadding(96);
  const padTop = useTabTopPadding(12);

  // Tests a teacher set as an exam and the student hasn't done: their deadline on the card.
  const due = new Map<string, string>();
  for (const a of useMyAssignments().data ?? []) if (a.kind === 'exam' && a.test && isDue(a) && !(due.get(a.test.code)! < a.due_at)) due.set(a.test.code, a.due_at);

  const downloaded = downloads.data ?? {};
  const mine = attempts.data ?? []; // newest first; the server's are merged in by the upload pass
  const runMap = runs.data ?? {};
  // Offline: the tests on the phone still show, from what was downloaded.
  const tests: CatalogTest[] =
    catalog.data ??
    Object.values(downloaded).map((d) => ({
      code: d.code,
      title: d.title,
      english: 0,
      math: 0,
      questions: 0,
      approved: 0,
      version: d.version,
      bytes: d.bytes,
      published_at: null,
    }));
  const known = new Set(tests.map((t) => t.code));
  const byCode = new Map<string, LocalAttempt[]>();
  for (const a of mine) byCode.set(a.code, [...(byCode.get(a.code) ?? []), a]);
  const pending = mine.filter((a) => !a.uploaded && !a.rejected).length;
  const fullScores = mine
    .filter((a) => a.total != null)
    .map((a) => a.total!)
    .reverse(); // oldest first

  const running: Item[] = [
    ...tests.filter((t) => runMap[t.code]).map((t): Item => ({ kind: 'run', code: t.code, title: t.title, test: t, run: runMap[t.code]! })),
    // A run of a test the catalog no longer has (or can't be read now) is still the student's.
    ...Object.values(runMap)
      .filter((r) => !known.has(r.code))
      .map((r): Item => ({ kind: 'run', code: r.code, title: r.title, run: r })),
  ];
  const passedOf = (code: string, test?: CatalogTest): Item => {
    const list = byCode.get(code)!;
    return { kind: 'passed', code, title: test?.title ?? list[0]!.title, test, latest: list[0]!, attempts: list.length };
  };
  const passed: Item[] = [...tests.filter((t) => byCode.has(t.code)).map((t) => passedOf(t.code, t)), ...[...byCode.keys()].filter((c) => !known.has(c)).map((c) => passedOf(c))];
  // Every test in the catalog's order, as it stands for this student; tests not open yet last.
  const all: Item[] = [
    ...tests.map((t): Item => {
      if (runMap[t.code]) return { kind: 'run', code: t.code, title: t.title, test: t, run: runMap[t.code]! };
      if (byCode.has(t.code)) return passedOf(t.code, t);
      return { kind: t.version == null ? 'locked' : 'new', code: t.code, title: t.title, test: t };
    }),
    ...running.filter((c) => !known.has(c.code)),
    ...passed.filter((c) => !known.has(c.code)),
  ].sort((a, b) => Number(a.kind === 'locked') - Number(b.kind === 'locked'));

  const q = query.trim().toLowerCase();
  const matches = (c: Item) => !q || testName(c.title).toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  const lists: Record<Tab, Item[]> = { all: all.filter(matches), run: running.filter(matches), passed: passed.filter(matches) };
  // Until a tab is chosen: a test in progress first, else everything.
  const tab: Tab = picked ?? (running.length ? 'run' : 'all');
  const choose = (t: Tab) => {
    chosen = t;
    setPicked(t);
  };
  const shown = lists[tab];

  const onPhone = (test: CatalogTest | undefined, code: string): OnPhone | undefined => {
    const d = downloaded[code];
    if (!d) return test ? { state: 'none', bytes: test.bytes ?? 0 } : undefined;
    return test?.version && test.version > d.version ? { state: 'update' } : { state: 'saved' };
  };
  const discard = (code: string, name: string) =>
    confirm({ title: `Discard your progress in ${name}?`, message: 'The answers you gave in this attempt are deleted.', confirm: 'Discard', destructive: true, onConfirm: () => void runStore.clear(code) });

  const columns = width >= WIDE ? 2 : 1;
  const cardWidth = columns === 2 ? (width - 40 - GAP) / 2 : undefined;

  // --- "Your next test": the first one still to do, and whether it is in view ---
  const next = tab === 'all' ? shown.find((c) => c.kind === 'new' || c.kind === 'run') : undefined;
  const nextIndex = next ? shown.indexOf(next) : -1;
  const list = useRef<FlatList<Item>>(null);
  // The cards on screen, as the list last said. The list wants the same function for its whole life: this one only records.
  const [seen, setSeen] = useState<number[]>([]);
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const now = viewableItems.map((v) => v.index).filter((i): i is number => i != null);
    setSeen((was) => (was.length === now.length && was.every((x, k) => x === now[k]) ? was : now));
  });
  const away = nextIndex < 0 || seen.includes(nextIndex) ? null : seen.length === 0 || nextIndex > Math.max(...seen) ? 'below' : 'above';
  const goToNext = () => {
    if (nextIndex >= 0) list.current?.scrollToIndex({ index: Math.floor(nextIndex / columns), viewOffset: 96, animated: true });
  };

  const loading = catalog.isPending && !downloads.data;

  const header = (
    <View>
      <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title, marginBottom: 12 }}>
        Practice
      </Text>
      <ConnectionLine detail="your downloaded tests work" style={{ marginBottom: 12 }} />
      <MorePractice />

      <View style={{ marginTop: 22, marginBottom: 12 }}>
        <SectionHeading>Mock tests</SectionHeading>
      </View>
      {fullScores.length > 0 && <ScoreStrip scores={fullScores} />}

      <View style={{ gap: 12, marginBottom: 14 }}>
        {tests.length >= SEARCH_FROM && <TextField label="Search the tests" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />}
        <SegmentedControl
          accessibilityLabel="Which tests to show"
          value={tab}
          onChange={choose}
          options={[
            { value: 'all', label: 'All', count: all.length || undefined },
            { value: 'run', label: 'In progress', count: running.length || undefined },
            { value: 'passed', label: 'Passed', count: passed.length || undefined },
          ]}
        />
        {pending > 0 && (
          <View className="flex-row items-center gap-2" accessibilityRole="text">
            <Icon as={CloudUpload} size={17} color={colors.ink3} />
            <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
              {pending} {pending === 1 ? 'result' : 'results'} waiting to send to your teachers
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const empty = loading ? (
    <View style={{ gap: GAP }}>
      {[0, 1].map((i) => (
        <TestCardSkeleton key={i} />
      ))}
    </View>
  ) : catalog.isError && all.length === 0 ? (
    <ErrorState title="Couldn’t load the tests" message={describeError(catalog.error)} onRetry={() => catalog.refetch()} retrying={catalog.isFetching} />
  ) : (
    <View style={{ paddingTop: 12 }}>
      <EmptyState icon={BookOpen} {...emptyWords(tab, q ? query.trim() : '')} />
    </View>
  );

  const card = (c: Item) => {
    const name = testName(c.title);
    return c.kind === 'new' ? (
      <NewTestCard test={c.test} name={name} line={c.test.published_at ? `Published ${day(c.test.published_at)}` : 'Full Digital SAT'} due={day(due.get(c.code)) || undefined} on={onPhone(c.test, c.code)!} offline={offline} />
    ) : c.kind === 'locked' ? (
      <LockedTestCard test={c.test} name={name} />
    ) : c.kind === 'run' ? (
      <RunTestCard run={c.run} name={name} line={`Started ${day(c.run.startedAt)}`} due={day(due.get(c.code)) || undefined} modules={c.run.sections.length * 2} progress={progressOf(c.run, c.test)} onDiscard={() => discard(c.code, name)} />
    ) : (
      <PassedTestCard code={c.code} name={name} latest={c.latest} line={`Taken ${day(c.latest.finished_at)}${c.attempts > 1 ? `, ${c.attempts} tries` : ''}`} attempts={c.attempts} on={onPhone(c.test, c.code)} offline={offline} />
    );
  };

  return (
    <View className="flex-1 bg-brand">
      {/* Only the cards on screen are drawn: a full program is fifty of them, each with its picture. */}
      <FlatList
        ref={list}
        // The number of columns can't change under a list: a new one when the phone is turned.
        key={columns}
        data={loading ? [] : shown}
        keyExtractor={(c) => c.code}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? { gap: GAP } : undefined}
        renderItem={({ item }) => <View style={{ flex: 1, maxWidth: columns > 1 ? cardWidth : undefined, marginBottom: GAP }}>{card(item)}</View>}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 20 }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        initialNumToRender={3}
        windowSize={7}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={VIEWABLE}
        // The card to go to isn't measured yet (it is far down): go near it, then to it.
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: Math.max(0, index * averageItemLength), animated: true });
          setTimeout(() => list.current?.scrollToIndex({ index, viewOffset: 96, animated: true }), 350);
        }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              Promise.all([catalog.refetch(), upload.refetch()]).finally(() => setPulling(false));
            }}
            tintColor={colors.ink2}
            colors={[colors.ink]}
            progressBackgroundColor={colors.surface}
          />
        }
      />

      {/* The first test still to do, whenever its card is out of view: a pill that goes to it. Clear of the Scan button on the right. */}
      {next && away && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, bottom: padBottom - 76 }}>
          <Tappable
            onPress={goToNext}
            radius={22}
            surfaceStyle={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, backgroundColor: colors.primary, boxShadow: '0 6px 16px rgba(0,0,0,0.22)' }}
            accessibilityRole="button"
            accessibilityLabel={`Your next test: ${testName(next.title)}. Scrolls to it`}>
            <Icon as={away === 'below' ? ArrowDown : ArrowUp} size={16} strokeWidth={2.5} color={colors.onPrimary} />
            <Text variant="subhead" weight="bold" style={{ color: colors.onPrimary }}>
              Your next test: {testName(next.title)}
            </Text>
          </Tappable>
        </View>
      )}
    </View>
  );
}

/** How far a test in progress is: the answers given, of the questions its chosen sections have. */
function progressOf(run: Run, test: CatalogTest | undefined): number {
  const total = test ? run.sections.reduce((n, s) => n + (s === 'english' ? test.english : test.math), 0) : 0;
  const answered = Object.keys(run.answers).length;
  // No counts (the catalog isn't there now): by the module it is in.
  return total ? answered / total : run.stage / Math.max(1, run.sections.length * 2);
}

function emptyWords(tab: Tab, search: string): { title: string; message: string } {
  if (search) return { title: 'Nothing matches', message: `Nothing here matches “${search}”. Try another name, or another tab.` };
  if (tab === 'run') return { title: 'Nothing half-finished', message: 'A test you leave part-way waits here, with your place kept.' };
  if (tab === 'passed') return { title: 'Nothing passed yet', message: 'Your first result will land here.' };
  return { title: 'No mock tests yet', message: 'Tests appear here one by one as they’re ready.' };
}

/** The latest full-test score, its change, the best one and the line of them all: one slim row over the cards. */
function ScoreStrip({ scores }: { scores: number[] }) {
  const colors = useColors();
  const last = scores[scores.length - 1]!;
  const best = Math.max(...scores);
  const change = scores.length > 1 ? last - scores[scores.length - 2]! : 0;
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 14, borderRadius: 16, backgroundColor: colors.surface }}
      accessible
      accessibilityLabel={`Latest full test ${last}${change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}` : ''}${scores.length > 1 ? `. Best ${best}` : ''}`}>
      <View style={{ flex: 1 }}>
        <Text variant="caption" weight="bold" style={{ color: colors.ink3 }}>
          Latest full test
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 32, lineHeight: 38, color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {last}
          </Text>
          {change !== 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Icon as={change > 0 ? ArrowUp : ArrowDown} size={15} strokeWidth={2.5} color={change > 0 ? colors.good : colors.bad} />
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 15, color: change > 0 ? colors.good : colors.bad, fontVariant: ['tabular-nums'] }}>
                {Math.abs(change)}
              </Text>
            </View>
          )}
          {scores.length > 1 && (
            <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              best {best}
            </Text>
          )}
        </View>
      </View>
      {scores.length > 1 && <Sparkline scores={scores} />}
    </View>
  );
}

function Sparkline({ scores }: { scores: number[] }) {
  const colors = useColors();
  const w = 112;
  const h = 34;
  const lo = Math.min(...scores) - 20;
  const hi = Math.max(...scores) + 20;
  const points = scores.map((s, i) => [(i * w) / (scores.length - 1), h - ((s - lo) / (hi - lo)) * h] as const);
  const [lx, ly] = points[points.length - 1]!;
  return (
    <Svg width={w + 4} height={h + 4} style={{ overflow: 'visible' }} aria-hidden>
      <Polyline points={points.map(([x, y]) => `${x + 2},${y + 2}`).join(' ')} fill="none" stroke={colors.ink3} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={lx + 2} cy={ly + 2} r={3.5} fill={colors.primary} />
    </Svg>
  );
}

// The other ways to practise: the question bank, the Training Hall (what the
// tests marked wrong), the questions parked to ask, and the competitions.
function MorePractice() {
  const { answered } = useAnswered();
  const { resolved } = useResolved();
  const parked = useParked();
  const repair = toRepair(answered, resolved).length;
  const waiting = (parked.data ?? []).filter((p) => p.status === 'waiting').length;
  return (
    <Shortcuts
      items={[
        { section: SECTIONS.bank, line: 'Any topic, your pace or the clock' },
        { section: SECTIONS.training, line: repair ? `${repair} to repair` : 'Drill your weak spots' },
        { section: SECTIONS.problems, line: waiting ? `${waiting} waiting` : 'Parked to ask later' },
        { section: SECTIONS.competitions, line: 'Timed contests, one try' },
      ]}
    />
  );
}
