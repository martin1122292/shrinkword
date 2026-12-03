// SHRINKWORD — the game itself, with no DOM in it: a state machine a browser
// drives, and Node can play headlessly. One game is 5 rounds. In a round the
// player is dealt a long word and cuts one letter at a time; a cut counts only
// when the letters left still spell a real word. Cut wrong and a heart breaks.
//
// Screens: title -> play -> roundEnd -> ... -> over. The world never reads the
// clock or the network, so the same seed always plays the same game.
import {
  DRY_BONUS,
  FIRE_STREAK,
  HEARTS_PER_ROUND,
  HINTS_PER_GAME,
  MIN_WORD_LEN,
  PERFECT_BONUS,
  ROUNDS_PER_GAME,
  UNDO_COST,
} from './config.js';
import { shuffle } from './random.js';
import { STARTER_WORDS } from './chains.js';
import { isWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_OVER = 'over';

/** Every one-letter deletion of `word` that is still a real word. */
export function validCuts(word) {
  const out = [];
  for (let i = 0; i < word.length; i += 1) {
    const cut = word.slice(0, i) + word.slice(i + 1);
    if (cut.length >= MIN_WORD_LEN && isWord(cut)) out.push({ index: i, word: cut });
  }
  return out;
}

function freshRound(start) {
  return {
    start,
    current: start,
    history: [start],
    hearts: HEARTS_PER_ROUND,
    streak: 0,
    roundScore: 0,
    mistakes: 0,
    undos: [],
  };
}

export function createGame(random) {
  return {
    screen: SCREEN_TITLE,
    starters: shuffle(STARTER_WORDS, random).slice(0, ROUNDS_PER_GAME),
    roundIndex: 0,
    round: freshRound(''),
    totalScore: 0,
    hintsLeft: HINTS_PER_GAME,
    hintIndex: -1,
    fire: false,
    message: { text: 'Cut a letter — every cut must leave a real word.', kind: 'info' },
    selected: 0,
    stats: { cuts: 0, perfects: 0, mistakes: 0, bestChain: 0 },
    roundEndReason: '',
    overReason: '',
  };
}

export function startGame(game) {
  game.screen = SCREEN_PLAY;
  game.roundIndex = 0;
  game.totalScore = 0;
  game.hintsLeft = HINTS_PER_GAME;
  game.hintIndex = -1;
  game.fire = false;
  game.stats = { cuts: 0, perfects: 0, mistakes: 0, bestChain: 0 };
  game.round = freshRound(game.starters[0]);
  game.selected = 0;
  game.message = { text: `Round 1 of ${ROUNDS_PER_GAME}: shrink ${game.round.start} — cut one letter!`, kind: 'info' };
}

/** Points for shrinking to `word`: longer words pay more, streaks add a bonus. */
export function cutPoints(word, streak, fire) {
  const base = word.length * 10;
  const bonus = streak > 0 ? (streak - 1) * 5 : 0;
  return (fire ? base * 2 : base) + bonus;
}

function endRound(game, reason) {
  game.roundEndReason = reason;
  if (reason === 'perfect') {
    game.round.roundScore += PERFECT_BONUS;
    game.stats.perfects += 1;
    game.message = { text: `PERFECT SHRINK! ${game.round.current} can't shrink further — +${PERFECT_BONUS}.`, kind: 'perfect' };
  } else if (reason === 'dry') {
    game.round.roundScore += DRY_BONUS;
    game.message = { text: `Shrunk dry — no cut left in ${game.round.current}. Dead-end bonus +${DRY_BONUS}.`, kind: 'info' };
  } else if (reason === 'hearts') {
    game.message = { text: `Out of hearts. The word ${game.round.current} stands.`, kind: 'bad' };
  } else {
    game.message = { text: `Banked ${game.round.current} for ${game.round.roundScore} points.`, kind: 'info' };
  }
  game.totalScore += game.round.roundScore;
  game.stats.bestChain = Math.max(game.stats.bestChain, game.round.history.length - 1);
  game.screen = SCREEN_ROUND_END;
}

/**
 * Cut the letter at `index` out of the round's word.
 * Returns 'cut' (a real word), 'bad' (not a word: a heart breaks) or 'noop'.
 */
export function cutLetter(game, index) {
  if (game.screen !== SCREEN_PLAY) return 'noop';
  const round = game.round;
  if (index < 0 || index >= round.current.length) return 'noop';
  const cut = round.current.slice(0, index) + round.current.slice(index + 1);
  if (!isWord(cut) || cut.length < MIN_WORD_LEN) {
    round.hearts -= 1;
    round.mistakes += 1;
    round.streak = 0;
    game.fire = false;
    game.stats.mistakes += 1;
    game.hintIndex = -1;
    if (round.hearts <= 0) {
      endRound(game, 'hearts');
      return 'bad';
    }
    game.message = { text: `✗ ${cut.toUpperCase()} isn't a word — a heart breaks (${round.hearts} left).`, kind: 'bad' };
    return 'bad';
  }
  round.undos.push({ current: round.current, roundScore: round.roundScore, streak: round.streak, fire: game.fire });
  const wasFire = game.fire;
  round.streak += 1;
  game.fire = round.streak >= FIRE_STREAK;
  const points = cutPoints(cut, round.streak, wasFire);
  round.roundScore += points;
  round.current = cut;
  round.history.push(cut);
  game.stats.cuts += 1;
  game.hintIndex = -1;
  game.selected = Math.min(index, cut.length - 1);
  if (cut.length === MIN_WORD_LEN) {
    endRound(game, 'perfect');
    return 'cut';
  }
  if (validCuts(cut).length === 0) {
    endRound(game, 'dry');
    return 'cut';
  }
  game.message = {
    text: `✓ ${cut.toUpperCase()} is a word! +${points}${wasFire ? ' — ON FIRE paid double!' : ''}${game.fire ? ' 🔥 ON FIRE — next cut pays double!' : ''}`,
    kind: 'ok',
  };
  return 'cut';
}

/** Point at one letter that can be cut. Limited hints per game; never breaks a streak. */
export function useHint(game) {
  if (game.screen !== SCREEN_PLAY || game.hintsLeft <= 0) return false;
  const cuts = validCuts(game.round.current);
  if (cuts.length === 0) return false;
  game.hintsLeft -= 1;
  game.hintIndex = cuts[0].index;
  game.message = { text: `💡 The gold letter can go — ${cuts.length} cut${cuts.length === 1 ? '' : 's'} work here. (${game.hintsLeft} hint${game.hintsLeft === 1 ? '' : 's'} left)`, kind: 'info' };
  return true;
}

/** Take back the last good cut. Costs points, never a heart. */
export function undoCut(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  const back = game.round.undos.pop();
  if (!back) return false;
  game.round.current = back.current;
  game.round.history.pop();
  game.round.roundScore = Math.max(0, back.roundScore - UNDO_COST);
  game.round.streak = back.streak;
  game.fire = back.fire;
  game.hintIndex = -1;
  game.selected = 0;
  game.message = { text: `↩ Back to ${back.current.toUpperCase()} (−${UNDO_COST} points).`, kind: 'info' };
  return true;
}

/** Keep the round's points and stop shrinking this word. */
export function bankRound(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  endRound(game, 'banked');
  return true;
}

/** Move on after a round ends: next starter, or the game-over screen. */
export function nextRound(game) {
  if (game.screen !== SCREEN_ROUND_END) return false;
  if (game.roundIndex + 1 >= ROUNDS_PER_GAME) {
    game.screen = SCREEN_OVER;
    game.overReason = 'game over';
    return true;
  }
  game.roundIndex += 1;
  game.round = freshRound(game.starters[game.roundIndex]);
  game.hintIndex = -1;
  game.fire = false;
  game.selected = 0;
  game.screen = SCREEN_PLAY;
  game.message = { text: `Round ${game.roundIndex + 1} of ${ROUNDS_PER_GAME}: shrink ${game.round.start} — cut one letter!`, kind: 'info' };
  return true;
}

/** Back to the title screen; the next game deals five fresh starters. */
export function backToTitle(game, random) {
  game.starters = shuffle(STARTER_WORDS, random).slice(0, ROUNDS_PER_GAME);
  game.screen = SCREEN_TITLE;
  game.message = { text: 'Cut a letter — every cut must leave a real word.', kind: 'info' };
}
