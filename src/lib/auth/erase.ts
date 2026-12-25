import AsyncStorage from '@react-native-async-storage/async-storage';

import { removeLog } from '@/lib/vocab/files';

/**
 * Removes everything this phone kept for one person ("student-123", as
 * usePerson names them): their finished and unfinished practice attempts and
 * downloads list, vocabulary settings, upload queues, decks, which achievement
 * toasts they have seen, the Library's shelf with their pages, homework marks and weekly ratings not sent yet, and their review log on disk. For a deleted account.
 * Test packages, the deck, images and the books themselves are shared by everyone on the phone and stay.
 */
export async function erasePerson(person: string): Promise<void> {
  const prefixes = [`@makonbook/practice/${person}/`, `@makonbook/vocab/${person}/`, `@makonbook/toasts/${person}/`, `@makonbook/home/${person}/`, `@makonbook/library/${person}/`, `@makonbook/homework/${person}/`, `@makonbook/rating/${person}/`, `@makonbook/rating-kept/${person}/`];
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => prefixes.some((p) => k.startsWith(p)));
  if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  removeLog(person);
}
