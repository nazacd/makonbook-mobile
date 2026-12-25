import { router, Stack } from 'expo-router';
import { Platform } from 'react-native';

import { Button } from '@/components/Button';
import { useColors } from '@/design/colors';
import { useHeaderOptions, useSheetOptions } from '@/design/navigation';
import { useParent } from '@/lib/parent/session';

// A parent's screens: read only, for the children added on this phone. Shown
// only while at least one child is saved and no student is signed in (the
// root layout's guards).
export default function ParentLayout() {
  const colors = useColors();
  const { t } = useParent();
  const headerOptions = useHeaderOptions();
  const closeSheet = Platform.OS === 'ios' ? () => <Button label={t.cancel} variant="plain" onPress={() => router.back()} /> : undefined;
  const sheetOptions = { ...useSheetOptions(), headerRight: closeSheet };
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="attendance/[groupId]" options={headerOptions} />
      <Stack.Screen name="rating" options={headerOptions} />
      <Stack.Screen name="homework" options={headerOptions} />
      <Stack.Screen name="notifications" options={headerOptions} />
      <Stack.Screen name="notification-settings" options={headerOptions} />
      <Stack.Screen name="report" options={sheetOptions} />
      <Stack.Screen name="add" options={sheetOptions} />
    </Stack>
  );
}
