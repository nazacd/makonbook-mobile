import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, CloudOff, CloudUpload, List, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { StudentCard } from '@/components/rating/week/Cards';
import { EveryoneSheet } from '@/components/rating/week/Everyone';
import { GroupList } from '@/components/rating/week/GroupList';
import { RatingNotes } from '@/components/rating/week/Notes';
import { students, titleOf } from '@/components/rating/week/words';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { CRITERIA, type Criterion } from '@/lib/api/rating';
import { useKickOn, useRatingQueue, useTeacherWeek, useWeekSheet } from '@/lib/api/week';
import { usePerson } from '@/lib/practice/hooks';
import { give, type RatingQueue, type WeekScores } from '@/lib/rating/queue';
import type { WeekSheet } from '@/lib/rating/types';
import { cellsOf, firstEmpty, groupsLeft, keepDraft, keptDraft, mayRate, notCountedWords, studentsOf, untilWords, weekWords, type GroupDraft, type Rated } from '@/lib/rating/week';

// A group's weekly rating, full screen (the API's spec 29): the teacher goes
// through the students still to rate, a card each (components/rating/week),
// usually standing and with one hand. Passing a card saves it: on the phone at
// once, to the school as soon as there is a connection (lib/rating/queue).
// What the app suggests is only a proposal on a card: nobody is rated by a
// suggestion nobody looked at, and there is no button that saves them all.

const close = () => (router.canGoBack() ? router.back() : router.replace('/rating'));

export default function RateWeekScreen() {
  const params = useLocalSearchParams<{ group: string; week?: string }>();
  const now = useTeacherWeek();
  const group = Number(params.group);
  const week = params.week || now.q.data?.week || '';
  const q = useWeekSheet(group, week);
  const queue = useRatingQueue();
  useKickOn(q.dataUpdatedAt);
  const sheet = q.data;
  if (sheet) return <Group key={`${group}|${week}`} sheet={sheet} queue={queue} />;
  const failed = q.isError || (!week && now.q.isError);
  return (
    <Frame title="Rate this week">
      <View style={{ flex: 1, padding: 16, gap: 14 }}>
        {failed ? (
          <ErrorState title="The group didn’t load" message={describeError(q.error ?? now.q.error)} onRetry={() => void (week ? q : now.q).refetch()} retrying={q.isFetching || now.q.isFetching} />
        ) : (
          [64, 74, 74, 74, 74, 74].map((h, i) => <Skeleton key={i} height={h} radius={14} />)
        )}
      </View>
    </Frame>
  );
}

function Frame({ title, line, right, children }: { title: string; line?: string; right?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, minHeight: 52 }}>
        <TopButton icon={X} label="Close. What you rated is kept" onPress={close} />
        <View style={{ flex: 1, paddingHorizontal: 4 }}>
          <Text variant="headline" numberOfLines={1} accessibilityRole="header" style={{ color: colors.ink }}>
            {title}
          </Text>
          {line && (
            <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2 }}>
              {line}
            </Text>
          )}
        </View>
        {right}
      </View>
      {children}
    </SafeAreaView>
  );
}

function TopButton({ icon, label, onPress }: { icon: typeof X; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

/** A student the cards go to: must be rated, or could be in a group where nobody must. */
const toRate = (s: Rated) => !s.rated && (s.due || mayRate(s));

function Group({ sheet, queue }: { sheet: WeekSheet; queue: RatingQueue }) {
  const colors = useColors();
  const person = usePerson();
  const { id } = sheet.group;
  const list = studentsOf(sheet, queue);
  const open = sheet.state === 'open';
  const left = list.filter(toRate);
  const [draft, setDraft] = useState<GroupDraft>(() => keptDraft(person, id, sheet.week));
  /** The student whose card is shown; null: the list, or the end. */
  const [at, setAt] = useState<number | null>(() => (open ? (left[0]?.client_id ?? null) : null));
  const [passed, setPassed] = useState<number[]>([]);
  /** A rated student opened from the list to change: Next goes back there. */
  const [single, setSingle] = useState(false);
  const [ended, setEnded] = useState(false);
  const [asking, setAsking] = useState(false);
  const [everyone, setEveryone] = useState(false);

  const change = (next: GroupDraft) => {
    setDraft(next);
    keepDraft(person, id, sheet.week, next);
  };
  const show = (client: number | null) => {
    setAsking(false);
    setEnded(false);
    setSingle(false);
    setAt(client);
  };

  const s = list.find((x) => x.client_id === at);
  const cells = s && cellsOf(s, draft);
  const empty = cells ? firstEmpty(cells) : null;
  // The next one still to rate after this one, then those before it.
  const from = list.findIndex((x) => x.client_id === at);
  const next = [...list.slice(from + 1), ...list.slice(0, Math.max(0, from))].find(toRate);
  // Nobody must be rated: all of them can be.
  const must = sheet.required && !sheet.not_counted;
  const total = must ? list.filter((x) => x.due).length : list.length;
  const done = list.filter((x) => x.rated && (x.due || !must)).length;

  const pass = () => {
    if (!s || !cells) return;
    if (empty) {
      haptics.error();
      setAsking(true);
      return;
    }
    const scores = Object.fromEntries(CRITERIA.map((c) => [c, cells[c]!.score])) as WeekScores;
    const own = draft.cards[s.client_id];
    const comment = own?.comment != null && own.comment.trim() !== s.comment ? own.comment.trim() : null;
    // Looked at again and left as it was: nothing to save.
    if (!s.scores || comment != null || CRITERIA.some((c) => s.scores![c] !== scores[c])) {
      give(person, { group: id, week: sheet.week, client: s.client_id, scores, comment: comment ?? queue.waiting.find((w) => w.group === id && w.week === sheet.week && w.client === s.client_id)?.comment ?? null, missing: s.missing });
      haptics.success();
    }
    const cards = { ...draft.cards };
    delete cards[s.client_id];
    change({ ...draft, cards });
    setPassed((p) => [...p.filter((x) => x !== s.client_id), s.client_id]);
    // One changed from the list goes back to the list.
    if (single) return show(null);
    show(next?.client_id ?? null);
    if (!next) setEnded(true);
  };
  const back = () => {
    const to = passed.filter((x) => x !== at).at(-1);
    if (to == null) return;
    setPassed((p) => p.filter((x) => x !== to));
    show(to);
  };
  const score = (c: Criterion, n: number) => {
    if (!s) return;
    setAsking(false);
    const card = draft.cards[s.client_id];
    change({ ...draft, cards: { ...draft.cards, [s.client_id]: { ...card, scores: { ...card?.scores, [c]: n } } } });
  };

  const waiting = queue.waiting.filter((w) => w.group === id && w.week === sheet.week).length;
  const top = (
    <View style={{ paddingHorizontal: 16, paddingBottom: 4, gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 20 }}>
        <Text variant="footnote" weight="bold" accessibilityLiveRegion="polite" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {done} of {total} rated
        </Text>
        <Sending n={waiting} stuck={queue.stuck} />
      </View>
      {sheet.not_counted && open && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {notCountedWords(sheet.not_counted)}. You can still rate.
        </Text>
      )}
      <ProgressBar value={total ? done / total : 1} fill={left.length === 0 ? 'fillGood' : 'primary'} />
    </View>
  );
  const notes = queue.notes.length > 0 && (
    <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
      <RatingNotes notes={queue.notes} />
    </View>
  );
  // This week needs no dates; an earlier one still open does.
  const thisWeek = useTeacherWeek().q.data?.this_week === sheet.week;
  const line = `${thisWeek ? '' : `${weekWords(sheet.week, sheet.until)}, `}${open ? `${thisWeek ? 'Until' : 'until'} ${untilWords(sheet.closes_on)}` : ''}`.replace(/, $/, '');

  if (s && open)
    return (
      <Frame
        title={titleOf(sheet.group)}
        line={line}
        right={
          <>
            {left.length > 1 && (
              <Pressable onPress={() => setEveryone(true)} accessibilityRole="button" accessibilityLabel="The same score for everyone" style={({ pressed }) => ({ height: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, backgroundColor: pressed ? colors.line : colors.surface2 })}>
                <Text variant="footnote" weight="bold" maxFontSizeMultiplier={1.2} style={{ color: colors.ink }}>
                  Everyone
                </Text>
              </Pressable>
            )}
            <TopButton icon={List} label="Show the whole group" onPress={() => show(null)} />
          </>
        }>
        {top}
        {notes}
        <StudentCard s={s} draft={draft} asking={asking ? empty : null} last={single || !next} canBack={!single && passed.some((x) => x !== at)} onScore={score} onComment={(comment) => change({ ...draft, cards: { ...draft.cards, [s.client_id]: { scores: draft.cards[s.client_id]?.scores ?? {}, comment } } })} onNext={pass} onBack={back} />
        {everyone && (
          <EveryoneSheet
            draft={draft}
            left={left.length}
            onScore={(c, n) => change({ ...draft, everyone: { ...draft.everyone, [c]: n }, undo: [...draft.undo, draft.everyone] })}
            onUndo={() => change({ ...draft, everyone: draft.undo.at(-1) ?? {}, undo: draft.undo.slice(0, -1) })}
            onClose={() => setEveryone(false)}
          />
        )}
      </Frame>
    );

  return (
    <Frame title={titleOf(sheet.group)} line={line}>
      {top}
      {notes}
      <GroupList
        list={list}
        open={open}
        onStudent={(client) => {
          show(client);
          setSingle(list.some((x) => x.client_id === client && x.rated));
        }}
        top={
          <>
            {ended && left.length === 0 && <Ended group={id} week={sheet.week} queue={queue} waiting={waiting} />}
            {!open && (
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                {sheet.state === 'closed' ? 'This week is closed: its ratings can be read but not changed.' : sheet.state === 'not_open' ? 'This week opens with the group’s first lesson.' : 'The group had no lessons this week, so there is nothing to rate.'}
              </Text>
            )}
            {open && left.length > 0 && <Button label={done > 0 ? `Go on, ${students(left.length)} left` : `Start, ${students(left.length)}`} onPress={() => show(left[0]!.client_id)} />}
          </>
        }
      />
    </Frame>
  );
}

/** Everyone is rated: said, with the next group that isn't, one press away. */
function Ended({ group, week, queue, waiting }: { group: number; week: string; queue: RatingQueue; waiting: number }) {
  const colors = useColors();
  const now = useTeacherWeek();
  const { q } = useTeacherWeek(week === now.q.data?.week ? null : week);
  const nextGroup = q.data ? groupsLeft(q.data, queue).find((g) => g.id !== group) : undefined;
  return (
    <View style={{ gap: 12, borderRadius: 16, backgroundColor: colors.goodTint, padding: 16 }} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon as={CircleCheck} size={24} color={colors.good} />
        <Text variant="headline" style={{ flex: 1, color: colors.ink }}>
          Everyone in this group is rated
        </Text>
      </View>
      {waiting > 0 && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {waiting === 1 ? 'One rating is' : `${waiting} ratings are`} kept on this phone and will be sent when there is a connection.
        </Text>
      )}
      {nextGroup ? (
        <Button label={`Next: ${titleOf(nextGroup)}, ${nextGroup.missing} left`} onPress={() => router.replace({ pathname: '/rate-week/[group]', params: { group: String(nextGroup.id), week } })} />
      ) : (
        <Button label="Done" onPress={close} />
      )}
    </View>
  );
}

/** Whether the ratings are with the school yet. Quiet while all is well. */
function Sending({ n, stuck }: { n: number; stuck: RatingQueue['stuck'] }) {
  const colors = useColors();
  if (n === 0 || !stuck) return null;
  const text = stuck === 'offline' ? `No connection, ${n} to send` : `${n} to send, trying again`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${text}. They are kept on this phone`}>
      <Icon as={stuck === 'offline' ? CloudOff : CloudUpload} size={15} color={colors.watch} />
      <Text variant="footnote" weight="semiBold" style={{ color: colors.watch, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}
