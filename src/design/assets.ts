// Artwork made for the app (assets/images/generated), by name. Screens take
// pictures from here, never by path, so a picture can be redrawn or replaced
// in one place.
//
// The heroes carry their own night-sky background and serve both themes; the
// spots have a transparent background and read on the canvas in light and dark.
export const art = {
  // Night scenes: opaque, one picture for both themes.
  welcomeHero: require('../../assets/images/generated/welcome-hero.webp'),
  // Behind the brand on the first run's slides: a sky with its middle left empty for the name.
  startSky: require('../../assets/images/generated/start-sky.webp'),
  onboardingWorld: require('../../assets/images/generated/onboarding-world.webp'),
  parentHero: require('../../assets/images/generated/parent-hero.webp'),
  roadmapHeader: require('../../assets/images/generated/roadmap-header.webp'),
  competitionsHeader: require('../../assets/images/generated/competitions-header.webp'),
  libraryHeader: require('../../assets/images/generated/library-header.webp'),
  universitiesHeader: require('../../assets/images/generated/universities-header.webp'),
  practiceHeader: require('../../assets/images/generated/practice-header.webp'),
  wordsHeader: require('../../assets/images/generated/words-header.webp'),
  // Spots: transparent, for the canvas in either theme.
  levelcheckMath: require('../../assets/images/generated/levelcheck-math.webp'),
  levelcheckEnglish: require('../../assets/images/generated/levelcheck-english.webp'),
  emptyClasses: require('../../assets/images/generated/empty-classes.webp'),
  emptyAssignments: require('../../assets/images/generated/empty-assignments.webp'),
  emptyNotifications: require('../../assets/images/generated/empty-notifications.webp'),
  emptyCompetitions: require('../../assets/images/generated/empty-competitions.webp'),
  emptyLibrary: require('../../assets/images/generated/empty-library.webp'),
  emptySaved: require('../../assets/images/generated/empty-saved.webp'),
  emptyWordsDone: require('../../assets/images/generated/empty-words-done.webp'),
  emptyDecks: require('../../assets/images/generated/empty-decks.webp'),
  offline: require('../../assets/images/generated/offline.webp'),
  updateRequired: require('../../assets/images/generated/update-required.webp'),
  locked: require('../../assets/images/generated/locked.webp'),
  celebrateTest: require('../../assets/images/generated/celebrate-test.webp'),
  celebrateLevelup: require('../../assets/images/generated/celebrate-levelup.webp'),
  celebrateStreak: require('../../assets/images/generated/celebrate-streak.webp'),
} as const;

export type ArtName = keyof typeof art;

// The achievements' pictures, the same set the web app shows: 16-pixel item
// icons (stored at 96 px with hard pixels, drawn at 32 or 48), the six frames
// of the achievement tree and the pit behind it.
export const achievementItems = {
  arrow: require('../../assets/images/achievements/items/arrow.png'),
  bell: require('../../assets/images/achievements/items/bell.png'),
  blaze_rod: require('../../assets/images/achievements/items/blaze_rod.png'),
  book: require('../../assets/images/achievements/items/book.png'),
  bow: require('../../assets/images/achievements/items/bow.png'),
  brush: require('../../assets/images/achievements/items/brush.png'),
  bundle: require('../../assets/images/achievements/items/bundle.png'),
  cake: require('../../assets/images/achievements/items/cake.png'),
  campfire: require('../../assets/images/achievements/items/campfire.png'),
  compass_16: require('../../assets/images/achievements/items/compass_16.png'),
  crossbow_standby: require('../../assets/images/achievements/items/crossbow_standby.png'),
  diamond: require('../../assets/images/achievements/items/diamond.png'),
  diamond_helmet: require('../../assets/images/achievements/items/diamond_helmet.png'),
  egg: require('../../assets/images/achievements/items/egg.png'),
  elytra: require('../../assets/images/achievements/items/elytra.png'),
  emerald: require('../../assets/images/achievements/items/emerald.png'),
  enchanted_book: require('../../assets/images/achievements/items/enchanted_book.png'),
  experience_bottle: require('../../assets/images/achievements/items/experience_bottle.png'),
  feather: require('../../assets/images/achievements/items/feather.png'),
  filled_map: require('../../assets/images/achievements/items/filled_map.png'),
  gold_ingot: require('../../assets/images/achievements/items/gold_ingot.png'),
  gold_nugget: require('../../assets/images/achievements/items/gold_nugget.png'),
  golden_apple: require('../../assets/images/achievements/items/golden_apple.png'),
  golden_boots: require('../../assets/images/achievements/items/golden_boots.png'),
  golden_helmet: require('../../assets/images/achievements/items/golden_helmet.png'),
  heart_of_the_sea: require('../../assets/images/achievements/items/heart_of_the_sea.png'),
  iron_sword: require('../../assets/images/achievements/items/iron_sword.png'),
  knowledge_book: require('../../assets/images/achievements/items/knowledge_book.png'),
  lava_bucket: require('../../assets/images/achievements/items/lava_bucket.png'),
  map: require('../../assets/images/achievements/items/map.png'),
  name_tag: require('../../assets/images/achievements/items/name_tag.png'),
  nether_star: require('../../assets/images/achievements/items/nether_star.png'),
  netherite_ingot: require('../../assets/images/achievements/items/netherite_ingot.png'),
  oak_door: require('../../assets/images/achievements/items/oak_door.png'),
  painting: require('../../assets/images/achievements/items/painting.png'),
  paper: require('../../assets/images/achievements/items/paper.png'),
  phantom_membrane: require('../../assets/images/achievements/items/phantom_membrane.png'),
  rabbit_foot: require('../../assets/images/achievements/items/rabbit_foot.png'),
  spectral_arrow: require('../../assets/images/achievements/items/spectral_arrow.png'),
  spyglass: require('../../assets/images/achievements/items/spyglass.png'),
  string: require('../../assets/images/achievements/items/string.png'),
  totem_of_undying: require('../../assets/images/achievements/items/totem_of_undying.png'),
  trial_key: require('../../assets/images/achievements/items/trial_key.png'),
  trident: require('../../assets/images/achievements/items/trident.png'),
  writable_book: require('../../assets/images/achievements/items/writable_book.png'),
} as const;

export type AchievementItem = keyof typeof achievementItems;

/** A frame's shape says what kind of achievement it is; its colour, whether it is earned. */
export const achievementFrames = {
  advancement: {
    done: require('../../assets/images/achievements/frame-advancement-done.png'),
    todo: require('../../assets/images/achievements/frame-advancement-todo.png'),
  },
  goal: {
    done: require('../../assets/images/achievements/frame-goal-done.png'),
    todo: require('../../assets/images/achievements/frame-goal-todo.png'),
  },
  challenge: {
    done: require('../../assets/images/achievements/frame-challenge-done.png'),
    todo: require('../../assets/images/achievements/frame-challenge-todo.png'),
  },
} as const;

export const achievementPit = require('../../assets/images/achievements/pit.webp');

// A mock test's cover (the web's public/covers: SATMAKON's own pictures). A
// test keeps its picture, the same one as on the web (lib/practice/covers).
export const testCovers = [
  require('../../assets/images/covers/test-1.webp'),
  require('../../assets/images/covers/test-2.webp'),
  require('../../assets/images/covers/test-3.webp'),
  require('../../assets/images/covers/test-4.webp'),
  require('../../assets/images/covers/test-5.webp'),
  require('../../assets/images/covers/test-6.webp'),
  require('../../assets/images/covers/test-7.webp'),
  require('../../assets/images/covers/test-8.webp'),
] as const;

/** The covers of work from a teacher, by its kind. */
export const assignmentCovers = {
  homework: require('../../assets/images/covers/homework.webp'),
  level_check: require('../../assets/images/covers/level_check.webp'),
  exam: require('../../assets/images/covers/exam.webp'),
} as const;

