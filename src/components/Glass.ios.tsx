import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';

import { useColors, useScheme } from '@/design/colors';
import { useReduceTransparency } from '@/lib/accessibility';

import type { GlassProps } from './Glass.types';

// What the phone can draw; it doesn't change while the app runs.
const LIQUID_GLASS = isGlassEffectAPIAvailable();

// The floating layer for chrome on iOS: tab bars, navigation bars, the Scan
// button, small toolbars and HUDs. Never for lists, reading passages or exam
// cards.
//
// - iOS 26: Liquid Glass. It follows the app's own Appearance choice through
//   colorScheme, not only the phone's.
// - Earlier iOS: the system chrome material.
// - Reduce Transparency on: an opaque surface with a hairline.
//
// Never fade a glass view with opacity: at 0 it stops drawing altogether. Show
// and hide it with glassEffectStyle instead.
export function Glass({ children, style, radius = 0, tint, interactive = false }: GlassProps) {
  const colors = useColors();
  const scheme = useScheme();
  const reduceTransparency = useReduceTransparency();
  const shape = { borderRadius: radius, borderCurve: 'continuous' as const };

  if (reduceTransparency) {
    return (
      <View style={[shape, { backgroundColor: tint ?? colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.lineStrong }, style]}>
        {children}
      </View>
    );
  }

  if (LIQUID_GLASS) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={scheme} tintColor={tint} isInteractive={interactive} style={[shape, style]}>
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[shape, { overflow: 'hidden' }, style]}>
      <BlurView tint={scheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} intensity={100} style={StyleSheet.absoluteFill} />
      {tint && <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.88 }]} />}
      {children}
    </View>
  );
}
