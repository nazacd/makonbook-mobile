import { router } from 'expo-router';
import { Armchair, AtSign, BellRing, Bot, CalendarDays, Camera, KeyRound, LogOut, Mail, Medal, Moon, Palette, Phone, Share2, ShieldAlert, ShieldCheck, SlidersHorizontal, Smartphone, Sun, Target, Trash2, UserRound, Users, Volume2, VolumeX } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { AiPermissionSheet } from '@/components/consent/AiPermission';
import { answerWord } from '@/components/consent/words';
import { ListRow } from '@/components/ListRow';
import { WhatParentsSee } from '@/components/parent/TeacherCard';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { canDeleteAccount, formatUzPhone, useAppConfig, usePrivacyUrl } from '@/lib/api/accounts';
import { apiUrl } from '@/lib/api/client';
import { aiAnswer } from '@/lib/api/consent';
import { useGamification } from '@/lib/api/gamification';
import { useGoals } from '@/lib/api/learning';
import { appVersion, supportOnly, useMe, useParentCode } from '@/lib/api/queries';
import type { Profile } from '@/lib/api/types';
import { useDecksToCheck } from '@/lib/api/vocabSocial';
import { useAppearance } from '@/lib/appearance';
import { useAuth } from '@/lib/auth/session';
import { openPage } from '@/lib/browser';
import { useNow } from '@/lib/clock';
import { normalCase, parseClassName } from '@/lib/groups';
import { formatDate, schoolDate } from '@/lib/schedule';
import { canPlaySounds, chime, useSounds } from '@/lib/sounds';

// The message the share sheet sends: the code, and where parents enter it, in
// both languages parents' screens use.
function shareMessage(code: string): string {
  return [
    `SATMAKON ota-ona kodi: ${code}`,
    'SATMAKON ilovasini oching va birinchi ekranda «Ota-onalar uchun» tugmasini bosing.',
    '',
    `Родительский код SATMAKON: ${code}`,
    'Откройте приложение SATMAKON и нажмите «Ota-onalar uchun» на первом экране.',
  ].join('\n');
}

// "+998 90 123 45 67" for Uzbek numbers; others (from Telegram) as they are.
const formatPhone = (phone: string) => (phone.startsWith('+998') ? `+998 ${formatUzPhone(phone)}` : phone);

// Me (teachers: More): who you are, with your picture; the parent code
// (students); your SAT goal; then settings as lists, in each platform's own
// style: you, your study, your groups, appearance, and the way out.
export default function ProfileTab() {
  // Nothing without the profile: it is gone for an instant while this is still mounted (signing out, a hot reload).
  const profile = useMe().data;
  if (!profile) return null;
  return <ProfileScreen profile={profile} />;
}

function ProfileScreen({ profile }: { profile: Profile }) {
  const colors = useColors();
  const serverPushes = useAppConfig().data?.push === true;
  const { signOut } = useAuth();
  const appearance = useAppearance();
  const student = profile.kind === 'student';
  const privacy = usePrivacyUrl();
  const ai = aiAnswer(profile);
  const [asking, setAsking] = useState(false);
  const parentCode = useParentCode(student);
  const goals = useGoals(student);
  const game = useGamification(student);
  const toCheck = useDecksToCheck(!student);
  const now = useNow();
  const name = normalCase(`${profile.first_name} ${profile.last_name}`);
  const g = goals.data;
  const daysLeft = g?.exam_date ? Math.round((Date.parse(`${g.exam_date}T00:00:00Z`) - Date.parse(`${schoolDate(now)}T00:00:00Z`)) / 86_400_000) : null;
  // An account made with Google or Telegram may have no password yet.
  const firstPassword = profile.has_password === false && !profile.must_change_password;
  const waiting = toCheck.data?.filter((d) => !d.hidden).length ?? 0;
  const padBottom = useTabBottomPadding(110);
  const padTop = useTabTopPadding(20);
  const edit = () => router.push('/edit-profile');

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      // Bottom room for the Home button, which stands above the bar, and the Scan button.
      contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 16, gap: 22 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Pressable onPress={edit} accessibilityRole="button" accessibilityLabel={profile.photo_url ? 'Your photo. Edit your profile' : 'Edit your profile'} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <Avatar kind={profile.kind} firstName={profile.first_name} lastName={profile.last_name} id={profile.id} size={104} photoUrl={apiUrl(profile.photo_url)} />
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 3, borderColor: colors.bg }}>
            <Icon as={Camera} size={15} color={colors.onPrimary} strokeWidth={2} />
          </View>
        </Pressable>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text variant="title" accessibilityRole="header" style={{ color: colors.ink, textAlign: 'center' }}>
            {name}
          </Text>
          {profile.username && (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              @{profile.username}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {profile.status === 'registered' ? <Chip label="Free account" /> : <Chip label={`SATMAKON ${student ? 'student' : 'teacher'}`} tone="primary" />}
          {student && game.data && <Chip label={`Level ${game.data.level} · ${game.data.level_title}`} tone="watch" icon={Medal} />}
        </View>
      </View>

      {student && <ParentCode code={parentCode.data?.code ?? null} failed={parentCode.isError} />}

      {student && (
        <Section title="Your SAT">
          <ListRow icon={Target} label="Target score" value={g?.target_total ? String(g.target_total) : goals.isPending ? '' : 'Not set'} onPress={() => router.push('/goals')} />
          <ListRow icon={CalendarDays} label="Test day" value={g?.exam_date ? `${formatDate(g.exam_date)}${daysLeft != null && daysLeft >= 0 ? ` · ${daysLeft === 0 ? 'today' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}` : ''}` : goals.isPending ? '' : 'Not set'} separator onPress={() => router.push('/goals')} />
        </Section>
      )}

      <Section title="You">
        <ListRow icon={UserRound} label="Name and photo" onPress={edit} />
        <ListRow icon={AtSign} label="Username" value={profile.username ? `@${profile.username}` : 'Not set'} separator onPress={() => router.push('/username')} />
        <ListRow icon={KeyRound} label={firstPassword ? 'Set a password' : 'Change password'} separator onPress={() => router.push('/password')} />
        {profile.phone ? <ListRow icon={Phone} label="Phone" value={formatPhone(profile.phone)} separator /> : null}
        {profile.email ? <ListRow icon={Mail} label="Email" value={profile.email} separator /> : null}
      </Section>

      {!student && <WhatParentsSee me={profile} />}

      {student ? (
        <Section title="Your study">
          <ListRow icon={Medal} label="Your progress" onPress={() => router.push('/progress')} />
          <ListRow icon={Armchair} label="Mako’s room" separator onPress={() => router.push('/room')} />
          <ListRow icon={SlidersHorizontal} label="Dashboard layout" subtitle="What Home shows, and in what order" separator onPress={() => router.push('/home-layout')} />
        </Section>
      ) : (
        <Section title="Words">
          <ListRow icon={ShieldAlert} label="Decks to check" value={waiting ? String(waiting) : 'None'} onPress={() => router.push({ pathname: '/vocab/decks', params: { tab: 'moderation' } })} />
        </Section>
      )}

      {!supportOnly(profile) && (
        <Section title={student ? 'Your groups' : 'Your classes'} footer={profile.groups.length === 0 ? (student ? 'You’re not in a SATMAKON group yet. When the office adds you to one, it shows up here.' : 'No groups on your schedule yet.') : undefined}>
          {profile.groups.length === 0 ? (
            <ListRow icon={Users} label="No groups" />
          ) : (
            profile.groups.map((group, i) => {
              const title = parseClassName(group.name, group.discipline).title;
              return <ListRow key={group.id} icon={Users} label={title} subtitle={normalCase(group.office)} separator={i > 0} onPress={() => (student ? router.push('/classes') : router.push({ pathname: '/group/[id]', params: { id: String(group.id) } }))} />;
            })
          )}
        </Section>
      )}

      <Section title="Appearance">
        <View style={{ padding: 12 }}>
          <SegmentedControl
            accessibilityLabel="Appearance"
            value={appearance.mode}
            onChange={appearance.setMode}
            options={[
              { value: 'system', label: 'System', icon: Smartphone },
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
            ]}
          />
        </View>
        {/* Only where the server sends pushes: an older one has nothing to set. */}
        {serverPushes && <ListRow icon={BellRing} label="Notifications" subtitle="What you’re told about when the app is closed." separator onPress={() => router.push('/notification-settings')} />}
        {canPlaySounds() && <SoundsRow />}
        {__DEV__ && <ListRow icon={Palette} label="Design kit" separator onPress={() => router.push('/kit')} />}
      </Section>

      <View style={{ gap: 10 }}>
        <Section>
          {ai !== undefined && <ListRow icon={Bot} label="My text and AI" value={answerWord(ai)} onPress={() => setAsking(true)} />}
          <ListRow icon={ShieldCheck} label="Privacy policy" separator={ai !== undefined} onPress={() => void openPage(privacy)} />
          <ListRow icon={LogOut} label="Sign out" destructive separator onPress={signOut} />
          {/* An account made here can be deleted here; the school's own are the office's. */}
          {canDeleteAccount(profile) && <ListRow icon={Trash2} label="Delete account" destructive separator onPress={() => router.push('/delete-account')} />}
        </Section>
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, textAlign: 'center' }}>
          SATMAKON {appVersion}
        </Text>
      </View>
      {asking && <AiPermissionSheet onAnswer={() => setAsking(false)} onClose={() => setAsking(false)} />}
    </ScrollView>
  );
}

// The achievement chime, on or off for this phone (the web's Sounds). Turning
// it on plays it once, so the person hears what they chose.
function SoundsRow() {
  const [on, setOn] = useSounds();
  const set = (next: boolean) => {
    setOn(next);
    if (next) setTimeout(() => chime('achievement'), 50);
  };
  return <ListRow icon={on ? Volume2 : VolumeX} label="Sounds" subtitle="A short chime when an achievement unlocks or a quest is done." separator checked={on} onPress={() => set(!on)} accessory={<Toggle value={on} onChange={set} />} />;
}

// The five digits parents enter on their own phone, large, and a button that
// opens the phone's share sheet with the code in both of their languages.
function ParentCode({ code, failed }: { code: string | null; failed: boolean }) {
  const colors = useColors();
  return (
    <Card tint="violet">
      <CardLabel icon={Users} label="Parent code" hue="violet" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
        <Text
          selectable
          maxFontSizeMultiplier={1.2}
          accessibilityLabel={code ? `Parent code ${code.split('').join(' ')}` : 'Parent code'}
          style={{ flex: 1, fontFamily: fonts.extraBold, fontSize: 38, lineHeight: 46, letterSpacing: 8, color: code ? colors.ink : colors.ink3, fontVariant: ['tabular-nums'] }}>
          {code ?? (failed ? '—' : '·····')}
        </Text>
        <Pressable
          onPress={() => code && Share.share({ message: shareMessage(code) }).catch(() => {})}
          disabled={!code}
          accessibilityRole="button"
          accessibilityLabel="Share with parents"
          style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 22, backgroundColor: pressed ? colors.surface2 : colors.accentTint, opacity: code ? 1 : 0.4 })}>
          <Icon as={Share2} size={17} color={colors.accent} />
          <Text variant="subhead" weight="bold" maxFontSizeMultiplier={1.3} style={{ color: colors.accent }}>
            Share
          </Text>
        </Pressable>
      </View>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 6 }}>
        Your parents enter it in SATMAKON on their own phone, under “Ota-onalar uchun”, to see your lessons, homework and grades.
      </Text>
    </Card>
  );
}
