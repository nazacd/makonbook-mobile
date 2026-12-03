import { StudentHome } from '@/components/home/StudentHome';
import { TeacherToday } from '@/components/TeacherToday';
import { useMe } from '@/lib/api/queries';

// "/" — students see Home, teachers their lessons for the day. Nothing for
// the instant the profile is gone while this is still mounted (signing out).
export default function HomeTab() {
  const profile = useMe().data;
  if (!profile) return null;
  return profile.kind === 'teacher' ? <TeacherToday profile={profile} /> : <StudentHome profile={profile} />;
}
