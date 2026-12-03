import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { apiUrl, authHeaders } from '@/lib/api/client';
import type { Book } from '@/lib/api/library';

/** A book's cover, three wide to four tall; one without a picture gets its title on a plain binding in its subject's colour. */
export function BookCover({ book, width }: { book: Pick<Book, 'title' | 'subject' | 'cover_url'>; width: number }) {
  const colors = useColors();
  const cover = apiUrl(book.cover_url);
  const height = Math.round((width * 4) / 3);
  return (
    <View aria-hidden style={{ width, height, borderRadius: Math.max(4, width * 0.05), overflow: 'hidden', backgroundColor: book.subject === 'math' ? colors.primaryDeep : '#0b4a52', elevation: 4, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }}>
      {cover ? (
        <Image source={{ uri: cover, headers: authHeaders() }} style={{ width, height }} contentFit="cover" transition={150} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: width * 0.1 }}>
          <Text variant={width >= 120 ? 'headline' : 'caption'} numberOfLines={5} style={{ color: '#ffffff', textAlign: 'center' }}>
            {book.title}
          </Text>
        </View>
      )}
      {/* The spine: a line of light down the binding's edge. */}
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: Math.max(2, width * 0.03), backgroundColor: 'rgba(255,255,255,0.22)' }} />
    </View>
  );
}
