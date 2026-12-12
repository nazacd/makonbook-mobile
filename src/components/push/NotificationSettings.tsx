import { BellOff, Moon, type LucideIcon } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { Section } from '@/components/Section';
import { ErrorState, Skeleton } from '@/components/States';
import { Toggle } from '@/components/Toggle';
import { useAppConfig } from '@/lib/api/accounts';
import { usePushPermission } from '@/lib/push/permission';

import { PushOffer } from './PushOffer';

// What a person is notified about: a switch per category, and the quiet
// hours. One list for a student's or teacher's settings (the account's) and
// for a parent's (this phone's, for one child, in their language). The
// switches change pushes only: the list of notifications always fills.

export type SettingsWords = {
  /** The heading over the categories. */
  about: string;
  category: (id: string) => { label: string; about: string; icon: LucideIcon };
  quiet: string;
  quietAbout: string;
  /** Notifications are refused in the phone's own settings. */
  denied: string;
  openSettings: string;
  /** This build can't be pushed to. */
  unavailable: string;
  offer?: { title: string; body: string; allow: string; notNow: string };
  loadFailed: string;
};

type Settings = { categories: { id: string; enabled: boolean }[]; quiet_hours: boolean };

export function NotificationSettingsList({
  settings,
  failed,
  retry,
  retrying,
  words,
  onCategory,
  onQuiet,
}: {
  settings: Settings | undefined;
  failed: string | null;
  retry: () => void;
  retrying: boolean;
  words: SettingsWords;
  onCategory: (id: string, enabled: boolean) => void;
  onQuiet: (enabled: boolean) => void;
}) {
  const { permission, known } = usePushPermission();
  const serverPushes = useAppConfig().data?.push;
  // Without the phone's permission the switches would promise what can't arrive: they stay, dimmed by the notice above them.
  return (
    <View style={{ gap: 18 }}>
      {known && permission === 'unavailable' && <Notice tone="info" message={words.unavailable} />}
      {known && permission === 'denied' && (
        <View style={{ gap: 10 }}>
          <Notice tone="warning" message={words.denied} />
          <Button label={words.openSettings} variant="tonal" icon={BellOff} onPress={() => void Linking.openSettings()} />
        </View>
      )}
      {serverPushes && <PushOffer words={words.offer} />}

      {!settings ? (
        failed ? (
          <ErrorState title={words.loadFailed} message={failed} onRetry={retry} retrying={retrying} />
        ) : (
          <View style={{ gap: 8 }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={60} radius={14} />
            ))}
          </View>
        )
      ) : (
        <>
          <Section title={words.about}>
            {settings.categories.map((c, i) => {
              const w = words.category(c.id);
              return (
                <ListRow
                  key={c.id}
                  icon={w.icon}
                  label={w.label}
                  subtitle={w.about || undefined}
                  separator={i > 0}
                  checked={c.enabled}
                  onPress={() => onCategory(c.id, !c.enabled)}
                  accessory={<Toggle value={c.enabled} onChange={(v) => onCategory(c.id, v)} />}
                />
              );
            })}
          </Section>
          <Section>
            <ListRow
              icon={Moon}
              label={words.quiet}
              subtitle={words.quietAbout}
              checked={settings.quiet_hours}
              onPress={() => onQuiet(!settings.quiet_hours)}
              accessory={<Toggle value={settings.quiet_hours} onChange={onQuiet} />}
            />
          </Section>
        </>
      )}
    </View>
  );
}
