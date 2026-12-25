import { ArrowLeft, ArrowRight, Check, MessageSquareText } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { project, springs } from '@/design/motion';
import { apiUrl } from '@/lib/api/client';
import { CRITERIA, points, type Criterion } from '@/lib/api/rating';
import { cellsOf, reasonOf, WHY_NOT_DUE, type GroupDraft, type Rated } from '@/lib/rating/week';

import { ScoreRow } from './Scores';
import { fullName } from './words';

/** A score row's height with its gap: enough to bring the first empty one into view. */
const ROW = 86;

/**
 * One student's card: who, the five things, and under the thumb the way on.
 * Next (or a swipe to the left) saves the card as it stands and shows the
 * next student; a swipe to the right, or the arrow, goes one back. A card
 * with an empty score doesn't go: it points at the first one.
 */
export function StudentCard({ s, draft, asking, last, canBack, onScore, onComment, onNext, onBack }: { s: Rated; draft: GroupDraft; /** Next was pressed with this score still empty. */ asking: Criterion | null; /** Nobody comes after this one. */ last: boolean; canBack: boolean; onScore: (c: Criterion, score: number) => void; onComment: (text: string) => void; onNext: () => void; onBack: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // A short phone: everything a little smaller, so all five are seen without scrolling before Next is pressed.
  const tight = height - insets.top - insets.bottom < 700;
  const still = useReducedMotion();
  const cells = cellsOf(s, draft);
  const comment = draft.cards[s.client_id]?.comment ?? s.comment;
  const [writing, setWriting] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const name = fullName(s);

  // The card follows the finger, and the next one comes in from the side it was pulled from.
  const x = useSharedValue(0);
  const side = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (still) return;
    x.set(side.get() * width * 0.5);
    x.set(withSpring(0, springs.default));
  }, [s.client_id, side, still, width, x]);
  useEffect(() => {
    if (asking) scroll.current?.scrollTo({ y: Math.max(0, CRITERIA.indexOf(asking) * ROW - ROW), animated: true });
  }, [asking]);

  // A swipe that began on a score must not also choose it: presses don't count while a card is pulled, nor right after.
  const pulled = useSharedValue(0);
  const next = () => {
    side.set(1);
    onNext();
  };
  const back = () => {
    if (!canBack) return;
    side.set(-1);
    onBack();
  };
  const limit = Math.min(110, width * 0.26);
  const pan = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onStart(() => pulled.set(1))
    .onUpdate((e) => x.set(e.translationX > 0 && !canBack ? e.translationX * 0.25 : e.translationX))
    .onFinalize((e, ok) => {
      const to = e.translationX + project(e.velocityX, 0.99);
      const counts = ok && Math.abs(to) > limit && to * e.translationX > 0;
      x.set(withSpring(0, springs.momentum));
      if (pulled.get() > 0) pulled.set(withDelay(250, withTiming(0, { duration: 0 })));
      if (counts && to < 0) scheduleOnRN(next);
      else if (counts && canBack) scheduleOnRN(back);
    });
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: 1 - Math.min(0.6, Math.abs(x.value) / width) }));

  return (
    <View style={{ flex: 1 }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1 }, moving]}>
          {/* On a tall phone the scores stand low, near the thumb. */}
          <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 6, paddingBottom: tight ? 6 : 12, gap: tight ? 6 : 11 }}>
            <View style={{ flexGrow: 1, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: tight ? 0 : 4 }}>
                <Avatar kind="student" firstName={s.first_name} lastName={s.last_name} id={s.client_id} size={tight ? 40 : 56} photoUrl={apiUrl(s.photo_url)} />
                <View style={{ flex: 1 }}>
                  <Text variant={tight ? 'title3' : 'title2'} numberOfLines={tight ? 1 : 2} accessibilityRole="header" style={{ color: colors.title }}>
                    {name}
                  </Text>
                  {(s.not_due && s.not_due !== 'not_required') || (!s.scores && s.lesson_ratings.length > 0) ? (
                    <Text variant="footnote" style={{ color: colors.ink2 }}>
                      {s.not_due && s.not_due !== 'not_required' ? WHY_NOT_DUE[s.not_due] : `Lessons rated this week: ${s.lesson_ratings.map((l) => points(l.grade)).join(', ')}`}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
            {CRITERIA.map((c) => (
              <ScoreRow key={c} criterion={c} cell={cells[c]} reason={s.suggestions[c] ? reasonOf(s.suggestions[c]) : null} last={s.last_week ? s.last_week[c] : null} ask={asking === c} tight={tight} onScore={(n) => pulled.get() === 0 && onScore(c, n)} />
            ))}
          </ScrollView>
        </Animated.View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>
        <Side icon={ArrowLeft} label="One student back" disabled={!canBack} onPress={back} />
        <Side icon={MessageSquareText} label={comment ? 'Change the comment' : 'Add a comment'} marked={!!comment} onPress={() => setWriting(true)} />
        <Pressable
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel={last ? `Save ${name} and finish` : `Save ${name}, next student`}
          style={({ pressed }) => ({ flex: 1, height: 60, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: pressed ? colors.primaryDeep : colors.primary })}>
          <Text variant="headline" maxFontSizeMultiplier={1.3} style={{ color: colors.onPrimary }}>
            {last ? 'Finish' : 'Next'}
          </Text>
          <Icon as={last ? Check : ArrowRight} size={20} color={colors.onPrimary} strokeWidth={2.5} />
        </Pressable>
      </View>
      {writing && <CommentSheet name={name} text={comment} onText={onComment} onClose={() => setWriting(false)} />}
    </View>
  );
}

function Side({ icon, label, disabled = false, marked = false, onPress }: { icon: typeof ArrowLeft; label: string; disabled?: boolean; /** There is a comment. */ marked?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ width: 56, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: marked ? colors.accentTint : pressed ? colors.line : colors.surface2, opacity: disabled ? 0.4 : 1 })}>
      <Icon as={icon} size={22} color={marked ? colors.accent : colors.ink} />
    </Pressable>
  );
}

/** The comment, over the card in a sheet of its own, so the keyboard never stands over Next. */
function CommentSheet({ name, text, onText, onClose }: { name: string; text: string; onText: (text: string) => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ModalSheet onClose={onClose} paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 12 }}>
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          A comment about {name}
        </Text>
        <TextField label="Comment (optional)" value={text} onChangeText={onText} multiline maxLength={500} autoFocus />
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          The student and their parents can read it. It is saved with the scores.
        </Text>
        <Button label="Done" onPress={onClose} />
      </View>
    </ModalSheet>
  );
}
