import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { BookCover } from '@/components/library/BookCover';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useLibrary, useSaveProgress } from '@/lib/api/library';
import { hasBook, readerFiles } from '@/lib/library/files';

// The reader, full screen: the book's PDF, already on the phone, drawn a page
// at a time by pdf.js in a web view (`assets/reader/reader.html`, built by
// `scripts/build-reader.mjs`). Turn with the arrows, a press at either side or
// a swipe; pinch to zoom; a press in the middle hides the bars. The page you
// stop at is remembered on the server (and counts you as a reader).

type Message = { type: 'ready'; pages: number } | { type: 'page'; page: number } | { type: 'tap' } | { type: 'error'; message: string };

// The room the book is read in: dark in both themes, like the test screens' own.
const ROOM = '#17151c';
const SAVE_AFTER_MS = 1500;

export default function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const book = useLibrary().data?.find((b) => b.id === id);
  // Where the reader's page and the book are on disk. Asked once: the book doesn't move while it is read.
  const files = useQuery({ queryKey: ['library', 'reader', id], queryFn: () => readerFiles(id), enabled: hasBook(id), staleTime: Infinity, gcTime: 0 });
  const save = useSaveProgress(id);
  const web = useRef<WebView>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [page, setPage] = useState<number | null>(null);
  const [bars, setBars] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  // Where reading began this time: the saved page, read once (it changes under us as we save).
  const [from] = useState(() => Math.max(1, book?.progress?.page ?? 1));

  // The page is remembered a moment after it is reached, so leafing through doesn't send every page.
  const { mutate } = save;
  useEffect(() => {
    if (page == null) return;
    const timer = setTimeout(() => mutate(page), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [page, mutate]);
  // Leaving: the page reached counts even if the moment hadn't passed.
  const last = useRef<number | null>(null);
  useEffect(() => {
    last.current = page;
  }, [page]);
  useEffect(() => () => void (last.current != null && mutate(last.current)), [mutate]);

  const go = (n: number) => web.current?.injectJavaScript(`window.go && window.go(${n}); true;`);
  const close = () => router.back();
  const failed = problem ?? (files.isError ? 'The book couldn’t be opened.' : !hasBook(id) ? 'This book isn’t on the phone yet. Open it from the Library.' : null);

  return (
    <View style={{ flex: 1, backgroundColor: ROOM }}>
      {files.data && !failed && (
        <WebView
          ref={web}
          source={{ uri: files.data.page }}
          originWhitelist={['*']}
          // The page and the book are files of one folder; nothing here comes from the network.
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          allowingReadAccessToURL={files.data.folder}
          injectedJavaScriptBeforeContentLoaded={`window.BOOK = ${JSON.stringify({ file: files.data.book, page: from, bg: ROOM })}; true;`}
          onMessage={(e) => {
            let m: Message;
            try {
              m = JSON.parse(e.nativeEvent.data) as Message;
            } catch {
              return;
            }
            if (m.type === 'ready') setPages(m.pages);
            else if (m.type === 'page') setPage(m.page);
            else if (m.type === 'tap') setBars((b) => !b);
            else if (m.type === 'error') setProblem(m.message);
          }}
          onError={() => setProblem('The reader couldn’t start.')}
          setBuiltInZoomControls
          setDisplayZoomControls={false}
          overScrollMode="never"
          bounces={false}
          style={{ flex: 1, backgroundColor: ROOM }}
          containerStyle={{ marginTop: insets.top }}
        />
      )}

      {(failed || page == null) && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: ROOM }}>
          {book && <BookCover book={book} width={132} />}
          {failed ? (
            <>
              <Text variant="title3" accessibilityRole="header" style={{ color: '#ffffff', textAlign: 'center' }}>
                Couldn’t open the book
              </Text>
              <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.72)', textAlign: 'center' }}>
                {failed}
              </Text>
              <Button label="Back to the Library" variant="secondary" onPress={close} />
            </>
          ) : (
            <View accessible accessibilityRole="progressbar" accessibilityLabel={`Opening ${book?.title ?? 'the book'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ActivityIndicator color="#ffffff" />
              <Text variant="callout" weight="semiBold" style={{ color: 'rgba(255,255,255,0.8)' }}>
                Opening{book ? ` ${book.title}` : ''}…
              </Text>
            </View>
          )}
        </View>
      )}

      {bars && !failed && (
        <>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, backgroundColor: 'rgba(23,21,28,0.94)' }}>
            <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 4 }}>
              <Round icon={X} label="Close the book" onPress={close} />
              <Text variant="callout" weight="bold" numberOfLines={1} accessibilityRole="header" style={{ flex: 1, color: '#ffffff' }}>
                {book?.title ?? 'Library'}
              </Text>
            </View>
          </View>
          {page != null && pages != null && (
            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom, backgroundColor: 'rgba(23,21,28,0.94)' }}>
              <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }}>
                <Round icon={ChevronLeft} label="Previous page" onPress={() => go(page - 1)} disabled={page <= 1} />
                <View accessible accessibilityLabel={`Page ${page} of ${pages}`} style={{ alignItems: 'center', gap: 6, flex: 1, paddingHorizontal: 16 }}>
                  <Text variant="footnote" weight="bold" style={{ color: '#ffffff', fontVariant: ['tabular-nums'] }}>
                    {page} of {pages}
                  </Text>
                  <View style={{ alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)' }}>
                    <View style={{ width: `${(page / pages) * 100}%`, height: 4, borderRadius: 2, backgroundColor: colors.accent }} />
                  </View>
                </View>
                <Round icon={ChevronRight} label="Next page" onPress={() => go(page + 1)} disabled={page >= pages} />
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

function Round({ icon, label, onPress, disabled = false }: { icon: typeof X; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.16)' : 'transparent', opacity: disabled ? 0.35 : 1 })}>
      <Icon as={icon} size={24} color="#ffffff" />
    </Pressable>
  );
}
