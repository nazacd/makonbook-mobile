import { Image } from 'expo-image';
import { FileText } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { usePage } from '@/lib/api/sets';
import type { SetQuestion } from '@/lib/sets/types';

/** The question as printed in the PDF: its cut-out, or its page when the cut-out isn't there or isn't enough. A press on it opens it large. */
export function Printed({ set, q, onClose }: { set: string; q: SetQuestion; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [whole, setWhole] = useState(!q.cut);
  const [large, setLarge] = useState(false);
  const page = usePage(set, whole ? (q.page ?? 1) : null);
  const image = whole ? page.data?.image : q.cut;
  return (
    <ModalSheet onClose={onClose} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, gap: 2 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.title }}>
          {whole ? `Page ${page.data?.page ?? q.page ?? 1} of the PDF` : `Question ${q.label ?? q.number} in the PDF`}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          Press the picture to make it bigger.
        </Text>
      </View>
      <ScrollView style={{ flexGrow: 0, maxHeight: height * 0.62 }} contentContainerStyle={{ paddingHorizontal: 12 }}>
        {image ? (
          <Pressable onPress={() => setLarge(true)} accessibilityRole="imagebutton" accessibilityLabel={whole ? 'The page of the PDF' : `Question ${q.number} as printed`}>
            {/* A page is white, in the dark too. */}
            <Image source={{ uri: image.url }} style={{ width: '100%', aspectRatio: image.width / image.height, borderRadius: 8, backgroundColor: '#ffffff' }} contentFit="contain" />
          </Pressable>
        ) : page.isError ? (
          <Notice tone="error" message={describeError(page.error)} />
        ) : (
          <Skeleton height={260} radius={8} />
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <Button label="Back to the question" onPress={onClose} />
        {q.cut && <Button label={whole ? 'Only the question' : 'See the whole page'} icon={FileText} variant="secondary" onPress={() => setWhole(!whole)} />}
      </View>
      <ImageViewerModal visible={large} source={image ? { uri: image.url } : null} label="The PDF" onClose={() => setLarge(false)} />
    </ModalSheet>
  );
}
