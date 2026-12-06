import { router } from 'expo-router';
import { ChevronDown, ChevronUp, CircleMinus, CirclePlus, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SectionTile } from '@/components/shell/SectionTile';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useMe } from '@/lib/api/queries';
import { DEFAULT_LAYOUT, isDefault, useHomeLayout, WIDGETS, type Layout, type WidgetKey } from '@/lib/home/layout';

// "Dashboard layout" (after the reference app's): what Home shows, in two
// lists. On the dashboard: move a card up or down, or take it off. Not shown:
// put it back. Every change shows on Home at once and is kept on this phone.
export default function HomeLayoutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useMe().data;
  const { layout, save } = useHomeLayout(me?.id ?? 0);
  const inGroup = (me?.groups.length ?? 0) > 0;
  const inClass = inGroup && me?.status !== 'registered';
  // A card this account can never have (no group, no teachers' work) isn't offered.
  const applies = (k: WidgetKey) => (WIDGETS[k].only === 'group' ? inGroup : WIDGETS[k].only === 'class' ? inClass : true);
  const hidden = new Set(layout.hidden);
  const on = layout.order.filter((k) => !hidden.has(k) && applies(k));
  const off = layout.order.filter((k) => hidden.has(k) && applies(k));

  const change = (next: Layout) => {
    haptics.selection();
    save(next);
  };
  /** Swaps a card with the one shown before or after it (cards not shown keep their places). */
  const move = (key: WidgetKey, by: -1 | 1) => {
    const other = on[on.indexOf(key) + by];
    if (!other) return;
    const order = [...layout.order];
    const a = order.indexOf(key);
    const b = order.indexOf(other);
    [order[a], order[b]] = [order[b]!, order[a]!];
    change({ ...layout, order });
  };
  const hide = (key: WidgetKey) => change({ ...layout, hidden: [...layout.hidden, key] });
  // Put back at the end of what is shown, where the eye expects a new card.
  const show = (key: WidgetKey) => change({ order: [...layout.order.filter((k) => k !== key), key], hidden: layout.hidden.filter((k) => k !== key) });

  return (
    <View style={{ flex: 1 }}>
      <SheetHeader title="Dashboard layout" onClose={() => router.back()} />
      <SheetScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 8 }}>
        <Text variant="subhead" style={{ color: colors.ink2, marginBottom: 6 }}>
          Choose what Home shows and in what order. Your name, Mako’s line and the bell always stay at the top.
        </Text>

        <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3, marginTop: 6 }}>
          On your dashboard
        </Text>
        {on.map((k, i) => (
          <Row key={k} widget={k}>
            <RowButton icon={ChevronUp} label={`Move ${WIDGETS[k].label} up`} onPress={() => move(k, -1)} disabled={i === 0} />
            <RowButton icon={ChevronDown} label={`Move ${WIDGETS[k].label} down`} onPress={() => move(k, 1)} disabled={i === on.length - 1} />
            <RowButton icon={CircleMinus} label={`Take ${WIDGETS[k].label} off Home`} onPress={() => hide(k)} tone="bad" />
          </Row>
        ))}
        {on.length === 0 && (
          <Text variant="subhead" style={{ color: colors.ink2, paddingVertical: 12 }}>
            Nothing but the top. Put a card back from the list below.
          </Text>
        )}

        {off.length > 0 && (
          <>
            <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3, marginTop: 16 }}>
              Not shown
            </Text>
            {off.map((k) => (
              <Row key={k} widget={k} quiet>
                <RowButton icon={CirclePlus} label={`Show ${WIDGETS[k].label} on Home`} onPress={() => show(k)} tone="good" />
              </Row>
            ))}
          </>
        )}

        {!isDefault(layout) && <Button label="Back to the usual layout" variant="plain" onPress={() => change(DEFAULT_LAYOUT)} style={{ marginTop: 10 }} />}
      </SheetScroll>
    </View>
  );
}

/** A card of Home by name: its mark, what it is, and its controls at the end. */
function Row({ widget, quiet = false, children }: { widget: WidgetKey; quiet?: boolean; children: React.ReactNode }) {
  const colors = useColors();
  const w = WIDGETS[widget];
  return (
    <View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, paddingLeft: 12, paddingRight: 4, paddingVertical: 8 }}>
      <View style={{ opacity: quiet ? 0.6 : 1 }}>
        <SectionTile icon={w.icon} hue={w.hue} size={36} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="headline" numberOfLines={1} style={{ color: quiet ? colors.ink2 : colors.ink }}>
          {w.label}
        </Text>
        <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink3 }}>
          {w.line}
        </Text>
      </View>
      <View style={{ flexDirection: 'row' }}>{children}</View>
    </View>
  );
}

function RowButton({ icon, label, onPress, disabled = false, tone }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean; tone?: 'good' | 'bad' }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => ({ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, opacity: disabled ? 0.25 : 1, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={22} color={tone === 'good' ? colors.good : tone === 'bad' ? colors.bad : colors.ink2} />
    </Pressable>
  );
}
