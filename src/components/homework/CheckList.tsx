import { Check, ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { apiUrl } from '@/lib/api/client';
import { isAbsent, type HomeworkCard, type Marks } from '@/lib/homework/marks';

import { glanceOf, nameOf } from './words';

// Everyone in a check with their marks: not done first (it is their parents
// who are told), then those not marked, the absent (who need no mark), then
// done. While the check is open a tap changes a mark; afterwards it is only read.

type Mark = boolean | undefined;

export function CheckList({ cards, marks, onMark, onReturn }: { cards: HomeworkCard[]; marks: Marks; /** Absent: read only. */ onMark?: (client: number, done: boolean) => void; /** Takes back the last mark. */ onReturn?: (client: number) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const groups: { title: string; of: Mark; absent?: boolean }[] = [
    { title: 'Not done', of: false },
    { title: 'Not marked', of: undefined, absent: false },
    { title: 'Absent', of: undefined, absent: true },
    { title: 'Done', of: true },
  ];
  const card = cards.find((c) => c.client_id === editing);
  return (
    <>
      {groups.map(({ title, of, absent }) => {
        const list = cards.filter((c) => marks.of.get(c.client_id) === of && (absent == null || isAbsent(c) === absent));
        if (list.length === 0) return null;
        return <Group key={title} title={title} count={list.length} cards={list} mark={of} onOpen={onMark ? setEditing : undefined} />;
      })}
      {card && onMark && (
        <ChangeSheet
          card={card}
          mark={marks.of.get(card.client_id)}
          onMark={(done) => {
            onMark(card.client_id, done);
            setEditing(null);
          }}
          onReturn={
            onReturn && marks.last === card.client_id
              ? () => {
                  onReturn(card.client_id);
                  setEditing(null);
                }
              : undefined
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function Group({ title, count, cards, mark, onOpen }: { title: string; count: number; cards: HomeworkCard[]; mark: Mark; onOpen?: (client: number) => void }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        {title} <Text variant="headline" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>{count}</Text>
      </Text>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
        {cards.map((c, i) => {
          const name = nameOf(c);
          const away = isAbsent(c);
          const word = mark == null ? (away ? 'Absent' : 'Not marked') : mark ? 'Done' : 'Not done';
          const under = !away ? glanceOf(c).title : mark == null ? 'No mark needed' : 'Absent today';
          const body = (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <Avatar kind="teacher" firstName={c.first_name} lastName={c.last_name} id={c.client_id} photoUrl={apiUrl(c.photo_url)} size={40} />
              <View style={{ flex: 1 }}>
                <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: colors.ink }}>
                  {name}
                </Text>
                <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink3 }}>
                  {under}
                </Text>
              </View>
              <View>
                <Chip label={word} icon={mark == null ? undefined : mark ? Check : X} tone={mark == null ? 'neutral' : mark ? 'good' : 'bad'} />
              </View>
              {onOpen && <Icon as={ChevronRight} size={16} color={colors.ink3} />}
            </View>
          );
          return onOpen ? (
            <Tappable key={c.client_id} onPress={() => onOpen(c.client_id)} accessibilityRole="button" accessibilityLabel={`${name}, ${word}${away ? `, ${under}` : ''}. Changes the mark`}>
              {body}
            </Tappable>
          ) : (
            <View key={c.client_id} accessible accessibilityLabel={`${name}, ${word}${away ? `, ${under}` : ''}`}>
              {body}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** One student's mark, to make or change: rises over the list. */
function ChangeSheet({ card, mark, onMark, onReturn, onClose }: { card: HomeworkCard; mark: Mark; onMark: (done: boolean) => void; onReturn?: () => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const g = glanceOf(card);
  return (
    <ModalSheet onClose={onClose} paddingBottom={insets.bottom + 16}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar kind="teacher" firstName={card.first_name} lastName={card.last_name} id={card.client_id} photoUrl={apiUrl(card.photo_url)} size={52} />
          <View style={{ flex: 1 }}>
            <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
              {nameOf(card)}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {[...(isAbsent(card) ? ['Absent today, so no mark is needed'] : []), g.title, ...g.lines.map((l) => `${l.lesson}: ${l.text}`)].join('. ')}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[false, true].map((done) => {
            const on = mark === done;
            const edge = done ? colors.good : colors.bad;
            return (
              <Tappable
                key={String(done)}
                onPress={() => (on ? onClose() : onMark(done))}
                radius={18}
                style={{ flex: 1 }}
                surfaceStyle={{ minHeight: 72, borderRadius: 18, borderWidth: 2, borderColor: on ? edge : colors.line, backgroundColor: on ? (done ? colors.goodTint : colors.badTint) : colors.surface, alignItems: 'center', justifyContent: 'center', gap: 2 }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={done ? 'Done' : 'Not done'}>
                <Icon as={done ? Check : X} size={24} color={edge} strokeWidth={3} />
                <Text variant="headline" style={{ color: edge }}>
                  {done ? 'Done' : 'Not done'}
                </Text>
              </Tappable>
            );
          })}
        </View>
        {onReturn && <Button label="Take the mark back" variant="secondary" onPress={onReturn} />}
        <Button label="Cancel" variant="plain" onPress={onClose} />
      </View>
    </ModalSheet>
  );
}
