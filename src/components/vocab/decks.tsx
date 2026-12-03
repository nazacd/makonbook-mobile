import { router } from 'expo-router';
import { Check, EyeOff, Flag, Globe2, Lock, Plus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors, useScheme } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { useDeckAction, useReportDeck, type UserDeck } from '@/lib/api/vocabSocial';
import { deckHue } from '@/lib/vocab/board';

// Students' decks (the API's spec 11.6): the pieces the list, a deck's page
// and its editor share.

/** The colour that sits on a deck's hue: the hues are dark in the light theme and light in the dark one. */
export function useOnHue() {
  return useScheme() === 'dark' ? '#17151c' : '#ffffff';
}

/** A deck's cover: its first letter on its own colour. */
export function DeckCover({ deck, size = 52 }: { deck: Pick<UserDeck, 'id' | 'title'>; size?: number }) {
  const colors = useColors();
  const ink = useOnHue();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size * 0.27, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors[deckHue(deck.id)] }}>
      <Text maxFontSizeMultiplier={1} style={{ fontFamily: fonts.extraBold, fontSize: size * 0.46, lineHeight: size * 0.6, color: ink }}>
        {deck.title.trim()[0]?.toUpperCase() ?? '?'}
      </Text>
    </View>
  );
}

/** Where a deck stands, as chips: private or shared (its owner), hidden, added, reported (teachers). */
export function DeckChips({ deck: d, community = false, teacher = false }: { deck: UserDeck; community?: boolean; teacher?: boolean }) {
  const chips = [
    d.mine && !d.published && <Chip key="private" label="Private" icon={Lock} />,
    d.mine && d.published && !d.hidden && <Chip key="shared" label="Shared" tone="good" icon={Globe2} />,
    d.hidden && <Chip key="hidden" label="Hidden" tone="bad" icon={EyeOff} />,
    d.added && !community && <Chip key="added" label="Added" tone="primary" />,
    teacher && d.reports != null && d.reports > 0 && <Chip key="reports" label={`${d.reports} ${d.reports === 1 ? 'report' : 'reports'}`} tone="bad" icon={Flag} />,
  ].filter(Boolean);
  if (chips.length === 0) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{chips}</View>;
}

/** A deck in a list: its cover, name, maker and counts; in the community, a round button takes it. */
export function DeckRow({ deck: d, community = false, teacher = false }: { deck: UserDeck; community?: boolean; teacher?: boolean }) {
  const colors = useColors();
  const action = useDeckAction();
  const canTake = community && !teacher && !d.mine;
  return (
    <Tappable
      onPress={() => router.push({ pathname: '/vocab/decks/[id]', params: { id: d.id } })}
      radius={20}
      surfaceStyle={{ flexDirection: 'row', gap: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}
      accessibilityRole="button"
      accessibilityLabel={`${d.title}, ${d.word_count} words, by ${d.mine ? 'you' : d.owner}`}>
      <DeckCover deck={d} />
      <View style={{ flex: 1 }}>
        <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
          {d.title}
        </Text>
        {d.description ? (
          <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2, marginTop: 1 }}>
            {d.description}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink3, flexShrink: 1, fontVariant: ['tabular-nums'] }}>
            {d.word_count} {d.word_count === 1 ? 'word' : 'words'} · {d.mine ? 'by you' : `by ${d.owner}`}
          </Text>
          {d.published && (
            <View accessible accessibilityLabel={`${d.adds} added it`} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Icon as={Users} size={12} color={colors.ink3} />
              <Text variant="footnote" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                {d.adds}
              </Text>
            </View>
          )}
        </View>
        <DeckChips deck={d} community={community} teacher={teacher} />
      </View>
      {canTake && (
        <Pressable
          onPress={() => action.mutate({ id: d.id, action: d.added ? 'remove' : 'add' }, { onSuccess: () => haptics.selection() })}
          disabled={action.isPending}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={d.added ? `Remove ${d.title} from my decks` : `Add ${d.title} to my decks`}
          style={({ pressed }) => ({ alignSelf: 'center', width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: d.added ? colors.goodTint : colors.accentTint, opacity: pressed || action.isPending ? 0.6 : 1 })}>
          <Icon as={d.added ? Check : Plus} size={20} strokeWidth={2.25} color={d.added ? colors.good : colors.accent} />
        </Pressable>
      )}
    </Tappable>
  );
}

const REASONS = ['Rude or hurtful words', 'Wrong meanings', 'Not SAT words', 'Spam'];

/** A student reports a deck, or a teacher hides it: a reason as chips, or in their own words. */
export function ReasonSheet({ id, hide, onClose }: { id: string; hide: boolean; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const report = useReportDeck();
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);
  const send = () =>
    report.mutate(
      { id, reason: reason.trim(), hide },
      {
        onSuccess: () => {
          haptics.success();
          if (hide) onClose();
          else setDone(true);
        },
        onError: () => haptics.error(),
      },
    );
  return (
    <ModalSheet onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
            <Icon as={hide ? EyeOff : Flag} size={20} color={colors.ink} />
          </View>
          <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, flex: 1 }}>
            {hide ? 'Hide this deck' : 'Report this deck'}
          </Text>
        </View>
        {done ? (
          <>
            <Text variant="body" style={{ color: colors.ink2 }}>
              Thanks. A teacher will look at it.
            </Text>
            <Button label="Close" variant="secondary" onPress={onClose} />
          </>
        ) : (
          <>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {hide ? 'It leaves the community and everyone’s decks. Its owner sees your reason.' : 'Teachers look at reported decks. Three reports take a deck down until they do.'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
              {REASONS.map((r) => (
                <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(reason === r ? '' : r)} />
              ))}
            </View>
            <TextField label={hide ? 'Reason for its owner' : 'Or say what’s wrong'} value={reason} onChangeText={setReason} maxLength={300} multiline on="surface" />
            {report.isError && <Notice tone="error" message={describeError(report.error)} />}
            <Button label={hide ? 'Hide' : 'Send report'} onPress={send} loading={report.isPending} disabled={reason.trim() === ''} />
          </>
        )}
      </ScrollView>
    </ModalSheet>
  );
}
