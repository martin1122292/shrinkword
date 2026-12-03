// SHRINKWORD — mouse + keyboard input. Tiles are buttons (click to cut); the
// keyboard mirrors every button so the game plays without a mouse too.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, bankRound, cutLetter, nextRound, startGame, undoCut, useHint } from './world.js';

export function createInput(game, draw, getBest) {
  const root = document.getElementById('screen');

  function refresh() {
    draw(game, getBest());
  }

  root.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (tile) {
      cutLetter(game, Number(tile.dataset.index));
      refresh();
      return;
    }
    const id = event.target.id;
    if (id === 'startBtn') {
      startGame(game);
      refresh();
    } else if (id === 'hintBtn') {
      useHint(game);
      refresh();
    } else if (id === 'undoBtn') {
      undoCut(game);
      refresh();
    } else if (id === 'bankBtn') {
      bankRound(game);
      refresh();
    } else if (id === 'nextBtn') {
      nextRound(game);
      refresh();
    } else if (id === 'againBtn') {
      startGame(game);
      refresh();
    } else if (id === 'titleBtn') {
      game.screen = SCREEN_TITLE;
      refresh();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (game.screen === SCREEN_TITLE && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      startGame(game);
      refresh();
      return;
    }
    if (game.screen === SCREEN_ROUND_END && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      nextRound(game);
      refresh();
      return;
    }
    if (game.screen === SCREEN_OVER && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      startGame(game);
      refresh();
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    const round = game.round;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      const d = key === 'ArrowLeft' ? -1 : 1;
      game.selected = (game.selected + d + round.current.length) % round.current.length;
      game.hintIndex = -1;
      refresh();
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      cutLetter(game, game.selected);
      refresh();
    } else if (key === 'h' || key === 'H') {
      // Shortcuts come before the letter branch: H, U and B are letters too,
      // and typing one must hint, undo or bank — never cut that letter.
      useHint(game);
      refresh();
    } else if (key === 'u' || key === 'U') {
      undoCut(game);
      refresh();
    } else if (key === 'b' || key === 'B') {
      bankRound(game);
      refresh();
    } else if (key === 'Escape') {
      game.screen = SCREEN_TITLE;
      refresh();
    } else if (/^[a-zA-Z]$/.test(key)) {
      const letter = key.toLowerCase();
      const at = round.current.indexOf(letter, game.selected);
      const index = at !== -1 ? at : round.current.indexOf(letter);
      if (index !== -1) {
        game.selected = index;
        cutLetter(game, index);
        refresh();
      }
    }
  });
}
