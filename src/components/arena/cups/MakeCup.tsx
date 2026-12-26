import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAiGate } from '@/components/consent/AiPermission';
import { useArenaMe, useMakeCup, type CupFormat, type Subject } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { notify } from '@/lib/confirm';

import { ArBtn, ArSwitch, AText, Mono, Seg } from '../parts';
import { Stepper, usePrefs } from '../Setup';
import { ArField, ArSheet } from '../sheet';
import { useArena } from '../theme';
import { cupError, dayText, openCup } from './format';
import { Chip } from './parts';

// Making a cup (the web's MakeCup dialog in screens/arena/Cups.tsx), as a
// sheet: its name, the subject, the time control, one game or three, how many
// players, when it starts, listed or not, whether its maker plays, a password.
// The server checks the name (spec 33) and keeps the rules.

const FORMAT_TILES: { value: CupFormat; name: string; time: string }[] = [
  { value: 'bullet', name: 'Bullet', time: '0:30' },
  { value: 'blitz', name: 'Blitz', time: '1:00' },
  { value: 'rapid', name: 'Rapid', time: '2:00' },
];
const STARTS = [
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 0, label: 'Pick…' },
];
/** A cup starts between a minute and two weeks from now (spec 32.12): the days to pick from. */
const DAYS_AHEAD = 14;

export function MakeCup({ onClose }: { onClose: () => void }) {
  const { c } = useArena();
  const make = useMakeCup();
  const gate = useAiGate();
  const [prefs] = usePrefs();
  const teacher = useArenaMe().data?.player.teacher ?? false;
  const [name, setName] = useState('');
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [format, setFormat] = useState<CupFormat>('blitz');
  const [bestOf, setBestOf] = useState<1 | 3>(1);
  const [size, setSize] = useState<4 | 8 | 16 | 32>(8);
  const [startIn, setStartIn] = useState(15);
  // "Pick…": a day and a time on this phone's clock, to begin with an hour from when the sheet opened (to the next five minutes).
  const [opened] = useState(() => {
    const t = new Date(Math.ceil((Date.now() + 60 * 60_000) / 300_000) * 300_000);
    const today = new Date();
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    return { midnight, day: t.getDate() === today.getDate() ? 0 : 1, hour: t.getHours(), minute: t.getMinutes() };
  });
  const [day, setDay] = useState(opened.day);
  const [hour, setHour] = useState(opened.hour);
  const [minute, setMinute] = useState(opened.minute);
  const [tooSoon, setTooSoon] = useState(false);
  const [listed, setListed] = useState(true);
  const [password, setPassword] = useState('');
  const [playChoice, setPlay] = useState<boolean | null>(null);
  const play = playChoice ?? !teacher; // teachers host, students play, unless they say otherwise
  const dayAt = (offset: number) => {
    const d = new Date(opened.midnight);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, hour, minute);
  };

  const create = () => {
    const startsAt = startIn > 0 ? new Date(Date.now() + startIn * 60_000) : dayAt(day);
    // The web's date field refuses a time that has passed; here the sheet says so.
    if (startIn === 0 && startsAt.getTime() < Date.now() + 60_000) return setTooSoon(true);
    make.mutate(
      { name: name.trim(), public: listed, subject, format, best_of: bestOf, size, starts_at: startsAt.toISOString(), join: play, ...(password ? { password } : {}) },
      {
        onSuccess: (cup) => {
          onClose();
          openCup(cup.id);
          // Their names aren't sent to an AI: a person looks at this one first.
          if (cup.name !== name.trim() && /^Cup [A-Z0-9-]+$/.test(cup.name)) notify({ title: 'Your cup is ready', message: `It is called ${cup.name} until our team has looked at the name you chose.` });
        },
      },
    );
  };
  // A name the automatic check refused (spec 33) is marked at the name; what is wrong is said over the button, which is always in sight.
  const nameRefused = make.error instanceof ApiError && make.error.code === 'name_not_allowed';
  const error = tooSoon ? 'Choose a time at least a minute from now.' : nameRefused ? 'That name can’t be used for a cup. Choose another one.' : make.isError ? cupError(make.error) : null;
  const short = !!password && password.length < 4;
  const picked = (set: (n: number) => void) => (n: number) => {
    set(n);
    setTooSoon(false);
  };

  return (
    <ArSheet
      title="Make a cup"
      onClose={onClose}
      footer={
        <View style={{ gap: 8 }}>
          {!!error && (
            <View accessibilityRole="alert">
              <AText size={13} color={c.red}>
                {error}
              </AText>
            </View>
          )}
          <ArBtn solid label={make.isPending ? 'Checking the name' : 'Make the cup'} busy={make.isPending} disabled={!name.trim() || short} onPress={() => gate.before(create)} />
          {gate.sheet}
        </View>
      }>
      <FieldLabel>Name</FieldLabel>
      <ArField
        value={name}
        onChangeText={(t) => {
          setName(t.slice(0, 60));
          if (nameRefused) make.reset();
        }}
        maxLength={60}
        placeholder={teacher ? 'Group 7 Friday cup' : 'Saturday blitz'}
        accessibilityLabel={nameRefused ? 'Name. That name can’t be used for a cup. Choose another one.' : 'Name'}
        returnKeyType="done"
        style={nameRefused ? { borderColor: c.red } : undefined}
      />
      <Seg
        style={{ marginTop: 12 }}
        label="Subject"
        value={subject}
        onChange={setSubject}
        options={[
          { value: 'math', label: 'Math' },
          { value: 'english', label: 'English' },
        ]}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel="Format" style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {FORMAT_TILES.map((t) => {
          const on = format === t.value;
          return (
            <Pressable key={t.value} onPress={() => setFormat(t.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.name}, ${t.time} a question`} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandPale : 'transparent' }}>
              <AText size={13} weight="semiBold">
                {t.name}
              </AText>
              <Mono size={12} color={c.soft}>
                {t.time}
              </Mono>
            </Pressable>
          );
        })}
      </View>
      <Row label="Games">
        <Seg
          small
          label="Games"
          style={{ width: 190 }}
          value={bestOf}
          onChange={setBestOf}
          options={[
            { value: 1, label: '1 game' },
            { value: 3, label: 'Best of 3' },
          ]}
        />
      </Row>
      <Row label="Players">
        <Seg small label="Players at most" style={{ width: 190 }} value={size} onChange={setSize} options={([4, 8, 16, 32] as const).map((n) => ({ value: n, label: String(n) }))} />
      </Row>
      <AText size={12} soft style={{ marginTop: 4 }}>
        {size >= 16 ? 'Twelve players or more play groups of four first, then a knockout.' : 'A knockout from the first round.'}
      </AText>

      <FieldLabel style={{ marginTop: 16 }}>Starts in</FieldLabel>
      <View accessibilityRole="radiogroup" accessibilityLabel="Starts in" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {STARTS.map((s) => (
          <Chip key={s.value} label={s.label} accessibilityLabel={s.value === 0 ? 'Pick a day and a time' : s.label} on={startIn === s.value} onPress={() => picked(setStartIn)(s.value)} />
        ))}
      </View>
      {startIn === 0 && (
        <View style={{ marginTop: 8, gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" accessibilityLabel="Starts on" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 20 }}>
            {Array.from({ length: DAYS_AHEAD }, (_, i) => (
              <Chip key={i} label={dayText(dayAt(i), i)} on={day === i} onPress={() => picked(setDay)(i)} />
            ))}
          </ScrollView>
          <Stepper label="Hour" value={hour} min={0} max={23} step={1} onChange={picked(setHour)} />
          <Stepper label="Minute" value={minute} min={0} max={55} step={5} onChange={picked(setMinute)} />
          <AText size={12} soft>
            {`Starts ${dayText(dayAt(day), day).replace(/^T/, 't')} at `}
            <Mono size={12}>{`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`}</Mono>, on this phone’s clock.
          </AText>
        </View>
      )}

      <Row label={listed ? 'Listed: anyone can find it' : 'Unlisted: joined with its code'}>
        <ArSwitch on={listed} onChange={setListed} label="List among the cups">
          <AText size={13} soft>
            Listed
          </AText>
        </ArSwitch>
      </Row>
      <Row label={teacher ? 'Play in it too' : 'I play in it'}>
        <ArSwitch on={play} onChange={setPlay} label="Play in the cup">
          <AText size={13} soft>
            {play ? 'Yes' : 'No'}
          </AText>
        </ArSwitch>
      </Row>

      <FieldLabel style={{ marginTop: 12 }}>Password (optional)</FieldLabel>
      <ArField value={password} onChangeText={(t) => setPassword(t.slice(0, 64))} maxLength={64} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" placeholder="Only those who know it can join" accessibilityLabel="Password, optional" />
      {short && (
        <AText size={12} color={c.red} style={{ marginTop: 4 }}>
          At least 4 characters.
        </AText>
      )}
      {teacher && (
        <AText size={12} color={c.gold} style={{ marginTop: 12 }}>
          A teacher’s cup is marked official.
        </AText>
      )}
    </ArSheet>
  );
}

function FieldLabel({ children, style }: { children: ReactNode; style?: { marginTop?: number } }) {
  return (
    <AText size={12} weight="semiBold" soft style={[{ marginBottom: 4 }, style]}>
      {children}
    </AText>
  );
}

/** A setting on one line: what it is, then its control. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, marginTop: 12 }}>
      <AText size={13} soft style={{ flex: 1 }}>
        {label}
      </AText>
      {children}
    </View>
  );
}
