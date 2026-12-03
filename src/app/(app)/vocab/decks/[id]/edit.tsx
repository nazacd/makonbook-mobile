import { useLocalSearchParams } from 'expo-router';

import { DeckEditorScreen } from '@/components/vocab/DeckEditor';

// Editing one of the student's own decks.
export default function EditDeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DeckEditorScreen id={id} />;
}
