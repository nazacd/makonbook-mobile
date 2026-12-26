import { router } from 'expo-router';
import { ChevronRight, ListChecks, NotebookPen, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useHomework, useUploads } from '@/lib/api/sets';

import { questions, titleOfGroup } from './words';
import { UploadRow } from './UploadRow';

/**
 * A teacher's homework on Today: a PDF that is being sent or stopped, a set
 * that waits to be checked, and the groups whose last lesson has no homework
 * yet. Gone when there is nothing of the kind.
 */
export function HomeworkToday() {
  const { q, on } = useHomework();
  const uploads = useUploads();
  if (!on || !q.data) return null;
  const waiting = q.data.groups.filter((g) => g.needs);
  const check = q.data.sets.filter((s) => s.state === 'check' && !s.archived);
  return (
    <>
      {uploads.map((u) => (
        <UploadRow key={u.key} u={u} />
      ))}
      {check.slice(0, 2).map((s) => (
        <Line key={s.id} icon={ListChecks} title={`Check “${s.title}”`} text={`${questions(s.to_check)} to look at, then it can be given`} onPress={() => router.push({ pathname: '/homework/check/[id]', params: { id: s.id } })} />
      ))}
      {waiting.length > 0 && (
        <Line
          icon={NotebookPen}
          title="Give homework"
          text={waiting.length === 1 ? `${titleOfGroup(waiting[0]!.name)} has no homework yet` : `${waiting.length} groups have no homework yet`}
          onPress={() => (waiting.length === 1 ? router.push({ pathname: '/homework/give', params: { group: String(waiting[0]!.id) } }) : router.navigate('/assign'))}
        />
      )}
    </>
  );
}

function Line({ icon, title, text, onPress }: { icon: LucideIcon; title: string; text: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Card padding={14} onPress={onPress} accessibilityLabel={`${title}. ${text}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={icon} size={22} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" numberOfLines={2} style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {text}
          </Text>
        </View>
        <Icon as={ChevronRight} size={18} color={colors.ink3} />
      </View>
    </Card>
  );
}
