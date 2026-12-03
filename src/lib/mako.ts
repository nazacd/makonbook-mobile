import type { Href } from 'expo-router';

import type { Emotion } from '@/components/mascot/Mako';
import { schoolHour, type Holiday, type Season } from '@/lib/season';

// What Mako says: the web app's lib/mako.ts. Deliberately rule-based: every
// line comes from data the student already sees on Home (work due, the
// streak, words due, the goals). He never claims to be an AI, never invents
// scores, never writes anything.

/** One of a list, at random. Call it from an event, never while rendering. */
export const say = <T>(list: readonly T[]): T => list[(Math.random() * list.length) | 0]!;

export const LINES = {
  poke: [
    'Hehe, that tickles!',
    'Ready for a quick practice set?',
    'Small steps, big score.',
    'Bilim — kuch! Knowledge is power.',
    'One more question? I believe in you.',
    'Water, a stretch, then one more module?',
    'Your future self says thanks.',
    'Mistakes are just answers in disguise.',
    'Focus mode: on. Snacks: later.',
  ],
  love: ['Aww. I like studying with you.', 'Best study buddy ever.', 'You make this panda proud.'],
  angry: ['Hey! Stop poking me!', 'Okay, okay, too many pokes!', 'Grr. I am a serious panda.'],
  makeUp: ['…fine. Friends again?', 'Hmph. Apology accepted.', 'Let’s get back to studying.'],
  welcomeBack: ['Welcome back!', 'There you are! Shall we continue?', 'Missed you. Let’s go!'],
} as const;

export const SEASON_LINES: Record<Season, string> = {
  spring: 'Bahor keldi! Spring is the best time to grow.',
  summer: 'Yoz! Stay cool, stay curious.',
  autumn: 'Kuz, the season of harvest. Let’s harvest some points.',
  winter: 'Qish! Warm tea, warm brain.',
};

/** Hello by the time of day at the school, or the holiday's greeting. */
export function greeting(hour: number, holiday: Holiday | null): string {
  if (holiday) return `${holiday.greeting} ${holiday.english} Let’s make it a great day.`;
  if (hour >= 23 || hour < 5) return 'Late study session? Don’t forget to sleep: rest helps memory.';
  if (hour < 11) return 'Xayrli tong! Fresh mind, fresh start.';
  if (hour < 17) return 'Assalomu alaykum! Ready to learn something new?';
  return 'Xayrli kech! A short session still counts.';
}

/** A next step Mako offers: a screen to open, or something to do here. */
export type MakoStep = { title: string; to?: Href; onPress?: () => void };
export type MakoMood = { emotion: Emotion; headline: string; message: string; steps: MakoStep[] };

export type MakoInput = {
  now: number;
  /** The nearest work due (not finished), if any. `to` once its screen exists in the app. */
  due?: { title: string; dueAt: number; to?: Href; inProgress: boolean } | null;
  /** Days in a row with something done, and whether today is one of them. */
  streak: number;
  activeToday: boolean;
  /** The skill with the most mistakes waiting, if any. */
  weakest?: { skill: string; count: number; to: Href } | null;
  wordsDue: number;
  hasGoal: boolean;
  /** In a SATMAKON group (else a free account). */
  hasGroup: boolean;
  /** A free account that hasn't built its roadmap yet. */
  needsRoadmap?: boolean;
  holiday: Holiday | null;
  onSetGoal?: () => void;
  /** From the server's gamification (spec 27), once loaded. */
  level?: number;
  levelTitle?: string;
  leveledUpToday?: boolean;
  questsDoneToday?: boolean;
};

const DUE_SOON = 24 * 3600_000;

/** Mako's mood, his line, and up to three next steps (the most meaningful thing wins). */
export function makoMood(i: MakoInput): MakoMood {
  const dueSoon = i.due && i.due.dueAt - i.now <= DUE_SOON ? i.due : null;

  const steps: MakoStep[] = [];
  const add = (step: MakoStep) => {
    if (steps.length < 3 && !steps.some((s) => s.title === step.title)) steps.push(step);
  };
  if (i.due?.to) add({ title: i.due.inProgress ? `Finish ${i.due.title}` : i.due.title, to: i.due.to });
  if (i.weakest) add({ title: `Practise ${i.weakest.skill}`, to: i.weakest.to });
  if (i.wordsDue > 0) add({ title: `Review ${i.wordsDue} ${i.wordsDue === 1 ? 'word' : 'words'}`, to: '/vocab/study' });
  if (!i.hasGoal && i.onSetGoal) add({ title: 'Set your SAT goal', onPress: i.onSetGoal });
  if (i.needsRoadmap) add({ title: 'Build your roadmap', to: '/onboarding' });
  else if (!i.hasGroup) add({ title: 'Open your roadmap', to: '/learn' });
  if (!steps.length) add({ title: 'Take a mock test', to: '/practice' });

  if (i.leveledUpToday && i.level) {
    return { emotion: 'celebrate', headline: `Level ${i.level} unlocked!`, message: `You reached ${i.levelTitle ?? `level ${i.level}`} today. Keep the momentum going.`, steps };
  }
  if (dueSoon) {
    const late = dueSoon.dueAt < i.now;
    return {
      emotion: 'worried',
      headline: late ? 'A deadline has passed' : 'A deadline is close',
      message: late ? `“${dueSoon.title}” was due. Your teacher still takes it, marked late.` : `“${dueSoon.title}” is due within 24 hours. Let’s get it done first.`,
      steps,
    };
  }
  if (i.holiday) return { emotion: 'celebrate', headline: i.holiday.greeting, message: `${i.holiday.english} A short session today still counts.`, steps };
  if (i.questsDoneToday) return { emotion: 'celebrate', headline: 'All of today’s quests done!', message: 'Every quest for today is complete. Anything extra is a bonus.', steps };
  if (i.streak >= 2 && !i.activeToday) return { emotion: 'worried', headline: `Keep your ${i.streak}-day streak`, message: 'One short session today keeps it alive.', steps };
  if (i.weakest && i.weakest.count >= 3) {
    return { emotion: 'thinking', headline: `Let’s fix ${i.weakest.skill}`, message: `${i.weakest.count} questions missed there, more than anywhere else. A focused round helps most.`, steps };
  }
  if (!i.hasGroup || !i.hasGoal) return { emotion: 'greet', headline: 'Hi, I’m Mako!', message: 'I’ll point you to the most useful next step as you study.', steps };
  if (i.activeToday) return { emotion: 'happy', headline: 'Nice and steady', message: i.streak >= 2 ? `${i.streak} days in a row. Anything more today is a bonus.` : 'You’ve already done something today. Anything more is a bonus.', steps };
  return { emotion: 'happy', headline: greeting(schoolHour(i.now), null), message: 'Pick a step and start today’s session.', steps };
}
