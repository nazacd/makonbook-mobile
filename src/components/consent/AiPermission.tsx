import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { PrivacyLink } from '@/components/PrivacyLink';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { aiAnswer, useAnswerAi } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useHomework } from '@/lib/api/sets';

import { AI_INTRO, AI_NO, AI_NOT_SENT, AI_TITLE, AI_YES, aiIfNo, aiSends, answerWord } from './words';

/**
 * Asks whether the person's text may go to the AI company, saying what and to
 * whom; "No, thanks" is a real answer. Asked once, before the first thing
 * that would send any; from Me it can be changed. `onAnswer` comes after the
 * server has it. Closing it answers nothing.
 */
export function AiPermissionSheet({ onAnswer, onClose, answer }: { onAnswer: (allowed: boolean) => void; onClose: () => void; /** Saves the answer in place of the account (before there is one). */ answer?: (allowed: boolean) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useMe(!answer).data;
  // Not asked before there is an account.
  const imports = useHomework().on;
  const save = useAnswerAi();
  const now = aiAnswer(me);
  const choose = (allowed: boolean) => {
    if (answer) return answer(allowed);
    save.mutate(allowed, { onSuccess: () => onAnswer(allowed) });
  };
  return (
    <ModalSheet onClose={onClose} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 12 }}>
        <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
          {AI_TITLE}
        </Text>
        <Text variant="body" style={{ color: colors.ink }}>
          {AI_INTRO}
        </Text>
        <View style={{ gap: 8 }}>
          {aiSends(me, imports).map((line) => (
            <View key={line} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: colors.accent }} />
              <Text variant="callout" style={{ flex: 1, color: colors.ink }}>
                {line}
              </Text>
            </View>
          ))}
        </View>
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {AI_NOT_SENT}
        </Text>
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {answer ? 'If you say no, a person at the school looks at your name first. You can choose again at any time in Me.' : aiIfNo(me, imports)}
        </Text>
        {now != null && (
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            Your choice now: {answerWord(now)}
          </Text>
        )}
        {save.isError && <Notice tone="error" message={describeError(save.error)} />}
        <PrivacyLink />
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 8 }}>
        <Button label={AI_YES} onPress={() => choose(true)} loading={save.isPending && save.variables === true} disabled={save.isPending} />
        <Button label={AI_NO} variant="secondary" onPress={() => choose(false)} loading={save.isPending && save.variables === false} disabled={save.isPending} />
      </View>
    </ModalSheet>
  );
}

/** iOS shows nothing when a sheet opens in the moment another closes: what follows waits for that. */
const AFTER_SHEET_MS = Platform.OS === 'ios' ? 450 : 0;

/**
 * Before something that sends a person's text to the AI. `before(run)` asks
 * if they were never asked, then runs it either way (a name: after "no" a
 * person looks at it). `before(run, true)` runs it only if they allow it
 * (Mako). Draw `sheet` where it is used.
 */
export function useAiGate(): { before: (run: () => void, needed?: boolean) => void; sheet: ReactNode } {
  const now = aiAnswer(useMe().data);
  const [waiting, setWaiting] = useState<{ run: () => void; needed: boolean } | null>(null);
  return {
    before: (run, needed = false) => {
      if (now === undefined || now === true || (now === false && !needed)) run();
      else setWaiting({ run, needed });
    },
    sheet: waiting && (
      <AiPermissionSheet
        onClose={() => setWaiting(null)}
        onAnswer={(allowed) => {
          setWaiting(null);
          if (allowed || !waiting.needed) setTimeout(waiting.run, AFTER_SHEET_MS);
        }}
      />
    ),
  };
}
