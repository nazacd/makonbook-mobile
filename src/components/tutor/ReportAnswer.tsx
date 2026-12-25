import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useAiAnswer, useReportAnswer, type MakoAnswer, type ReportReason } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'wrong', label: 'It’s wrong' },
  { value: 'unclear', label: 'It’s hard to understand' },
  { value: 'offensive', label: 'It’s rude or not OK' },
  { value: 'other', label: 'Something else' },
];

/**
 * "Report this answer", under everything Mako writes (Google asks for it in
 * apps whose text an AI writes). Once per answer: then it says thank you.
 * Nothing with a server that takes no reports.
 */
export function ReportAnswer({ answer, what = 'answer', reported = false }: { answer: MakoAnswer; /** A remix is a question he made. */ what?: 'answer' | 'hint' | 'question'; /** This person reported it before. */ reported?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const report = useReportAnswer();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [reason, setReason] = useState<ReportReason>('wrong');
  const [note, setNote] = useState('');
  // The reports came to the server together with the question about the AI.
  if (useAiAnswer() === undefined) return null;
  if (sent || reported)
    return (
      <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: colors.ink3 }}>
        Reported. Thank you.
      </Text>
    );
  const send = () =>
    report.mutate(
      { answer, reason, note: note.trim() },
      {
        onSuccess: () => {
          haptics.success();
          setOpen(false);
          setSent(true);
        },
        onError: () => haptics.error(),
      },
    );
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} accessibilityRole="button" accessibilityLabel={`Report this ${what}`} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}>
        <Icon as={Flag} size={13} color={colors.ink3} />
        <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
          Report this {what}
        </Text>
      </Pressable>
      {open && (
        <ModalSheet onClose={() => setOpen(false)} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 12 }}>
            <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
              What’s wrong with it?
            </Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="What’s wrong with it?">
              {REASONS.map((r) => {
                const on = r.value === reason;
                return (
                  <Pressable key={r.value} onPress={() => setReason(r.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={r.label} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.accent : colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>{on && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.accent }} />}</View>
                    <Text variant="callout" style={{ flex: 1, color: colors.ink }}>
                      {r.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextField label="Tell us more (optional)" value={note} onChangeText={setNote} multiline maxLength={500} />
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {what === 'question' ? 'The school’s team reads this question.' : what === 'hint' ? 'The school’s team reads the question and this hint.' : 'The school’s team reads the question, what you asked just before and this answer.'} Nobody reads the rest of your conversation.
            </Text>
            {report.isError && <Notice tone="error" message={describeError(report.error)} />}
          </ScrollView>
          <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
            <Button label="Send report" onPress={send} loading={report.isPending} />
          </View>
        </ModalSheet>
      )}
    </>
  );
}
