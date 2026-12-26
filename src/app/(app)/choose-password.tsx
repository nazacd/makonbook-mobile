import { useState } from 'react';
import { ScrollView } from 'react-native';

import { CodeSteps } from '@/components/auth/CodeSteps';
import { Button } from '@/components/Button';
import { PasswordForm } from '@/components/PasswordForm';
import { Text } from '@/components/Text';
import { sendVerifyCode, verifyPhone } from '@/lib/api/accounts';
import { useMe } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth/session';

export default function VerifySchoolLogin() {
  const { adopt } = useAuth();
  const phone = useMe().data?.phone;
  const [changing, setChanging] = useState(false);
  if (changing) return <><Button label="Back to verification" variant="plain" onPress={() => setChanging(false)} /><PasswordForm forced /></>;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 20 }}>
      <Text variant="subhead">Confirm the number on your school account. You can keep your temporary password.</Text>
      <CodeSteps to="phone" initialPhone={phone ?? ''} send={sendVerifyCode} verify={async (number, code) => adopt(await verifyPhone(number, code))} />
      <Button label="Set a password instead" variant="plain" onPress={() => setChanging(true)} />
    </ScrollView>
  );
}
