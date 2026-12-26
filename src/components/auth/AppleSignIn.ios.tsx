import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useScheme } from '@/design/colors';

import type { AppleSignInProps } from './AppleSignIn.types';

// Sign in with Apple, on iPhones only. The button is Apple's own (its
// guidelines ask for it): black on light, white on dark, the size and corners
// of our buttons. A press opens the system sheet; what comes back is an
// identity token for the API, and the person's names the first time only.
// Nothing renders where the phone can't do it.
export function AppleSignIn({ onCredential, onFailed, disabled = false }: AppleSignInProps) {
  const scheme = useScheme();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let left = false;
    AppleAuthentication.isAvailableAsync()
      .then((yes) => {
        if (!left) setAvailable(yes);
      })
      .catch(() => {});
    return () => {
      left = true;
    };
  }, []);

  async function press() {
    if (busy || disabled) return;
    setBusy(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!credential.identityToken) {
        onFailed();
        return;
      }
      await onCredential({ identityToken: credential.identityToken, authorizationCode: credential.authorizationCode, firstName: credential.fullName?.givenName, lastName: credential.fullName?.familyName });
    } catch (e) {
      // Closing Apple's sheet is not an error.
      if ((e as { code?: string } | null)?.code !== 'ERR_REQUEST_CANCELED') onFailed();
    } finally {
      setBusy(false);
    }
  }

  if (!available) return null;
  const dark = scheme === 'dark';
  return (
    <View style={{ opacity: disabled ? 0.4 : 1 }} pointerEvents={busy || disabled ? 'none' : 'auto'}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={14}
        style={{ height: 50, opacity: busy ? 0.5 : 1 }}
        onPress={press}
      />
      {busy && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={dark ? '#000000' : '#ffffff'} />
        </View>
      )}
    </View>
  );
}
