import { Pressable } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { usePrivacyUrl } from '@/lib/api/accounts';
import { openPage } from '@/lib/browser';

/** A quiet link to the privacy policy, under the ways to sign in or make an account. In Me and the parents' settings it is a row instead. */
export function PrivacyLink({ label = 'Privacy policy' }: { /** In a parent's language. */ label?: string }) {
  const colors = useColors();
  const url = usePrivacyUrl();
  return (
    <Pressable
      onPress={() => void openPage(url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => ({ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}>
      <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2, textDecorationLine: 'underline' }}>
        {label}
      </Text>
    </Pressable>
  );
}
