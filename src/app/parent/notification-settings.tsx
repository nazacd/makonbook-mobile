import { BookOpenCheck, CalendarCheck, Crown, MessageSquareText, ScrollText, UserCheck, type LucideIcon } from 'lucide-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { NotificationSettingsList, type SettingsWords } from '@/components/push/NotificationSettings';
import { useColors } from '@/design/colors';
import { useChildNotificationSettings, useSaveChildNotificationSettings } from '@/lib/parent/hooks';
import { describeParentError, type Strings } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';

// What this phone is told about one child (the API's spec 39.6): absent or
// late, homework not done, a rating, a term exam's results, the office's answer. In the parent's
// language. The choice is this phone's: the other parent has their own.

const ICON: Record<string, LucideIcon> = { attendance: UserCheck, rating: Crown, exams: ScrollText, office: MessageSquareText, homework: BookOpenCheck };

function words(t: Strings): SettingsWords {
  const names: Record<string, { label: string; about: string }> = {
    attendance: { label: t.catAttendance, about: t.catAttendanceAbout },
    rating: { label: t.catRating, about: t.catRatingAbout },
    exams: { label: t.catExams, about: t.catExamsAbout },
    homework: { label: t.catHomework, about: t.catHomeworkAbout },
    office: { label: t.catOffice, about: t.catOfficeAbout },
  };
  return {
    about: t.notifyAbout,
    category: (id) => ({ ...(names[id] ?? { label: id, about: '' }), icon: ICON[id] ?? CalendarCheck }),
    quiet: t.quietHours,
    quietAbout: t.quietHoursAbout,
    denied: t.pushDenied,
    openSettings: t.pushOpenSettings,
    unavailable: t.pushUnavailable,
    offer: { title: t.pushOfferTitle, body: t.pushOfferBody, allow: t.pushAllow, notNow: t.pushNotNow },
    loadFailed: t.loadFailed,
  };
}

export default function ChildNotificationSettingsScreen() {
  const colors = useColors();
  const { child } = useLocalSearchParams<{ child: string }>();
  const { t, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const settings = useChildNotificationSettings(kid);
  const save = useSaveChildNotificationSettings(kid);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48 }}>
      <Stack.Screen options={{ title: t.notificationSettings }} />
      <NotificationSettingsList
        settings={settings.data}
        failed={settings.isError ? describeParentError(t, settings.error) : null}
        retry={() => void settings.refetch()}
        retrying={settings.isFetching}
        words={words(t)}
        onCategory={(id, enabled) => save.mutate({ category: { id, enabled } })}
        onQuiet={(quiet_hours) => save.mutate({ quiet_hours })}
      />
    </ScrollView>
  );
}
