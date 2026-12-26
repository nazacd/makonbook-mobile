import { Shuffle } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAiGate } from '@/components/consent/AiPermission';
import { Icon } from '@/components/Icon';
import { Mako } from '@/components/mascot/Mako';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useMakoHere, useMakoOff } from '@/lib/api/tutor';

import { MakoOff } from './MakoOff';
import { MakoPanel, type TutorTarget } from './MakoPanel';
import { RemixInline, RemixPicker, useRemix } from './Remix';

// Where Mako is offered (the API's spec 34; the web's MakoRow): a row under a
// question, Ask Mako and Remix it, with the sheet and the remix they open in
// place. Only for students in the school's groups, and only when the server
// has him set up (GET /v1/me/tutor): otherwise it draws nothing.

export function MakoRow({ target, remix = true }: { target: TutorTarget; /** False where a remix can't be (a question with a figure). */ remix?: boolean }) {
  const colors = useColors();
  const here = useMakoHere();
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const ctl = useRemix(target.questionId, target.assessmentId);
  const off = useMakoOff();
  const gate = useAiGate();
  if (off) return <MakoOff />;
  if (!here) return null;
  const r = ctl.remix;
  return (
    <View style={{ gap: 10 }}>
      {ctl.state.status === 'idle' && !picking && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable onPress={() => gate.before(() => setAsking(true), true)} accessibilityRole="button" accessibilityLabel="Ask Mako about this question" style={({ pressed }) => ({ height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14, borderRadius: 20, backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 })}>
            <View style={{ width: 28, height: 28, borderRadius: 14, overflow: 'hidden', alignItems: 'center', backgroundColor: colors.accentTint }}>
              <Mako size={30} emotion="happy" still label="" />
            </View>
            <Text variant="footnote" weight="bold" style={{ color: colors.onPrimary }}>
              Ask Mako
            </Text>
          </Pressable>
          {remix && (
            <Pressable onPress={() => gate.before(() => setPicking(true), true)} accessibilityRole="button" accessibilityLabel="Remix this question" style={({ pressed }) => ({ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.accentTint, opacity: pressed ? 0.85 : 1 })}>
              <Icon as={Shuffle} size={14} color={colors.accent} />
              <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
                Remix it
              </Text>
            </Pressable>
          )}
        </View>
      )}
      {picking && ctl.state.status === 'idle' && (
        <RemixPicker
          onClose={() => setPicking(false)}
          onGenerate={(level) => {
            setPicking(false);
            void ctl.start(level);
          }}
        />
      )}
      {gate.sheet}
      <RemixInline ctl={ctl} onAsk={() => setAsking(true)} />
      {asking && (
        <MakoPanel
          key={r ? `${r.id}-${r.answered ? 'done' : 'open'}` : target.questionId}
          target={r ? { questionId: r.question_id, remixId: r.id, remixAnswered: !!r.answered } : target}
          onClose={() => setAsking(false)}
          onRemix={
            remix && !r
              ? () => {
                  setAsking(false);
                  setPicking(true);
                }
              : undefined
          }
        />
      )}
    </View>
  );
}
