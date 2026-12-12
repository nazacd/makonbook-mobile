import { router } from 'expo-router';
import { ArrowRight, Copy, Flag, Lock, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';

import { useAppConfig } from '@/lib/api/accounts';
import { useCancelCup, useJoinCup, useLeaveCup, useReport, useStartCup, type ArenaCup } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';
import { confirm } from '@/lib/confirm';

import { ArBtn, ArCard, AText, Label, Mono, NameLine, Serif } from '../parts';
import { ArField, ArSheet } from '../sheet';
import { useArena } from '../theme';
import { canCopy, copyText } from './clipboard';
import { cupError, roundName, running, toCups, untilText, useLeft, whenText } from './format';
import { LiveDot, TextLink } from './parts';

// What a cup's page says and offers about where the cup stands (the web's
// StatusPanel, ShareCode and ReportCup in screens/arena/Cups.tsx).

/** What the reader can do now: join or leave, start or call off, go to their match. */
export function StatusPanel({ cup, me }: { cup: ArenaCup; me: number | undefined }) {
  const { c } = useArena();
  const join = useJoinCup();
  const leave = useLeaveCup();
  const start = useStartCup();
  const cancel = useCancelCup();
  const [password, setPassword] = useState('');
  const [asking, setAsking] = useState(false);
  const joinWithPassword = () => {
    if (password && !join.isPending) join.mutate({ id: cup.id, password }, { onSuccess: () => setAsking(false) });
  };
  const toStart = useLeft(cup.status === 'registration' ? cup.starts_at : null);
  const toRound = useLeft(running(cup.status) ? cup.round_at : null);
  const error = [join, leave, start, cancel].find((m) => m.isError)?.error;

  if (cup.status === 'cancelled')
    return (
      <ArCard style={{ marginTop: 20 }}>
        <AText soft>This cup was called off.</AText>
      </ArCard>
    );

  if (cup.status === 'registration') {
    const full = cup.players >= cup.size;
    return (
      <ArCard style={{ marginTop: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexShrink: 1 }} accessible accessibilityRole="timer" accessibilityLabel={`Starts in ${toStart > 0 ? untilText(toStart) : 'a moment'}: ${whenText(cup.starts_at)}, Tashkent time`}>
            <Label>Starts in</Label>
            <Mono size={30} bold style={{ letterSpacing: -0.5 }}>
              {toStart > 0 ? untilText(toStart) : 'a moment'}
            </Mono>
            <AText size={13} soft>
              {whenText(cup.starts_at)}, Tashkent time
            </AText>
          </View>
          <View style={{ alignItems: 'flex-end' }} accessible accessibilityLabel={`${cup.players} of ${cup.size} joined`}>
            <Serif size={30}>
              {cup.players}
              <Serif size={30} color={c.soft}>
                /{cup.size}
              </Serif>
            </Serif>
            <AText size={12} soft>
              joined
            </AText>
          </View>
        </View>
        <View style={{ gap: 8, marginTop: 16 }}>
          {cup.joined ? (
            <ArBtn label="Leave" accessibilityLabel="Leave the cup" disabled={leave.isPending} onPress={() => leave.mutate(cup.id)} />
          ) : (
            // A cup with a password asks for it in a sheet (on the web the field is beside the button): there it stays above the keyboard.
            <ArBtn solid icon={cup.has_password && !full ? Lock : undefined} label={full ? 'Full' : 'Join the cup'} accessibilityLabel={full ? 'The cup is full' : cup.has_password ? 'Join the cup: it asks for its password' : 'Join the cup'} disabled={join.isPending || full} onPress={() => (cup.has_password ? setAsking(true) : join.mutate({ id: cup.id }))} />
          )}
          {cup.mine && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <ArBtn label="Start now" accessibilityLabel={cup.players < 2 ? 'Start now. Two players are needed' : 'Start the cup now'} disabled={start.isPending || cup.players < 2} onPress={() => start.mutate(cup.id)} style={{ flex: 1 }} />
              <ArBtn
                label="Call off"
                accessibilityLabel="Call off the cup"
                disabled={cancel.isPending}
                onPress={() => confirm({ title: 'Call off this cup?', message: 'It won’t be played, and it can’t be brought back.', confirm: 'Call off', cancel: 'Keep it', destructive: true, onConfirm: () => cancel.mutate(cup.id, { onSuccess: toCups }) })}
                style={{ flex: 1 }}
              />
            </View>
          )}
        </View>
        {cup.mine && cup.players < 2 && (
          <AText size={13} soft style={{ marginTop: 8 }}>
            Two players are needed.
          </AText>
        )}
        {cup.joined && (
          <AText size={13} soft style={{ marginTop: 12 }}>
            Have the Arena open when it starts: whoever isn’t there 30 seconds into a round loses that match.
          </AText>
        )}
        {!!cup.code && <ShareCode cup={cup} code={cup.code} />}
        {!!error && !asking && (
          <View accessibilityRole="alert">
            <AText size={13} color={c.red} style={{ marginTop: 8 }}>
              {cupError(error)}
            </AText>
          </View>
        )}
        {asking && (
          <ArSheet
            title="The cup’s password"
            onClose={() => {
              setAsking(false);
              join.reset();
            }}
            footer={<ArBtn solid label="Join the cup" disabled={join.isPending || !password} onPress={joinWithPassword} />}>
            <ArField value={password} onChangeText={setPassword} secureTextEntry autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={joinWithPassword} placeholder="Password" accessibilityLabel="The cup’s password" style={{ height: 48 }} />
            {join.isError && (
              <View accessibilityRole="alert">
                <AText size={13} color={c.red} style={{ marginTop: 8 }}>
                  {cupError(join.error)}
                </AText>
              </View>
            )}
          </ArSheet>
        )}
      </ArCard>
    );
  }

  if (running(cup.status)) {
    const mine = me != null ? cup.ties.find((t) => t.round === cup.round && (t.p1?.id === me || t.p2?.id === me)) : undefined;
    const out = cup.entrants.find((e) => e.player.id === me)?.out;
    const other = mine && (mine.p1?.id === me ? mine.p2 : mine.p1);
    const stage = cup.status === 'groups' ? 'Groups' : roundName(cup, cup.round);
    const match = mine && mine.status === 'playing' ? mine.match_id : null;
    return (
      <ArCard style={{ marginTop: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <LiveDot />
          <AText size={13} weight="semiBold" color={c.green} style={{ flex: 1 }}>
            Round {cup.round} of {cup.rounds}, {stage.toLowerCase()}
          </AText>
        </View>
        <Mono size={22} bold style={{ marginTop: 4 }}>
          {toRound > 0 ? `Starts in ${untilText(toRound)}` : 'Being played'}
        </Mono>
        {!!match && <ArBtn solid icon={ArrowRight} label="Your match is on. Go to it" onPress={() => router.push({ pathname: '/arena/duel/[id]', params: { id: match } })} style={{ marginTop: 12 }} />}
        {mine && mine.status === 'waiting' && (
          <View style={{ marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6 }}>
              <AText>Your next match:</AText>
              {other ? <NameLine player={other} small /> : <AText>to be decided</AText>}
            </View>
            <AText>It starts here by itself; keep the Arena open.</AText>
          </View>
        )}
        {mine && mine.status === 'done' && !out && (
          <AText soft style={{ marginTop: 8 }}>
            Your match this round is over. The next one comes when every match of the round is done.
          </AText>
        )}
        {out && (
          <AText soft style={{ marginTop: 8 }}>
            You’re out of this one. Watch how it ends.
          </AText>
        )}
      </ArCard>
    );
  }
  return null;
}

/** A cup's code, to pass on: copied (where this build can) or handed to the system's share sheet, with the cup's address on the web when the server says where that is. */
function ShareCode({ cup, code }: { cup: ArenaCup; code: string }) {
  const { c } = useArena();
  const web = useAppConfig().data?.web_origin;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => void copyText(code).then((ok) => ok && setCopied(true));
  const share = () => void Share.share({ message: `Join the cup “${cup.name}” in the SATMAKON Arena. Cup code: ${code}${web ? `\n${web.replace(/\/+$/, '')}/arena/cups/${cup.id}` : ''}` }).catch(() => {});
  return (
    <View style={{ marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line }}>
      <View accessible accessibilityLabel={`Cup code ${code.split('').join(' ')}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <AText size={12} soft>
          Code
        </AText>
        <Mono size={20} bold style={{ letterSpacing: 3.5 }}>
          {code}
        </Mono>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {canCopy() && <ArBtn small icon={Copy} label={copied ? 'Copied' : 'Copy'} accessibilityLabel={copied ? 'Code copied' : 'Copy the code'} onPress={copy} style={{ flex: 1, height: 44 }} />}
        <ArBtn small icon={Share2} label="Share" accessibilityLabel="Share the cup’s code" onPress={share} style={{ flex: 1, height: 44 }} />
      </View>
    </View>
  );
}

const REASONS = [
  ['name', 'Its name'],
  ['spam', 'Spam'],
  ['other', 'Something else'],
] as const;

/** Reporting a cup someone else made: for its name, as spam, or for something else. */
export function ReportCup({ id, mine }: { id: string; mine: boolean }) {
  const { c } = useArena();
  const report = useReport();
  const [open, setOpen] = useState(false);
  if (mine) return null;
  if (report.isSuccess)
    return (
      <View style={{ marginTop: 32 }} accessibilityLiveRegion="polite">
        <AText size={12} color={c.green} center>
          Reported. Thank you.
        </AText>
      </View>
    );
  return (
    <View style={{ marginTop: 24, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Flag size={13} strokeWidth={1.75} color={c.soft} />
        <TextLink label="Report this cup" color={c.soft} onPress={() => setOpen(true)} />
      </View>
      {report.isError && (
        <AText size={12} color={c.red} center>
          {describeError(report.error)}
        </AText>
      )}
      {open && (
        <ArSheet title="Report this cup" onClose={() => setOpen(false)}>
          <AText soft style={{ marginBottom: 12 }}>
            Report for:
          </AText>
          <View style={{ gap: 8 }}>
            {REASONS.map(([reason, label]) => (
              <ArBtn
                key={reason}
                label={label}
                accessibilityLabel={`Report the cup for ${label.toLowerCase()}`}
                onPress={() => {
                  report.mutate({ kind: 'cup', target: id, reason });
                  setOpen(false);
                }}
              />
            ))}
          </View>
        </ArSheet>
      )}
    </View>
  );
}
