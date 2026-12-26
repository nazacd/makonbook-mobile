import { BookX, CalendarClock, ChevronRight, FileText, Star } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Intro, useIntroSeen } from '@/components/parent/Intro';
import { ParentPage } from '@/components/parent/Page';
import { Box, Heading, Sign, STATE_LOOK, TONE } from '@/components/parent/parts';
import { PushOffer } from '@/components/push/PushOffer';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { openForParent } from '@/lib/parent/open';
import { useParentHome, type PNews } from '@/lib/parent/pages';
import { useParent } from '@/lib/parent/session';
import { dayWords, examSentence, gradeWord, lessonSentence, roomWords, STATE, subjectName, todaySentence, weekSentence, whenWords } from '@/lib/parent/words';
import { hrefForLink } from '@/lib/push/route';

// Asosiy / Главная: how today is, in one sentence; the next lesson; then the
// last days, what needs attention first. A line opens the page it is about.
export default function ParentHome() {
  const colors = useColors();
  const { t, lang, selected: kid } = useParent();
  const q = useParentHome(kid);
  const seen = useIntroSeen();
  const d = q.data;
  const today = d?.lessons_today ?? [];
  const next = d?.next_lesson;
  // One lesson today that is still to come: the sentence has said it.
  const said = today.length === 1 && today[0]!.state === 'planned' && next?.date === d?.today;
  const watch = (d?.news ?? []).filter((n) => n.attention);
  const news = (d?.news ?? []).filter((n) => !n.attention);
  const only = today.length === 1 ? today[0]! : null;
  return (
    <ParentPage key={kid?.client_id} q={q}>
      {d && (
        <>
          <Intro />
          <View style={{ borderRadius: 24, backgroundColor: colors.accentTint, padding: 20, gap: 14 }}>
            <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
              {todaySentence(lang, today)}
            </Text>
            {only && (only.room || only.begin) && (
              <Text variant="body" style={{ color: colors.ink2 }}>
                {[only.begin && only.end && `${only.begin}–${only.end}`, only.room && roomWords(lang, only.room)].filter(Boolean).join(', ')}
              </Text>
            )}
            {today.length > 1 &&
              today.map((x) => <Sign key={`${x.group.id}-${x.begin}`} icon={STATE_LOOK[x.state].icon} tone={STATE_LOOK[x.state].tone} text={`${x.begin ? `${x.begin} ` : ''}${subjectName(lang, x)}: ${STATE[lang][x.state].toLowerCase()}`} />)}
          </View>

          {!said && (
            <Box>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Icon as={CalendarClock} size={28} color={colors.accent} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" style={{ color: colors.ink2 }}>
                    {t.nextLesson}
                  </Text>
                  <Text variant="title3" style={{ color: colors.ink }}>
                    {next ? whenWords(lang, next, d.today) : t.noNextLesson}
                  </Text>
                  {next && (
                    <Text variant="body" style={{ color: colors.ink2 }}>
                      {[subjectName(lang, next), next.room && roomWords(lang, next.room)].filter(Boolean).join(', ')}
                    </Text>
                  )}
                </View>
              </View>
            </Box>
          )}

          {/* After the three lines of the first opening, not together with them. */}
          {seen && <PushOffer words={{ title: t.pushOfferTitle, body: t.pushOfferBody, allow: t.pushAllow, notNow: t.pushNotNow }} />}

          {watch.length > 0 && (
            <>
              <Heading note={t.watch}>{t.watchTitle}</Heading>
              {watch.map((n, i) => (
                <NewsRow key={i} n={n} today={d.today} />
              ))}
            </>
          )}
          <Heading>{t.news}</Heading>
          {news.length === 0 ? (
            <Text variant="body" style={{ color: colors.ink2 }}>
              {t.noNews}
            </Text>
          ) : (
            news.map((n, i) => <NewsRow key={i} n={n} today={d.today} />)
          )}
        </>
      )}
    </ParentPage>
  );
}

function NewsRow({ n, today }: { n: PNews; today: string }) {
  const colors = useColors();
  const { lang, selected: kid } = useParent();
  const text = n.lesson ? lessonSentence(lang, n.lesson) : n.week ? weekSentence(lang, n.week) : n.exam ? examSentence(lang, n.exam) : '';
  const when = dayWords(lang, n.date, today);
  const tone = n.attention ? 'low' : n.lesson ? STATE_LOOK[n.lesson.state].tone : gradeWord(lang, n.week?.grade ?? n.exam?.grade ?? null).tone;
  // Came, but without the homework: the sign is the homework's.
  const icon = n.lesson?.homework === 'not_done' ? BookX : n.lesson ? STATE_LOOK[n.lesson.state].icon : n.week ? Star : FileText;
  const href = kid ? hrefForLink(n.open, 'parent', { child: kid.client_id }) : null;
  return (
    <Pressable
      onPress={href ? () => openForParent(href) : undefined}
      disabled={!href}
      accessibilityRole={href ? 'button' : undefined}
      accessibilityLabel={`${when}. ${text}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface, padding: 14 })}>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[TONE[tone].bg] }}>
        <Icon as={icon} size={23} color={colors[TONE[tone].fg]} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="headline" weight="semiBold" style={{ color: colors.ink }}>
          {text}
        </Text>
        <Text variant="callout" style={{ color: colors.ink2 }}>
          {when}
        </Text>
      </View>
      {href && <Icon as={ChevronRight} size={20} color={colors.ink3} />}
    </Pressable>
  );
}
