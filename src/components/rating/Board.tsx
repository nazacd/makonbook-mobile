import { Crown, Medal } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { points, type RatingBoardRow } from '@/lib/api/rating';

// The month's board (the API's spec 29; the web's rating/Board): the first
// three on a podium, the rest in a list, each by a first name and an initial.
// The student's own row is marked.

export type BoardWords = { you: string; empty: string; foot: string };

const PODIUM = [
  { place: 2, height: 68 },
  { place: 1, height: 92 },
  { place: 3, height: 52 },
];

export function RatingBoard({ rows, words }: { rows: RatingBoardRow[]; words: BoardWords }) {
  const colors = useColors();
  if (rows.length === 0) {
    return (
      <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', paddingVertical: 16 }}>
        {words.empty}
      </Text>
    );
  }
  const podium = rows.length >= 3;
  const rest = podium ? rows.slice(3) : rows;
  return (
    <View>
      {podium && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 14 }}>
          {PODIUM.map((p) => {
            const r = rows[p.place - 1]!;
            const first = p.place === 1;
            return (
              <View key={p.place} style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${p.place}. ${r.name}${r.me ? ` (${words.you})` : ''}, ${points(r.rating)}`}>
                <Icon as={first ? Crown : Medal} size={first ? 22 : 18} color={first ? colors.fillWatch : colors.ink3} />
                <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: r.me ? colors.accent : colors.ink, marginTop: 2, maxWidth: '100%' }}>
                  {r.name}
                  {r.me ? ` (${words.you})` : ''}
                </Text>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 20, lineHeight: 24, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {points(r.rating)}
                </Text>
                <View style={{ marginTop: 6, width: '100%', height: p.height, alignItems: 'center', paddingTop: 6, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: first ? colors.watchTint : colors.surface2, borderWidth: r.me ? 1.5 : 0, borderBottomWidth: 0, borderColor: colors.primary }}>
                  <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 28, color: first ? colors.watch : colors.ink2 }}>
                    {p.place}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
      {rest.length > 0 && (
        <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line }}>
          {rest.map((r, i) => (
            <View key={r.rank} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line, backgroundColor: r.me ? colors.accentTint : 'transparent' }} accessible accessibilityLabel={`${r.rank}. ${r.name}${r.me ? ` (${words.you})` : ''}, ${points(r.rating)}`}>
              <Text style={{ width: 26, textAlign: 'right', fontFamily: fonts.bold, fontSize: 15, color: colors.ink2, fontVariant: ['tabular-nums'] }}>{r.rank}</Text>
              <Text variant="subhead" weight={r.me ? 'bold' : 'medium'} numberOfLines={1} style={{ flex: 1, color: r.me ? colors.accent : colors.ink }}>
                {r.name}
                {r.me ? ` (${words.you})` : ''}
              </Text>
              <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'] }}>{points(r.rating)}</Text>
            </View>
          ))}
        </View>
      )}
      <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 10 }}>
        {words.foot}
      </Text>
    </View>
  );
}
