import { useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LinkedRow, ParentPage } from '@/components/parent/Page';
import { Box, Grade, Heading, More } from '@/components/parent/parts';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { dayMonth, weekIn } from '@/lib/parent/i18n';
import { useParentGrades, type PCourse, type PExam, type PSubject, type PWeek } from '@/lib/parent/pages';
import { useParent } from '@/lib/parent/session';
import { endedCourse, examName, examResult, FIVE, gradeWord, madeOf, num, partName, partShare, placeSentence, subjectName } from '@/lib/parent/words';

/** What a link is about. */
type Link = { child?: string; group?: string; week?: string; day?: string; exam?: string };
const FEW = 3;

// Baholar / Оценки: each subject's course grade out of 5 with its word, large;
// one press says what it is made of. Under it the weekly grades and the exams,
// newest first. A link opens and marks its week or exam.
export default function ParentGrades() {
  const colors = useColors();
  const { t, lang, selected: kid } = useParent();
  const link = useLocalSearchParams<Link>();
  const q = useParentGrades(kid);
  const d = q.data;
  const mine = link.child === String(kid?.client_id) ? link : {};
  const empty = !!d && d.subjects.every((s) => s.course?.grade == null && s.weeks.length === 0 && s.exams.length === 0 && s.earlier.length === 0);
  return (
    <ParentPage key={kid?.client_id} title={t.tabGrades} q={q}>
      {d &&
        (d.subjects.length === 0 || (empty && d.subjects.every((s) => s.course == null)) ? (
          <EmptyState icon={Star} title={t.noGrades} message={t.noGradesBody} />
        ) : (
          <>
            {d.subjects.map((s) => (
              <SubjectGrades key={s.group.id} s={s} today={d.today} twice={d.subjects.filter((x) => x.now === s.now && subjectName(lang, x) === subjectName(lang, s)).length > 1} link={mine.group == null || mine.group === String(s.group.id) ? mine : {}} />
            ))}
            {d.month && (
              <Box>
                <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
                  {t.schoolPlace}
                </Text>
                <Text variant="body" style={{ color: colors.ink2 }}>
                  {placeSentence(lang, d.month)}
                </Text>
              </Box>
            )}
          </>
        ))}
    </ParentPage>
  );
}

function SubjectGrades({ s, today, twice, link }: { s: PSubject; today: string; /** Another group of the same subject: its name tells them apart. */ twice: boolean; link: Link }) {
  const colors = useColors();
  const { t, lang } = useParent();
  const [from, setFrom] = useState(false);
  const isWeek = (w: PWeek) => (link.week != null ? w.week === link.week : link.exam == null && link.day != null && link.day >= w.week && link.day <= w.until);
  const isExam = (x: PExam) => link.exam != null && x.exam_id === link.exam;
  const c = s.course;
  const ended = c && endedCourse(lang, c, today);
  return (
    <View style={{ gap: 12 }}>
      <Heading note={!s.now ? t.earlierGroup : twice ? s.group.name : undefined}>{subjectName(lang, s)}</Heading>
      {c && (
        <Box>
          {c.grade == null ? (
            <Text variant="title3" style={{ color: colors.ink2 }}>
              {t.noCourse}
            </Text>
          ) : (
            <>
              <View>
                <Text variant="body" style={{ color: colors.ink2 }}>
                  {t.courseGrade}. {t.outOf5}
                </Text>
                <Grade lang={lang} grade={c.grade} big />
              </View>
              {(c.so_far || ended) && (
                <Text variant="body" style={{ color: colors.ink2 }}>
                  {ended ?? t.soFar}
                </Text>
              )}
              {c.parts.length > 0 && (
                <>
                  <More label={t.whatFrom} icon={from ? ChevronUp : ChevronDown} open={from} onPress={() => setFrom(!from)} />
                  {from && <Parts c={c} />}
                </>
              )}
            </>
          )}
        </Box>
      )}
      <Rows
        title={t.weeklyGrades}
        none={t.noWeekly}
        items={s.weeks}
        here={isWeek}
        id={(w) => w.week}
        row={(w, here) => <WeekRow w={w} start={here} />}
      />
      {s.exams.length > 0 && <Rows title={t.exams} items={s.exams} here={isExam} id={(x) => x.exam_id ?? `${x.kind}-${x.date}`} row={(x) => <ExamRow x={x} />} />}
      {s.earlier.map((e, i) => (
        <Box key={i}>
          <Text variant="body" style={{ color: colors.ink2 }}>
            {e.to ? t.earlierCourse(dayMonth(lang, e.to)) : t.earlierGroup}
          </Text>
          <Grade lang={lang} grade={e.grade} />
        </Box>
      ))}
    </View>
  );
}

function Parts({ c }: { c: PCourse }) {
  const colors = useColors();
  const { lang } = useParent();
  return (
    <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
      <Text variant="body" style={{ color: colors.ink }}>
        {madeOf(lang, c)}
      </Text>
      {c.parts.map((p) => (
        <View key={p.part} style={{ gap: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {partName(lang, p)}
          </Text>
          <Grade lang={lang} grade={p.grade} />
          <Text variant="callout" style={{ color: colors.ink2 }}>
            {partShare(lang, p.weight)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A list with its newest few, the rest behind one press; a linked line is always among those shown. */
function Rows<T>({ title, none, items, here, id, row }: { title: string; none?: string; items: T[]; here: (x: T) => boolean; id: (x: T) => string; row: (x: T, here: boolean) => React.ReactNode }) {
  const colors = useColors();
  const { t } = useParent();
  const linked = items.findIndex(here);
  const [all, setAll] = useState(false);
  const shown = all || linked >= FEW ? items : items.slice(0, FEW);
  return (
    <View style={{ gap: 10 }}>
      <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
        {title}
      </Text>
      {items.length === 0 && none && (
        <Text variant="body" style={{ color: colors.ink2 }}>
          {none}
        </Text>
      )}
      {shown.map((x) => (
        // Opened again by another link: made anew, open.
        <LinkedRow key={`${id(x)}${here(x)}`} here={here(x)}>
          {row(x, here(x))}
        </LinkedRow>
      ))}
      {items.length > FEW && linked < FEW && <More label={all ? t.showLess : t.showAll(items.length)} onPress={() => setAll(!all)} />}
    </View>
  );
}

function WeekRow({ w, start }: { w: PWeek; start: boolean }) {
  const colors = useColors();
  const { t, lang } = useParent();
  const [open, setOpen] = useState(start);
  const when = weekIn(lang, w.week, w.until);
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${when}. ${w.grade == null ? '' : num(w.grade)} ${gradeWord(lang, w.grade).word}`} style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" style={{ color: colors.ink2 }}>
            {when}
          </Text>
          <Grade lang={lang} grade={w.grade} />
        </View>
        <Icon as={open ? ChevronUp : ChevronDown} size={22} color={colors.ink3} />
      </Pressable>
      {open && (
        <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 16, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
          {FIVE.map((f) => {
            const n = w[f.key];
            const word = gradeWord(lang, n);
            return (
              <View key={f.key} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
                <Text variant="body" style={{ color: colors.ink }}>
                  {f[lang]}
                </Text>
                <Text variant="body" weight="bold" style={{ color: n == null ? colors.ink2 : colors.ink }}>
                  {n == null ? t.noScore : `${num(n)}, ${word.word}`}
                </Text>
              </View>
            );
          })}
          {w.from === 'lessons' && (
            <Text variant="callout" style={{ color: colors.ink2 }}>
              {t.fromLessons}
            </Text>
          )}
          {!!w.comment && (
            <View style={{ borderRadius: 14, backgroundColor: colors.surface2, padding: 14, gap: 4 }}>
              {w.teacher_name && (
                <Text variant="callout" style={{ color: colors.ink2 }}>
                  {t.teacherSays(w.teacher_name)}
                </Text>
              )}
              <Text variant="body" style={{ color: colors.ink }}>
                {w.comment}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function ExamRow({ x }: { x: PExam }) {
  const colors = useColors();
  const { t, lang } = useParent();
  return (
    <View accessible style={{ borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 3 }}>
      <Text variant="headline" style={{ color: colors.ink }}>
        {examName(lang, x.kind)}
      </Text>
      <Text variant="body" style={{ color: colors.ink2 }}>
        {dayMonth(lang, x.date)}. {examResult(lang, x)}.
      </Text>
      {x.grade != null && <Grade lang={lang} grade={x.grade} />}
      {!x.counts && (
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {t.notCounted}
        </Text>
      )}
    </View>
  );
}
