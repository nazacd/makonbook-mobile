import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, Clock, Crown, Gift, Hourglass, ListChecks, Lock, ShieldCheck, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { StartsIn, StatusChips, TimeLeft } from '@/components/competitions/parts';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { apiUrl } from '@/lib/api/client';
import { statusAt, useCompetition, useCompetitionBoard, useStartCompetition, type BoardEntry, type Competition } from '@/lib/api/competitions';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { assessmentKey } from '@/lib/api/roadmaps';
import { dueLong } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';

// A competition (the web's "/competitions/:id"): what it is and when, the
// student's one attempt (start, continue, or the result), the board, refreshed
// while it is live, and the rules. The board leads with a podium, and the
// student's own place stays at the bottom of the screen (after the SATASHKENT
// app's).
export default function CompetitionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const q = useCompetition(id);
  const now = useNow() + (q.data?.skew ?? 0);
  const c = q.data?.competition;
  const status = c ? statusAt(c, now) : 'upcoming';
  const board = useCompetitionBoard(id, status === 'live');
  const mine = board.data?.me;

  if (q.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={240} radius={20} />
        <Skeleton height={300} radius={20} />
      </View>
    );
  }
  if (q.isError || !c) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <ErrorState title="Couldn’t load this competition" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: (mine ? 96 : 24) + insets.bottom, gap: 14 }}>
        <Card>
          <StatusChips c={c} status={status} detail />
          <Text variant="title" accessibilityRole="header" style={{ color: colors.title, marginTop: 10 }}>
            {c.title}
          </Text>
          {!!c.description && (
            <Text variant="body" style={{ color: colors.ink2, marginTop: 6 }}>
              {c.description}
            </Text>
          )}
          {!!c.prize && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, borderRadius: 14, backgroundColor: colors.accentTint, padding: 12 }}>
              <Icon as={Gift} size={20} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="micro" style={{ color: colors.accent }}>
                  Prize
                </Text>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink, marginTop: 2 }}>
                  {c.prize}
                </Text>
              </View>
            </View>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, marginTop: 16 }}>
            <Fact icon={CalendarClock} label="Opens" value={dueLong(c.starts_at)} />
            <Fact icon={Hourglass} label="Closes" value={dueLong(c.ends_at)} />
            <Fact icon={ListChecks} label="Questions" value={String(c.questions)} />
            <Fact icon={Clock} label="Time limit" value={`${c.minutes} min`} />
          </View>
          <Attempt c={c} status={status} skew={q.data.skew} now={now} />
        </Card>

        <Board status={status} board={board} />
        <Rules minutes={c.minutes} />
      </ScrollView>

      {mine && (
        // Their own place, always in sight.
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 12 }}>
          <View accessible accessibilityLabel={`Your position: ${mine.rank}. ${mine.correct} of ${mine.total} right`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, borderCurve: 'continuous', backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' }}>
              <Text variant="callout" weight="bold" style={{ color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                {mine.rank}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="caption" style={{ color: colors.onPrimary, opacity: 0.85 }}>
                Your position
              </Text>
              <Text variant="callout" weight="bold" numberOfLines={1} style={{ color: colors.onPrimary }}>
                {mine.name}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="callout" weight="bold" style={{ color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                {mine.correct}/{mine.total}
              </Text>
              <Text variant="caption" style={{ color: colors.onPrimary, opacity: 0.85, fontVariant: ['tabular-nums'] }}>
                {minutes(mine.seconds)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

function Fact({ icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ width: '50%', paddingRight: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Icon as={icon} size={13} color={colors.ink3} />
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          {label}
        </Text>
      </View>
      <Text variant="subhead" weight="bold" style={{ color: colors.ink, marginTop: 2 }}>
        {value}
      </Text>
    </View>
  );
}

/** What the student can do now: start, continue, see their result, or wait. */
function Attempt({ c, status, skew, now }: { c: Competition; status: Competition['status']; skew: number; now: number }) {
  const colors = useColors();
  const queryClient = useQueryClient();
  const me = useMe().data;
  const start = useStartCompetition();
  const student = me?.kind === 'student';
  const mine = c.mine;
  // The attempt is read fresh: the server may have graded it since (its time ran out), and a kept open copy would run a clock at zero.
  const openAttempt = (id: string) => {
    queryClient.removeQueries({ queryKey: assessmentKey(id) });
    router.push({ pathname: '/assessment/[id]', params: { id } });
  };
  const ask = () =>
    confirm({
      title: 'Start now?',
      message: `You have ${c.minutes} minutes from now${Date.parse(c.ends_at) - now < c.minutes * 60_000 ? `, or less: it closes at ${dueLong(c.ends_at)}` : ''}. The clock keeps running if you leave, and this is your only try.`,
      confirm: 'Start the clock',
      cancel: 'Not yet',
      onConfirm: () =>
        start.mutate(c.id, {
          onSuccess: (a) => router.push({ pathname: '/assessment/[id]', params: { id: a.id } }),
          onError: () => haptics.error(),
        }),
    });

  const line = (children: ReactNode) => (
    <Text variant="subhead" style={{ color: colors.ink2 }}>
      {children}
    </Text>
  );
  let body: ReactNode;
  if (mine?.finished) {
    body = (
      <>
        {line(
          <>
            You handed in <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>{mine.correct}</Text> of {mine.total} right{status === 'ended' ? '.' : '. Answers open when it closes.'}
          </>,
        )}
        <Button label="Your result" onPress={() => openAttempt(mine.assessment_id)} />
      </>
    );
  } else if (mine && status === 'live') {
    body = (
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {line('Your attempt is open:')}
          <TimeLeft deadline={Date.parse(mine.deadline)} skew={skew} />
          {line('left')}
        </View>
        <Button label="Continue" onPress={() => openAttempt(mine.assessment_id)} />
      </>
    );
  } else if (status === 'upcoming') {
    body = <StartsIn at={Date.parse(c.starts_at)} skew={skew} />;
  } else if (status === 'live' && student) {
    body = (
      <>
        {line(`Open now. Start when you have ${c.minutes} minutes to spare.`)}
        <Button label="Take part" onPress={ask} loading={start.isPending} />
      </>
    );
  } else if (status === 'live') {
    body = line('Open now for students. The board on this page updates as they hand in.');
  } else {
    body = line(`This competition has closed${student ? ' and you didn’t take part' : ''}.`);
  }
  return (
    <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line, gap: 12 }}>
      {body}
      {start.isError && <Notice tone="error" message={describeError(start.error)} />}
    </View>
  );
}

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// The medals: gold, silver, bronze, the same in both themes.
const MEDAL = [
  { bg: '#e8b923', fg: '#3d2c00' },
  { bg: '#c4ccd6', fg: '#253041' },
  { bg: '#d08a52', fg: '#3b1d06' },
];

function Board({ status, board }: { status: Competition['status']; board: ReturnType<typeof useCompetitionBoard> }) {
  const colors = useColors();
  const live = status === 'live';
  const b = board.data;
  const entries = b?.entries ?? [];
  const top = [1, 2, 3].map((rank) => entries.find((e) => e.rank === rank));
  const rest = entries.filter((e) => e.rank > 3);
  return (
    <Card tint="pink">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardLabel icon={Trophy} label="Board" hue="pink" />
        {b && (
          <View accessible accessibilityLabel={`${b.participants} taken part`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon as={Users} size={14} color={colors.ink3} />
            <Text variant="footnote" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
              {b.participants}
            </Text>
          </View>
        )}
      </View>
      {live && (
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 4 }}>
          Updates every 15 seconds as students hand in.
        </Text>
      )}
      {status === 'upcoming' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <Icon as={Lock} size={16} color={colors.ink2} />
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            The board fills once it opens.
          </Text>
        </View>
      ) : board.isPending ? (
        <View style={{ gap: 8, marginTop: 14 }}>
          <Skeleton height={120} radius={16} />
          <Skeleton height={40} />
          <Skeleton height={40} />
        </View>
      ) : board.isError ? (
        <View style={{ marginTop: 14 }}>
          <Notice tone="error" message={describeError(board.error)} />
        </View>
      ) : entries.length === 0 && !live ? (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 14 }}>
          Nobody took part.
        </Text>
      ) : (
        <>
          {/* The podium: second, first, third. While it is live an empty step is a place still open. */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 16, borderRadius: 16, backgroundColor: colors.surface2, paddingVertical: 14, paddingHorizontal: 6 }}>
            <Step e={top[1]} rank={2} />
            <Step e={top[0]} rank={1} />
            <Step e={top[2]} rank={3} />
          </View>
          {entries.length === 0 && (
            <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12, textAlign: 'center' }}>
              Nobody has handed in yet. Be the first.
            </Text>
          )}
          {rest.length > 0 && (
            <View style={{ marginTop: 8 }} accessibilityRole="list">
              {rest.map((e) => (
                <Row key={`${e.rank}-${e.name}`} e={e} />
              ))}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

/** A place on the podium: the picture ringed in the medal's colour, the place, the name, the score. */
function Step({ e, rank }: { e?: BoardEntry; rank: 1 | 2 | 3 }) {
  const colors = useColors();
  const medal = MEDAL[rank - 1]!;
  const size = rank === 1 ? 68 : 54;
  const [first = '', last = ''] = (e?.name ?? '').split(' ');
  return (
    <View accessible accessibilityLabel={e ? `Place ${rank}: ${e.name}${e.me ? ' (you)' : ''}, ${e.correct} of ${e.total} right in ${minutes(e.seconds)}` : `Place ${rank}: open`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      {rank === 1 && <Icon as={Crown} size={22} color={medal.bg} />}
      <View style={{ width: size + 8, height: size + 8, borderRadius: (size + 8) / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: medal.bg, borderStyle: e ? 'solid' : 'dashed' }}>
        {e ? <Avatar kind="student" firstName={first} lastName={last} id={e.rank} size={size} photoUrl={apiUrl(e.photo_url) ?? undefined} /> : null}
      </View>
      <View style={{ marginTop: -14, borderRadius: 999, backgroundColor: medal.bg, paddingHorizontal: 8, paddingVertical: 1 }}>
        <Text variant="caption" style={{ color: medal.fg, fontVariant: ['tabular-nums'] }}>
          #{rank}
        </Text>
      </View>
      <Text variant="footnote" weight="bold" numberOfLines={1} style={{ color: e?.me ? colors.accent : e ? colors.ink : colors.ink3, maxWidth: '100%' }}>
        {e ? (e.me ? 'You' : first || e.name) : 'Open'}
      </Text>
      {e && (
        <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {e.correct}/{e.total} · {minutes(e.seconds)}
        </Text>
      )}
    </View>
  );
}

function Row({ e }: { e: BoardEntry }) {
  const colors = useColors();
  const [first = '', last = ''] = e.name.split(' ');
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`Place ${e.rank}: ${e.name}${e.me ? ' (you)' : ''}, ${e.correct} of ${e.total} right in ${minutes(e.seconds)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8, backgroundColor: e.me ? colors.accentTint : 'transparent' }}>
      <Text variant="footnote" weight="bold" style={{ width: 24, textAlign: 'center', color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {e.rank}
      </Text>
      <Avatar kind="student" firstName={first} lastName={last} id={e.rank} size={32} photoUrl={apiUrl(e.photo_url) ?? undefined} />
      <Text variant="subhead" weight={e.me ? 'bold' : 'medium'} numberOfLines={1} style={{ flex: 1, color: e.me ? colors.accent : colors.ink }}>
        {e.name}
        {e.me ? ' (you)' : ''}
      </Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text variant="subhead" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {e.correct}/{e.total}
        </Text>
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          {minutes(e.seconds)}
        </Text>
      </View>
    </View>
  );
}

function Rules({ minutes: limit }: { minutes: number }) {
  const colors = useColors();
  const rules = [
    'One try each. Once you start, there is no second attempt.',
    `The clock runs for ${limit} minutes from when you start, or until the competition closes, whichever comes first. It keeps running if you leave.`,
    'Your answers are saved as you go. When the time is up, what was saved counts.',
    'Answers and explanations open for everyone when the competition closes.',
    'The board ranks right answers first; if two are level, the faster one is higher.',
  ];
  return (
    <Card>
      <CardLabel icon={ShieldCheck} label="How it works" />
      <View style={{ gap: 10, marginTop: 12 }}>
        {rules.map((r, i) => (
          <View key={r} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
              <Text variant="caption" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {i + 1}
              </Text>
            </View>
            <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
              {r}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
