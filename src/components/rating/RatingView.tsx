import { CalendarRange, ChevronDown, Crown, GraduationCap, MessageSquareText, Sparkles, Star, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { CRITERIA, points, type Criterion, type MyRating, type RatingEntry } from '@/lib/api/rating';

import type { RatedWeek } from '@/lib/rating/types';

import { RatingBoard } from './Board';
import { Radar } from './Radar';

// A month of the teachers' rating (the API's spec 29; the web's Rating page):
// the figure and the place, the five things as a chart and bars, the groups
// it comes from, the term grades, the board, and every rated lesson with its
// comment. One view for a student's own month and for a parent's child (the
// API answers both alike): the words are given, so a parent reads theirs.

export type RatingWords = {
  monthName: (month: string) => string;
  day: (date: string) => string;
  ratings: (n: number) => string;
  of10: string;
  /** After the big "#3": "of 120 on the board". */
  onBoard: (participants: number) => string;
  meanNote: string;
  hidden: { title: string; body: string };
  notYet: string;
  none: string;
  /** What stands between the student and a place. */
  toPlace: (d: MyRating) => string;
  /** How the teachers rate: every lesson, or once a week. */
  teachersRate: (weekly: boolean) => string;
  /** The list of weeks, each with a grade out of 5. */
  weeks: string;
  week: (week: string, until: string) => string;
  of5: string;
  /** A week's grade worked out from its lessons. */
  fromLessons: string;
  five: string;
  criteria: Record<Criterion, { label: string; short: string; about: string }>;
  from: string;
  fromEmpty: string;
  counts: string;
  moreToCount: (n: number) => string;
  weighs: string;
  terms: string;
  official: string;
  term: (term: 'monthly' | 'midterm' | 'final', year: string) => string;
  of: (max: string) => string;
  board: string;
  you: string;
  boardEmpty: (minRatings: number, minGroups: number) => string;
  boardFoot: (shown: number, participants: number) => string;
  youAre: (rank: number, rating: string) => string;
  lessons: string;
  thisMonth: (n: number) => string;
  noLessons: (month: string) => string;
  by: (date: string, teacher: string, comment: boolean) => string;
  showAll: (n: number) => string;
  showFewer: string;
};

/** How many lessons the list shows before "Show all". */
const FEW = 6;

export function RatingView({ d, words: w, onMonth }: { d: MyRating; words: RatingWords; onMonth: (month: string) => void }) {
  const colors = useColors();
  const [all, setAll] = useState(false);
  const m = d.mine;
  // From an API with weekly ratings: a grade 0 to 5 a group and week, and since when.
  const { weeks = [] } = d as { weeks?: RatedWeek[] };
  const from = (d.rules as { weekly_from?: string | null }).weekly_from;
  const weekly = !!from && d.month >= from.slice(0, 7);
  const ring = 2 * Math.PI * 52;
  const labels = Object.fromEntries(CRITERIA.map((c) => [c, w.criteria[c].label])) as Record<Criterion, string>;
  const fill = (n: number) => (n >= 8 ? 'fillGood' : n >= 6 ? 'primary' : 'fillWatch');
  return (
    <View style={{ gap: 14 }}>
      {d.months.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {d.months.map((month) => (
            <Chip key={month} label={w.monthName(month)} tone={month === d.month ? 'primary' : 'neutral'} selected={month === d.month} onPress={() => onMonth(month)} />
          ))}
        </ScrollView>
      )}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <CardLabel icon={Star} label={w.monthName(d.month)} />
          <Text variant="caption" style={{ color: colors.ink2 }}>
            {w.ratings(m.ratings)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 12 }}>
          <View style={{ width: 116, height: 116 }} accessible accessibilityLabel={m.rating != null ? `${points(m.rating)} ${w.of10}` : w.none}>
            <Svg viewBox="0 0 120 120" width={116} height={116} style={{ transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={60} cy={60} r={52} fill="none" stroke={colors.track} strokeWidth={10} />
              {m.rating != null && <Circle cx={60} cy={60} r={52} fill="none" stroke={colors.primary} strokeWidth={10} strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - m.rating / 10)} />}
            </Svg>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: fonts.extraBold, fontSize: 32, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {m.rating != null ? points(m.rating) : '–'}
              </Text>
              <Text variant="caption" weight="bold" style={{ color: colors.ink3 }}>
                {w.of10}
              </Text>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            {m.rank != null ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 }}>
                  <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 30, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    #{m.rank}
                  </Text>
                  <Text variant="subhead" style={{ color: colors.ink2 }}>
                    {w.onBoard(d.participants)}
                  </Text>
                </View>
                <Text variant="footnote" style={{ color: colors.ink2, marginTop: 4 }}>
                  {w.meanNote}
                </Text>
              </>
            ) : (
              <>
                <Text variant="headline" style={{ color: colors.ink }}>
                  {m.hidden ? w.hidden.title : m.rating != null ? w.notYet : w.none}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2, marginTop: 4 }}>
                  {m.hidden ? w.hidden.body : m.rating != null ? w.toPlace(d) : `${w.teachersRate(weekly)} ${w.toPlace(d)}`}
                </Text>
              </>
            )}
          </View>
        </View>
      </Card>

      {weeks.length > 0 && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <CardLabel icon={CalendarRange} label={w.weeks} hue="violet" />
            <Text variant="caption" style={{ color: colors.ink2 }}>
              {w.of5}
            </Text>
          </View>
          <View style={{ marginTop: 4 }}>
            {weeks.map((e, i) => (
              <WeekRow key={`${e.week}:${e.group_id}`} e={e} words={w} first={i === 0} />
            ))}
          </View>
        </Card>
      )}

      <Card>
        <CardLabel icon={Sparkles} label={w.five} hue="teal" />
        {m.criteria ? (
          <View style={{ alignItems: 'center', gap: 6, marginTop: 6 }}>
            <Radar scores={m.criteria} labels={labels} />
            <View style={{ alignSelf: 'stretch', gap: 10 }}>
              {CRITERIA.map((c) => (
                <View key={c}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                    <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                      {w.criteria[c].label}
                    </Text>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] }}>{points(m.criteria![c])}</Text>
                  </View>
                  <View style={{ marginTop: 4 }}>
                    <ProgressBar value={m.criteria![c] / 10} fill={fill(m.criteria![c])} accessibilityLabel={`${w.criteria[c].label} ${points(m.criteria![c])}`} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={{ gap: 8, marginTop: 8 }}>
            {CRITERIA.map((c) => (
              <View key={c}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {w.criteria[c].label}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {w.criteria[c].about}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <CardLabel icon={Users} label={w.from} hue="violet" />
        {m.groups.length === 0 ? (
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 8 }}>
            {w.fromEmpty}
          </Text>
        ) : (
          <View style={{ gap: 8, marginTop: 8 }}>
            {m.groups.map((g) => (
              <View key={g.group_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
                <View style={{ flex: 1 }}>
                  <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
                    {g.group_name}
                  </Text>
                  <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                    {w.ratings(g.ratings)}, {g.qualifies ? w.counts : w.moreToCount(d.rules.min_ratings - g.ratings)}
                  </Text>
                </View>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 22, color: g.qualifies ? colors.ink : colors.ink3, fontVariant: ['tabular-nums'] }}>
                  {points(g.rating)}
                </Text>
              </View>
            ))}
          </View>
        )}
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 10 }}>
          {w.weighs}
        </Text>
      </Card>

      {d.term_grades.length > 0 && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <CardLabel icon={GraduationCap} label={w.terms} hue="teal" />
            <Text variant="caption" style={{ color: colors.ink2 }}>
              {w.official}
            </Text>
          </View>
          <View style={{ gap: 8, marginTop: 8 }}>
            {d.term_grades.map((g) => (
              <View key={`${g.group_id}:${g.academic_year}:${g.term}`} style={{ padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
                      {g.group_name}
                    </Text>
                    <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                      {w.term(g.term, g.academic_year)}, {w.day(g.awarded_on)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                    <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 22, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                      {points(g.score)}
                    </Text>
                    <Text variant="caption" weight="bold" style={{ color: colors.ink3 }}>
                      {w.of(points(g.maximum))}
                    </Text>
                  </View>
                </View>
                <View style={{ marginTop: 8 }}>
                  <ProgressBar value={g.percent / 100} fill={g.percent >= 80 ? 'fillGood' : g.percent >= 60 ? 'primary' : 'fillWatch'} accessibilityLabel={`${g.percent}%`} />
                </View>
              </View>
            ))}
          </View>
        </Card>
      )}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <CardLabel icon={Crown} label={w.board} hue="amber" />
          <Text variant="caption" style={{ color: colors.ink2 }}>
            {w.monthName(d.month)}
          </Text>
        </View>
        <RatingBoard rows={d.board} words={{ you: w.you, empty: w.boardEmpty(d.rules.min_ratings, d.rules.min_groups), foot: w.boardFoot(d.board.length, d.participants) }} />
        {m.rank != null && m.rank > d.board.length && (
          <View style={{ marginTop: 8, borderRadius: 12, backgroundColor: colors.accentTint, paddingHorizontal: 12, paddingVertical: 8 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
              {w.youAre(m.rank, points(m.rating!))}
            </Text>
          </View>
        )}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <CardLabel icon={MessageSquareText} label={w.lessons} hue="slate" />
          <Text variant="caption" style={{ color: colors.ink2 }}>
            {w.thisMonth(d.history.length)}
          </Text>
        </View>
        {d.history.length === 0 ? (
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 8 }}>
            {w.noLessons(w.monthName(d.month))}
          </Text>
        ) : (
          <View style={{ marginTop: 4 }}>
            {(all ? d.history : d.history.slice(0, FEW)).map((e, i) => (
              <Entry key={e.id} e={e} words={w} first={i === 0} />
            ))}
          </View>
        )}
        {d.history.length > FEW && (
          <Pressable onPress={() => setAll((v) => !v)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: all }} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
              {all ? w.showFewer : w.showAll(d.history.length)}
            </Text>
          </Pressable>
        )}
      </Card>
    </View>
  );
}

/** A lesson's day, or the week a weekly rating is about. */
const dayOf = (e: RatingEntry, w: RatingWords) => {
  const { week, until } = e as { week?: string | null; until?: string | null };
  return week && until ? w.week(week, until) : w.day(e.date);
};

/** A group's week: the grade out of 5; opened, the five and the comment. */
function WeekRow({ e, words: w, first }: { e: RatedWeek; words: RatingWords; first: boolean }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const tone = e.grade >= 4 ? { bg: colors.goodTint, fg: colors.good } : e.grade >= 3 ? { bg: colors.watchTint, fg: colors.watch } : { bg: colors.badTint, fg: colors.bad };
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: colors.line }}>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${w.week(e.week, e.until)}, ${e.group_name}, ${points(e.grade)} ${w.of5}`} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            {w.week(e.week, e.until)}
          </Text>
          <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2 }}>
            {[e.group_name, e.teacher_name ?? w.fromLessons].join(', ')}
          </Text>
        </View>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: tone.bg }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: tone.fg, fontVariant: ['tabular-nums'] }}>{points(e.grade)}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon as={ChevronDown} size={16} color={colors.ink3} />
        </View>
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 10, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {CRITERIA.map((c) => (
              <View key={c} style={{ flex: 1, alignItems: 'center', borderRadius: 10, backgroundColor: colors.surface2, paddingVertical: 6 }} accessible accessibilityLabel={`${w.criteria[c].label} ${points(e[c])}`}>
                <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.4, color: colors.ink3 }}>
                  {w.criteria[c].short}
                </Text>
                <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'] }}>{points(e[c])}</Text>
              </View>
            ))}
          </View>
          {!!e.comment && (
            <Text variant="subhead" style={{ color: colors.ink }}>
              {e.comment}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

/** One rated lesson: its group, day and teacher, its mean; opened, the five figures and the comment. */
function Entry({ e, words: w, first }: { e: RatingEntry; words: RatingWords; first: boolean }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const tone = e.mean >= 8 ? { bg: colors.goodTint, fg: colors.good } : e.mean >= 6 ? { bg: colors.watchTint, fg: colors.watch } : { bg: colors.badTint, fg: colors.bad };
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: colors.line }}>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${e.group_name}, ${w.by(dayOf(e, w), e.teacher_name, !!e.comment)}, ${points(e.mean)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
            {e.group_name}
          </Text>
          <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
            {w.by(dayOf(e, w), e.teacher_name, !!e.comment)}
          </Text>
        </View>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: tone.bg }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: tone.fg, fontVariant: ['tabular-nums'] }}>{points(e.mean)}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon as={ChevronDown} size={16} color={colors.ink3} />
        </View>
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 10, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {CRITERIA.map((c) => (
              <View key={c} style={{ flex: 1, alignItems: 'center', borderRadius: 10, backgroundColor: colors.surface2, paddingVertical: 6 }} accessible accessibilityLabel={`${w.criteria[c].label} ${points(e[c])}`}>
                <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.4, color: colors.ink3 }}>
                  {w.criteria[c].short}
                </Text>
                <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'] }}>{points(e[c])}</Text>
              </View>
            ))}
          </View>
          {!!e.comment && (
            <View style={{ borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text variant="subhead" style={{ color: colors.ink }}>
                {e.comment}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
