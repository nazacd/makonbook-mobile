import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

// What a person marks on a set while taking it: questions to come back to and
// choices struck out. Kept on this phone with the set, never uploaded; gone
// once the set is handed in. (The web keeps highlights and notes here too;
// the phone has neither.)

export type Marks = { marked: string[]; eliminated: Record<string, string[]> };
const NO_MARKS: Marks = { marked: [], eliminated: {} };

/** Under the person's practice keys, so lib/auth/erase.ts forgets it with them. */
const marksKey = (person: string, id: string) => `@makonbook/practice/${person}/marks/${id}`;

export function useMarks(person: string, id: string) {
  const key = marksKey(person, id);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let left = false;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!left && raw) setMarks({ ...NO_MARKS, ...(JSON.parse(raw) as Partial<Marks>) });
      })
      .catch(() => {})
      .finally(() => {
        if (!left) setLoaded(true);
      });
    return () => {
      left = true;
    };
  }, [key]);

  // Saved on every change, once what was there has been read.
  useEffect(() => {
    if (!loaded || marks === NO_MARKS) return;
    AsyncStorage.setItem(key, JSON.stringify(marks)).catch(() => {});
  }, [key, loaded, marks]);

  return { marks, setMarks, forget: () => AsyncStorage.removeItem(key).catch(() => {}) };
}
