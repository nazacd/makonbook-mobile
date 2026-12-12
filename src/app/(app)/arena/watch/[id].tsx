import { Duel } from '@/components/arena/duel/Duel';

// A duel, watched (the web's /arena/watch/:id): the same board from the side.
// The Arena's layout opens the stream with this match while the screen is open.
export default function ArenaWatch() {
  return <Duel spectator />;
}
