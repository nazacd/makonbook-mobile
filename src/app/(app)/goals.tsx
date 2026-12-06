import { router } from 'expo-router';
import { ChevronRight, Star } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ScoreStepper } from '@/components/ScoreStepper';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { UniBadge } from '@/components/universities/parts';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { useGoals, useSaveGoals, type Goals } from '@/lib/api/learning';
import { useNow } from '@/lib/clock';
import { SAT_DATES } from '@/lib/satDates';
import { formatDate, schoolDate } from '@/lib/schedule';

// The student's SAT goal (a sheet from "Your SAT" on Home): a target per
// section, 200 to 800 in tens, and the test day, for Home's countdown. The
// SAT is held on a few fixed days a year, so the day is picked from those
// (lib/satDates.ts), not from a calendar.

export default function GoalsSheet() {
  const goals = useGoals();
  return (
    <View style={{ flex: 1 }}>
      <SheetHeader title="Your SAT goal" onClose={() => router.back()} closeLabel="Cancel" />
      {/* The form starts from the goal that is saved, so it waits for it: opened before the goal had loaded (from
          Mako's line, a slide or the sections sheet), it started from 650 and no date, and Save put those over the real ones. */}
      {goals.data ? (
        <GoalsForm goals={goals.data} />
      ) : goals.isError ? (
        <View style={{ paddingHorizontal: 20 }}>
          <ErrorState title="Couldn’t load your goal" message={describeError(goals.error)} onRetry={() => goals.refetch()} retrying={goals.isFetching} />
        </View>
      ) : (
        <View style={{ paddingHorizontal: 20, gap: 16 }}>
          <Skeleton height={20} radius={8} />
          <Skeleton height={112} radius={16} />
          <Skeleton height={58} radius={16} />
          <Skeleton height={120} radius={16} />
        </View>
      )}
    </View>
  );
}

function GoalsForm({ goals }: { goals: Goals }) {
  const colors = useColors();
  const save = useSaveGoals();
  const dream = goals.university ?? null;
  const today = schoolDate(useNow());
  const [math, setMath] = useState(goals.target_math ?? 650);
  const [rw, setRw] = useState(goals.target_rw ?? 650);
  const [date, setDate] = useState<string | null>(goals.exam_date ?? null);

  // The test days still ahead, and theirs if it isn't one of them (set on the web from a calendar).
  const days = SAT_DATES.filter((d) => d.date >= today);
  const own = date && !days.some((d) => d.date === date) ? date : null;

  const submit = () =>
    save.mutate(
      { target_math: math, target_rw: rw, exam_date: date },
      {
        onSuccess: () => {
          haptics.success();
          router.back();
        },
        onError: () => haptics.error(),
      },
    );

  return (
    <SheetScroll contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 16 }} keyboardShouldPersistTaps="handled">
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Set a target and your test day: Home counts down and shows how far your mock tests are.
      </Text>
      <View>
        <ScoreStepper label="Math" value={math} onChange={setMath} />
        <View style={{ height: 1, backgroundColor: colors.line }} />
        <ScoreStepper label="Reading & Writing" value={rw} onChange={setRw} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 16, backgroundColor: colors.accentTint, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text variant="callout" weight="semiBold" style={{ color: colors.accent }}>
          Total
        </Text>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {math + rw}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="callout" weight="semiBold" style={{ color: colors.ink2 }}>
          Test day
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {own && <Chip label={`${formatDate(own).slice(5)} ${own.slice(0, 4)}`} selected onPress={() => setDate(null)} />}
          {days.map((d) => (
            <Chip key={d.date} label={`${formatDate(d.date).slice(5)} ${d.date.slice(0, 4)}`} selected={date === d.date} onPress={() => setDate(date === d.date ? null : d.date)} />
          ))}
          <Chip label="Not decided" selected={date === null} onPress={() => setDate(null)} />
        </View>
        {days.some((d) => d.expected) && (
          <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
            Days after {formatDate(days.find((d) => !d.expected)?.date ?? today).slice(5)} are expected; College Board confirms them later.
          </Text>
        )}
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="callout" weight="semiBold" style={{ color: colors.ink2 }}>
          Dream university
        </Text>
        {/* Chosen among the universities: its page has "Make it my dream". */}
        <Tappable
          onPress={() => {
            router.back();
            if (dream) router.push({ pathname: '/universities/[id]', params: { id: dream.id } });
            else router.push('/universities');
          }}
          radius={14}
          surfaceStyle={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 8 }}
          accessibilityRole="button"
          accessibilityLabel={dream ? `Dream university: ${dream.name}. Opens its page` : 'Choose a dream university'}>
          {dream ? <UniBadge id={dream.id} name={dream.name} logo={dream.logo_url} size={36} dream /> : <Icon as={Star} size={20} color={colors.ink3} />}
          <View style={{ flex: 1 }}>
            <Text variant="callout" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
              {dream ? dream.name : 'Not chosen yet'}
            </Text>
            <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
              {dream ? 'See its page, or look for another' : 'Look through the universities and pick one'}
            </Text>
          </View>
          <Icon as={ChevronRight} size={18} color={colors.ink3} />
        </Tappable>
      </View>
      {save.isError && <Notice tone="error" message={describeError(save.error)} />}
      <Button label="Save" onPress={submit} loading={save.isPending} />
    </SheetScroll>
  );
}
