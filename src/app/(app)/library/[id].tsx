import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, CheckCircle2, Trash2 } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { BookCover } from '@/components/library/BookCover';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { SUBJECT_LABEL, useLibrary } from '@/lib/api/library';
import { confirm } from '@/lib/confirm';
import { fileSize, useBooksOnPhone, useDownloadBook, useRemoveBook } from '@/lib/library/hooks';

// A book's own page: its cover, what it is, how far the reader is, and one
// button. The first Read fetches the PDF onto the phone (kept from then on, so
// it opens with no connection); the button then opens the reader.
export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const library = useLibrary();
  const kept = (useBooksOnPhone().data ?? []).includes(id);
  const download = useDownloadBook(id);
  const remove = useRemoveBook();
  const book = library.data?.find((b) => b.id === id);

  if (library.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={280} radius={20} />
        <Skeleton height={120} radius={20} />
      </View>
    );
  }
  if (!book) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        {library.isError ? <ErrorState title="Couldn’t open the book" message={describeError(library.error)} onRetry={() => void library.refetch()} retrying={library.isFetching} /> : <EmptyState picture="emptyLibrary" title="No such book" message="It may have left the shelf." />}
      </View>
    );
  }

  const page = book.progress?.page ?? 0;
  const finished = page >= book.pages;
  const read = () => router.push({ pathname: '/library/read/[id]', params: { id } });
  const start = () => {
    if (kept) return read();
    download.mutate(undefined, {
      onSuccess: () => {
        haptics.success();
        read();
      },
      onError: () => haptics.error(),
    });
  };
  const math = book.subject === 'math';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', paddingVertical: 28, backgroundColor: math ? colors.mathTint : colors.englishTint }}>
          <BookCover book={book} width={168} />
        </View>
        <View style={{ padding: 16, gap: 14 }}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Chip label={SUBJECT_LABEL[book.subject]} tone={math ? 'math' : 'english'} />
              {kept && <Chip label="On this phone" tone="good" icon={CheckCircle2} />}
              {finished && <Chip label="Finished" tone="good" />}
            </View>
            <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
              {book.title}
            </Text>
            {!!book.author && (
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                {book.author}
              </Text>
            )}
          </View>

          <View style={{ flexDirection: 'row', borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, paddingVertical: 12 }}>
            {[
              [String(book.pages), 'pages'],
              [fileSize(book.bytes), 'PDF'],
              [String(book.views), book.views === 1 ? 'reader' : 'readers'],
            ].map(([value, label]) => (
              <View key={label} accessible accessibilityLabel={`${value} ${label}`} style={{ flex: 1, alignItems: 'center' }}>
                <Text variant="title3" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {value}
                </Text>
                <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>

          {page > 0 && !finished && (
            <View style={{ gap: 6 }}>
              <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                You are on page {page} of {book.pages}
              </Text>
              <ProgressBar value={page / book.pages} />
            </View>
          )}

          {!!book.description && (
            <View style={{ gap: 6 }}>
              <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
                About this book
              </Text>
              <Text variant="body" style={{ color: colors.ink2 }}>
                {book.description}
              </Text>
            </View>
          )}

          {kept && (
            <Button
              label="Remove from this phone"
              variant="plain"
              icon={Trash2}
              onPress={() =>
                confirm({
                  title: 'Remove the book from this phone?',
                  message: `It frees ${fileSize(book.bytes)}. Your page is remembered, and the book can be fetched again any time.`,
                  confirm: 'Remove',
                  destructive: true,
                  onConfirm: () => remove(id),
                })
              }
            />
          )}
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg, gap: 8 }}>
        {download.isError && <Notice tone="error" message={`The book didn’t download. ${describeError(download.error)}`} />}
        {download.isPending ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel={`Downloading: ${Math.round(download.part * 100)} percent`} style={{ gap: 8, paddingVertical: 6 }}>
            <Text variant="footnote" style={{ color: colors.ink2, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
              Bringing the book to this phone · {Math.round(download.part * 100)} %
            </Text>
            <ProgressBar value={download.part} height={8} />
          </View>
        ) : (
          <>
            <Button label={page > 0 && !finished ? `Continue · page ${page}` : finished ? 'Read again' : 'Read'} icon={BookOpen} onPress={start} />
            {!kept && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icon as={BookOpen} size={13} color={colors.ink3} />
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  Downloads once ({fileSize(book.bytes)}), then reads without the internet
                </Text>
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}
