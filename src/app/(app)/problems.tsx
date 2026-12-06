import { useQueries } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Clock, RotateCw, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ModalSafeArea } from '@/components/ModalSafeArea';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { ProgressBar } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { foldersOf, questionPlace, sameFolder } from '@/components/training/AskLater';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { parkReasonLabel, useDeleteParked, useParked, useSaveParked, type ParkedInput, type ParkedQuestion } from '@/lib/api/learning';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { readPackage } from '@/lib/practice/files';
import type { Package, PackageQuestion } from '@/lib/practice/types';
import { relativeDay } from '@/lib/schedule';

// Problem questions (the web's): the questions a student parked with "Ask
// later", waiting until they are sorted out. Each row shows the question it
// points at (from its test's package, when that test is on the phone);
// opening one goes through them one at a time, with a line for the fix.

type Status = ParkedQuestion['status'];
type Found = { pkg?: Package | null; question?: PackageQuestion; loading: boolean };
const LETTERS = ['A', 'B', 'C', 'D'] as const;

/** What the API takes back for a parked question, changed by `change`. */
function parkedInput(p: ParkedQuestion, change: Partial<ParkedInput> = {}): ParkedInput & { id: string } {
  const { id, test, version, subject, module, position, question_id, folder, reason, note, fix, status } = p;
  return { id, test, version, subject, module, position, question_id, folder, reason, note, fix, status, ...change };
}

const findQuestion = (pkg: Package, p: ParkedQuestion) =>
  pkg.sections
    .find((s) => s.subject === p.subject)
    ?.modules.find((m) => m.module === p.module)
    ?.questions.find((q) => q.position === p.position);

/** The content format as one line of plain text: no images or markup; formulas kept as they are written, without their marks. */
function plainText(src: string): string {
  return src
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\\[([]|\\[)\]]/g, '')
    .replace(/\\(?:frac|dfrac|tfrac)\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/<\/?u>/g, '')
    .replace(/[*{}|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function ProblemQuestionsScreen() {
  const colors = useColors();
  const parked = useParked();
  const now = useNow();
  const save = useSaveParked();
  const remove = useDeleteParked();
  const [tab, setTab] = useState<Status>('waiting');
  const [folder, setFolder] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ ids: string[]; at: number } | null>(null);

  const items = parked.data ?? [];
  // One package per test version parked from, for the question text.
  const versions = [...new Map(items.map((p) => [`${p.test}@${p.version}`, p])).values()];
  const packages = useQueries({ queries: versions.map((p) => ({ queryKey: ['practice-package', p.test, p.version], queryFn: () => readPackage(p.test, p.version), staleTime: Infinity })) });
  const found = (p: ParkedQuestion): Found => {
    const i = versions.findIndex((v) => v.test === p.test && v.version === p.version);
    const pkg = packages[i]?.data;
    return { pkg, question: pkg ? findQuestion(pkg, p) : undefined, loading: !!packages[i]?.isPending };
  };

  const folders = foldersOf(items);
  const active = folder != null && folders.some((f) => sameFolder(f, folder)) ? folder : null;
  const inFolder = (p: ParkedQuestion) => active == null || sameFolder(p.folder, active);
  const waiting = items.filter((p) => p.status === 'waiting');
  const sorted = items.filter((p) => p.status === 'sorted');
  const shown = items.filter((p) => p.status === tab && inFolder(p));
  const busyId = save.isPending ? save.variables?.id : remove.isPending ? remove.variables : undefined;
  const failed = save.error ?? remove.error;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={parked.isRefetching} onRefresh={() => parked.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Questions you parked with “Ask later”, to bring to class. Write the fix in one line once you get it.
      </Text>
      {parked.isPending ? (
        <>
          <Skeleton height={44} radius={22} />
          <Skeleton height={120} radius={20} />
          <Skeleton height={120} radius={20} />
        </>
      ) : parked.isError && !parked.data ? (
        <ErrorState title="Couldn’t load your questions" message={describeError(parked.error)} onRetry={() => parked.refetch()} retrying={parked.isFetching} />
      ) : items.length === 0 ? (
        <View style={{ paddingTop: 24 }}>
          <EmptyState picture="emptySaved" title="Nothing parked" message="In a Training Hall session, press “Ask later” on a question you want to ask about. It waits here." />
        </View>
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="headline" style={{ color: colors.ink }}>
                {waiting.length === 0 ? 'Nothing waiting' : `${waiting.length} waiting`}
              </Text>
              <Text variant="subhead" style={{ color: colors.good, fontVariant: ['tabular-nums'] }}>
                {sorted.length} sorted
              </Text>
            </View>
            <View style={{ marginTop: 10 }}>
              <ProgressBar value={items.length ? sorted.length / items.length : 0} fill="fillGood" accessibilityLabel="Sorted out" />
            </View>
            {waiting.length > 0 && (
              <Button
                label={`Go through the ${waiting.filter(inFolder).length || waiting.length} waiting`}
                variant="tonal"
                onPress={() => {
                  const queue = waiting.filter(inFolder).length ? waiting.filter(inFolder) : waiting;
                  setFocus({ ids: queue.map((p) => p.id), at: 0 });
                }}
                style={{ marginTop: 14 }}
              />
            )}
          </Card>

          <SegmentedControl
            accessibilityLabel="Which questions"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'waiting', label: 'Waiting', count: waiting.length || undefined },
              { value: 'sorted', label: 'Sorted', count: sorted.length || undefined },
            ]}
          />
          {folders.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Folder">
              <Chip label="Every folder" selected={active == null} onPress={() => setFolder(null)} />
              {folders.map((f) => (
                <Chip key={f} label={f} selected={active != null && sameFolder(active, f)} onPress={() => setFolder(f)} />
              ))}
            </View>
          )}
          {failed && <Notice tone="error" message={describeError(failed)} />}

          {shown.length === 0 ? (
            <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', paddingVertical: 24 }}>
              {tab === 'waiting' ? 'Nothing waiting here. Nice.' : 'Nothing sorted out here yet.'}
            </Text>
          ) : (
            shown.map((p) => {
              const f = found(p);
              const title = f.pkg?.title ?? p.test;
              const busy = busyId === p.id;
              return (
                <Card key={p.id} padding={0}>
                  <Tappable
                    onPress={() => setFocus({ ids: shown.map((x) => x.id), at: shown.indexOf(p) })}
                    surfaceStyle={{ padding: 16, gap: 4, borderLeftWidth: 3, borderLeftColor: p.status === 'waiting' ? colors.info : colors.fillGood }}
                    accessibilityRole="button"
                    accessibilityLabel={`${p.folder}: ${parkReasonLabel(p.reason)}. Opens it`}>
                    <Text variant="micro" style={{ color: colors.info }}>
                      {p.folder}
                    </Text>
                    <Text variant="headline" style={{ color: colors.ink }}>
                      {parkReasonLabel(p.reason)}
                    </Text>
                    {f.question ? (
                      <Text variant="subhead" numberOfLines={2} style={{ color: colors.ink }}>
                        {plainText(f.question.stem)}
                      </Text>
                    ) : f.loading ? (
                      <Skeleton width="70%" height={14} />
                    ) : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, marginTop: 4 }}>
                      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                        {questionPlace({ title, subject: p.subject, module: p.module, position: p.position })} ·
                      </Text>
                      <Icon as={Clock} size={12} color={colors.ink3} />
                      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                        {relativeDay(Date.parse(p.created_at), now)}
                      </Text>
                    </View>
                    {!!p.fix && (
                      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 4 }}>
                        <Text variant="footnote" weight="bold" style={{ color: colors.good }}>
                          Fix:{' '}
                        </Text>
                        {p.fix}
                      </Text>
                    )}
                  </Tappable>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
                    {p.status === 'waiting' ? (
                      <Button label="I get it now" variant="plain" icon={Check} loading={busy} onPress={() => save.mutate(parkedInput(p, { status: 'sorted' }), { onSuccess: () => haptics.success() })} />
                    ) : (
                      <Button label="Still stuck" variant="plain" icon={RotateCw} loading={busy} onPress={() => save.mutate(parkedInput(p, { status: 'waiting' }))} />
                    )}
                    <View style={{ flex: 1 }} />
                    <Pressable
                      onPress={() => confirm({ title: 'Delete this question?', message: 'It comes off your Problem questions.', confirm: 'Delete', destructive: true, onConfirm: () => remove.mutate(p.id) })}
                      disabled={busy}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel="Delete"
                      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.badTint : 'transparent' })}>
                      <Icon as={Trash2} size={18} color={colors.ink3} />
                    </Pressable>
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}
      {focus && <Focus ids={focus.ids} start={focus.at} items={items} found={found} onClose={() => setFocus(null)} />}
    </ScrollView>
  );
}

// The parked questions one at a time, the question drawn in full, a line for
// the fix, and ‹ › to move between them. The list is fixed when it opens, so
// a question sorted out stays in place behind ‹.
function Focus({ ids, start, items, found, onClose }: { ids: string[]; start: number; items: ParkedQuestion[]; found: (p: ParkedQuestion) => Found; onClose: () => void }) {
  const colors = useColors();
  const list = ids.map((id) => items.find((p) => p.id === id)).filter((p): p is ParkedQuestion => !!p);
  const [at, setAt] = useState(start);
  const i = Math.min(at, list.length - 1);
  const item = list[i];
  const [fix, setFix] = useState(item?.fix ?? '');
  const save = useSaveParked();
  const reduceMotion = useReducedMotion();
  if (!item) return null;
  const f = found(item);
  const q = f.question;
  const title = f.pkg?.title ?? item.test;

  const go = (next: number) => {
    if (next < 0 || next >= list.length) return onClose();
    setAt(next);
    setFix(list[next]!.fix);
    save.reset();
  };
  const gotIt = () => save.mutate(parkedInput(item, { fix: fix.trim(), status: 'sorted' }), { onSuccess: () => (haptics.success(), go(i + 1)) });
  const stillStuck = () => {
    if (item.status === 'waiting' && fix.trim() === item.fix) return go(i + 1);
    save.mutate(parkedInput(item, { fix: fix.trim(), status: 'waiting' }), { onSuccess: () => go(i + 1) });
  };

  return (
    <Modal visible animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <ModalSafeArea>
        <View style={{ flex: 1, backgroundColor: colors.paper }}>
          <SafeAreaView style={{ flex: 1 }}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
              <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 4, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                <View style={{ flex: 1 }}>
                  <Text variant="micro" numberOfLines={1} style={{ color: colors.info }}>
                    {item.folder}
                  </Text>
                  <Text variant="caption" weight="medium" style={{ color: item.status === 'sorted' ? colors.good : colors.ink3, fontVariant: ['tabular-nums'] }}>
                    {i + 1} of {list.length}
                    {item.status === 'sorted' ? ' · Sorted' : ''}
                  </Text>
                </View>
                <Pressable onPress={() => go(i - 1)} disabled={i === 0} hitSlop={4} accessibilityRole="button" accessibilityLabel="Previous question" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: i === 0 ? 0.3 : 1 }}>
                  <Icon as={ChevronLeft} size={22} color={colors.ink} />
                </Pressable>
                <Pressable onPress={() => go(i + 1)} disabled={i === list.length - 1} hitSlop={4} accessibilityRole="button" accessibilityLabel="Next question" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: i === list.length - 1 ? 0.3 : 1 }}>
                  <Icon as={ChevronRight} size={22} color={colors.ink} />
                </Pressable>
                <Pressable onPress={onClose} hitSlop={4} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon as={X} size={22} color={colors.ink} />
                </Pressable>
              </View>

              <ScrollView key={item.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
                <View style={{ gap: 2 }}>
                  <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
                    {parkReasonLabel(item.reason)}
                  </Text>
                  {!!item.note && (
                    <Text variant="footnote" style={{ color: colors.ink2, fontStyle: 'italic' }}>
                      {item.note}
                    </Text>
                  )}
                </View>
                {q && f.pkg ? (
                  <>
                    {!!q.passage && (
                      <View style={{ borderRadius: 12, backgroundColor: colors.paper2, padding: 14 }}>
                        <RichContent text={q.passage} images={f.pkg.images} />
                      </View>
                    )}
                    <RichContent text={q.stem} images={f.pkg.images} fontSize={17} />
                    {q.type === 'mcq' && q.choices && (
                      <View style={{ gap: 8 }} accessibilityLabel="Answer choices">
                        {LETTERS.filter((l) => q.choices![l] != null).map((l) => (
                          <View key={l} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 12, paddingVertical: 8 }}>
                            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.ink2 }}>
                              <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
                                {l}
                              </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <RichContent text={q.choices![l]} images={f.pkg!.images} displayMath />
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </>
                ) : f.loading ? (
                  <Skeleton height={160} radius={12} />
                ) : (
                  <Notice tone="info" message={`The question itself isn’t on this phone: download ${title} under Practice to see it here.`} />
                )}
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  {questionPlace({ title, subject: item.subject, module: item.module, position: item.position })}
                </Text>
              </ScrollView>

              <View style={{ gap: 10, padding: 16, backgroundColor: colors.bar, borderTopWidth: 1, borderTopColor: colors.line }}>
                {save.isError && <Notice tone="error" message={describeError(save.error)} />}
                <TextField label="The fix, in one line" value={fix} onChangeText={setFix} maxLength={300} returnKeyType="done" onSubmitEditing={gotIt} on="surface" />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button label="Still stuck" variant="secondary" icon={RotateCw} onPress={stillStuck} disabled={save.isPending} style={{ flex: 1 }} />
                  <Button label="I get it now" icon={Check} onPress={gotIt} loading={save.isPending} style={{ flex: 1 }} />
                </View>
              </View>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </View>
      </ModalSafeArea>
    </Modal>
  );
}
