import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Face, NoteInput, Stars, SubjectChips } from '@/components/support/parts';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { subjectsOf, useSaveSupportHours, useSaveSupportProfile, WEEKDAYS, type SupportPlanner, type SupportWindow } from '@/lib/api/support';
import { formatDate, schoolDate } from '@/lib/schedule';

import { FieldLabel } from './parts';
import { WindowSheet } from './sheets';

// "Your card" (the web's YourCard): the weekly hours students see and sessions
// are planned inside, the ratings without names, and what students read about
// the teacher. The office sets the branch, the subjects and the notice.

const sorted = (hours: SupportWindow[]) => [...hours].sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts));

export function YourCard({ p }: { p: SupportPlanner }) {
  // Kept here, above the form: a save that changes something brings the form back fresh (its key), and "Saved." must outlive that.
  const saveProfile = useSaveSupportProfile();
  return (
    <View style={{ gap: 14 }}>
      {/* Each form starts again from what the server holds once a save comes back. */}
      <HoursEditor key={JSON.stringify(p.hours)} hours={p.hours} />
      <Reviews p={p} />
      <ProfileForm key={JSON.stringify(p.profile)} p={p} save={saveProfile} />
    </View>
  );
}

function HoursEditor({ hours }: { hours: SupportWindow[] }) {
  const colors = useColors();
  const save = useSaveSupportHours();
  const [rows, setRows] = useState<SupportWindow[]>(() => sorted(hours));
  /** The window open in the sheet: one of the rows, or a new one (`at` past the last). */
  const [editing, setEditing] = useState<{ at: number; window: SupportWindow } | null>(null);
  const changed = JSON.stringify(rows) !== JSON.stringify(sorted(hours));
  const bad = rows.some((r) => !r.starts || !r.ends || r.ends <= r.starts);
  return (
    <Card>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        Weekly hours
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
        School time. Students see them on your card, and you plan sessions inside them.
      </Text>
      <View style={{ marginTop: 10 }}>
        {rows.length === 0 && (
          <Text variant="subhead" style={{ color: colors.ink3, paddingVertical: 6 }}>
            No hours yet.
          </Text>
        )}
        {rows.map((r, i) => {
          const wrong = r.ends <= r.starts;
          const day = WEEKDAYS[r.weekday - 1] ?? '';
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }}>
              <Pressable onPress={() => setEditing({ at: i, window: r })} accessibilityRole="button" accessibilityLabel={`${day}, ${r.starts} to ${r.ends}. Change this window`} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 10, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink, width: 96 }}>
                  {day}
                </Text>
                <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: wrong ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
                  {r.starts} to {r.ends}
                </Text>
                <Icon as={Pencil} size={16} color={colors.ink3} />
              </Pressable>
              <Pressable onPress={() => setRows(rows.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={`Remove this window: ${day}, ${r.starts} to ${r.ends}`} style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
                <Icon as={Trash2} size={18} color={colors.ink3} />
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ gap: 8, marginTop: 10 }}>
        <Button label="Add a window" variant="secondary" icon={Plus} disabled={rows.length >= 21} onPress={() => setEditing({ at: rows.length, window: { weekday: rows[rows.length - 1]?.weekday ?? 1, starts: '15:00', ends: '18:00' } })} />
        <Button label="Save the hours" loading={save.isPending} disabled={!changed || bad} onPress={() => save.mutate(rows, { onSuccess: () => haptics.success(), onError: () => haptics.error() })} />
      </View>
      {save.isError && (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad, marginTop: 8 }}>
          {describeError(save.error)}
        </Text>
      )}
      {editing && (
        <WindowSheet
          window={editing.window}
          isNew={editing.at >= rows.length}
          onClose={() => setEditing(null)}
          onDone={(w) => {
            setRows(editing.at >= rows.length ? [...rows, w] : rows.map((r, j) => (j === editing.at ? w : r)));
            setEditing(null);
          }}
        />
      )}
    </Card>
  );
}

function ProfileForm({ p, save }: { p: SupportPlanner; save: ReturnType<typeof useSaveSupportProfile> }) {
  const colors = useColors();
  const [headline, setHeadline] = useState(p.profile.headline);
  const [bio, setBio] = useState(p.profile.bio);
  const [languages, setLanguages] = useState(p.profile.languages);
  const [room, setRoom] = useState(p.profile.room);
  const [link, setLink] = useState(p.profile.meeting_link);
  // Whether anything was typed since the last Save: "Saved." stands until then.
  const [edited, setEdited] = useState(false);
  const typing = (set: (text: string) => void) => (text: string) => {
    set(text);
    setEdited(true);
  };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Face id={p.profile.id} name={p.profile.name} photo={p.profile.photo_url} size={52} />
        <View style={{ flex: 1 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            {p.profile.name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            Support teacher of {p.profile.office.name}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            <SubjectChips subjects={subjectsOf(p.profile.subjects)} />
          </View>
        </View>
      </View>
      <View style={{ gap: 12, marginTop: 16 }}>
        <TextField label="Headline" value={headline} onChangeText={typing(setHeadline)} maxLength={120} placeholder="Algebra and word problems, step by step" on="tone1" />
        <View style={{ gap: 6 }}>
          <FieldLabel>About you</FieldLabel>
          <NoteInput label="About you" value={bio} onChangeText={typing(setBio)} maxLength={2000} placeholder="How you help, what students bring" />
        </View>
        <TextField label="Languages" value={languages} onChangeText={typing(setLanguages)} maxLength={120} placeholder="Uzbek, Russian, English" on="tone1" />
        <TextField label="Your room" value={room} onChangeText={typing(setRoom)} maxLength={80} placeholder="Room 4" on="tone1" />
        <TextField label="Online lesson link" value={link} onChangeText={typing(setLink)} maxLength={500} placeholder="https://meet.google.com/…" keyboardType="url" autoCapitalize="none" autoCorrect={false} hint="Used for sessions planned without a link of their own." on="tone1" />
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          The office sets your branch, your subjects and how long before a session students can still join or cancel ({p.profile.notice_hours === 1 ? 'one hour' : `${p.profile.notice_hours} hours`}).
        </Text>
        {save.isError && (
          <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad }}>
            {describeError(save.error)}
          </Text>
        )}
        <Button
          label="Save"
          loading={save.isPending}
          onPress={() => {
            setEdited(false);
            save.mutate({ headline: headline.trim(), bio: bio.trim(), languages: languages.trim(), room: room.trim(), meeting_link: link.trim() }, { onSuccess: () => haptics.success(), onError: () => haptics.error() });
          }}
        />
        {save.isSuccess && !edited && (
          <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.good, textAlign: 'center' }}>
            Saved.
          </Text>
        )}
      </View>
    </Card>
  );
}

function Reviews({ p }: { p: SupportPlanner }) {
  const colors = useColors();
  const r = p.reviews;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          Ratings
        </Text>
        {r.count > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Stars value={r.average} />
            <Text variant="subhead" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {r.average.toFixed(1)}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              from {r.count}
            </Text>
          </View>
        )}
      </View>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
        Students rate a lesson they had. You read them without names.
      </Text>
      {r.recent.length === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink3, marginTop: 10 }}>
          No ratings yet.
        </Text>
      ) : (
        <View style={{ marginTop: 10 }}>
          {r.recent.map((x, i) => (
            <View key={i} style={{ paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Stars value={x.rating} size={13} />
                <Text variant="caption" style={{ color: colors.ink3 }}>
                  {x.topic}, {formatDate(schoolDate(Date.parse(x.at)))}
                </Text>
              </View>
              {!!x.feedback && (
                <Text variant="footnote" style={{ color: colors.ink }}>
                  {x.feedback}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
