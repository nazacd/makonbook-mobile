import { router, useLocalSearchParams } from 'expo-router';
import { BookCheck, BookX, ChevronDown, ChevronUp, CircleAlert, CircleCheck, Clock3 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { LinkedRow, ParentPage } from '@/components/parent/Page';
import { Box, Heading, More, Sign, STATE_LOOK } from '@/components/parent/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { monthName } from '@/lib/parent/i18n';
import { useParentDiary, type PDay, type PLesson } from '@/lib/parent/pages';
import { useParent } from '@/lib/parent/session';
import { dayHeading, journalLine, monthLines, monthSentence, quietDays, roomWords, STATE, subjectName, type Tone } from '@/lib/parent/words';

const LINE_ICON: Record<Tone, typeof CircleCheck> = { good: CircleCheck, fair: Clock3, low: CircleAlert, none: Clock3 };

// Kundalik / Дневник: the month in words, then day by day, newest first: each
// lesson with whether the child came and whether the homework was done. It
// took the place of the attendance and the homework lists. A link opens the
// month of its day and marks the day.
export default function ParentDiary() {
  const { selected: kid } = useParent();
  const link = useLocalSearchParams<{ child?: string; day?: string; group?: string }>();
  const day = link.child === String(kid?.client_id) ? link.day : undefined;
  // Another child, or another linked day: the page starts anew.
  return <Diary key={`${kid?.client_id}|${day ?? ''}`} day={day} group={day ? link.group : undefined} />;
}

function Diary({ day, group }: { day?: string; group?: string }) {
  const colors = useColors();
  const { t, lang, selected: kid } = useParent();
  const [picked, setPicked] = useState<string | null>(day ? day.slice(0, 7) : null);
  const [coming, setComing] = useState(false);
  const now = useParentDiary(kid, null);
  // This month has one name only, and a month the server has nothing for isn't asked.
  const month = picked && now.data && picked !== now.data.month && now.data.months.includes(picked) ? picked : null;
  const other = useParentDiary(month ? kid : undefined, month);
  const q = month ? other : now;
  const d = q.data;
  const months = now.data?.months ?? [];
  const journal = d && journalLine(lang, d);
  return (
    <ParentPage title={t.tabDiary} q={q}>
      {d && (
        <>
          {months.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {months.map((m) => (
                <Chip key={m} label={monthName(lang, m)} selected={m === d.month} onPress={() => setPicked(m)} />
              ))}
            </View>
          )}
          <Box>
            <Text variant="title" style={{ color: colors.title }}>
              {monthSentence(lang, d)}
            </Text>
            {monthLines(lang, d).map((l) => (
              <Sign key={l.text} icon={LINE_ICON[l.tone]} tone={l.tone} text={l.text} />
            ))}
            {journal && (
              <Text variant="body" style={{ color: colors.ink2 }}>
                {journal}
              </Text>
            )}
          </Box>

          {d.coming.length > 0 && (
            <>
              <More label={t.comingLessons} icon={coming ? ChevronUp : ChevronDown} open={coming} onPress={() => setComing(!coming)} />
              {coming && d.coming.map((x) => <Day key={x.date} d={x} today={d.today} />)}
            </>
          )}
          {coming && d.coming.length > 0 && d.days.length > 0 && <Heading>{t.pastLessons}</Heading>}
          {runsOf(d.days, day).map((run) =>
            run.length > FEW_QUIET ? (
              <QuietRun key={run[0]!.date} days={run} today={d.today} />
            ) : (
              run.map((x) => (
                <LinkedRow key={x.date} here={x.date === day && (group == null || x.lessons.some((l) => String(l.group.id) === group))}>
                  <Day d={x} today={d.today} />
                </LinkedRow>
              ))
            ),
          )}
          <More label={t.mistake} onPress={() => router.push('/parent/report')} />
        </>
      )}
    </ParentPage>
  );
}

/** Nobody wrote anything down that day: nothing to read, so it is said in small. */
const isQuiet = (d: PDay) => d.lessons.every((x) => x.state === 'not_recorded' && !x.homework);
const FEW_QUIET = 3;

/** The days one by one, and quiet ones that follow each other together; a linked day always stands alone. */
function runsOf(days: PDay[], linked: string | undefined): PDay[][] {
  const out: PDay[][] = [];
  for (const d of days) {
    const last = out.at(-1);
    if (last && [d, last[0]!].every((x) => isQuiet(x) && x.date !== linked)) last.push(d);
    else out.push([d]);
  }
  return out;
}

/** Many quiet days: one line for all, the days behind a press. */
function QuietRun({ days, today }: { days: PDay[]; today: string }) {
  const colors = useColors();
  const { lang } = useParent();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
        <Text variant="body" style={{ flex: 1, color: colors.ink2 }}>
          {quietDays(lang, days.at(-1)!.date, days[0]!.date, days.reduce((n, d) => n + d.lessons.length, 0))}
        </Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={20} color={colors.ink3} />
      </Pressable>
      {open && days.map((d) => <Day key={d.date} d={d} today={today} />)}
    </>
  );
}

function Day({ d, today }: { d: PDay; today: string }) {
  const colors = useColors();
  const { lang } = useParent();
  if (isQuiet(d))
    return (
      <View accessible style={{ gap: 1, paddingHorizontal: 4, paddingVertical: 6 }}>
        <Text variant="body" style={{ color: colors.ink2 }}>
          {dayHeading(lang, d.date, today)}
        </Text>
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {d.lessons.map((x) => `${subjectName(lang, x)}${x.begin ? `, ${x.begin}` : ''}`).join('. ')}. {STATE[lang].not_recorded}.
        </Text>
      </View>
    );
  return (
    <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 14 }}>
      <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
        {dayHeading(lang, d.date, today)}
      </Text>
      {d.lessons.map((x, i) => (
        <LessonLines key={`${x.group.id}-${x.begin ?? i}`} x={x} first={i === 0} />
      ))}
    </View>
  );
}

function LessonLines({ x, first }: { x: PLesson; first: boolean }) {
  const colors = useColors();
  const { t, lang } = useParent();
  const look = STATE_LOOK[x.state];
  return (
    <View accessible style={{ gap: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line, paddingTop: first ? 0 : 14 }}>
      <View>
        <Text variant="headline" style={{ color: colors.ink }}>
          {subjectName(lang, x)}
        </Text>
        {(x.begin || x.room) && (
          <Text variant="callout" style={{ color: colors.ink2 }}>
            {[x.begin && x.end && `${x.begin}–${x.end}`, x.room && roomWords(lang, x.room)].filter(Boolean).join(', ')}
          </Text>
        )}
      </View>
      {x.state === 'not_recorded' ? (
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {STATE[lang].not_recorded}
        </Text>
      ) : (
        <Sign icon={look.icon} tone={look.tone} text={STATE[lang][x.state]} />
      )}
      {x.homework && <Sign icon={x.homework === 'done' ? BookCheck : BookX} tone={x.homework === 'done' ? 'good' : 'low'} text={x.homework === 'done' ? t.homeworkIsDone : t.homeworkIsNotDone} />}
    </View>
  );
}
