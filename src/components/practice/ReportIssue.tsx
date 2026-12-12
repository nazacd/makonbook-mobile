import * as Crypto from 'expo-crypto';
import { Check, Flag, Send } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { REPORT_REASONS, useReportQuestion, useReportSetQuestion, type ReportReason } from '@/lib/api/learning';
import type { Subject } from '@/lib/practice/types';

// "Report an issue" on a question: what looks wrong, as chips, and a note. It
// goes to the people who keep the bank; the student's answer and score don't
// change. A mock test's question is named by its test and place (the API's
// `POST /v1/practice/reports`); a question of a set from the bank (a practice
// set, homework, a level check, a competition) by the set it was in
// (`POST /v1/me/assessments/{id}/reports`).

export type QuestionRef = { code: string; version: number; subject: Subject; module: number; position: number; id: string } | { assessment: string; id: string };

export function ReportIssue({ question }: { question: QuestionRef }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  // Sent once from this screen: the button then says so.
  const [sent, setSent] = useState<string | null>(null);
  const done = sent === question.id;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={done}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={done ? 'Reported: thank you' : 'Report an issue with this question'}
        style={({ pressed }) => ({ height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: done ? colors.good : colors.line, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <Icon as={done ? Check : Flag} size={15} color={done ? colors.good : colors.ink2} strokeWidth={2} />
        <Text variant="footnote" weight="semiBold" style={{ color: done ? colors.good : colors.ink2 }}>
          {done ? 'Reported' : 'Report'}
        </Text>
      </Pressable>
      {open && <ReportSheet question={question} onClose={() => setOpen(false)} onSent={() => setSent(question.id)} />}
    </>
  );
}

function ReportSheet({ question, onClose, onSent }: { question: QuestionRef; onClose: () => void; onSent: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const ofTest = useReportQuestion();
  const ofSet = useReportSetQuestion();
  const report = 'assessment' in question ? ofSet : ofTest;
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [text, setText] = useState('');
  // The report's own id: sending twice (a retry) is one report.
  const [id] = useState(() => Crypto.randomUUID());
  const sent = {
    onSuccess: () => {
      haptics.success();
      onSent();
      onClose();
    },
    onError: () => haptics.error(),
  };
  const send = () =>
    'assessment' in question
      ? ofSet.mutate({ assessment: question.assessment, id, question_id: question.id, kind: 'question', reason, text: text.trim() }, sent)
      : ofTest.mutate({ id, kind: 'question', test: question.code, version: question.version, subject: question.subject, module: question.module as 1 | 2, position: question.position, question_id: question.id, reason, text: text.trim() }, sent);
  return (
    <ModalSheet onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
            <Icon as={Flag} size={20} color={colors.ink} />
          </View>
          <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, flex: 1 }}>
            Report this question
          </Text>
        </View>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          Tell us what looks wrong. Your answer and score are not affected.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {REPORT_REASONS.map((r) => (
            <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(reason === r.value ? null : r.value)} />
          ))}
        </View>
        <TextField label="Anything else? (optional)" value={text} onChangeText={setText} maxLength={1000} multiline on="surface" />
        {report.isError && <Notice tone="error" message={describeError(report.error)} />}
        <Button label="Send report" icon={Send} onPress={send} loading={report.isPending} disabled={!reason && !text.trim()} />
      </ScrollView>
    </ModalSheet>
  );
}
