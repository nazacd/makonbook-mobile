import { router } from 'expo-router';
import { CircleCheck, Eye } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { BookCover } from '@/components/library/BookCover';
import { ProgressBar } from '@/components/Progress';
import { ConnectionLine } from '@/components/ConnectionLine';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { SUBJECT_LABEL, useLibrary, type Book } from '@/lib/api/library';
import { fileSize, useBooksOnPhone } from '@/lib/library/hooks';

// The Library (the API's spec 25; the web's "/library"): SAT MAKON's own
// books as a shelf of covers. The ones begun come first (Continue reading),
// then every book, filtered by subject, by what is kept on this phone, or
// searched. A book opens its own page; reading is in the app.

type Filter = 'all' | 'phone' | Book['subject'];

export default function LibraryScreen() {
  const colors = useColors();
  const library = useLibrary();
  const onPhone = useBooksOnPhone().data ?? [];
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [pulling, setPulling] = useState(false);

  const books = library.data ?? [];
  const q = query.trim().toLowerCase();
  const shown = books.filter((b) => (filter === 'all' || (filter === 'phone' ? onPhone.includes(b.id) : b.subject === filter)) && (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.description.toLowerCase().includes(q)));
  const reading = books.filter((b) => b.progress && b.progress.page < b.pages).sort((a, b) => b.progress!.updated_at.localeCompare(a.progress!.updated_at));
  const count = (s: Book['subject']) => books.filter((b) => b.subject === s).length;
  const kept = books.filter((b) => onPhone.includes(b.id)).length;
  const open = (b: Book) => router.push({ pathname: '/library/[id]', params: { id: b.id } });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={async () => {
            setPulling(true);
            await library.refetch();
            setPulling(false);
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {library.data ? `${books.length} ${books.length === 1 ? 'book' : 'books'} from SATMAKON, free to read and keep.` : 'SATMAKON’s own books, free to read and keep.'}
      </Text>
      <ConnectionLine detail="books on this phone still open" />
      <TextField label="Search books" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        <Chip label={library.data ? `All · ${books.length}` : 'All'} selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label={`On this phone · ${kept}`} selected={filter === 'phone'} onPress={() => setFilter('phone')} />
        <Chip label={`${SUBJECT_LABEL.math} · ${count('math')}`} selected={filter === 'math'} onPress={() => setFilter('math')} />
        <Chip label={`${SUBJECT_LABEL.english} · ${count('english')}`} selected={filter === 'english'} onPress={() => setFilter('english')} />
      </ScrollView>

      {library.isError && !library.data ? (
        <ErrorState title="Couldn’t open the library" message={describeError(library.error)} onRetry={() => void library.refetch()} retrying={library.isFetching} />
      ) : library.isPending ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ flexGrow: 1, flexBasis: '45%' }}>
              <Skeleton height={300} radius={20} />
            </View>
          ))}
        </View>
      ) : (
        <>
          {reading.length > 0 && !q && filter === 'all' && (
            <View style={{ gap: 8 }}>
              <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3 }}>
                Continue reading
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {reading.map((b) => (
                  <Tappable key={b.id} onPress={() => open(b)} radius={16} surfaceStyle={{ width: 264, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 10 }} accessibilityRole="button" accessibilityLabel={`Continue ${b.title}: page ${b.progress!.page} of ${b.pages}`}>
                    <BookCover book={b} width={48} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text variant="subhead" weight="bold" numberOfLines={2} style={{ color: colors.ink }}>
                        {b.title}
                      </Text>
                      <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                        Page {b.progress!.page} of {b.pages}
                      </Text>
                      <ProgressBar value={b.progress!.page / b.pages} height={5} />
                    </View>
                  </Tappable>
                ))}
              </ScrollView>
            </View>
          )}

          {shown.length === 0 ? (
            <EmptyState picture="emptyLibrary" title={books.length ? (filter === 'phone' && !q ? 'No books on this phone yet' : 'No book matches') : 'The shelf is empty for now'} message={books.length ? (filter === 'phone' && !q ? 'A book you open is kept here and reads without the internet.' : 'Try another word, or show every book.') : 'SATMAKON’s books will appear here.'} />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {shown.map((b) => (
                <BookCard key={b.id} book={b} kept={onPhone.includes(b.id)} onPress={() => open(b)} />
              ))}
              {/* An odd last book keeps its column's width. */}
              {shown.length % 2 === 1 && <View style={{ flexGrow: 1, flexBasis: '45%' }} />}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function BookCard({ book: b, kept, onPress }: { book: Book; kept: boolean; onPress: () => void }) {
  const colors = useColors();
  const started = b.progress != null;
  const finished = started && b.progress!.page >= b.pages;
  return (
    <Tappable
      onPress={onPress}
      radius={20}
      style={{ flexGrow: 1, flexBasis: '45%' }}
      surfaceStyle={{ borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}
      accessibilityRole="button"
      accessibilityLabel={`${b.title}. ${SUBJECT_LABEL[b.subject]}, ${b.pages} pages${finished ? ', finished' : started ? `, at page ${b.progress!.page}` : ''}${kept ? ', on this phone' : ''}`}>
      {/* The stage the book stands on: its subject's tint. */}
      <View style={{ height: 176, alignItems: 'center', justifyContent: 'center', backgroundColor: b.subject === 'math' ? colors.mathTint : colors.englishTint }}>
        <BookCover book={b} width={102} />
        {started && (
          <View style={{ position: 'absolute', top: 8, right: 8, borderRadius: 999, backgroundColor: finished ? colors.goodTint : colors.surface, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text variant="caption" style={{ color: finished ? colors.good : colors.accent, fontVariant: ['tabular-nums'] }}>
              {finished ? 'Finished' : `Page ${b.progress!.page}`}
            </Text>
          </View>
        )}
      </View>
      <View style={{ padding: 12, gap: 3, flexGrow: 1 }}>
        {/* One word: the card is half a screen wide. */}
        <Text variant="micro" numberOfLines={1} style={{ color: b.subject === 'math' ? colors.math : colors.english }}>
          {b.subject === 'math' ? 'Math' : 'English'}
        </Text>
        <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: colors.ink }}>
          {b.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink3, flex: 1, fontVariant: ['tabular-nums'] }}>
            {b.pages} pages{kept ? '' : ` · ${fileSize(b.bytes)}`}
          </Text>
          {/* Kept on this phone: reads without the internet. */}
          {kept && <Icon as={CircleCheck} size={14} color={colors.good} />}
          <Icon as={Eye} size={13} color={colors.ink3} />
          <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
            {b.views}
          </Text>
        </View>
        {started && !finished && (
          <View style={{ marginTop: 6 }}>
            <ProgressBar value={b.progress!.page / b.pages} height={5} />
          </View>
        )}
      </View>
    </Tappable>
  );
}
