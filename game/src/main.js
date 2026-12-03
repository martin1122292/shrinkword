// SHRINKWORD — boot and the one loop: the game is DOM, so there is no frame
// loop to run; input drives it, and the renderer paints after every move.
//
// ?seed=N fixes the five starter words. ?shot=start|play|fire|end (with
// &seed=N) stages that scene instead of the interactive game, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { SCREEN_TITLE, createGame } from './world.js';
import { createInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const game = createGame(createRandom(seed));
window.__game = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function paint() {
  draw(game, readBest());
  if (game.screen === 'over') {
    const best = readBest();
    if (game.totalScore > best) saveBest(game.totalScore);
  }
}

if (shot) {
  game.screen = stageShot(shot, game);
  let painted = 0;
  (function paintShot() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  })();
} else {
  game.screen = SCREEN_TITLE;
  createInput(game, paint, readBest);
  paint();
}
