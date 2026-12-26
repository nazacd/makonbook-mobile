import * as Linking from 'expo-linking';
import { Pressable, View } from 'react-native';

import { AI_INTRO, AI_NO, AI_NOT_SENT, AI_TITLE, AI_YES, aiIfNo, aiSends, RULES, RULES_AFTER, RULES_TITLE } from '@/components/consent/words';
import { aiAnswer, rulesAccepted, useAcceptRules, useAnswerAi, useContactEmail } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';

import { ArBtn, AText } from '../parts';
import { ArSheet } from '../sheet';
import { useArena } from '../theme';

// Before the first message in the Arena: the rules, then whether messages may
// go to the AI that checks them. One sheet that changes what it shows, never
// one closing as another opens. `read` shows the rules again, from the link
// that is always under the message box.

export function BeforeWriting({ read = false, onClose }: { /** Only to read the rules again. */ read?: boolean; onClose: () => void }) {
  const me = useMe().data;
  const accept = useAcceptRules();
  const answer = useAnswerAi();
  const contact = useContactEmail();
  const rules = read || !rulesAccepted(me);
  const failed = accept.error ?? answer.error;
  const { c } = useArena();
  const error = failed && (
    <AText size={13} color={c.red} style={{ marginTop: 10 }}>
      {describeError(failed)}
    </AText>
  );

  if (rules) {
    // Accepted: the sheet goes on to the AI if that was never answered, else it is done.
    const agree = () => accept.mutate(undefined, { onSuccess: (now) => aiAnswer(now) !== null && onClose() });
    const accepted = rulesAccepted(me);
    return (
      <ArSheet title={RULES_TITLE} onClose={onClose} footer={accepted ? <ArBtn label="Close" onPress={onClose} /> : <ArBtn solid label="I’ll keep to them" busy={accept.isPending} onPress={agree} />}>
        <Lines lines={RULES} />
        <AText size={14} soft style={{ marginTop: 14, lineHeight: 20 }}>
          {RULES_AFTER}
        </AText>
        {contact && (
          <Pressable onPress={() => void Linking.openURL(`mailto:${contact}`).catch(() => {})} accessibilityRole="link" accessibilityLabel={`Write to us: ${contact}`} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <AText size={14}>
              Write to us:{' '}
              <AText size={14} weight="bold" color={c.brand}>
                {contact}
              </AText>
            </AText>
          </Pressable>
        )}
        {error}
      </ArSheet>
    );
  }

  const choose = (allowed: boolean) => answer.mutate(allowed, { onSuccess: onClose });
  return (
    <ArSheet
      title={AI_TITLE}
      onClose={onClose}
      footer={
        <View style={{ gap: 8 }}>
          <ArBtn solid label={AI_YES} busy={answer.isPending && answer.variables === true} disabled={answer.isPending} onPress={() => choose(true)} />
          <ArBtn label={AI_NO} busy={answer.isPending && answer.variables === false} disabled={answer.isPending} onPress={() => choose(false)} />
        </View>
      }>
      <AText size={15} style={{ lineHeight: 21, marginBottom: 10 }}>
        {AI_INTRO}
      </AText>
      <Lines lines={aiSends(me)} />
      <AText size={14} soft style={{ marginTop: 12, lineHeight: 20 }}>
        {AI_NOT_SENT} {aiIfNo(me)}
      </AText>
      {error}
    </ArSheet>
  );
}

function Lines({ lines }: { lines: string[] }) {
  const { c } = useArena();
  return (
    <View style={{ gap: 10 }}>
      {lines.map((line) => (
        <View key={line} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: c.brandFill }} />
          <AText size={15} style={{ flex: 1, lineHeight: 21 }}>
            {line}
          </AText>
        </View>
      ))}
    </View>
  );
}
