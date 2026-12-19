import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { ArrowRight, Lock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { lessonsById, plainText, type FoundationMap, type LessonDetail } from '@/lib/api/foundation';
import { usePerson } from '@/lib/practice/hooks';

import { FREE_LIMIT, WAIT_FOR_CLASS } from './route';

// What the lesson's hub (foundation/lessons/[lessonId]) and its step screens
// (…/[part]) share: the parts of a lesson and their names, where the
// student stopped last time (kept on the phone), why a lesson didn't open,
// and the next lesson's card.

/** A part of the lesson after its start: a step ("1", "2"…), the summary, or practice. */
export type Part = 'summary' | 'practice' | `${number}`;

export const partsOf = (d: LessonDetail): Part[] => [...d.lesson.steps.map((_, i) => `${i + 1}` as Part), 'summary', 'practice'];

export const partLabel = (p: Part | 'start') => (p === 'start' ? 'Start' : p === 'summary' ? 'Summary' : p === 'practice' ? 'Practice' : `Step ${p}`);

/** A link's `?step=` (the web's address for a part) as a part of this lesson, if it is one. */
export function asPart(d: LessonDetail, s: string | null | undefined): Part | null {
  return s && (partsOf(d) as string[]).includes(s) ? (s as Part) : null;
}

const savedKey = (person: string, lessonId: string) => `@makonbook/foundation/${person}/part/${lessonId}`;

/** The part this student was on last time in this lesson (read once), and the way to keep the one on screen. */
export function useSavedPart(lessonId: string) {
  const person = usePerson();
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(savedKey(person, lessonId))
      .catch(() => null)
      .then((v) => {
        if (live) setSaved(v);
      });
    return () => {
      live = false;
    };
  }, [person, lessonId]);
  return { saved, keep: (part: Part) => void AsyncStorage.setItem(savedKey(person, lessonId), part).catch(() => {}) };
}

/** Why a lesson didn't open: the free limit, the lesson before, gone, or an error. */
export function LessonError({ err, onRetry }: { err: unknown; onRetry: () => void }) {
  const code = err instanceof ApiError ? err.code : null;
  const status = err instanceof ApiError ? err.status : 0;
  const known = code === 'enrolled_only' || code === 'lesson_locked' || status === 404;
  const text = code === 'enrolled_only' ? FREE_LIMIT : code === 'lesson_locked' ? `This lesson is locked. ${WAIT_FOR_CLASS}` : status === 404 ? 'This lesson isn’t here. It may have moved in the course.' : describeError(err);
  return (
    <View style={{ gap: 12 }}>
      <Notice tone={known ? 'info' : 'error'} title={code === 'enrolled_only' ? 'Only for enrolled students' : undefined} message={text} />
      {!known && <Button label="Try again" onPress={onRetry} />}
      <Button label="Back to the course" variant="secondary" onPress={() => router.navigate('/foundation')} />
    </View>
  );
}

/** The next lesson: a card to it, or why it isn't open yet. */
export function NextLesson({ d, map }: { d: LessonDetail; map: FoundationMap | undefined }) {
  const colors = useColors();
  if (!d.next) return null;
  const entry = lessonsById(map).get(d.next);
  const locked = entry?.state === 'locked';
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: locked ? 0.8 : 1 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
        <Icon as={locked ? Lock : ArrowRight} size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="micro" style={{ color: colors.ink3 }}>
          Next lesson{entry ? `, lesson ${entry.number}` : ''}
        </Text>
        <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
          {entry ? plainText(entry.title) : 'The next lesson'}
        </Text>
        {locked && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {entry?.lock === 'enrolled_only' ? 'Opens for SATMAKON students' : 'Opens when this lesson is done, or when your class reaches it'}
          </Text>
        )}
      </View>
    </View>
  );
  return locked ? (
    <Card>{body}</Card>
  ) : (
    <Card onPress={() => router.replace({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: d.next! } })} accessibilityLabel={`Next lesson: ${entry ? plainText(entry.title) : ''}`}>
      {body}
    </Card>
  );
}
