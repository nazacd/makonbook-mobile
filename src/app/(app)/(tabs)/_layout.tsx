import { router, usePathname } from 'expo-router';
import { ScanLine } from 'lucide-react-native';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingAction } from '@/components/FloatingAction';
import { AppTabs, BAR_HEIGHT, HomeButton } from '@/components/shell/AppTabs';
import { STUDENT_TABS, SUPPORT_TABS, TEACHER_TABS } from '@/components/shell/tabs';
import { useColors } from '@/design/colors';
import { supportOnly, useMe } from '@/lib/api/queries';

// The tabs, by who is signed in, in the app's own bar: Home is the round
// button in the middle, the other tabs on either side of it. Pressed on Home
// (or held anywhere), the button opens every section. Checking in to a lesson
// is the one action a student needs within reach on every tab, so it floats
// above the bar: a glass button on iOS, a FAB on Android (with its word on
// Home, where there is room).
export default function TabsLayout() {
  const me = useMe().data;
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const path = usePathname();
  // The sections sheet opens over Home: under it, the bar stays as it was.
  const onHome = path === '/' || path === '/sections';
  const teacher = me?.kind === 'teacher';
  // Only people with lessons have a code to scan.
  const scans = me?.kind === 'student' && me.status !== 'registered';
  const sections = () => router.push('/sections');
  return (
    <View style={{ flex: 1 }}>
      <AppTabs tabs={!teacher ? STUDENT_TABS : supportOnly(me) ? SUPPORT_TABS : TEACHER_TABS} />
      {/* The tabs' screens have no navigation bar: without this, what scrolls up shows through the status bar's clock and icons. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: colors.bg }} />
      <HomeButton onHome={onHome} homeLabel={teacher ? 'Today' : 'Home'} onPress={() => (onHome ? sections() : router.navigate('/'))} onLongPress={sections} />
      {scans && (
        <FloatingAction
          icon={ScanLine}
          label="Scan"
          extended={Platform.OS === 'android' && onHome}
          onPress={() => router.push('/scan')}
          accessibilityHint="Opens the camera to check in to your lesson"
          style={{ position: 'absolute', right: 16, bottom: insets.bottom + BAR_HEIGHT + 30 }}
        />
      )}
    </View>
  );
}
