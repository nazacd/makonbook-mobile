import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { LessonError, NextLesson, partLabel, partsOf, useSavedPart, type Part } from '@/components/foundation/lesson';
import { LessonPractice } from '@/components/foundation/LessonPractice';
import { Icon } from '@/components/Icon';
import { BlockGroupView, groupBlocks, groupJobs, LessonProvider, type BlockGroup } from '@/components/lesson/Blocks';
import { Rich } from '@/components/lesson/Math';
import { Summary, summaryJobs } from '@/components/lesson/Parts';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, useScheme } from '@/design/colors';
import { lessonsById, useFoundationLesson, useFoundationMap, type LessonDetail } from '@/lib/api/foundation';
import { isConverted, prewarm, texStats, type TexJob } from '@/lib/tex/engine';

// A part of a Foundation lesson, one a screen (the web's FoundationLesson
// after its Start): a step (its blocks: text, rules, figures, worked
// examples, "your turn", mistakes), the summary and the SAT note, or the
// practice. A strip of the parts at the top, Back and Next at the bottom;
// the hub (Start) is the screen under this one.
//
// A step is drawn a block at a time from the top, each block's formulas
// converted just before (lib/tex/engine `prewarm`, in slices that leave the
// screen free), so the first blocks show at once and the rest follow a frame
// apart; then the next part's are converted while the student reads, and the
// cache keeps every one, so going back and forth only draws.

export default function FoundationLessonPart() {
  const colors = useColors();
  const { lessonId, part } = useLocalSearchParams<{ lessonId: string; part: string }>();
  const lesson = useFoundationLesson(lessonId);
  const map = useFoundationMap();
  const d = lesson.data;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: d ? `Lesson ${d.lesson.number}` : 'Lesson' }} />
      {d ? (
        <LessonProvider value={{ d, lessonId }}>
          <Reader d={d} part={(partsOf(d) as string[]).includes(part) ? (part as Part) : partsOf(d)[0]!} />
        </LessonProvider>
      ) : lesson.isError ? (
        <View style={{ padding: 16 }}>
          <LessonError err={lesson.error} onRetry={() => void lesson.refetch()} lock={lessonsById(map.data).get(lessonId)?.lock} />
        </View>
      ) : (
        <View style={{ padding: 16, gap: 14 }}>
          <Skeleton height={44} radius={22} />
          <Skeleton height={420} radius={16} />
        </View>
      )}
    </View>
  );
}

function Reader({ d, part }: { d: LessonDetail; part: Part }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const map = useFoundationMap();
  const parts = partsOf(d);
  const at = parts.indexOf(part);
  const { keep } = useSavedPart(d.lesson.id);
  useEffect(() => {
    keep(part);
  }, [part]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (p: Part | 'start') => {
    if (p === 'start') {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: d.lesson.id } });
    } else router.setParams({ part: p });
  };
  const prev: Part | 'start' = at > 0 ? parts[at - 1]! : 'start';
  const next = at < parts.length - 1 ? parts[at + 1]! : null;
  const step = part !== 'summary' && part !== 'practice' ? Number(part) : null;

  return (
    <AboveKeyboard>
      <Strip d={d} part={part} go={go} />
      <ScrollView key={part} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 14 }}>
        {step != null ? (
          <Step d={d} n={step} next={next} />
        ) : part === 'summary' ? (
          <>
            <Summary d={d} />
            <NextLesson d={d} map={map.data} />
          </>
        ) : (
          <>
            <LessonPractice d={d} taughtOutside={!!lessonsById(map.data).get(d.lesson.id)?.taught_outside} />
            <NextLesson d={d} map={map.data} />
          </>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bar, paddingHorizontal: 12, paddingTop: 10, paddingBottom: insets.bottom + 10 }}>
        <FooterButton label={partLabel(prev)} back onPress={() => go(prev)} />
        {next ? <FooterButton label={partLabel(next)} onPress={() => go(next)} /> : <View />}
      </View>
    </AboveKeyboard>
  );
}

function FooterButton({ label, back = false, onPress }: { label: string; back?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={back ? `Back: ${label}` : `Next: ${label}`}
      style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, borderRadius: 22, borderWidth: back ? 1 : 0, borderColor: colors.lineStrong, backgroundColor: back ? (pressed ? colors.surface2 : colors.surface) : pressed ? colors.primaryDeep : colors.primary })}>
      {back && <Icon as={ArrowLeft} size={16} color={colors.ink} />}
      <Text variant="callout" weight="bold" style={{ color: back ? colors.ink : colors.onPrimary }}>
        {label}
      </Text>
      {!back && <Icon as={ArrowRight} size={16} color={colors.onPrimary} />}
    </Pressable>
  );
}

/** The parts of the lesson as a row of pills, the one on screen filled; it scrolls to keep that one in view. */
function Strip({ d, part, go }: { d: LessonDetail; part: Part; go: (p: Part | 'start') => void }) {
  const colors = useColors();
  const all: (Part | 'start')[] = ['start', ...partsOf(d)];
  const at = all.indexOf(part);
  const scroller = useRef<ScrollView>(null);
  const [xs, setXs] = useState<Record<string, number>>({});
  useEffect(() => {
    const x = xs[part];
    if (x != null) scroller.current?.scrollTo({ x: Math.max(0, x - 60), animated: true });
  }, [part, xs]);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.bg }}>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="Parts of the lesson" contentContainerStyle={{ gap: 4, paddingHorizontal: 12, paddingVertical: 8 }}>
        {all.map((p, i) => {
          const on = p === part;
          const title = p !== 'start' && p !== 'summary' && p !== 'practice' ? d.lesson.steps[Number(p) - 1]?.title : undefined;
          return (
            <Pressable
              key={p}
              onLayout={(e) => {
                const x = e.nativeEvent.layout.x;
                setXs((m) => (m[p] === x ? m : { ...m, [p]: x }));
              }}
              onPress={() => go(p)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${partLabel(p)}${title ? `: ${title.replace(/\\\(|\\\)/g, '')}` : ''}`}
              style={({ pressed }) => ({ height: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18, backgroundColor: on ? colors.primary : pressed ? colors.surface2 : 'transparent' })}>
              <Text variant="subhead" weight="bold" style={{ color: on ? colors.onPrimary : i < at ? colors.ink : colors.ink2 }}>
                {partLabel(p)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const GroupView = memo(BlockGroupView);

/** Blocks drawn in the first frame; the rest follow a block a frame, so the screen answers at once. */
const FIRST = 2;

/**
 * How many of a step's groups are drawn, counting up: each group's formulas
 * are converted first (instantly when the cache has them, as on a second
 * visit), then it is drawn, a group a frame.
 */
function useReady(key: string, jobs: TexJob[][], after: TexJob[]) {
  const theme = useScheme();
  const leading = (() => {
    let n = 0;
    while (n < Math.min(FIRST, jobs.length) && jobs[n]!.every((j) => isConverted(j))) n++;
    return n;
  })();
  const [state, setState] = useState({ key, n: leading });
  const n = state.key === key ? Math.max(state.n, leading) : leading;
  useEffect(() => {
    let live = true;
    const t0 = Date.now();
    void (async () => {
      for (let i = 0; i < jobs.length; i++) {
        await prewarm(jobs[i]!, theme);
        if (!live) return;
        if (i === 0 && __DEV__) console.log(`[foundation] ${key}: first block ready in ${Date.now() - t0} ms`);
        setState((s) => (s.key === key && s.n > i + 1 ? s : { key, n: i + 1 }));
        // The next group is drawn in the next frame.
        await new Promise((r) => setTimeout(r, 0));
        if (!live) return;
      }
      if (__DEV__) console.log(`[foundation] ${key}: ${jobs.flat().length} formulas drawn in ${Date.now() - t0} ms`, texStats());
      // The next part's, while this one is read.
      await prewarm(after, theme);
    })();
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return n;
}

function Step({ d, n, next }: { d: LessonDetail; n: number; next: Part | null }) {
  const colors = useColors();
  const title = d.lesson.steps[n - 1]?.title ?? '';
  const groups = useMemo<BlockGroup[]>(() => groupBlocks(d.content.steps[n - 1]?.blocks ?? []), [d, n]);
  const jobs = useMemo(() => groups.map((g) => groupJobs(d, g)), [d, groups]);
  const after = useMemo<TexJob[]>(() => (next == null ? [] : next === 'summary' ? summaryJobs(d) : next === 'practice' ? [] : groupBlocks(d.content.steps[Number(next) - 1]?.blocks ?? []).flatMap((g) => groupJobs(d, g))), [d, next]);
  const ready = useReady(`${d.lesson.id}/${n}`, jobs, after);
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Text variant="micro" style={{ color: colors.accent }}>
          Step {n} of {d.lesson.steps.length}
        </Text>
        <View accessibilityRole="header">
          <Rich text={title} size={19} bold />
        </View>
      </View>
      <View testID="step-blocks" style={{ gap: 18 }}>
        {groups.slice(0, ready).map((g, i) => (
          <GroupView key={i} g={g} />
        ))}
      </View>
      {ready < groups.length && (
        <View accessibilityRole="progressbar" accessibilityLabel="Preparing the step" style={{ alignItems: 'center', paddingVertical: 24 }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    </View>
  );
}
