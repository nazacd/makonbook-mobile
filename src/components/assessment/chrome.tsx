import { Bookmark, ChevronUp, Strikethrough, Timer, X, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { formatRemainingTime } from '@/lib/timer';

import { GridLegend, QuestionGrid, type NavItem } from './QuestionGrid';

// What every test screen is framed with (MOBILE-DESIGN, "Test screens"): the
// top bar, the strip a question starts with, the bottom bar and the question
// list. A set from the server (assessment/Run), a mock test and the Level
// Check all take a question on the same paper; what differs is where the
// questions and the clock come from.

/** A round button of the top bar: leave, the calculator. */
export function BarIcon({ icon, label, onPress, selected = false }: { icon: LucideIcon; label: string; onPress: () => void; selected?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.accentTint : pressed ? colors.paper2 : 'transparent' })}>
      <Icon as={icon} size={22} color={selected ? colors.accent : colors.ink} />
    </Pressable>
  );
}

/** The top bar: the way out at the start, the clock in the middle, the tools at the end. */
export function TestTopBar({ left, center, right }: { left: ReactNode; center: ReactNode; right?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, backgroundColor: colors.bar, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <View style={{ flex: 1, flexDirection: 'row' }}>{left}</View>
      {center}
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}>{right}</View>
    </View>
  );
}

/**
 * A countdown whose time is kept elsewhere (a mock test's module, the Level
 * Check): the time left, red in the last five minutes. Pressing it hides it
 * (and shows it again), except once it is red.
 */
export function TestClock({ remainingMs }: { remainingMs: number }) {
  const colors = useColors();
  const [hidden, setHidden] = useState(false);
  const low = remainingMs <= 5 * 60 * 1000;
  const s = Math.ceil(Math.max(0, remainingMs) / 1000);
  const shown = !hidden || low;
  return (
    <Pressable onPress={() => setHidden((h) => !h)} hitSlop={8} accessibilityRole="timer" accessibilityLabel={shown ? `${Math.floor(s / 60)} minutes ${s % 60} seconds left` : 'Time hidden'} accessibilityHint={shown ? 'Hides the time' : 'Shows the time'} style={{ minWidth: 64, height: 36, alignItems: 'center', justifyContent: 'center' }}>
      {shown ? (
        <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, color: low ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
          {formatRemainingTime(remainingMs)}
        </Text>
      ) : (
        <Icon as={Timer} size={20} color={colors.ink2} />
      )}
    </Pressable>
  );
}

/**
 * The strip a question starts with: its number on ink, Mark for Review, and
 * at the end whatever the screen adds and the cross-out tool, which gives
 * every choice a button to strike it out.
 */
export function QuestionStrip({ n, total, marked, onMark, crossOut, onCrossOut, extra }: { n: number; total: number; marked: boolean; onMark?: () => void; /** Undefined: the question has no choices to cross out. */ crossOut?: boolean; onCrossOut?: () => void; extra?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, backgroundColor: colors.paper2, paddingRight: 4 }}>
      <View accessible accessibilityLabel={`Question ${n} of ${total}`} style={{ minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink }}>
        <Text variant="subhead" weight="bold" style={{ color: colors.paper, fontVariant: ['tabular-nums'] }}>
          {n}
        </Text>
      </View>
      {onMark ? (
        <Pressable onPress={onMark} accessibilityRole="button" accessibilityState={{ selected: marked }} accessibilityLabel={marked ? 'Marked for review' : 'Mark for review'} style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 }}>
          <Icon as={Bookmark} size={18} color={marked ? colors.fillWatch : colors.ink2} fill={marked ? colors.fillWatch : 'none'} />
          <Text variant="subhead" weight="semiBold" style={{ color: marked ? colors.ink : colors.ink2 }}>
            {marked ? 'Marked for Review' : 'Mark for Review'}
          </Text>
        </Pressable>
      ) : (
        <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2, paddingHorizontal: 8, fontVariant: ['tabular-nums'] }}>
          of {total}
        </Text>
      )}
      <View style={{ flex: 1 }} />
      {extra}
      {crossOut !== undefined && onCrossOut && (
        <Pressable onPress={onCrossOut} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: crossOut }} accessibilityLabel="Cross out answer choices" style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: crossOut ? colors.ink : 'transparent' }}>
          <Icon as={Strikethrough} size={17} color={crossOut ? colors.paper : colors.ink2} strokeWidth={2.2} />
        </Pressable>
      )}
    </View>
  );
}

/** A button of the bottom bar: a pill, outlined or in the test screens' blue. */
export function BarButton({ label, onPress, primary = false, disabled = false }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        height: 44,
        minWidth: 84,
        paddingHorizontal: 20,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? colors.engine : pressed ? colors.paper2 : 'transparent',
        borderWidth: primary ? 0 : 1,
        borderColor: colors.lineStrong,
        opacity: disabled ? 0.4 : pressed && primary ? 0.85 : 1,
      })}>
      <Text variant="callout" weight="bold" style={{ color: primary ? colors.onEngine : colors.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The bottom bar: a thin line along its top says how much is answered; then
 * Back, the question list ("3 of 12") and the next step. Without `answered`
 * (a finished test being read again) there is no line.
 */
export function TestBottomBar({ index, total, answered, onBack, onList, next, disabled = false }: { /** The question on screen, from 0. */ index: number; total: number; answered?: number; onBack: () => void; onList?: () => void; next: ReactNode; /** Paused: nothing but the next step's own state answers. */ disabled?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.bar, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: insets.bottom }}>
      {answered !== undefined && (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Answered" accessibilityValue={{ min: 0, max: total, now: answered }} style={{ height: 3, backgroundColor: colors.track }}>
          <View style={{ height: 3, width: `${total ? (100 * answered) / total : 0}%`, backgroundColor: colors.engine }} />
        </View>
      )}
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <BarButton label="Back" onPress={onBack} disabled={index === 0 || disabled} />
        </View>
        <Pressable
          onPress={onList}
          disabled={disabled || !onList}
          accessibilityRole={onList ? 'button' : 'text'}
          accessibilityLabel={`Question ${index + 1} of ${total}${onList ? '. All questions' : ''}`}
          style={({ pressed }) => ({ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 10, backgroundColor: onList ? colors.ink : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
          <Text variant="subhead" weight="semiBold" style={{ color: onList ? colors.paper : colors.ink2, fontVariant: ['tabular-nums'] }}>
            {index + 1} of {total}
          </Text>
          {onList && <Icon as={ChevronUp} size={16} color={colors.paper} strokeWidth={2} />}
        </Pressable>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>{next}</View>
      </View>
    </View>
  );
}

/** The question list: a sheet over the test, every question as a cell, and at its foot the way to hand in. */
export function QuestionListSheet({ visible, title, subtitle, items, current, onGo, onClose, checked = false, footer }: { visible: boolean; title: string; subtitle: string; items: NavItem[]; /** The question on screen, from 1. */ current: number; onGo: (n: number) => void; onClose: () => void; /** Cells say right or wrong (answers are checked one by one). */ checked?: boolean; footer?: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ maxHeight: '75%', backgroundColor: colors.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingBottom: insets.bottom + 16 }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="title3" accessibilityRole="header" numberOfLines={1} style={{ color: colors.ink }}>
              {title}
            </Text>
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {subtitle}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon as={X} size={22} color={colors.ink2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 14, gap: 16 }}>
          <QuestionGrid items={items} current={current} onGo={onGo} />
          <GridLegend checked={checked} />
        </ScrollView>
        {footer && <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>{footer}</View>}
      </View>
    </Modal>
  );
}
