// SHRINKWORD — the screenshot scenes behind ?shot=start|play|fire|end.
// Each one plays the real rules forward from a fresh game with a fixed seed,
// steered by a simple autopilot (follow the starter's own shrink path, else the
// cut that leaves the most options), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, bankRound, cutLetter, nextRound, startGame, useHint, validCuts } from './world.js';
import { STARTERS } from './chains.js';

/** The index to cut so `word` follows its own shrink path, else any good cut. */
function autopilotCut(word) {
  for (const path of Object.values(STARTERS)) {
    const at = path.indexOf(word);
    if (at !== -1 && at + 1 < path.length) {
      const next = path[at + 1];
      for (let i = 0; i < word.length; i += 1) {
        if (word.slice(0, i) + word.slice(i + 1) === next) return i;
      }
    }
  }
  const cuts = validCuts(word);
  return cuts.length === 0 ? -1 : cuts[0].index;
}

/** Play good cuts until `count` are made or the round ends. */
function playCuts(game, count) {
  let made = 0;
  while (made < count && game.screen === SCREEN_PLAY) {
    const at = autopilotCut(game.round.current);
    if (at === -1) break;
    cutLetter(game, at);
    made += 1;
  }
  return made;
}

/** Cut one letter that does NOT leave a word, to show the miss feedback. */
function playMiss(game) {
  const word = game.round.current;
  for (let i = 0; i < word.length; i += 1) {
    const cut = word.slice(0, i) + word.slice(i + 1);
    if (!validCuts(word).some((c) => c.index === i)) {
      cutLetter(game, i);
      return;
    }
  }
}

/**
 * Set `game` to the named scene (start, play, fire or end) and return the
 * screen to draw over it.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    startGame(game);
    playCuts(game, 2);
    useHint(game);
    playMiss(game);
    return SCREEN_PLAY;
  }
  if (name === 'fire') {
    startGame(game);
    playCuts(game, 3);
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    startGame(game);
    for (let round = 0; round < 5; round += 1) {
      while (game.screen === SCREEN_PLAY) {
        const at = autopilotCut(game.round.current);
        if (at === -1) {
          bankRound(game);
          break;
        }
        cutLetter(game, at);
      }
      if (game.screen === SCREEN_ROUND_END) nextRound(game);
      else break;
    }
    return SCREEN_OVER;
  }
  return SCREEN_TITLE;
}
