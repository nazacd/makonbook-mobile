import { router } from 'expo-router';
import { MessageSquareText, Phone, Send, Users } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ParentPage } from '@/components/parent/Page';
import { Box, Heading } from '@/components/parent/parts';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { apiUrl } from '@/lib/api/client';
import { useChildReports } from '@/lib/parent/hooks';
import { useParentTeachers, type PTeacher } from '@/lib/parent/pages';
import { useUnseenAnswers } from '@/lib/parent/seen';
import { useParent } from '@/lib/parent/session';
import { subjectName } from '@/lib/parent/words';

const call = (phone: string) => void Linking.openURL(`tel:${phone}`).catch(() => {});

// O‘qituvchilar / Учителя: who teaches the child, with two large buttons: call,
// and Telegram when the teacher has given it. Then the support teacher by name
// (never a number), and the school itself.
export default function ParentTeachers() {
  const colors = useColors();
  const { t, selected: kid } = useParent();
  const q = useParentTeachers(kid);
  const answers = useUnseenAnswers(kid, useChildReports(kid).data?.reports).length > 0;
  const d = q.data;
  return (
    <ParentPage key={kid?.client_id} title={t.tabTeachers} q={q}>
      {d && (
        <>
          {d.teachers.length === 0 && <EmptyState icon={Users} title={t.noTeachers} message={t.noTeachersBody} />}
          {d.teachers.map((x) => (
            <Box key={x.id}>
              <Who x={x} />
              {x.phone && <Button label={t.call} icon={Phone} onPress={() => call(x.phone!)} accessibilityHint={x.name} />}
              {x.telegram && <Button label={t.telegram} icon={Send} variant={x.phone ? 'secondary' : 'primary'} onPress={() => void Linking.openURL(`https://t.me/${encodeURIComponent(x.telegram!)}`).catch(() => {})} accessibilityHint={x.name} />}
            </Box>
          ))}
          {d.support_teachers.length > 0 && (
            <>
              <Heading note={t.supportDoes}>{t.supportTeacher}</Heading>
              {d.support_teachers.map((x) => (
                <Box key={x.id}>
                  <Who x={x} />
                </Box>
              ))}
            </>
          )}
          <Heading>{t.school}</Heading>
          <Box>
            {d.school.phone && <Button label={t.callSchool} icon={Phone} onPress={() => call(d.school.phone!)} />}
            <Button label={t.writeSchool} icon={MessageSquareText} variant={d.school.phone ? 'secondary' : 'primary'} onPress={() => router.push('/parent/report')} />
            {answers && (
              <Text variant="body" weight="bold" style={{ color: colors.accent }}>
                {t.newAnswer}
              </Text>
            )}
          </Box>
        </>
      )}
    </ParentPage>
  );
}

function Who({ x }: { x: Pick<PTeacher, 'id' | 'name' | 'photo_url' | 'groups'> }) {
  const colors = useColors();
  const { lang } = useParent();
  const [first = '', ...rest] = x.name.split(' ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Avatar kind="teacher" firstName={first} lastName={rest.join(' ')} id={x.id} size={64} photoUrl={apiUrl(x.photo_url)} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title3" style={{ color: colors.ink }}>
          {x.name}
        </Text>
        <Text variant="body" style={{ color: colors.ink2 }}>
          {[...new Set(x.groups.map((g) => subjectName(lang, { subject: g.subject, group: g })))].join(', ')}
        </Text>
      </View>
    </View>
  );
}
