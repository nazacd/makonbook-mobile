import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCheck, CloudOff, CloudUpload, List, NotebookPen, RefreshCw, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CheckList } from '@/components/homework/CheckList';
import { CheckStack } from '@/components/homework/CheckStack';
import { checkTitle, nameOf, plural, roomOf, teachersOf } from '@/components/homework/words';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { extrasOf } from '@/lib/api/foundation';
import { readCheck, useFinishCheck, useHomeworkCheck, useReloadDay } from '@/lib/api/homework';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { canMark, isAbsent, marksOf, tellOf, type HomeworkCheck, type Marks } from '@/lib/homework/marks';
import { dismissNotes, kick, mark, takeBack, type CheckState, type Note } from '@/lib/homework/queue';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// One homework check, full screen (the API's spec 43.3): in the first minutes
// of a lesson the support teacher goes through the class, a card a student
// (components/homework/CheckStack), then sees everyone's marks and finishes,
// which tells the parents of those not done. Marks are kept on the phone and
// sent in order (lib/homework/queue), so a lost connection stops nothing but
// Finish, which waits until the server has them all. It is full screen so a
// card going right is never taken for the way back.

/** "15:00 · Room 4 · Sarvar Karimov": which of the day's lessons, where, and whose. */
const lineOf = (c: HomeworkCheck) => [schoolClock(Date.parse(c.starts_at)), roomOf(c) && `Room ${roomOf(c)}`, teachersOf(c)].filter(Boolean).join(' · ');

const close = () => (router.canGoBack() ? router.back() : router.replace('/homework-checks'));

export default function HomeworkCheckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { person, state, q } = useHomeworkCheck(id);
  const now = useNow();
  const c = state.check;

  if (state.gone || (!c && q.error instanceof ApiError && (q.error.status === 404 || q.error.code === 'not_support_teacher'))) return <Gone lost={state.lost} />;
  if (!c)
    return (
      <Frame title="Homework check">
        <View style={{ flex: 1, padding: 20, gap: 14 }}>
          {q.isError ? (
            <ErrorState title="Couldn’t open the check" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
          ) : (
            <>
              <Skeleton height={360} radius={28} />
              <Skeleton height={76} radius={20} />
            </>
          )}
        </View>
      </Frame>
    );
  const marks = marksOf(c, state.ops);
  if (c.status === 'open' && canMark(c, now)) return <Marking key={c.id} person={person} c={c} marks={marks} state={state} />;
  return (
    <Frame title={checkTitle(c)} line={lineOf(c)}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 18 }}>
        <Notes person={person} c={c} notes={state.notes} />
        {c.status === 'open' && schoolDate(now) <= c.day ? (
          <EmptyState icon={NotebookPen} title={`Opens at ${schoolClock(Date.parse(c.opens_at))}`} message={`The lesson starts at ${schoolClock(Date.parse(c.starts_at))}. You can mark the homework from 15 minutes before it.`} />
        ) : (
          <Ended c={c} marks={marks} />
        )}
        <CheckList cards={c.cards} marks={marks} />
      </ScrollView>
    </Frame>
  );
}

function Frame({ title, line, right, children }: { title: string; line?: string; right?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, minHeight: 56 }}>
        <TopButton icon={X} label="Close the check. The marks are kept" onPress={close} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="headline" numberOfLines={1} accessibilityRole="header" style={{ color: colors.ink }}>
            {title}
          </Text>
          {!!line && (
            <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2 }}>
              {line}
            </Text>
          )}
        </View>
        {right ?? <View style={{ width: 48 }} />}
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

function KeepAwake() {
  useKeepAwake();
  return null;
}

/** The check while it can be marked: the stack, then everyone with Finish. */
function Marking({ person, c, marks, state }: { person: string; c: HomeworkCheck; marks: Marks; state: CheckState }) {
  const colors = useColors();
  // Opened with the class half through, it goes on with the stack; with everyone marked, it shows them.
  const [list, setList] = useState(false);
  const [later, setLater] = useState<number[]>([]);
  const [first, setFirst] = useState<number | null>(null);
  // The absent need no mark: they aren't in the stack or the count, only in the list.
  const open = c.cards.filter((x) => !marks.of.has(x.client_id) && !isAbsent(x));
  const total = marks.marked + open.length;
  const absent = c.cards.length - total;
  const stack = open.filter((x) => !later.includes(x.client_id)).sort((a, b) => Number(b.client_id === first) - Number(a.client_id === first));
  const last = c.cards.find((x) => x.client_id === marks.last);
  const listed = list || stack.length === 0;

  const doMark = (client: number, done: boolean) => {
    if (client === first) setFirst(null);
    mark(person, c.id, client, done);
  };
  const doReturn = (client: number) => {
    setFirst(client);
    setLater((l) => l.filter((x) => x !== client));
    takeBack(person, c.id, client);
  };

  return (
    <Frame title={checkTitle(c)} line={lineOf(c)} right={listed ? undefined : <TopButton icon={List} label="Show everyone" onPress={() => setList(true)} />}>
      <KeepAwake />
      <View style={{ paddingHorizontal: 20, paddingBottom: 6, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 22 }}>
          <Text variant="subhead" weight="bold" accessibilityLiveRegion="polite" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {marks.marked} of {total} marked{absent > 0 ? ` · ${absent} absent` : ''}
          </Text>
          <Sending state={state} />
        </View>
        <ProgressBar value={total ? marks.marked / total : 1} fill={open.length === 0 ? 'fillGood' : 'primary'} />
      </View>
      {state.notes.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
          <Notes person={person} c={c} notes={state.notes} />
        </View>
      )}
      {listed ? (
        <Everyone
          person={person}
          c={c}
          marks={marks}
          state={state}
          onMark={doMark}
          onReturn={(client) => {
            doReturn(client);
            setList(false);
          }}
          left={open.length}
          onGoOn={() => {
            setLater([]);
            setList(false);
          }}
        />
      ) : (
        <SafeBottom>
          <CheckStack cards={stack} last={last ? { card: last, done: marks.of.get(last.client_id)! } : null} onMark={doMark} onReturn={doReturn} onSkip={(client) => setLater((l) => [...l, client])} />
        </SafeBottom>
      )}
    </Frame>
  );
}

function SafeBottom({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, paddingBottom: Math.max(insets.bottom, 8) }}>{children}</View>;
}

/** Whether the marks are with the school yet. Quiet while all is well. */
function Sending({ state }: { state: CheckState }) {
  const colors = useColors();
  const n = state.ops.length;
  if (n === 0) return null;
  const waiting = state.waiting != null;
  const text = state.waiting === 'offline' ? `No connection, ${n} to send` : waiting ? `${n} to send, trying again` : `Sending ${n}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${text}. The marks are kept on this phone`}>
      <Icon as={waiting ? CloudOff : CloudUpload} size={15} color={waiting ? colors.watch : colors.ink3} />
      <Text variant="footnote" weight="semiBold" style={{ color: waiting ? colors.watch : colors.ink3, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}

function Everyone({ person, c, marks, state, onMark, onReturn, left, onGoOn }: { person: string; c: HomeworkCheck; marks: Marks; state: CheckState; onMark: (client: number, done: boolean) => void; onReturn: (client: number) => void; left: number; onGoOn: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const finish = useFinishCheck(c.id);
  const reload = useReloadDay();
  const toTell = tellOf(c, marks, useNow()).told.length;
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = state.ops.length;
  const busy = reading || finish.isPending;

  const send = (sure: boolean) =>
    finish.mutate(sure, {
      onSuccess: () => haptics.success(),
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'students_unmarked') return askUnmarked(extrasOf(e).unmarked ?? left);
        // Finished already (the answer to the first try was lost), or over, or another's now: read what it is.
        if (e instanceof ApiError && (e.code === 'check_closed' || e.status === 404)) {
          reload();
          return void readCheck(person, c.id).catch(() => setError(describeError(e)));
        }
        haptics.error();
        setError(`${describeError(e)} The check isn’t finished yet.`);
      },
    });
  const askUnmarked = (n: number) =>
    confirm({
      title: `${plural(n, 'student')} not marked`,
      message: `${n === 1 ? 'They stay' : 'They all stay'} without a mark, and no parents are told about their homework. Finish anyway?`,
      confirm: 'Finish anyway',
      cancel: 'Go back',
      onConfirm: () => send(true),
    });
  // The confirm names what the server has, not what this phone thinks it sent.
  const ask = async () => {
    if (busy || waiting > 0) return;
    setError(null);
    setReading(true);
    try {
      const fresh = await readCheck(person, c.id);
      if (fresh.status !== 'open') return;
      const { told, later } = tellOf(fresh, marksOf(fresh, []), Date.now());
      // Whom attendance has nothing about yet: their parents hear once it says they were there.
      const wait = later === 0 ? '' : later === told.length ? ' The messages go out after attendance is finished, and not about anyone absent.' : ` ${later} of the messages ${later === 1 ? 'goes' : 'go'} out after attendance is finished, if the student was there.`;
      confirm({
        title: told.length > 0 ? `Tell the parents of ${plural(told.length, 'student')}?` : 'Finish the check?',
        message:
          told.length > 0
            ? `Finishing tells the parents of ${told.length === 1 ? 'the student' : `the ${told.length} students`} marked not done: ${told.map(nameOf).join(', ')}.${wait} After that the marks can’t be changed.`
            : 'No message about homework goes to any parents. After that the marks can’t be changed.',
        confirm: 'Finish',
        cancel: 'Not yet',
        onConfirm: () => send(false),
      });
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) setError(describeError(e));
    } finally {
      setReading(false);
    }
  };

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 18 }}>
        {left > 0 && <Button label={left === 1 ? 'Mark the one left' : `Go on with the ${left} left`} variant="tonal" onPress={onGoOn} />}
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          Tap a student to change the mark.
        </Text>
        <CheckList cards={c.cards} marks={marks} onMark={onMark} onReturn={onReturn} />
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bar, paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, gap: 8 }}>
        {error && <Notice tone="error" message={error} />}
        {waiting > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }} accessibilityLiveRegion="polite">
            {state.waiting ? <Icon as={CloudOff} size={20} color={colors.watch} /> : <ActivityIndicator size="small" color={colors.accent} />}
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              {state.waiting === 'offline' ? `No connection. ${plural(waiting, 'mark')} waiting on this phone. You can finish when they are sent.` : `${plural(waiting, 'mark')} on the way. You can finish when they are sent.`}
            </Text>
            {state.waiting && (
              <Pressable onPress={kick} accessibilityRole="button" accessibilityLabel="Try to send now" style={({ pressed }) => ({ minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.surface2 })}>
                <Icon as={RefreshCw} size={20} color={colors.accent} />
              </Pressable>
            )}
          </View>
        ) : (
          <>
            <Text variant="footnote" style={{ color: colors.ink2, textAlign: 'center' }}>
              {toTell > 0 ? `The parents of ${plural(toTell, 'student')} will be told.` : 'No parents will be told about homework.'}
            </Text>
            <Button label="Finish" icon={CheckCheck} onPress={() => void ask()} loading={busy} />
          </>
        )}
      </View>
    </>
  );
}

/** A check that is over: what was done with it, read only. */
function Ended({ c, marks }: { c: HomeworkCheck; marks: Marks }) {
  const clock = useNow();
  if (c.status !== 'finished') return <Notice tone="warning" title={`Not finished on ${formatDate(c.day)}`} message="The day ended before this check was finished, so no parents were told about homework." />;
  const { now, later } = tellOf(c, marks, clock);
  const waiting = `${now > 0 ? `The parents of ${later} more` : 'Parents'} will be told after attendance is finished.`;
  const message = now > 0 ? `The parents of ${plural(now, 'student')} are being told that the homework wasn’t done.${later > 0 ? ` ${waiting}` : ''}` : later > 0 ? waiting : marks.notDone > 0 ? 'Those marked not done were absent: their parents get a message about the absence, not about homework.' : 'Nobody was marked not done.';
  const at = c.finished_at ? ` at ${schoolClock(Date.parse(c.finished_at))}` : '';
  return <Notice tone="success" title={`Finished${at}`} message={message} />;
}

const NOTE: Record<Note['kind'], (names: string) => string> = {
  closed: (names) => `The check ended before these marks reached the school, so they don’t count: ${names}.`,
  left: (names) => `${names} is no longer on this group’s list, so there is no mark to give.`,
  not_taken_back: (names) => `The mark of ${names} was changed on another phone, so it wasn’t taken back.`,
  refused: (names) => `The mark of ${names} wasn’t taken. Please mark them again.`,
};

/** What didn't go as meant, until it is read. */
function Notes({ person, c, notes }: { person: string; c: HomeworkCheck; notes: Note[] }) {
  const colors = useColors();
  if (notes.length === 0) return null;
  const nameById = new Map(c.cards.map((x) => [x.client_id, nameOf(x)]));
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 14, backgroundColor: colors.watchTint, paddingLeft: 14, paddingVertical: 6 }}>
      <View style={{ flex: 1, gap: 6, paddingVertical: 6 }}>
        {notes.map((n) => (
          <Text key={n.id} variant="subhead" style={{ color: colors.ink }}>
            {NOTE[n.kind](n.clients.map((x) => nameById.get(x) ?? 'One student').join(', '))}
          </Text>
        ))}
      </View>
      <Pressable onPress={() => dismissNotes(person, c.id)} accessibilityRole="button" accessibilityLabel="OK, hide this" style={{ minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
          OK
        </Text>
      </Pressable>
    </View>
  );
}

/** The check went to someone else during the day (or its group has no support teacher now). */
function Gone({ lost }: { lost: number }) {
  const reload = useReloadDay();
  return (
    <Frame title="Homework check">
      <View style={{ flex: 1, justifyContent: 'center', padding: 20, gap: 8 }}>
        <EmptyState icon={NotebookPen} title="This check isn’t yours any more" message={`The office gave it to another support teacher. The marks you sent are kept, and they go on from there.${lost > 0 ? ` ${plural(lost, 'mark')} on this phone ${lost === 1 ? 'wasn’t' : 'weren’t'} sent in time: please tell them.` : ''}`} />
        <Button
          label="Back to your checks"
          onPress={() => {
            reload();
            close();
          }}
        />
      </View>
    </Frame>
  );
}
