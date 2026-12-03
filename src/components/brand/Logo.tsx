import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';

import { SHIELD_INNER, SHIELD_LETTERS, SHIELD_LOWER, SHIELD_RING, SHIELD_VIEWBOX } from './shield';

export const BRAND = 'SATMAKON';
export const TAGLINE = 'Your road to 1600';

/** The shield alone, in the brand purple unless given a colour. */
export function ShieldMark({ size = 32, color, label }: { size?: number; color?: string; /** Read by screen readers; without it the mark is decoration. */ label?: string }) {
  const colors = useColors();
  const clip = useId();
  const fill = color ?? colors.primary;
  return (
    <View accessible={!!label} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label}>
      <Svg viewBox={SHIELD_VIEWBOX} height={size} width={(size * 1669) / 2000}>
        <Defs>
          <ClipPath id={clip}>
            <Path d={SHIELD_INNER} />
          </ClipPath>
        </Defs>
        <G fill={fill}>
          <Path fillRule="evenodd" d={SHIELD_RING} />
          <Path fillRule="evenodd" d={SHIELD_LETTERS} />
          <Path fillRule="evenodd" clipPath={`url(#${clip})`} d={SHIELD_LOWER} />
        </G>
      </Svg>
    </View>
  );
}

/** The shield, the name and the tagline: the app's signature, as at the top of the web app. */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  const colors = useColors();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={BRAND} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <ShieldMark size={compact ? 30 : 34} />
      {!compact && (
        <View>
          {/* The dark theme's purple is a fill, too dim for letters: the name takes the accent there. */}
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 21, lineHeight: 23, letterSpacing: -0.6, color: colors.accent }}>
            {BRAND}
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, letterSpacing: 0.2, color: colors.ink2 }}>
            {TAGLINE}
          </Text>
        </View>
      )}
    </View>
  );
}
