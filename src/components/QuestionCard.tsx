import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { useColors } from '@/design/colors';
import { resolvePlacementImage } from '@/data/assetMap';
import type { Question } from '@/lib/types';

import { ImageViewerModal } from './ImageViewerModal';
import { MathText, onlyFormula } from './MathText';

// A Level Check question on the test screens' paper: what it asks, then what
// it is asked about (a passage or figures in an inset, a picture that opens
// full screen).
export function QuestionCard({ question }: { question: Question }) {
  const colors = useColors();
  const image = resolvePlacementImage(question.content.image);
  const [showImage, setShowImage] = useState(false);

  return (
    <View style={{ gap: 14 }}>
      {question.content.text ? (
        <View style={{ borderRadius: 12, backgroundColor: colors.paper2, padding: 14 }}>
          <MathText text={question.content.text} className="text-ink" fontSize={onlyFormula(question.content.text) ? 21 : 16} looseLineHeight />
        </View>
      ) : null}
      {image ? (
        <>
          <Pressable onPress={() => setShowImage(true)} accessibilityRole="imagebutton" accessibilityLabel="The question’s picture. Opens larger" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper2 }}>
            <Image source={image} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          </Pressable>
          <ImageViewerModal visible={showImage} source={image} onClose={() => setShowImage(false)} />
        </>
      ) : null}
      <MathText weight="semiBold" text={question.question} className="text-ink" fontSize={17} />
    </View>
  );
}
