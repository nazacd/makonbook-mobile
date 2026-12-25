import { router } from 'expo-router';
import { FileUp, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { ApiError } from '@/lib/api/client';
import { confirm } from '@/lib/confirm';
import { drop, readAgain, tryAgain, type Upload } from '@/lib/sets/upload';
import type { ErrorCode } from '@/lib/api/types';

export const problemWords = (u: Upload) => (u.problem?.code === 'ai_not_allowed' ? 'You chose not to send your text to an AI. You can change that in More, under “My text and AI”.' : u.problem ? describeError(new ApiError(422, u.problem.code as ErrorCode, u.problem.message)) : '');
export const percentOf = (u: Upload) => (u.parts > 0 ? Math.round((u.have.length / u.parts) * 100) : 0);

/** What happens to the file now, in a line. */
export function uploadLine(u: Upload): string {
  if (u.phase === 'same') return 'You sent this same PDF before.';
  if (u.phase === 'failed') return problemWords(u);
  if (u.waiting === 'offline') return `No connection. ${percentOf(u) > 0 ? `${percentOf(u)}% is sent, the rest goes` : 'It goes'} by itself when you are online.`;
  if (u.waiting) return 'The server is busy. We’ll try again in a moment.';
  return `Sending · ${percentOf(u)}%`;
}

/** A PDF on its way to the server (or stopped on it), wherever homework is shown. */
export function UploadRow({ u }: { u: Upload }) {
  const colors = useColors();
  if (u.phase === 'done') return null;
  const stop = () =>
    u.phase === 'sending' ? confirm({ title: 'Stop sending?', message: `“${u.title}” won’t be read.`, cancel: 'Keep sending', confirm: 'Stop', destructive: true, onConfirm: () => drop(u.key) }) : drop(u.key);
  return (
    <View accessibilityLiveRegion="polite" style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={FileUp} size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
            {u.title}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {uploadLine(u)}
          </Text>
        </View>
        <Pressable onPress={stop} accessibilityRole="button" accessibilityLabel={u.phase === 'sending' ? `Stop sending ${u.title}` : `Remove ${u.title}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -6 }}>
          <Icon as={X} size={18} color={colors.ink3} />
        </Pressable>
      </View>
      {u.phase === 'sending' && <ProgressBar value={percentOf(u) / 100} height={6} accessibilityLabel={`${percentOf(u)}% sent`} />}
      <UploadChoices u={u} />
    </View>
  );
}

/** What can be done about an upload that stopped. */
export function UploadChoices({ u }: { u: Upload }) {
  const set = u.set;
  if (u.phase === 'same' && set)
    return (
      <View style={{ gap: 8 }}>
        <Button
          label={`Open “${set.title}”`}
          onPress={() => {
            drop(u.key);
            router.push({ pathname: '/homework/set/[id]', params: { id: set.id } });
          }}
        />
        <Button label="Read it again as a new set" variant="secondary" onPress={() => readAgain(u.key)} />
      </View>
    );
  // The file itself won't do: trying again can't help.
  if (u.phase === 'failed' && u.problem?.code !== 'invalid_homework') return <Button label="Try again" variant="tonal" onPress={() => tryAgain(u.key)} />;
  return null;
}
