import * as Crypto from 'expo-crypto';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookOpenCheck, Calculator, ChevronRight, CircleCheck, CloudOff, Download, History, Lightbulb, Pause, Play, RotateCcw, Timer, Trash2, Trophy, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { MoreMenu, type MenuItem } from '@/components/MoreMenu';
import { Notice } from '@/components/Notice';
import { Expect, Fact } from '@/components/assessment/before';
import { SectionTile } from '@/components/shell/SectionTile';
import { SECTIONS } from '@/components/shell/sections';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useConnection } from '@/lib/api/connection';
import { describeError } from '@/lib/api/errors';
import { confirm } from '@/lib/confirm';
import { useCatalog, useDownloads, useDownloadTest, useLocalAttempts, usePackage, useRemoveDownload, useRuns, useRunStore } from '@/lib/practice/hooks';
import { formatBytes, newRun, SUBJECT_LABEL, testName } from '@/lib/practice/run';
import type { Subject } from '@/lib/practice/types';

// The Digital SAT's sections: two modules each, 32 min for Reading and Writing
// and 35 for Math. Shown until the test's package (with its own times) is on
// the phone, since the catalogue has no times.
const SAT_MINUTES: Record<Subject, number> = { english: 64, math: 70 };

/** "2 h 14 min", or "64 min" under an hour (or always, when `short`). */
function duration(minutes: number, short = false): string {
  if (short || minutes < 60) return `${minutes} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`;
}

// One test, before it is taken (after the SATASHKENT app's page before a
// test): what it is, what to take (the full test or one section), the facts,
// what to expect, and one button in the footer, which downloads or updates
// the test, continues one in progress, or starts what was chosen.
export default function PracticeTestScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { code } = useLocalSearchParams<{ code: string }>();
  const runStore = useRunStore();
  const catalog = useCatalog();
  const downloads = useDownloads();
  const runs = useRuns();
  const attempts = useLocalAttempts();
  const download = useDownloadTest();
  const remove = useRemoveDownload();
  const { offline } = useConnection();
  const [what, setWhat] = useState<'full' | Subject>('full');

  const test = catalog.data?.find((t) => t.code === code);
  const local = downloads.data?.[code];
  const pkg = usePackage(code, local?.version);
  const run = runs.data?.[code];
  const mine = (attempts.data ?? []).filter((a) => a.code === code); // newest first
  const lastFull = mine.find((a) => a.total != null);
  const title = testName(test?.title ?? local?.title ?? code);
  const update = !!(local && test?.version && test.version > local.version);
  const ready = !!(local && pkg.data);
  const minutes = (subject?: Subject) =>
    pkg.data
      ? pkg.data.sections.filter((s) => !subject || s.subject === subject).reduce((n, s) => n + s.modules.reduce((m, mod) => m + mod.minutes, 0), 0)
      : subject
        ? SAT_MINUTES[subject]
        : SAT_MINUTES.english + SAT_MINUTES.math;

  const begin = async (sections: Subject[]) => {
    if (!pkg.data) return;
    await runStore.save(newRun(pkg.data, sections, Crypto.randomUUID(), new Date()));
    router.push({ pathname: '/practice/run/[code]', params: { code } });
  };
  // One test in progress per test on the phone: starting another asks first.
  const start = (sections: Subject[]) =>
    run
      ? confirm({
          title: 'Discard your progress?',
          message: 'The answers you gave in this attempt are deleted.',
          confirm: 'Discard',
          cancel: 'Keep',
          destructive: true,
          onConfirm: () => void begin(sections),
        })
      : void begin(sections);
  const discard = () =>
    confirm({
      title: 'Discard your progress?',
      message: 'The answers you gave in this attempt are deleted.',
      confirm: 'Discard',
      cancel: 'Keep',
      destructive: true,
      onConfirm: async () => {
        await runStore.clear(code);
      },
    });
  const startDownload = () =>
    download.mutate(code, {
      onSuccess: () => haptics.success(),
      // The reason shows above the button.
      onError: () => haptics.error(),
    });

  const menu: MenuItem[] = run
    ? [{ label: 'Discard progress', icon: RotateCcw, destructive: true, onPress: discard }]
    : local
      ? [
          ...(update && ready ? [{ label: 'Start without updating', icon: Play, onPress: () => start(['english', 'math']) }] : []),
          {
            label: 'Remove from phone',
            icon: Trash2,
            destructive: true,
            onPress: () =>
              confirm({
                title: 'Remove this test from your phone?',
                message: 'Your results stay. You can download it again any time.',
                confirm: 'Remove',
                destructive: true,
                onConfirm: () => remove.mutate(code),
              }),
          },
        ]
      : [];

  const action = run
    ? { label: 'Continue', onPress: () => router.push({ pathname: '/practice/run/[code]', params: { code } }) }
    : !local || update
      ? {
          label: download.isPending
            ? download.progress?.total
              ? `Downloading images ${download.progress.done} of ${download.progress.total}…`
              : 'Downloading…'
            : `${update ? 'Update' : 'Download'} · ${formatBytes(test?.bytes ?? 0)}`,
          onPress: startDownload,
          loading: download.isPending && !download.progress?.total,
          disabled: download.isPending || !test?.version || offline,
        }
      : { label: `Start · ${what === 'full' ? 'full test' : SUBJECT_LABEL[what]}`, onPress: () => start(what === 'full' ? ['english', 'math'] : [what]), disabled: !ready };
  const count = (w: 'full' | Subject) => (w === 'full' ? test?.questions : test?.[w]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* No menu, no button: iOS 26 gives even an empty one its circle of glass. */}
      <Stack.Screen options={{ title: '', headerRight: menu.length > 0 ? () => <MoreMenu items={menu} /> : undefined }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 }}>
        {/* What it is, before anything is asked: the mark, the kind, the name. */}
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <SectionTile icon={SECTIONS.tests.icon} hue={SECTIONS.tests.hue} size={76} />
          {/* In a view of its own: a chip keeps to the start of its row otherwise. */}
          <View>
            <Chip label="Mock test" icon={SECTIONS.tests.icon} />
          </View>
          <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center' }}>
            {title}
          </Text>
        </View>
        {update && !run && <Notice tone="warning" message="Teachers corrected some questions. Update it before you start." />}

        {run ? (
          <View accessible accessibilityLabel={`In progress: ${progressLine(run.sections, run.stage)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentTint, padding: 14 }}>
            <Icon as={Play} size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text variant="micro" style={{ color: colors.accent }}>
                In progress
              </Text>
              <Text variant="headline" style={{ color: colors.ink }}>
                {progressLine(run.sections, run.stage)}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                Your answers are saved. Pick up where you stopped.
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="What to take">
            <Text variant="micro" style={{ color: colors.ink2 }}>
              What to take
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['full', 'english', 'math'] as const).map((w) => {
                const on = what === w;
                const off = w !== 'full' && test != null && test[w] === 0;
                return (
                  <Tappable key={w} onPress={() => setWhat(w)} disabled={off} radius={14} style={{ flex: 1, opacity: off ? 0.4 : 1 }} surfaceStyle={{ minHeight: 84, justifyContent: 'center', gap: 2, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, paddingHorizontal: 10, paddingVertical: 10 }} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: off }} accessibilityLabel={`${w === 'full' ? 'Full test' : SUBJECT_LABEL[w]}, ${duration(minutes(w === 'full' ? undefined : w))}${count(w) ? `, ${count(w)} questions` : ''}`}>
                    <Text variant="footnote" weight="bold" numberOfLines={1} style={{ color: on ? colors.accent : colors.ink }}>
                      {w === 'full' ? 'Full test' : w === 'english' ? 'R&W' : 'Math'}
                    </Text>
                    <Text variant="headline" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                      {duration(minutes(w === 'full' ? undefined : w), w !== 'full')}
                    </Text>
                    {count(w) != null && (
                      <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                        {count(w)} questions
                      </Text>
                    )}
                  </Tappable>
                );
              })}
            </View>
          </View>
        )}

        {/* The facts, as rows. */}
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 }}>
          <Fact icon={Timer} label="Timed like" value="The Digital SAT" />
          <Fact icon={Calculator} label="Calculator" value="Desmos, in Math" />
          <Fact icon={local ? CircleCheck : Download} label="On this phone" value={local ? (update ? 'An older version' : 'Yes: works offline') : `Not yet · ${formatBytes(test?.bytes ?? 0)}`} last={!lastFull} />
          {lastFull && (
            <Pressable onPress={() => router.push({ pathname: '/practice/result/[id]', params: { id: lastFull.id } })} accessibilityRole="button" accessibilityLabel={`Last full test: ${lastFull.total}. Opens the result`}>
              <Fact icon={Trophy} label="Last full test" value={String(lastFull.total)} last link />
            </Pressable>
          )}
        </View>

        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon as={Lightbulb} size={18} color={colors.accent} />
            <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
              What to expect
            </Text>
          </View>
          <Expect icon={Bookmark}>Mark questions to come back to, and cross out choices you rule out.</Expect>
          <Expect icon={CloudOff}>Your answers are saved as you go, with or without the internet.</Expect>
          <Expect icon={Pause}>Leave, and the clock pauses: you continue where you stopped.</Expect>
          <Expect icon={BookOpenCheck}>Afterwards, every question comes with its explanation.</Expect>
        </View>

        {mine.length > 0 && (
          <Tappable onPress={() => router.push({ pathname: '/practice/history/[code]', params: { code } })} radius={14} surfaceStyle={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 }} accessibilityRole="button" accessibilityLabel={`History, ${mine.length} ${mine.length === 1 ? 'attempt' : 'attempts'}`}>
            <Icon as={History} size={18} color={colors.ink2} />
            <Text variant="subhead" weight="bold" style={{ color: colors.ink, flex: 1 }}>
              History
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {mine.length} {mine.length === 1 ? 'attempt' : 'attempts'}
            </Text>
            <Icon as={ChevronRight} size={16} color={colors.ink3} />
          </Tappable>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, gap: 10 }}>
        {download.isError && <Notice tone="error" message={describeError(download.error)} />}
        {(!local || update) && offline ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon as={WifiOff} size={16} color={colors.ink3} />
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {update ? 'Updating' : 'Downloading'} needs internet.
            </Text>
          </View>
        ) : !local && !download.isPending ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon as={Download} size={16} color={colors.ink3} />
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              Download once, then take it offline.
            </Text>
          </View>
        ) : null}
        <Button label={action.label} onPress={action.onPress} loading={'loading' in action ? action.loading : false} disabled={action.disabled} />
      </View>
    </View>
  );
}

/** "Math, Part 1" for one section, "Full test, Part 3" for both. */
function progressLine(sections: Subject[], stage: number): string {
  return `${sections.length > 1 ? 'Full test' : SUBJECT_LABEL[sections[0]!]}, Part ${stage + 1}`;
}
