import { Maximize2 } from 'lucide-react-native';
import { memo, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// A Foundation figure: SVG text from the API (never a file in the app),
// drawn natively on a white tile in both themes (MOBILE-DESIGN: pictures sit
// on white), its `alt` read out by a screen reader. A press shows it full
// screen, to pinch and pan (the course's figures are drawn about 330 units
// wide, so their labels are small on a phone). Label halos are drawn by the
// figures themselves as a white copy under each label (react-native-svg has
// no paint-order).

/**
 * On Android react-native-svg takes only the first font name, and Android has
 * neither Georgia nor Helvetica: the figures' labels are given the system's
 * serif and sans-serif there. (iOS and the web have both fonts.)
 */
export function forPhone(svg: string): string {
  if (Platform.OS !== 'android') return svg;
  const generic = (value: string) => (/^\s*['"]?georgia/i.test(value) ? 'serif' : /^\s*['"]?helvetica/i.test(value) ? 'sans-serif' : value);
  return svg
    .replace(/font-family\s*=\s*"([^"]*)"/gi, (_m, v: string) => `font-family="${generic(v)}"`)
    .replace(/font-family\s*=\s*'([^']*)'/gi, (_m, v: string) => `font-family='${generic(v)}'`)
    .replace(/font-family\s*:\s*([^;"]*)/gi, (_m, v: string) => `font-family: ${generic(v)}`);
}

/** The drawing's width over its height, from its viewBox (or width and height). */
function aspectOf(svg: string): number {
  const box = /viewBox\s*=\s*"\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/i.exec(svg);
  const w = Number(box?.[1] ?? /\swidth\s*=\s*"([\d.]+)/i.exec(svg)?.[1]);
  const h = Number(box?.[2] ?? /\sheight\s*=\s*"([\d.]+)/i.exec(svg)?.[1]);
  return w > 0 && h > 0 ? w / h : 4 / 3;
}

export const SvgFigure = memo(function SvgFigure({ svg, alt, maxHeight = 380 }: { svg: string | undefined | null; alt: string; maxHeight?: number }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const xml = useMemo(() => (svg ? forPhone(svg) : null), [svg]);
  const aspect = useMemo(() => (svg ? aspectOf(svg) : 1), [svg]);
  if (!xml) {
    return (
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        [{alt || 'Figure'}]
      </Text>
    );
  }
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={alt || 'Figure'}
        accessibilityHint="Shows it larger"
        style={({ pressed }) => ({ borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#ffffff', padding: 12, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ width: '100%', maxWidth: 440, maxHeight, aspectRatio: aspect, alignSelf: 'center' }}>
          <SvgXml xml={xml} width="100%" height="100%" />
        </View>
        <View style={{ position: 'absolute', right: 8, top: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' }} aria-hidden>
          <Icon as={Maximize2} size={14} color="#ffffff" />
        </View>
      </Pressable>
      <ImageViewerModal visible={open} svg={xml} label={alt} onClose={() => setOpen(false)} />
    </>
  );
});
