import { Image } from 'expo-image';
import { Globe2 } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { apiUrl } from '@/lib/api/client';
import { initials } from '@/lib/roadmap/journey';

// The pieces a journey is drawn with: a university's medallion and a
// country's flag.

const MEDAL = ['#2b5ea7', '#5b3fb8', '#9b2f5f', '#1f7a6e', '#8a6d1a', '#3f7a2e'];

/**
 * A university's medallion: its logo on a white coin (used with the
 * universities' permission; the files live on the server, never in the app),
 * or its letters when there's no logo. The ring says how it stands: gold
 * done, white open, grey locked; the current stop has a second, soft ring.
 */
export function Medallion({ name, size, state, country, current = false, logo = null }: { name: string; size: number; state: 'done' | 'open' | 'locked'; country: number; current?: boolean; logo?: string | null }) {
  const letters = initials(name);
  const base = MEDAL[country % MEDAL.length]!;
  const ring = state === 'done' ? '#f6c343' : state === 'open' ? '#ffffff' : '#5b6478';
  const edge = Math.max(3, Math.round(size / 18));
  return (
    <View style={{ width: size + edge * 2, height: size + edge * 2, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
      {current && <View style={{ position: 'absolute', top: -6, right: -6, bottom: -6, left: -6, borderRadius: size, backgroundColor: 'rgba(246, 195, 67, 0.28)' }} />}
      <View style={{ width: size + edge * 2, height: size + edge * 2, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: ring }}>
        {logo ? (
          <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', overflow: 'hidden' }}>
            <Image source={{ uri: apiUrl(logo) ?? undefined }} style={{ width: size * 0.78, height: size * 0.78, opacity: state === 'locked' ? 0.45 : 1 }} contentFit="contain" />
          </View>
        ) : (
          <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: state === 'locked' ? '#4a5266' : base }}>
            <View style={{ position: 'absolute', top: size * 0.09, right: size * 0.09, bottom: size * 0.09, left: size * 0.09, borderRadius: size, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' }} />
            <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: size * (letters.length > 3 ? 0.24 : 0.3), letterSpacing: -0.5, color: state === 'locked' ? 'rgba(255,255,255,0.55)' : '#ffffff' }}>
              {letters}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** A country's flag as a round badge, from its two-letter code; a globe when there is none. */
export function CountryFlag({ code, size = 28 }: { code: string | null; size?: number }) {
  const colors = useColors();
  const flag = code && /^[a-z]{2}$/i.test(code) ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : null;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: flag ? 'rgba(255,255,255,0.14)' : colors.accentTint }} aria-hidden>
      {flag ? (
        // The flag is the phone's own emoji, drawn large enough to fill the circle.
        <Text allowFontScaling={false} style={{ fontSize: size * 0.82, lineHeight: size * 1.08 }}>
          {flag}
        </Text>
      ) : (
        <Icon as={Globe2} size={size * 0.6} color={colors.accent} />
      )}
    </View>
  );
}
