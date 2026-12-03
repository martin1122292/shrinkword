// SHRINKWORD — config: every number that tunes the game lives here.
// The twist: shrink a word one letter at a time. Every cut must leave a real word.
export const ROUNDS_PER_GAME = 5;
export const HEARTS_PER_ROUND = 3;
export const HINTS_PER_GAME = 3;
export const MIN_WORD_LEN = 3; // a round ends in triumph when the word shrinks to 3 letters
export const PERFECT_BONUS = 50; // reaching 3 letters
export const DRY_BONUS = 25; // no valid cut left: you shrank it dry
export const UNDO_COST = 5;
export const FIRE_STREAK = 3; // 3 good cuts in a row and the next cut pays double
export const BEST_KEY = 'shrinkword-best';
export const STEP = 1 / 60;
