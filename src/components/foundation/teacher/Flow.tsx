import { router } from 'expo-router';
import { Check, CheckCircle2, ChevronRight, Circle, CirclePlay, ListOrdered, MapPinned, PlayCircle, Repeat2, Route, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip, type ChipTone } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { isFlowMoved, isNoFlow, isSetUp, plainText, useFlowAction, useGroupFlow, type ExtraStop, type Flow, type FlowAct, type FlowAction, type FlowPlace } from '@/lib/api/foundation';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { normalCase } from '@/lib/groups';
import { relativeDay, schoolClock } from '@/lib/schedule';

import { LessonSheet } from './LessonSheet';

// A group's lesson flow for its teacher (the API's spec 42.3; the web's
// teacher Today and group Foundation tab): where the group is in the course
// and the four actions, each asked first in plain words, since teachers do
// this on the phone between lessons:
// - Start learning: the next place opens for the students (they are told);
// - Confirm done: the place learning is done (the teacher's approval is
//   enough); the next one opens early for students who want to go on;
// - Add extra stop: a revision stop after the place, made by the app from the
//   group's mistakes; it counts as a delay of the course;
// - Undo: the last start, done, extra stop or lesson set, for mistakes;
// - Change lesson (LessonSheet): set the group's lesson, after a dry run that
//   shows what it does; the first time it is the setup ("Where is your
//   group?"), which is then the card's only question.
// Each request names what the teacher saw, so a double tap or another
// teacher's action in between changes nothing (the flow is then shown as it
// is now). Shown on Today (under the lesson) and at the top of the group's
// page; the group's page also lists the places and the log (FlowPlaces,
// FlowLog). Nothing shows for a group without a flow (an older API, another
// course).

/** "lesson 7", "extra stop 1 after lesson 6": a place in a sentence. */
export const placeName = (p: Pick<FlowPlace, 'kind' | 'lesson' | 'extra_stop'>) => (p.kind === 'extra_stop' ? `extra stop${p.extra_stop != null ? ` ${p.extra_stop}` : ''} after lesson ${p.lesson}` : `lesson ${p.lesson}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Where the group is: the server's `at` (the place learning, else the next to start, else the last); worked out the same way for an older API. */
export function currentPlace(flow: Flow): FlowPlace | null {
  const byId = (id: string | null | undefined) => (id ? (flow.places.find((p) => p.id === id) ?? null) : null);
  return byId(flow.at?.id) ?? byId(flow.current) ?? byId(flow.next.start) ?? flow.places.find((p) => p.state !== 'done') ?? flow.places[flow.places.length - 1] ?? null;
}

const STATE: Record<FlowPlace['state'], { text: string; tone: ChipTone }> = {
  not_yet: { text: 'Not started', tone: 'neutral' },
  learning: { text: 'Learning', tone: 'primary' },
  done: { text: 'Done', tone: 'good' },
};

/** Who moved it and when: "Ali Valiyev, today 10:05" (the old count's seed says so). */
function markLine(m: FlowPlace['started'], now: number) {
  if (!m) return null;
  const t = Date.parse(m.at);
  const when = `${relativeDay(t, now)} ${schoolClock(t)}`;
  if (m.outside) return 'taught before the app';
  return m.by_migration ? `${when}, from the old lesson count` : `${when}${m.teacher ? `, ${normalCase(m.teacher.name)}` : ''}`;
}

/** What undoing an action does, in a sentence. */
function undoMeans(a: FlowAction, flow: Flow) {
  const p = flow.places.find((x) => x.id === a.place);
  const name = p ? placeName(p) : plainText(a.place_title);
  if (a.action === 'start') return `${cap(name)} goes back to not started. Its students can’t open it until you start it again.`;
  if (a.action === 'done') return `${cap(name)} goes back to learning, and what comes after it closes again until you confirm it done.`;
  if (a.action === 'set') return `The group goes back to where it was${a.from_title ? `: ${plainText(a.from_title)}` : ''}, and every lesson is as it was before the change. Students keep their work.`;
  return `${cap(name)} is taken out of the course. Students keep the work they did on it.`;
}

/** What an action in the log was, in a few words: "Started lesson 7". */
function actionWords(a: FlowAction, flow: Flow): string {
  const p = flow.places.find((x) => x.id === a.place);
  const name = p ? placeName(p) : plainText(a.place_title);
  switch (a.action) {
    case 'start':
      return `Started ${name}`;
    case 'done':
      return `Confirmed ${name} done`;
    case 'extra_stop':
      return `Added ${name}`;
    case 'undo': {
      const undone = a.undoes != null ? flow.log.find((x) => x.id === a.undoes) : undefined;
      return `Undid: ${undone && undone.action !== 'undo' ? actionWords(undone, flow).replace(/^\w/, (c) => c.toLowerCase()) : plainText(a.place_title)}`;
    }
    case 'set':
      return a.setup ? `Set up at ${name}` : `Moved ${a.jump != null && a.jump < 0 ? 'back' : 'on'} to ${name}${a.jump ? ` (${Math.abs(a.jump)} ${Math.abs(a.jump) === 1 ? 'lesson' : 'lessons'})` : ''}`;
  }
}

/**
 * The group's place and its actions. `compact` (Today) keeps to the place and
 * the buttons, with a link to the group's page.
 */
export function GroupFlowCard({ groupId, compact = false }: { groupId: number; compact?: boolean }) {
  const colors = useColors();
  const now = useNow();
  const q = useGroupFlow(groupId);
  const act = useFlowAction(groupId);
  const [said, setSaid] = useState<{ text: string; notes: string[] } | null>(null);
  const [sheet, setSheet] = useState(false);
  if (q.isPending) return compact ? null : <Skeleton height={150} radius={16} />;
  if (q.isError) return isNoFlow(q.error) ? null : compact ? null : <Notice tone="error" message={describeError(q.error)} />;
  const flow = q.data;
  const here = currentPlace(flow);
  if (!here) return null;
  const allDone = flow.places.length > 0 && flow.places.every((p) => p.state === 'done');
  const next = flow.next;
  const startPlace = next.start ? flow.places.find((p) => p.id === next.start) : undefined;
  const after = next.extra_stop_after ? flow.places.find((p) => p.id === next.extra_stop_after) : undefined;
  const busy = act.isPending;
  const run = (a: FlowAct, done: (r: { flow: Flow; extraStop: ExtraStop | null }) => { text: string; notes?: string[] }) => {
    setSaid(null);
    act.mutate(a, {
      onSuccess: (r) => {
        haptics.success();
        const s = done(r);
        setSaid({ text: s.text, notes: s.notes ?? [] });
      },
      onError: () => haptics.error(),
    });
  };

  const askStart = () => {
    if (!startPlace) return;
    const n = placeName(startPlace);
    confirm({
      title: `Start ${n}?`,
      message: `${plainText(startPlace.title)} opens for the group’s students now, and they get a notification.`,
      confirm: 'Start learning',
      onConfirm: () => run({ act: 'start', place: startPlace.id }, () => ({ text: `${cap(n)} started. The students were told.` })),
    });
  };
  const learning = next.done ? flow.places.find((p) => p.id === next.done) : undefined;
  const askDone = () => {
    if (!learning) return;
    const place = learning;
    const name = placeName(place);
    confirm({
      title: `Confirm ${name} done?`,
      message: `${plainText(place.title)} is marked done for the group. Students can then open what comes next early; you start it with the class. Students who haven’t passed its level check keep it open.`,
      confirm: 'Confirm done',
      onConfirm: () => run({ act: 'done', place: place.id }, () => ({ text: `${cap(name)} is done. Start the next one when the class begins it.` })),
    });
  };
  const askExtra = () => {
    if (!after) return;
    confirm({
      title: `Add an extra stop after lesson ${after.lesson}?`,
      message: `A revision stop for the whole group, after lesson ${after.lesson}${after.kind === 'extra_stop' ? ' and its extra stops' : ''}: the exercises the group got wrong most often, a fresh set and a new level check. The app makes it now; you start it like a lesson. It counts as a delay of the course.`,
      confirm: 'Add extra stop',
      onConfirm: () =>
        run({ act: 'extra_stop', after: after.id }, (r) => ({
          text: r.extraStop ? `Extra stop ${r.extraStop.number ?? ''} after lesson ${r.extraStop.lesson} added: ${r.extraStop.review.length} to review, ${r.extraStop.fresh.length} new, a level check of ${r.extraStop.level_check.length}${r.extraStop.counts_for_lesson === false ? ` (practice only: ${r.extraStop.level_check_needed} are needed to count for the lesson)` : ''}. Start it when the class does.` : 'Extra stop added.',
          notes: r.extraStop?.short.length ? r.extraStop.notes : [],
        })),
    });
  };
  const undo = next.undo;
  const askUndo = () => {
    if (!undo) return;
    confirm({
      title: `Undo “${actionWords(undo, flow)}”?`,
      message: undoMeans(undo, flow),
      confirm: 'Undo',
      destructive: true,
      onConfirm: () => run({ act: 'undo', action: undo.id }, () => ({ text: `Undone: ${actionWords(undo, flow).toLowerCase()}.` })),
    });
  };

  const state = allDone ? { text: 'Course done' } : STATE[here.state];
  const mark = here.state === 'learning' ? markLine(here.started, now) : here.state === 'done' ? markLine(here.done, now) : null;
  const moved = act.error && isFlowMoved(act.error);
  const setUp = isSetUp(flow);
  const suggested = flow.places.find((p) => p.id === flow.setup?.suggested);
  const sheetView = sheet ? <LessonSheet groupId={groupId} flow={flow} setup={!setUp} onClose={() => setSheet(false)} onDone={(text) => setSaid({ text, notes: [] })} /> : null;

  // "Where is your group?": until the teacher sets the group's lesson (or starts or confirms one), that is the only question.
  if (!setUp)
    return (
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surface, padding: compact ? 12 : 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
            <Icon as={MapPinned} size={18} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              Set up the course
            </Text>
            <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
              Where is your group?
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              Choose the lesson your group is on now{suggested ? ` (we think lesson ${suggested.lesson})` : ''}. The lessons before it count as taught before the app: students owe nothing there.
            </Text>
          </View>
        </View>
        <Button label="Choose the lesson" icon={MapPinned} onPress={() => setSheet(true)} />
        {said && <Notice tone="success" message={said.text} />}
        {sheetView}
      </View>
    );

  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: compact ? 12 : 14, gap: 12 }} accessibilityLabel={`Course: ${plainText(here.title)}, ${state.text}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: here.kind === 'extra_stop' ? colors.watchTint : colors.accentTint }}>
          <Icon as={here.kind === 'extra_stop' ? Repeat2 : Route} size={18} color={here.kind === 'extra_stop' ? colors.watch : colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            {allDone ? 'Course done' : here.state === 'learning' ? 'Learning now' : here.state === 'done' ? 'Last done' : 'Next to start'}
          </Text>
          <Text variant="headline" numberOfLines={3} style={{ color: colors.ink }}>
            {plainText(here.title)}
          </Text>
          {mark && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {here.state === 'learning' ? 'Started ' : 'Done '}
              {mark}
            </Text>
          )}
        </View>
      </View>

      {(startPlace || learning || after) && (
        <View style={{ gap: 8 }}>
          {learning ? (
            <Button label="Confirm done" icon={CheckCircle2} onPress={askDone} loading={busy && act.variables?.act === 'done'} disabled={busy} accessibilityHint={`Marks ${placeName(learning)} done for the group`} />
          ) : startPlace ? (
            <Button label="Start learning" icon={PlayCircle} onPress={askStart} loading={busy && act.variables?.act === 'start'} disabled={busy} accessibilityHint={`Opens ${placeName(startPlace)} for the group’s students`} />
          ) : null}
          {after && <Button label="Add extra stop" icon={Repeat2} variant="tonal" onPress={askExtra} loading={busy && act.variables?.act === 'extra_stop'} disabled={busy} accessibilityHint={`A revision stop after lesson ${after.lesson}, made by the app from the group’s mistakes`} />}
        </View>
      )}

      {said && (
        <View accessibilityLiveRegion="polite" style={{ gap: 6, borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 12, paddingVertical: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Icon as={Check} size={16} color={colors.good} strokeWidth={2.5} />
            <Text variant="footnote" style={{ flex: 1, color: colors.ink }}>
              {said.text}
            </Text>
          </View>
          {said.notes.map((n, i) => (
            <Text key={i} variant="footnote" style={{ color: colors.ink2, marginLeft: 24 }}>
              {n}
            </Text>
          ))}
        </View>
      )}
      {act.error && (
        <Notice tone={moved ? 'info' : 'error'} title={moved ? 'Nothing was changed' : undefined} message={moved ? 'The group’s course changed in the meantime (another teacher, or a second tap). This is where it is now.' : describeError(act.error)} />
      )}

      <View style={{ alignItems: 'flex-start' }}>
          {undo && (
            <Pressable onPress={askUndo} disabled={busy} accessibilityRole="button" accessibilityLabel={`Undo: ${actionWords(undo, flow)}`} hitSlop={4} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4, opacity: busy ? 0.5 : pressed ? 0.6 : 1 })}>
              <Icon as={Undo2} size={16} color={colors.ink2} />
              <Text variant="footnote" weight="bold" style={{ color: colors.ink2, flexShrink: 1 }}>
                Undo: {actionWords(undo, flow).replace(/^\w/, (c) => c.toLowerCase())}
              </Text>
            </Pressable>
          )}
          <Pressable onPress={() => setSheet(true)} disabled={busy} accessibilityRole="button" accessibilityLabel="Change the group’s lesson" hitSlop={4} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4, opacity: busy ? 0.5 : pressed ? 0.6 : 1 })}>
            <Icon as={ListOrdered} size={16} color={colors.ink2} />
            <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
              Change lesson
            </Text>
          </Pressable>
          {compact && (
            <Pressable onPress={() => router.push({ pathname: '/group/[id]', params: { id: String(groupId), tab: 'course' } })} accessibilityRole="link" accessibilityLabel="The group’s course: every lesson and what was done" hitSlop={4} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.6 : 1 })}>
              <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
                Group’s course
              </Text>
              <Icon as={ChevronRight} size={15} color={colors.accent} />
            </Pressable>
          )}
      </View>
      {sheetView}
    </View>
  );
}

/**
 * Every place of the group's course in order, the extra stops under their
 * lesson; the done lessons before the last few fold into one line.
 */
export function FlowPlaces({ flow }: { flow: Flow }) {
  const colors = useColors();
  const now = useNow();
  const [all, setAll] = useState(false);
  const firstOpen = flow.places.findIndex((p) => p.state !== 'done');
  const cut = all ? 0 : Math.max(0, (firstOpen < 0 ? flow.places.length : firstOpen) - 2);
  const shown = flow.places.slice(cut);
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
      {cut > 0 && (
        <Pressable onPress={() => setAll(true)} accessibilityRole="button" accessibilityLabel={`Show the ${cut} places done before`} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}>
          <Icon as={CheckCircle2} size={18} color={colors.good} />
          <Text variant="subhead" style={{ flex: 1, color: colors.ink2 }}>
            {cut} done before
          </Text>
          <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
            Show all
          </Text>
        </Pressable>
      )}
      {shown.map((p, i) => {
        const extra = p.kind === 'extra_stop';
        const m = p.state === 'done' ? markLine(p.done, now) : p.state === 'learning' ? markLine(p.started, now) : null;
        return (
          <View key={p.id} accessible accessibilityLabel={`${plainText(p.title)}: ${STATE[p.state].text}${m ? `, ${m}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingLeft: extra ? 22 : 0, borderTopWidth: i || cut > 0 ? 1 : 0, borderTopColor: colors.line }}>
            <Icon as={p.state === 'done' ? CheckCircle2 : p.state === 'learning' ? CirclePlay : extra ? Repeat2 : Circle} size={18} color={p.state === 'done' ? colors.good : p.state === 'learning' ? colors.accent : extra ? colors.watch : colors.ink3} />
            <View style={{ flex: 1 }}>
              <Text variant="subhead" weight={p.state === 'learning' ? 'bold' : undefined} numberOfLines={2} style={{ color: p.state === 'not_yet' ? colors.ink2 : colors.ink }}>
                {plainText(p.title)}
              </Text>
              {m ? (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  {m}
                </Text>
              ) : p.skipped ? (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  Added to the course later: open to students, no need to start it
                </Text>
              ) : null}
            </View>
            {p.state === 'learning' && <Chip label="Learning" tone="primary" />}
          </View>
        );
      })}
    </View>
  );
}

/** What was done in the group's course, newest first: who, when, and what was undone. */
export function FlowLog({ flow }: { flow: Flow }) {
  const colors = useColors();
  const now = useNow();
  const [more, setMore] = useState(false);
  const list = more ? flow.log : flow.log.slice(0, 6);
  if (flow.log.length === 0)
    return (
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        Nothing done yet. Start learning the first lesson when the class does.
      </Text>
    );
  return (
    <View style={{ gap: 8 }}>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
        {list.map((a, i) => {
          const t = Date.parse(a.at);
          return (
            <View key={a.id} accessible style={{ gap: 2, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="subhead" weight="bold" numberOfLines={2} style={{ flex: 1, color: a.undone_at ? colors.ink3 : colors.ink, textDecorationLine: a.undone_at ? 'line-through' : 'none' }}>
                  {actionWords(a, flow)}
                </Text>
                {a.undone_at && <Chip label="Undone" />}
              </View>
              <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                {relativeDay(t, now)} {schoolClock(t)}
                {a.by_migration ? ' · from the old lesson count' : a.teacher ? ` · ${normalCase(a.teacher.name)}` : ''}
              </Text>
              {a.action === 'set' && a.from_title && !a.setup && (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  From {plainText(a.from_title)}
                </Text>
              )}
              {!!a.reason && (
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  “{a.reason}”
                </Text>
              )}
              {a.by_admin && (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  By a manager: {a.by_admin}
                </Text>
              )}
              {/* An undone jump leaves the review (the API clears needs_review; an older one didn't). */}
              {a.needs_review && !a.undone_at && (
                <View style={{ flexDirection: 'row' }}>
                  <Chip label={a.reviewed_at ? `Reviewed${a.reviewed_by ? ` by ${a.reviewed_by}` : ''}` : 'Waiting for a manager’s review'} tone={a.reviewed_at ? 'good' : 'watch'} />
                </View>
              )}
            </View>
          );
        })}
      </View>
      {flow.log.length > 6 && !more && <Button label={`Show all ${flow.log.length}`} variant="plain" onPress={() => setMore(true)} />}
    </View>
  );
}
