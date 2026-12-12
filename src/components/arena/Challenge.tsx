import { router, usePathname } from 'expo-router';

import { useOpenRoom, type ArenaCard } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

import { MatchSetup } from './Setup';

/**
 * Challenge a player: a room only they may take (the web's `Challenge` in
 * screens/arena/Rooms). Once sent, the reader is on Play a friend, where the
 * challenge waits for its answer and can be taken back.
 */
export function Challenge({ to, onClose }: { to: ArenaCard; onClose: () => void }) {
  const open = useOpenRoom();
  const pathname = usePathname();
  const error = open.error instanceof ApiError && open.error.code === 'not_accepting' ? `${to.name} doesn’t take challenges from you.` : open.isError ? describeError(open.error) : null;
  return (
    <MatchSetup
      title={`Challenge ${to.name}`}
      action="Send challenge"
      busy={open.isPending}
      error={error}
      onClose={onClose}
      onStart={(input) =>
        open.mutate(
          { ...input, invite: to.id },
          {
            onSuccess: () => {
              onClose();
              if (pathname !== '/arena/rooms') router.push('/arena/rooms');
            },
          },
        )
      }
    />
  );
}
