import { router } from 'expo-router';
import { ArrowRight, Bell, BellRing, CalendarClock, CalendarX, Clock, Crown, DoorOpen, LogOut, MessageSquareText, Moon, Plus, ShieldCheck, Smartphone, Sun, User, UserPlus, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { ShieldMark } from '@/components/brand/Logo';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { SectionHeading } from '@/components/home/launch';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { PushOffer } from '@/components/push/PushOffer';
import { LangSwitch } from '@/components/parent/LangSwitch';
import { ProgressBar } from '@/components/Progress';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useTabTopPadding } from '@/components/shell/AppTabs';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import type { Group, GroupAttendance } from '@/lib/api/types';
import { useAppearance } from '@/lib/appearance';
import { openPage } from '@/lib/browser';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { normalCase, parseClassName, roomNumber } from '@/lib/groups';
import { useChildAttendance, useChildNotifications, useChildReports, useChildView } from '@/lib/parent/hooks';
import { dayIn, describeParentError, weekdaysIn, type Lang, type Strings } from '@/lib/parent/i18n';
import { useUnseenAnswers } from '@/lib/parent/seen';
import { useParent, type SavedChild } from '@/lib/parent/session';
import { nextClass, type Occurrence } from '@/lib/schedule';
import { useAppConfig, usePrivacyUrl } from '@/lib/api/accounts';

// A parent's home: the child, their next class, their classes as cards (who
// teaches, when, where, and attendance as a figure that opens every lesson),
// then a way to write to the office and the settings as a list. Every word
// from the parent strings.
export default function ParentHome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Like a tab's root: on iOS the scroll view takes the status bar's inset itself (AGENTS.md, gotcha 13).
  const padTop = useTabTopPadding(8);
  const { t, lang, kids, selected: kid, select, removeChild } = useParent();
  const view = useChildView(kid);
  const attendance = useChildAttendance(kid);
  const reports = useChildReports(kid);
  const unseen = useUnseenAnswers(kid, reports.data?.reports);
  // An older server knows neither the list nor the settings: no bell, no row, no request.
  const serverPushes = useAppConfig().data?.push === true;
  const unreadCount = useChildNotifications(serverPushes ? kid : undefined).data?.unread ?? 0;
  const now = useNow();
  const [pulling, setPulling] = useState(false);
  const appearance = useAppearance();
  const privacy = usePrivacyUrl();

  if (!kid) return null; // the guard leaves this screen once no child is left

  const child = view.data?.child ?? kid;
  const name = normalCase(`${child.first_name} ${child.last_name}`);
  const groups = view.data?.groups ?? [];
  const next = nextClass(groups, now);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        className="flex-1 bg-brand"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: padTop, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              Promise.all([view.refetch(), attendance.refetch(), reports.refetch()]).finally(() => setPulling(false));
            }}
            tintColor={colors.ink2}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }>
        <View className="flex-row items-center justify-between" style={{ minHeight: 44 }}>
          <View className="flex-row items-center gap-2" accessible accessibilityRole="header" accessibilityLabel={`SATMAKON, ${t.parentMode}`}>
            <ShieldMark size={28} />
            <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 18, letterSpacing: -0.5, color: colors.accent }}>
              SATMAKON
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {serverPushes && (
            <Pressable
              onPress={() => router.push({ pathname: '/parent/notifications', params: { child: String(kid.client_id) } })}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={unreadCount ? `${t.notifications}, ${unreadCount}` : t.notifications}
              style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
              <Icon as={Bell} size={22} color={colors.ink2} />
              {unreadCount > 0 && (
                <View style={{ position: 'absolute', top: 5, right: 4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.bg }}>
                  <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 10, lineHeight: 13, color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </Pressable>
            )}
            <LangSwitch />
          </View>
        </View>
        <PushOffer words={{ title: t.pushOfferTitle, body: t.pushOfferBody, allow: t.pushAllow, notNow: t.pushNotNow }} />

        {kids.length > 1 ? (
          <View style={{ gap: 12, marginTop: 6 }}>
            <Children kids={kids} selected={kid} onSelect={select} addLabel={t.addChild} />
            <Text variant="title" style={{ color: colors.ink }} accessibilityRole="header">
              {name}
            </Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-3.5" style={{ marginTop: 6 }}>
            <Avatar kind="student" firstName={child.first_name} lastName={child.last_name} id={child.client_id} size={60} />
            <View style={{ flex: 1 }}>
              <Text variant="micro" style={{ color: colors.ink3 }}>
                {t.parentMode}
              </Text>
              <Text variant="title" style={{ color: colors.ink }} accessibilityRole="header">
                {name}
              </Text>
            </View>
          </View>
        )}

        {next && <NextCard next={next} now={now} t={t} lang={lang} />}

        {view.isPending ? (
          <View className="gap-3">
            <Skeleton height={150} radius={20} />
            <Skeleton height={150} radius={20} />
          </View>
        ) : view.isError && !view.data ? (
          <ErrorState title={t.loadFailed} message={describeParentError(t, view.error)} onRetry={() => view.refetch()} retrying={view.isFetching} retryLabel={t.tryAgain} />
        ) : groups.length === 0 ? (
          <EmptyState icon={CalendarX} title={t.noClasses} message={t.noClassesBody} />
        ) : (
          <>
            <SectionHeading>{t.classes}</SectionHeading>
            {groups.map((group) => (
              <ClassCard
                key={`${kid.client_id}-${group.id}`}
                group={group}
                t={t}
                lang={lang}
                attendance={attendance.data?.groups.find((g) => g.group_id === group.id)}
                onAttendance={() => router.push({ pathname: '/parent/attendance/[groupId]', params: { groupId: String(group.id), child: String(kid.client_id) } })}
              />
            ))}
          </>
        )}

        <Section title={t.settings} style={{ marginTop: 10 }}>
          <ListRow icon={Crown} label={t.ratingRow} onPress={() => router.push({ pathname: '/parent/rating', params: { child: String(kid.client_id) } })} />
          <ListRow
            icon={MessageSquareText}
            label={t.report}
            separator
            onPress={() => router.push({ pathname: '/parent/report', params: { child: String(kid.client_id) } })}
            accessory={unseen.length > 0 ? <Chip label={t.answer} tone="primary" /> : undefined}
          />
          {serverPushes && <ListRow icon={BellRing} label={t.notificationSettings} separator onPress={() => router.push({ pathname: '/parent/notification-settings', params: { child: String(kid.client_id) } })} />}
          <ListRow icon={UserPlus} label={t.addChild} separator onPress={() => router.push('/parent/add')} />
          {/* The same setting as the student's Me: saved on the phone, for everyone using it. */}
          <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
            <SegmentedControl
              accessibilityLabel={t.theme}
              value={appearance.mode}
              onChange={appearance.setMode}
              options={[
                { value: 'system', label: t.themeSystem, icon: Smartphone },
                { value: 'light', label: t.themeLight, icon: Sun },
                { value: 'dark', label: t.themeDark, icon: Moon },
              ]}
            />
          </View>
          <ListRow icon={ShieldCheck} label={t.privacy} separator onPress={() => void openPage(privacy)} />
          <ListRow
            icon={LogOut}
            label={kids.length > 1 ? `${t.remove}: ${normalCase(kid.first_name)}` : t.remove}
            separator
            destructive
            onPress={() =>
              confirm({
                title: t.removeTitle(normalCase(`${kid.first_name} ${kid.last_name}`)),
                message: t.removeBody,
                confirm: t.removeConfirm,
                cancel: t.cancel,
                destructive: true,
                onConfirm: () => void removeChild(kid.client_id),
              })
            }
          />
        </Section>
      </ScrollView>
      {/* This screen has no navigation bar: without this, what scrolls up shows through the status bar's clock and icons (as under the tabs). */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: colors.bg }} />
    </View>
  );
}

/** The child's next class (or the one going on): the time large, the day beside it, then what and where. */
function NextCard({ next, now, t, lang }: { next: Occurrence; now: number; t: Strings; lang: Lang }) {
  const colors = useColors();
  const name = parseClassName(next.group.name, next.group.discipline);
  const happening = next.start <= now;
  const what = [name.title, name.teacher].filter(Boolean).join(' · ');
  const where = [next.slot.classroom && t.room(roomNumber(next.slot.classroom)), `${next.slot.begin_time}–${next.slot.end_time}`].filter(Boolean).join(' · ');
  const when = happening ? t.until(next.slot.end_time) : dayIn(t, lang, next.start, now);
  const [before = '', after = ''] = t.until(next.slot.end_time).split(next.slot.end_time);
  return (
    <Card tint="orange" accessibilityLabel={`${happening ? t.nowInClass : t.nextClass}: ${when}${happening ? '' : `, ${next.slot.begin_time}`}. ${what}. ${where}`}>
      <CardLabel icon={CalendarClock} label={happening ? t.nowInClass : t.nextClass} hue="orange" />
      {/* "20:00 gacha" in Uzbek, "до 20:00" in Russian: the words keep their side of the time. */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10, marginTop: 10 }}>
        {happening && before.trim() !== '' && (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {before.trim()}
          </Text>
        )}
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8, color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {happening ? next.slot.end_time : next.slot.begin_time}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {happening ? after.trim() : when}
        </Text>
      </View>
      <Text variant="headline" numberOfLines={1} style={{ color: colors.ink, marginTop: 8 }}>
        {what}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {where}
      </Text>
    </Card>
  );
}

/** One of the child's groups: its name in its subject's colour, who, when and where, and attendance, which opens every lesson. */
function ClassCard({ group, attendance, onAttendance, t, lang }: { group: Group; attendance?: GroupAttendance; onAttendance: () => void; t: Strings; lang: Lang }) {
  const colors = useColors();
  const name = parseClassName(group.name, group.discipline);
  const hue = name.subject === 'Math' ? 'math' : name.subject === 'English' ? 'english' : 'orange';
  const teacher = name.teacher ?? (group.schedule[0]?.teachers[0] ? normalCase(group.schedule[0].teachers[0]) : null);
  // One line per distinct time; rooms listed once.
  const times = [...new Map(group.schedule.map((s) => [`${s.begin_time}|${s.weekdays.join()}`, s])).values()];
  const rooms = [...new Set(group.schedule.map((s) => s.classroom).filter(Boolean).map(roomNumber))];
  const s = attendance?.summary;
  const rate = s && s.lessons > 0 ? (s.present + s.late) / s.lessons : null;
  return (
    <Card tint={hue} padding={0}>
      <View style={{ padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="title2" accessibilityRole="header" style={{ color: colors.ink, flexShrink: 1 }}>
            {name.title}
          </Text>
          {name.isPrivate && <Chip label="1:1" />}
        </View>
        <View style={{ gap: 6 }}>
          {teacher && <Line icon={User} text={teacher} />}
          {times.map((slot, i) => (
            <Line key={i} icon={Clock} text={`${slot.begin_time}–${slot.end_time} · ${weekdaysIn(lang, slot.weekdays)}`} />
          ))}
          {rooms.length > 0 && <Line icon={DoorOpen} text={t.room(rooms.join(', '))} />}
        </View>
      </View>
      <Tappable
        onPress={onAttendance}
        surfaceStyle={{ paddingHorizontal: 18, paddingVertical: 14, gap: 8, borderTopWidth: 1, borderTopColor: colors.line }}
        accessibilityRole="button"
        accessibilityLabel={rate != null ? `${t.attendance} ${Math.round(rate * 100)}%. ${t.attendedOf(s!.present + s!.late, s!.lessons)}` : `${t.attendance}: ${t.noLessonsRecorded}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
            {t.attendance}
          </Text>
          {rate != null && (
            <Text variant="headline" weight="extraBold" style={{ color: rate >= 0.9 ? colors.good : rate >= 0.7 ? colors.watch : colors.bad, fontVariant: ['tabular-nums'] }}>
              {Math.round(rate * 100)}%
            </Text>
          )}
          <Icon as={ArrowRight} size={16} color={colors.ink3} />
        </View>
        {rate != null && <ProgressBar value={rate} fill={rate >= 0.9 ? 'fillGood' : rate >= 0.7 ? 'fillWatch' : 'fillBad'} />}
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {rate != null ? t.attendedOf(s!.present + s!.late, s!.lessons) : t.noLessonsRecorded}
        </Text>
      </Tappable>
    </Card>
  );
}

function Line({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessible accessibilityLabel={text}>
      <Icon as={icon} size={16} color={colors.ink3} />
      <Text variant="subhead" style={{ flex: 1, color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}

// More than one child: their avatars, the one shown ringed, and a "+" to add another.
function Children({ kids, selected, onSelect, addLabel }: { kids: SavedChild[]; selected: SavedChild; onSelect: (id: number) => void; addLabel: string }) {
  const colors = useColors();
  return (
    <View className="flex-row flex-wrap" style={{ gap: 14 }} accessibilityRole="tablist">
      {kids.map((k) => {
        const on = k.client_id === selected.client_id;
        return (
          <Pressable
            key={k.client_id}
            onPress={() => {
              if (on) return;
              haptics.selection();
              onSelect(k.client_id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={normalCase(`${k.first_name} ${k.last_name}`)}
            style={({ pressed }) => ({ width: 64, alignItems: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ borderRadius: 30, padding: 3, borderWidth: 2, borderColor: on ? colors.accent : 'transparent', opacity: on ? 1 : 0.6 }}>
              <Avatar kind="student" firstName={k.first_name} lastName={k.last_name} id={k.client_id} size={48} />
            </View>
            <Text variant="footnote" weight={on ? 'semiBold' : undefined} numberOfLines={1} style={{ color: on ? colors.ink : colors.ink3 }}>
              {normalCase(k.first_name)}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => router.push('/parent/add')}
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        style={({ pressed }) => ({ width: 64, alignItems: 'center', paddingTop: 5, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={Plus} size={20} color={colors.ink3} />
        </View>
      </Pressable>
    </View>
  );
}
