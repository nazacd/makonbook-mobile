import { ScrollView } from 'react-native';

import { NotificationSettingsList, type SettingsWords } from '@/components/push/NotificationSettings';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useNotificationSettings, useSaveNotificationSettings } from '@/lib/api/push';
import { hasArena, useMe } from '@/lib/api/queries';
import { categoryFor, categoryOf } from '@/lib/push/categories';

// Notifications (from Me, and the gear on the notifications sheet): what the
// person is told about when the app is closed, a switch per kind, and the
// quiet hours. The choice follows the account, on every phone of theirs.

const WORDS: SettingsWords = {
  about: 'Notify me about',
  category: categoryOf,
  quiet: 'Quiet at night',
  quietAbout: 'What arrives between 22:00 and 07:00 waits for the morning.',
  denied: 'Notifications are switched off for SATMAKON in your phone’s settings.',
  openSettings: 'Open the phone’s settings',
  unavailable: 'This version of the app can’t receive notifications. Update the app to get them.',
  loadFailed: 'Couldn’t load your settings',
};

export default function NotificationSettingsScreen() {
  const colors = useColors();
  const me = useMe().data;
  const arena = hasArena(me);
  const settings = useNotificationSettings();
  const save = useSaveNotificationSettings();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48 }}>
      <NotificationSettingsList
        settings={settings.data && { ...settings.data, categories: settings.data.categories.filter((c) => arena || !c.id.startsWith('arena')) }}
        failed={settings.isError ? describeError(settings.error) : null}
        retry={() => void settings.refetch()}
        retrying={settings.isFetching}
        words={{ ...WORDS, category: categoryFor(me?.kind === 'teacher') }}
        onCategory={(id, enabled) => save.mutate({ category: { id, enabled } })}
        onQuiet={(quiet_hours) => save.mutate({ quiet_hours })}
      />
    </ScrollView>
  );
}
