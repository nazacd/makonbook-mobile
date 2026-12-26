import { router, Stack } from 'expo-router';
import { BellRing, Check, LogOut, Moon, ShieldCheck, Smartphone, Sun, UserPlus } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { Flag } from '@/components/parent/Flag';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Section } from '@/components/Section';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useAppConfig, usePrivacyUrl } from '@/lib/api/accounts';
import { useAppearance } from '@/lib/appearance';
import { openPage } from '@/lib/browser';
import { confirm } from '@/lib/confirm';
import { normalCase } from '@/lib/groups';
import { LANG_NAME, type Lang } from '@/lib/parent/i18n';
import { MAX_CHILDREN, useParent } from '@/lib/parent/session';

const LANGS: Lang[] = ['uz', 'ru'];

// A parent's few settings, from the wheel on top of every page: the language
// first, then the children on this phone, what it is told about, the look.
export default function ParentSettings() {
  const colors = useColors();
  const { t, lang, setLang, kids, removeChild } = useParent();
  const serverPushes = useAppConfig().data?.push === true;
  const appearance = useAppearance();
  const privacy = usePrivacyUrl();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 22 }}>
      <Stack.Screen options={{ title: t.settings }} />
      <View style={{ gap: 10 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          {t.language}
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t.language} style={{ flexDirection: 'row', gap: 10 }}>
          {LANGS.map((l) => {
            const on = l === lang;
            return (
              <Pressable
                key={l}
                onPress={() => {
                  if (on) return;
                  haptics.selection();
                  setLang(l);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={LANG_NAME[l]}
                style={{ flex: 1, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, borderWidth: on ? 2.5 : 1, borderColor: on ? colors.accent : colors.lineStrong, backgroundColor: on ? colors.accentTint : colors.surface }}>
                <Flag lang={l} width={36} />
                <Text variant="headline" style={{ color: on ? colors.accent : colors.ink }}>
                  {LANG_NAME[l]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Section title={t.children}>
        {kids.map((k, i) => {
          const name = normalCase(`${k.first_name} ${k.last_name}`);
          return (
            <ListRow
              key={k.client_id}
              icon={LogOut}
              label={name}
              subtitle={t.removeConfirm}
              separator={i > 0}
              onPress={() => confirm({ title: t.removeTitle(name), message: t.removeBody, confirm: t.removeConfirm, cancel: t.cancel, destructive: true, onConfirm: () => void removeChild(k.client_id) })}
            />
          );
        })}
        {kids.length < MAX_CHILDREN && <ListRow icon={UserPlus} label={t.addChild} separator onPress={() => router.push('/parent/add')} />}
      </Section>

      <Section title={t.theme}>
        {/* The same setting as the student's Me: saved on the phone, for everyone using it. */}
        {(
          [
            ['system', t.themeSystem, Smartphone],
            ['light', t.themeLight, Sun],
            ['dark', t.themeDark, Moon],
          ] as const
        ).map(([mode, label, icon], i) => (
          <ListRow key={mode} icon={icon} label={label} separator={i > 0} checked={appearance.mode === mode} onPress={() => appearance.setMode(mode)} accessory={appearance.mode === mode ? <Icon as={Check} size={22} color={colors.accent} strokeWidth={2.6} /> : undefined} />
        ))}
      </Section>

      <Section>
        {serverPushes && <ListRow icon={BellRing} label={t.notificationSettings} onPress={() => router.push('/parent/notification-settings')} />}
        <ListRow icon={ShieldCheck} label={t.privacy} separator={serverPushes} onPress={() => void openPage(privacy)} />
      </Section>
    </ScrollView>
  );
}
