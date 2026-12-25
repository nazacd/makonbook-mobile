import { ArrowUp, History, Lightbulb, Plus, Shuffle, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Mako } from '@/components/mascot/Mako';
import { ModalSheet } from '@/components/ModalSheet';
import { RichContent } from '@/components/practice/RichContent';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { fetchThread, openHints, sendTutor, useTutorOpen, useTutorRefresh, type TutorMessage, type TutorSendInput } from '@/lib/api/tutor';

import { ReportAnswer } from './ReportAnswer';

// Mako the tutor's sheet (the API's spec 34; the web's MakoPanel): hints from
// gentle to strong, the buttons that answer from what Mako keeps (free),
// Solve together one step at a time, and typed questions within the day's
// allowance. While the work is open Mako holds the answer back, and says so.
// His answers arrive as they are written.

export type TutorTarget = {
  questionId: string;
  assessmentId?: string;
  /** A remix instead of the question (Ask only), and whether it was answered. */
  remixId?: string;
  remixAnswered?: boolean;
  /** What the student answered, when only this phone knows (a mock test's review). */
  picked?: string;
  /** The question's choice letters (for "Why B?"). */
  letters?: string[];
  /** Graded work a teacher sees (homework, level checks): hints are counted. */
  counted?: boolean;
};

type Line = TutorMessage & { pending?: boolean };

export function MakoPanel({ target, onClose, onRemix }: { target: TutorTarget; onClose: () => void; /** Offers "Remix it" among the buttons. */ onRemix?: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const remix = !!target.remixId;
  const open = useTutorOpen(remix ? null : target.questionId, target.assessmentId);
  const refresh = useTutorRefresh();
  const [hints, setHints] = useState<string[] | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [kind, setKind] = useState<'ask' | 'solve'>('ask');
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [solve, setSolve] = useState<{ step: number; steps: number; finished: boolean } | null>(null);
  const [history, setHistory] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const data = open.data;
  const mode = remix ? (target.remixAnswered ? 'full' : 'guide') : (data?.mode ?? 'guide');
  const shownHints = hints ?? data?.hints ?? [];
  const leftNow = left ?? data?.left ?? null;

  // The newest line stays in view as the conversation grows.
  useEffect(() => {
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 30);
    return () => clearTimeout(t);
  }, [lines.length, draft, shownHints.length, busy]);

  // An earlier conversation, picked from History.
  const pick = async (id: string) => {
    setError(null);
    try {
      const t = await fetchThread(id);
      setThreadId(t.id);
      setKind(t.kind);
      setLines(t.messages);
      setSolve(t.kind === 'solve' ? { step: t.step, steps: t.steps, finished: t.finished } : null);
    } catch (e) {
      setError(e);
    }
    setHistory(false);
  };

  const send = async (input: Partial<TutorSendInput>, said: string, newKind: 'ask' | 'solve' = kind) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setDraft('');
    const startNew = input.chip === 'start' || !threadId;
    const thread = input.chip === 'start' ? null : threadId;
    setLines((l) => [...(input.chip === 'start' ? [] : l), { id: -Date.now(), role: 'student', body: said, created_at: new Date().toISOString(), pending: true }]);
    try {
      const out = await sendTutor(
        { question_id: target.questionId, assessment_id: target.assessmentId, remix_id: target.remixId, thread_id: thread ?? undefined, kind: startNew ? newKind : undefined, picked: target.picked, ...input },
        { thread: (id) => setThreadId(id), text: (d) => setDraft((x) => x + d) },
      );
      setThreadId(out.thread_id);
      setKind(newKind);
      setLines((l) => [...l.filter((x) => !x.pending), out.student, out.mako]);
      setLeft(out.left);
      setSolve(newKind === 'solve' ? { step: out.step, steps: out.steps, finished: out.finished } : null);
      void refresh();
    } catch (e) {
      haptics.error();
      setError(e);
      setLines((l) => l.filter((x) => !x.pending));
    } finally {
      setDraft('');
      setBusy(false);
    }
  };

  const typed = () => {
    const body = text.trim();
    if (!body || busy) return;
    setText('');
    void send({ message: body }, body);
  };

  const hint = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await openHints(target.questionId, target.assessmentId, shownHints.length + 1);
      setHints(out.hints);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const newConversation = () => {
    setThreadId(null);
    setLines([]);
    setSolve(null);
    setKind('ask');
    setHistory(false);
  };

  const errorText =
    error instanceof ApiError && error.code === 'tutor_limit'
      ? 'That’s all your typed questions for today. Hints and the buttons still work, and tomorrow you have more.'
      : error instanceof ApiError && error.code === 'tutor_busy'
        ? 'Mako has had a very busy day. Hints and the buttons still work; try typing again tomorrow.'
        : error
          ? describeError(error)
          : null;
  const openError =
    open.error instanceof ApiError && open.error.code === 'tutor_off'
      ? 'Mako isn’t here while this is being taken. He’ll help once it’s over.'
      : open.error instanceof ApiError && open.error.code === 'enrolled_only'
        ? 'Mako helps SATMAKON’s students.'
        : open.error
          ? describeError(open.error)
          : null;

  const full = mode === 'full';
  const solving = kind === 'solve' && !!solve && !solve.finished;
  const canType = leftNow == null || leftNow > 0;
  const letters = target.letters ?? [];
  const hintsTotal = data?.hints_total ?? 3;

  return (
    <ModalSheet onClose={onClose} height="88%">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', backgroundColor: colors.accentTint }}>
          <Mako size={46} emotion={busy ? 'thinking' : 'happy'} still label="" />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            Mako
          </Text>
          <Text variant="caption" numberOfLines={1} style={{ color: colors.ink3 }}>
            {leftNow == null ? 'Your tutor for this question' : `${leftNow} ${leftNow === 1 ? 'question' : 'questions'} left today`}
          </Text>
        </View>
        {!remix && <HeadButton icon={History} label="Earlier conversations" on={history} onPress={() => setHistory((v) => !v)} />}
        <HeadButton icon={Plus} label="New conversation" onPress={newConversation} />
        <HeadButton icon={X} label="Close Mako" onPress={onClose} />
      </View>

      {history ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 8 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            EARLIER CONVERSATIONS
          </Text>
          {(data?.threads ?? []).length === 0 ? (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              None yet about this question.
            </Text>
          ) : (
            data!.threads.map((t) => (
              <Pressable key={t.id} onPress={() => void pick(t.id)} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {t.kind === 'solve' ? 'Solved together' : 'Questions'}
                </Text>
                <Text variant="caption" style={{ color: colors.ink3 }}>
                  {t.messages} messages, {new Date(t.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView ref={scroller} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, gap: 10 }} accessibilityLiveRegion="polite">
          {openError ? (
            <Note text={openError} />
          ) : (
            <>
              {!full && (
                <Note
                  text={`${remix ? 'Answer the remix first and Mako will explain it all. Until then he gives nudges, not the answer.' : 'While this is open, Mako won’t tell you the answer, but he’ll help you get there.'}${target.counted && !remix ? ' Your teacher sees how many hints you open, never what you write.' : ''}`}
                />
              )}
              {shownHints.map((h, n) => (
                <View key={n} style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.fillWatch, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon as={Lightbulb} size={13} color={colors.watch} />
                    <Text variant="micro" style={{ color: colors.watch }}>
                      HINT {n + 1} OF {hintsTotal}
                    </Text>
                  </View>
                  <RichContent text={h} images={{}} fontSize={15} />
                  <ReportAnswer what="hint" answer={{ question_id: target.questionId, hint: n + 1 }} />
                </View>
              ))}
              {lines.length === 0 && shownHints.length === 0 && <Bubble m={{ id: -1, role: 'mako', body: full ? 'Hi! Want me to explain this one, go through it step by step with you, or try a remix?' : 'Hi! Stuck? I can give you a hint, or we can work it out together, one small step at a time.', created_at: '' }} />}
              {lines.map((m) => (
                <View key={m.id} style={{ gap: 4 }}>
                  <Bubble m={m} />
                  {m.role === 'mako' && <ReportAnswer answer={{ message_id: m.id }} reported={(m as { reported?: boolean }).reported} />}
                </View>
              ))}
              {busy && !!draft && <Bubble m={{ id: 0, role: 'mako', body: draft, created_at: '' }} />}
              {busy && !draft && (
                <Text variant="caption" style={{ color: colors.ink3 }}>
                  Mako is thinking…
                </Text>
              )}
              {solve && (
                <Text variant="micro" style={{ color: colors.accent }}>
                  {solve.finished ? 'SOLVED TOGETHER' : `STEP ${Math.min(solve.step + 1, solve.steps)} OF ${solve.steps}`}
                </Text>
              )}
              {errorText && (
                <View style={{ borderRadius: 10, backgroundColor: colors.badTint, paddingHorizontal: 12, paddingVertical: 8 }} accessibilityRole="alert">
                  <Text variant="caption" style={{ color: colors.bad }}>
                    {errorText}
                  </Text>
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {!openError && !history && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12), gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>
            {solving ? (
              <Quick label="I’m not sure" onPress={() => void send({ chip: 'stuck' }, 'I’m not sure')} disabled={busy} />
            ) : (
              <>
                {!remix && shownHints.length < hintsTotal && <Quick icon={Lightbulb} label={shownHints.length ? 'Another hint' : 'Give me a hint'} onPress={() => void hint()} disabled={busy} />}
                {!remix && data?.tools.solve && <Quick label="Solve it together" onPress={() => void send({ chip: 'start' }, 'Let’s solve it together', 'solve')} disabled={busy} />}
                {full && <Quick label="Explain this question" onPress={() => void send({ chip: 'explain' }, 'Explain this question', 'ask')} disabled={busy} />}
                {full && !remix && letters.map((l) => <Quick key={l} label={`Why ${l}?`} onPress={() => void send({ chip: `why:${l}` }, `Why ${l}?`, 'ask')} disabled={busy} />)}
                {onRemix && data?.tools.remix && <Quick icon={Shuffle} label="Remix it" onPress={onRemix} disabled={busy} />}
              </>
            )}
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginHorizontal: 12, padding: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2 }}>
            <TextInput
              value={text}
              onChangeText={(v) => setText(v.slice(0, 600))}
              multiline
              editable={canType}
              placeholder={!canType ? 'No typed questions left today' : solving ? 'Your answer to this step' : 'Ask Mako about this question'}
              placeholderTextColor={colors.ink3}
              accessibilityLabel="Message to Mako"
              style={{ flex: 1, minHeight: 36, maxHeight: 112, paddingHorizontal: 8, paddingVertical: 6, color: colors.ink, fontFamily: fonts.medium, fontSize: 16, lineHeight: 21, opacity: canType ? 1 : 0.6 }}
            />
            <Pressable
              onPress={typed}
              disabled={!text.trim() || busy || !canType}
              accessibilityRole="button"
              accessibilityLabel="Send"
              hitSlop={4}
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: !text.trim() || busy || !canType ? colors.track : colors.primary }}>
              <Icon as={ArrowUp} size={18} strokeWidth={2.4} color={!text.trim() || busy || !canType ? colors.ink3 : colors.onPrimary} />
            </Pressable>
          </View>
          <Text variant="caption" style={{ color: colors.ink3, textAlign: 'center' }}>
            Mako is an AI and can make mistakes.
          </Text>
        </View>
      )}
    </ModalSheet>
  );
}

function HeadButton({ icon, label, on = false, onPress }: { icon: LucideIcon; label: string; on?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on || pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={19} color={on ? colors.ink : colors.ink2} />
    </Pressable>
  );
}

function Note({ text }: { text: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 8 }}>
      <Text variant="caption" style={{ color: colors.ink2 }}>
        {text}
      </Text>
    </View>
  );
}

function Bubble({ m }: { m: Line }) {
  const colors = useColors();
  if (m.role === 'student') {
    return (
      <View style={{ alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 14, borderTopRightRadius: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, opacity: m.pending ? 0.7 : 1 }}>
        <Text variant="subhead" style={{ color: colors.onPrimary }}>
          {m.body}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '92%', borderRadius: 14, borderTopLeftRadius: 4, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10 }}>
      <RichContent text={m.body} images={{}} fontSize={15} />
    </View>
  );
}

/** One of the buttons over the message box: a thing to ask without typing. */
function Quick({ label, icon, onPress, disabled }: { label: string; icon?: LucideIcon; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ height: 36, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent', opacity: disabled ? 0.5 : 1 })}>
      {icon && <Icon as={icon} size={14} color={colors.ink} />}
      <Text variant="caption" weight="bold" style={{ color: colors.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}
