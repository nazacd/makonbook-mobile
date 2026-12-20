import { router } from 'expo-router';
import { ArrowRight, BookA, Check, Clock, Goal, Landmark, MapPin, NotebookPen, Sparkles, Volume2, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { CountryFlag } from '@/components/roadmap/Medallion';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { asGoal, lessonOnMap, lessonsById, plainText, type FoundationMap, type LessonDetail } from '@/lib/api/foundation';
import { canSpeak, speak } from '@/lib/speak';

import { Paras, parasJobs, Rich, richJobs } from './Math';
import type { TexJob } from '@/lib/tex/engine';

// The parts of a lesson around its steps (the web's components/lesson/Parts.tsx):
// the head, the goals, the intro with what you need from earlier lessons, the
// words (English, the workbook's Russian, the meaning; said aloud where the
// phone can), the summary and the SAT note.

/** A titled section of the reader. */
export function Section({ icon, title, eyebrow, children, edge }: { icon?: LucideIcon; title: ReactNode; eyebrow?: string; children: ReactNode; /** A coloured left edge (the SAT note). */ edge?: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 12, ...(edge ? { borderLeftWidth: 4, borderLeftColor: edge } : null) }}>
      <View style={{ gap: 4 }}>
        {eyebrow && (
          <Text variant="micro" style={{ color: colors.accent }}>
            {eyebrow}
          </Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {icon && (
            <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
              <Icon as={icon} size={17} color={colors.accent} />
            </View>
          )}
          <View style={{ flex: 1 }} accessibilityRole="header">
            {typeof title === 'string' ? (
              <Text variant="title3" style={{ color: colors.ink }}>
                {title}
              </Text>
            ) : (
              title
            )}
          </View>
        </View>
      </View>
      {children}
    </View>
  );
}

/** The lesson's head: which lesson of the course, the title, the unit and its stop, the minutes. */
export function LessonHead({ d, map, children }: { d: LessonDetail; map: FoundationMap | undefined; children?: ReactNode }) {
  const colors = useColors();
  const at = lessonOnMap(map, d.lesson.id);
  const stop = d.unit.stop;
  const place = stop.city === stop.country ? stop.city : `${stop.city}, ${stop.country}`;
  const fact = (icon: ReactNode, text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon}
      <Text variant="footnote" style={{ flexShrink: 1, color: colors.ink2 }}>
        {text}
      </Text>
    </View>
  );
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 10 }}>
      <Text variant="micro" style={{ color: colors.accent }}>
        {at ? `Lesson ${d.lesson.number} of ${at.total}` : `Lesson ${d.lesson.number}`}
      </Text>
      <Rich text={d.lesson.title} size={24} bold color={colors.title} />
      <View style={{ gap: 6 }}>
        {fact(<Icon as={Landmark} size={15} color={colors.ink2} />, `Unit ${d.unit.number}: ${plainText(d.unit.title)}`)}
        {fact(at?.country ? <CountryFlag code={at.country.code} size={16} /> : <Icon as={MapPin} size={15} color={colors.ink2} />, `${stop.university}, ${place}`)}
        {fact(<Icon as={Clock} size={15} color={colors.ink2} />, `${d.lesson.minutes} minutes`)}
      </View>
      {children}
    </View>
  );
}

/** The lesson's goals, written to the student: "You can …". */
export function Goals({ d }: { d: LessonDetail }) {
  const colors = useColors();
  if (!d.lesson.objectives.length) return null;
  return (
    <Section icon={Goal} title="After this lesson">
      {d.lesson.objectives.map((o, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ marginTop: 3 }}>
            <Icon as={Check} size={16} color={colors.good} strokeWidth={2.6} />
          </View>
          <View style={{ flex: 1 }}>
            <Rich text={asGoal(o)} />
          </View>
        </View>
      ))}
    </Section>
  );
}

/** Why this matters, and what you need from earlier lessons (links to them). */
export function Intro({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  const colors = useColors();
  const intro = d.content.intro;
  const lessons = lessonsById(map);
  return (
    <Section icon={Sparkles} eyebrow="Why this matters" title={<Rich text={intro.title} size={18} bold />}>
      <Paras body={intro.body} />
      {intro.recall && intro.recall.length > 0 && (
        <View style={{ borderRadius: 12, backgroundColor: colors.surface2, padding: 14, gap: 10 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            You need
          </Text>
          {intro.recall.map((r, i) => {
            const l = lessons.get(r.lesson);
            const open = l && l.state !== 'locked';
            return (
              <View key={i} style={{ gap: 4 }}>
                <Pressable
                  disabled={!open}
                  onPress={() => router.push({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: r.lesson } })}
                  accessibilityRole="link"
                  accessibilityLabel={l ? `Lesson ${l.number}: ${plainText(l.title)}` : 'An earlier lesson'}
                  style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 10, backgroundColor: colors.accentTint, opacity: pressed ? 0.7 : 1 })}>
                  <Text variant="caption" style={{ color: colors.accent }}>
                    {l ? `Lesson ${l.number}` : 'An earlier lesson'}
                  </Text>
                  {open && <Icon as={ArrowRight} size={12} color={colors.accent} />}
                </Pressable>
                <Rich text={r.text} size={15} />
              </View>
            );
          })}
        </View>
      )}
    </Section>
  );
}

/** The lesson's maths words: English (said aloud where the phone can), the Russian term from the workbook, the meaning. */
export function Vocabulary({ d }: { d: LessonDetail }) {
  const colors = useColors();
  const words = d.content.vocabulary;
  if (!words.length) return null;
  const voice = canSpeak();
  return (
    <Section icon={BookA} eyebrow="Words" title="Maths words in this lesson">
      {words.map((w, i) => (
        <View key={i} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Rich text={w.term} size={17} bold />
              <View accessibilityLanguage="ru">
                <Rich text={w.ru} size={14} color={colors.ink2} />
              </View>
            </View>
            {voice && (
              <Pressable onPress={() => speak(plainText(w.term))} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Say “${plainText(w.term)}”`} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.accentTint : colors.surface2 })}>
                <Icon as={Volume2} size={18} color={colors.accent} />
              </Pressable>
            )}
          </View>
          <Rich text={w.meaning} size={15} />
        </View>
      ))}
    </Section>
  );
}

/** What to remember: the rules' formulas and the points; then the SAT note when there is one. */
export function Summary({ d }: { d: LessonDetail }) {
  const colors = useColors();
  const s = d.content.summary;
  return (
    <>
      <Section icon={NotebookPen} eyebrow="Summary" title="What to remember">
        {s.rules.map((r, i) => (
          <View key={i} style={{ borderRadius: 12, borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: colors.accentTint, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
            <Rich text={r.title} size={12} bold color={colors.accent} />
            <Paras body={[r.formula]} />
          </View>
        ))}
        {s.points.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <View style={{ marginTop: 3 }}>
              <Icon as={Check} size={16} color={colors.good} strokeWidth={2.6} />
            </View>
            <View style={{ flex: 1 }}>
              <Rich text={p} />
            </View>
          </View>
        ))}
      </Section>
      {d.content.sat && d.content.sat.body.length > 0 && (
        <Section eyebrow="On the SAT" title="Where you will meet this" edge={colors.amber}>
          <Paras body={d.content.sat.body} />
        </Section>
      )}
    </>
  );
}

/** The summary's formulas (converted while the last step is read). */
export function summaryJobs(d: LessonDetail): TexJob[] {
  const s = d.content.summary;
  return [...s.rules.flatMap((r) => [...richJobs(r.title), ...parasJobs([r.formula])]), ...s.points.flatMap((p) => richJobs(p)), ...parasJobs(d.content.sat?.body)];
}
