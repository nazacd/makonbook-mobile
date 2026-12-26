import { router } from 'expo-router';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { useAiGate } from '@/components/consent/AiPermission';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useRemovePhoto, useSaveProfile, useSetPhoto } from '@/lib/api/accounts';
import { apiUrl } from '@/lib/api/client';
import { namesWaiting } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import type { Profile } from '@/lib/api/types';
import { confirm, notify } from '@/lib/confirm';
import { canPickPhoto, pickPhoto } from '@/lib/photo';

// Your own name and picture (the web's Edit profile and its photo editor).
// A name changed here stays, whatever the office's records say; classes and
// attendance still come from the office. The photo is chosen and cropped with
// the phone's own picker, and saved as soon as it is chosen.
export default function EditProfileScreen() {
  const colors = useColors();
  const profile = useMe().data as Profile;
  const save = useSaveProfile();
  const waiting = namesWaiting(profile);
  const gate = useAiGate();
  const setPhoto = useSetPhoto();
  const removePhoto = useRemovePhoto();
  const [first, setFirst] = useState(profile.first_name);
  const [last, setLast] = useState(profile.last_name);
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const ok = first.trim() !== '' && last.trim() !== '' && first.trim().length <= 60 && last.trim().length <= 60;
  const changed = first.trim() !== profile.first_name || last.trim() !== profile.last_name;
  const busy = picking || setPhoto.isPending || removePhoto.isPending;

  const choose = async () => {
    setProblem(null);
    setPicking(true);
    try {
      const photo = await pickPhoto();
      if (photo) {
        await setPhoto.mutateAsync(photo);
        haptics.success();
      }
    } catch (e) {
      haptics.error();
      setProblem(describeError(e));
    } finally {
      setPicking(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 16 }}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Avatar kind={profile.kind} firstName={profile.first_name} lastName={profile.last_name} id={profile.id} size={112} photoUrl={apiUrl(profile.photo_url)} />
        {canPickPhoto() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            <Button label={profile.photo_url ? 'Change photo' : 'Add a photo'} icon={ImagePlus} variant="tonal" onPress={() => void choose()} loading={picking || setPhoto.isPending} disabled={busy} />
            {profile.photo_url && (
              <Button
                label="Remove"
                icon={Trash2}
                variant="plain"
                disabled={busy}
                onPress={() =>
                  confirm({
                    title: 'Remove your photo?',
                    message: 'Your picture goes back to the drawn one.',
                    confirm: 'Remove',
                    destructive: true,
                    onConfirm: () => removePhoto.mutate(undefined, { onError: (e) => setProblem(describeError(e)) }),
                  })
                }
              />
            )}
          </View>
        ) : (
          <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center' }}>
            Changing the photo comes with the next update of the app.
          </Text>
        )}
      </View>
      {problem && <Notice tone="error" message={problem} />}

      <Text variant="subhead" style={{ color: colors.ink2 }}>
        This is how teachers and classmates see you.
      </Text>
      <TextField label="First name" value={first} onChangeText={setFirst} autoComplete="given-name" textContentType="givenName" maxLength={60} error={first.trim() === '' ? 'Your first name can’t be empty.' : null} />
      <TextField label="Surname" value={last} onChangeText={setLast} autoComplete="family-name" textContentType="familyName" maxLength={60} error={last.trim() === '' ? 'Your surname can’t be empty.' : null} />
      {(waiting.first_name || waiting.last_name) && <Notice tone="info" message={`${[waiting.first_name ?? profile.first_name, waiting.last_name ?? profile.last_name].join(' ')} waits for our team to look at it.`} />}
      {save.isError && <Notice tone="error" message={describeError(save.error)} />}
      <Button
        label="Save"
        onPress={() =>
          gate.before(() =>
            save.mutate(
              { first_name: first.trim(), last_name: last.trim() },
              {
                onSuccess: (now) => {
                  haptics.success();
                  router.back();
                  const w = namesWaiting(now);
                  if (w.first_name || w.last_name) notify({ title: 'Almost there', message: 'Our team will look at your new name first. Until then the old one stays.' });
                },
                onError: () => haptics.error(),
              },
            ),
          )
        }
        loading={save.isPending}
        disabled={!ok || !changed}
      />
      {gate.sheet}
    </ScrollView>
  );
}
