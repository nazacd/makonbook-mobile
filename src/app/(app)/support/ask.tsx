import { router, useLocalSearchParams } from 'expo-router';
import { Check, Hourglass } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { hoursText, NoteInput } from '@/components/support/parts';
import { sittingWhen } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { bookedBy, isOpen, SUBJECT_LABEL, subjectsOf, useAskSupport, useSupport } from '@/lib/api/support';
import { notify } from '@/lib/confirm';

// "Ask for help" (a sheet from a support teacher's card; the web's AskModal):
// choose one of the teacher's topics, see at once whether a planned session
// has a seat (then the request takes it) or the teacher will plan a time,
// and say what exactly, if you like.
export default function AskSupportSheet() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { teacher: teacherId } = useLocalSearchParams<{ teacher: string }>();
  const v = useSupport().data;
  const teacher = v?.teachers.find((t) => String(t.id) === teacherId);
  const ask = useAskSupport();
  const subjects = teacher ? subjectsOf(teacher.subjects) : [];
  const topics = (v?.topics ?? []).filter((x) => subjects.includes(x.subject));
  const asked = new Set((v?.requests ?? []).filter((r) => isOpen(r) && r.teacher.id === teacher?.id).map((r) => r.topic.id));
  const [picked, setPicked] = useState<number | null>(null);
  const topic = picked ?? topics.find((x) => !asked.has(x.id))?.id ?? 0;
  const [note, setNote] = useState('');

  if (!v || !teacher) {
    return (
      <View style={{ flex: 1 }}>
        <SheetHeader title="Ask for help" onClose={() => router.back()} />
      </View>
    );
  }
  const first = teacher.name.split(' ')[0];
  const join = teacher.sessions.find((s) => s.topic_id === topic && s.seats_left > 0);
  const full = v.requests.filter((r) => isOpen(r) && !bookedBy(r)).length >= v.open_limit;
  const send = () =>
    ask.mutate(
      { teacher_id: teacher.id, topic_id: topic, note: note.trim() },
      {
        onSuccess: (r) => {
          haptics.success();
          router.back();
          // What happened to it: booked into a session, or waiting.
          notify(
            r.status === 'booked' && r.session
              ? { title: 'You’re in', message: `${r.topic.name} with ${first}, ${sittingWhen(r.session.starts_at, r.session.ends_at)}.` }
              : { title: `Sent to ${first}`, message: `When they plan a time for ${r.topic.name}, you’ll get a notification.` },
          );
        },
      },
    );

  return (
    <View style={{ flex: 1 }}>
      <View collapsable={false}>
        <SheetHeader title={`Ask ${first} for help`} onClose={() => router.back()} />
      </View>
      <SheetScroll keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {teacher.headline || `${subjects.map((s) => SUBJECT_LABEL[s]).join(' and ')} support`}
        </Text>
        {full && <Notice tone="warning" message={`You have ${v.open_limit} requests open already. Take one back, or wait until a lesson is over.`} />}
        {topics.length === 0 ? (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            There are no topics to ask for yet.
          </Text>
        ) : (
          <View accessibilityRole="radiogroup" accessibilityLabel="What do you need help with?" style={{ gap: 8 }}>
            <Text variant="caption" weight="bold" style={{ color: colors.ink2 }}>
              What do you need help with?
            </Text>
            {subjects.map((sub) => {
              const list = topics.filter((x) => x.subject === sub);
              if (list.length === 0) return null;
              return (
                <View key={sub} style={{ gap: 8 }}>
                  {subjects.length > 1 && (
                    <Text variant="micro" style={{ color: colors.ink3, marginTop: 4 }}>
                      {SUBJECT_LABEL[sub].toUpperCase()}
                    </Text>
                  )}
                  {list.map((x) => {
                    const on = topic === x.id;
                    const done = asked.has(x.id);
                    return (
                      <Pressable
                        key={x.id}
                        onPress={() => {
                          haptics.selection();
                          setPicked(x.id);
                        }}
                        disabled={done}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on, disabled: done }}
                        accessibilityLabel={`${x.name}. ${done ? 'Asked already' : x.description || `${x.minutes} minutes, up to ${x.capacity} students`}`}
                        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 52, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, opacity: done ? 0.55 : 1 }}>
                        <View style={{ width: 20, height: 20, borderRadius: 10, marginTop: 1, borderWidth: 2, borderColor: on ? colors.primary : colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
                          {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text variant="subhead" weight="bold" style={{ color: on ? colors.accent : colors.ink }}>
                            {x.name}
                          </Text>
                          <Text variant="footnote" style={{ color: colors.ink2 }}>
                            {done ? 'Asked already' : x.description || `${x.minutes} minutes, up to ${x.capacity} students`}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}
        {topic > 0 && !asked.has(topic) && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10 }}>
            <View style={{ marginTop: 2 }}>
              <Icon as={join ? Check : Hourglass} size={17} color={join ? colors.good : colors.ink3} />
            </View>
            <Text variant="subhead" style={{ color: colors.ink, flex: 1 }}>
              {join
                ? `${first} has a session of it planned: ${sittingWhen(join.starts_at, join.ends_at)}. You take a seat at once.`
                : `${first} plans a time inside their hours${teacher.hours.length ? ` (${hoursText(teacher.hours)})` : ''}, and you get a notification.`}
            </Text>
          </View>
        )}
        <Text variant="caption" weight="bold" style={{ color: colors.ink2 }}>
          What exactly? (optional)
        </Text>
        <NoteInput label="What exactly" placeholder="The questions you got wrong, a test and its number, what confuses you…" value={note} onChangeText={setNote} maxLength={500} />
        {ask.isError && <Notice tone="error" message={describeError(ask.error)} />}
        <Button label={join ? 'Take the seat' : 'Send'} onPress={send} disabled={!topic || asked.has(topic) || full} loading={ask.isPending} />
      </SheetScroll>
    </View>
  );
}
