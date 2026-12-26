import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type TextInput } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { formatUzPhone } from '@/lib/api/accounts';
import { describeError } from '@/lib/api/errors';

type CodeStepsProps = {
  /** What the code is sent to. A phone is an Uzbek mobile number, typed without +998. */
  to: 'email' | 'phone';
  initialPhone?: string;
  /** Asks the server to send the code; answers how long until another may be asked for. */
  send: (address: string) => Promise<{ resend_in: number }>;
  /** Checks the code. Throws what the server said if it is wrong. */
  verify: (address: string, code: string) => Promise<void>;
  /** Under the address field, before a code is sent. */
  hint?: string;
  /** Under the buttons of the first step: another way in. */
  children?: ReactNode;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Two steps every code-based way in shares: where to send a 6-digit code, then
// the code itself. Errors sit under the field they are about; a new code can
// be asked for once the server's wait is over.
export function CodeSteps({ to, send, verify, hint, children, initialPhone }: CodeStepsProps) {
  const colors = useColors();
  const codeRef = useRef<TextInput>(null);
  const [typed, setTyped] = useState(initialPhone?.replace(/\D/g, '').slice(-9) ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const digits = typed.replace(/\D/g, '').replace(/^998/, '').slice(0, 9);
  const address = to === 'phone' ? `+998${digits}` : typed.trim().toLowerCase();
  const valid = to === 'phone' ? digits.length === 9 : EMAIL.test(typed.trim());
  const shown = to === 'phone' ? `+998 ${formatUzPhone(digits)}` : address;

  // The wait before another code, counted down once a second.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode() {
    if (!valid || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await send(address);
      setSentTo(address);
      setCode('');
      setWait(answer.resend_in);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (e) {
      haptics.error();
      setProblem(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  async function check(value: string) {
    if (!sentTo || value.length !== 6 || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await verify(sentTo, value);
      haptics.success();
    } catch (e) {
      haptics.error();
      setProblem(describeError(e));
      setCode('');
      setBusy(false);
    }
  }

  if (!sentTo) {
    return (
      <View style={{ gap: 16 }}>
        {to === 'phone' ? (
          <TextField
            label="Phone number"
            prefix="+998"
            value={formatUzPhone(digits)}
            onChangeText={(text) => {
              setTyped(text);
              setProblem(null);
            }}
            placeholder="90 123 45 67"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="send"
            onSubmitEditing={sendCode}
            error={problem}
            hint={hint}
          />
        ) : (
          <TextField
            label="Email"
            value={typed}
            onChangeText={(text) => {
              setTyped(text);
              setProblem(null);
            }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={sendCode}
            error={problem}
            hint={hint}
          />
        )}
        <Button label="Send code" onPress={sendCode} loading={busy} disabled={!valid && !busy} />
        {children}
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }}>
      <Text variant="body" style={{ color: colors.ink2 }}>
        Enter the 6-digit code we sent to{' '}
        <Text variant="body" weight="bold" style={{ color: colors.ink }}>
          {shown}
        </Text>
        .
      </Text>
      <TextField
        ref={codeRef}
        label="Code"
        value={code}
        onChangeText={(text) => {
          const next = text.replace(/\D/g, '').slice(0, 6);
          setCode(next);
          setProblem(null);
          // The last digit sends it: nothing more to decide.
          if (next.length === 6) void check(next);
        }}
        placeholder="6 digits"
        keyboardType="number-pad"
        autoComplete={to === 'phone' ? 'sms-otp' : 'one-time-code'}
        textContentType="oneTimeCode"
        maxLength={6}
        error={problem}
      />
      <Button label="Continue" onPress={() => check(code)} loading={busy} disabled={code.length !== 6 && !busy} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
        <Button label={wait > 0 ? `New code in ${wait} s` : 'Send a new code'} variant="plain" disabled={wait > 0 || busy} onPress={sendCode} />
        <Button label={to === 'phone' ? 'Change number' : 'Change email'} variant="plain" disabled={busy} onPress={() => setSentTo(null)} />
      </View>
    </View>
  );
}
