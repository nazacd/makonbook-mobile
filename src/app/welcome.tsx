import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/Logo';
import { Button } from '@/components/Button';
import { PrivacyLink } from '@/components/PrivacyLink';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors } from '@/design/colors';
import { useAppConfig } from '@/lib/api/accounts';
import { EMPTY_DRAFT } from '@/lib/start/draft';
import { useStart } from '@/lib/start/store';

// What someone sees when nobody is signed in on a phone that is past its
// first run (`app/start`): the road ahead, the name, and clear paths. Students sign in, or make an account where the
// server allows it; a new student, at the front desk, takes the Level Check
// without an account; parents follow their child with the child's code.
export default function WelcomeScreen() {
  const colors = useColors();
  const config = useAppConfig().data;
  const start = useStart();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* The picture takes whatever height the words and buttons leave, and runs up under the status bar: its night
          sky carries the clock and battery in both themes. */}
      <Image
        source={art.welcomeHero}
        style={{ flex: 1, minHeight: 140, width: '100%', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}
        contentFit="cover"
        contentPosition="bottom"
        aria-hidden
      />
      <SafeAreaView edges={['bottom', 'left', 'right']}>
        <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, gap: 20 }}>
          <View style={{ gap: 10 }}>
            <Wordmark />
            <Text variant="title" style={{ color: colors.title }}>
              Your road to 1600 starts here.
            </Text>
          </View>

          <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: 10 }}>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} />
            {config?.signup && config.email && <Button label="Create an account" variant="tonal" onPress={() => router.push('/email')} />}
            <Button
              label="Take the Level Check"
              variant="secondary"
              onPress={() => router.push('/level-check')}
              accessibilityHint="Placement test for new students. No account needed."
            />
            {/* Parents: the child's code, then their screens in Uzbek or Russian. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button label="Ota-onalar uchun" variant="plain" onPress={() => router.push('/parent-code')} accessibilityHint="Farzandingizning 5 xonali kodi bilan kirish" />
              {__DEV__ && <Button label="Design kit" variant="plain" onPress={() => router.push('/kit')} />}
              {/* For reviewing the first run again without clearing the app's storage. */}
              {__DEV__ && (
                <Button
                  label="First run"
                  variant="plain"
                  onPress={() => {
                    start.patch({ seen: false, who: null, step: null, draft: EMPTY_DRAFT, levels: {} });
                    router.replace('/start');
                  }}
                />
              )}
            </View>
            <PrivacyLink />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
