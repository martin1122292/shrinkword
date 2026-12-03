// SHRINKWORD — paints the game into the page's DOM. Every screen is plain HTML
// (big letter tiles a player can read at a glance), styled by index.html.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, validCuts } from './world.js';
import { ROUNDS_PER_GAME } from './config.js';

function el(id) {
  return document.getElementById(id);
}

function hearts(round) {
  return '♥'.repeat(Math.max(0, round.hearts)) + '♡'.repeat(Math.max(0, 3 - round.hearts));
}

/** The chain so far, as chips: STARTLING → STARLING → STARING … */
function chainHtml(round) {
  return round.history.map((w) => `<span class="chip">${w.toUpperCase()}</span>`).join('<span class="arrow">→</span>');
}

function tileHtml(game) {
  const round = game.round;
  return round.current
    .split('')
    .map((letter, i) => {
      const classes = ['tile'];
      if (i === game.selected) classes.push('selected');
      if (i === game.hintIndex) classes.push('hint');
      return `<button type="button" class="${classes.join(' ')}" data-index="${i}" aria-label="Cut the letter ${letter}">${letter.toUpperCase()}</button>`;
    })
    .join('');
}

function playHtml(game) {
  const round = game.round;
  const cuts = validCuts(round.current).length;
  return `
    <div class="bar">
      <div class="stat"><span class="label">SCORE</span><b>${game.totalScore + round.roundScore}</b></div>
      <div class="stat"><span class="label">ROUND</span><b>${game.roundIndex + 1} / ${ROUNDS_PER_GAME}</b></div>
      <div class="stat"><span class="label">STREAK</span><b>${round.streak}${game.fire ? ' 🔥' : ''}</b></div>
      <div class="stat hearts"><span class="label">HEARTS</span><b>${hearts(round)}</b></div>
      <div class="stat"><span class="label">HINTS</span><b>${game.hintsLeft}</b></div>
    </div>
    <p class="round-word">Round ${game.roundIndex + 1}: shrink <b>${round.start.toUpperCase()}</b> down to a 3-letter word.</p>
    <div class="tiles" role="group" aria-label="Letters — click one to cut it">${tileHtml(game)}</div>
    <p class="feedback ${game.message.kind}">${game.message.text}</p>
    <div class="actions">
      <button type="button" id="hintBtn" ${game.hintsLeft <= 0 ? 'disabled' : ''}>💡 Hint (${game.hintsLeft})</button>
      <button type="button" id="undoBtn" ${round.undos.length === 0 ? 'disabled' : ''}>↩ Undo (−5)</button>
      <button type="button" id="bankBtn">🏦 Bank it</button>
    </div>
    <p class="cuts-note">${cuts === 0 ? 'No cut works — the round will bank itself.' : `${cuts} cut${cuts === 1 ? '' : 's'} leave a real word here.`} Click a letter to cut it, or type the letter.</p>
    <div class="chain"><span class="label">YOUR SHRINK</span><div class="chips">${chainHtml(round)}</div></div>`;
}

function roundEndHtml(game) {
  const round = game.round;
  const titles = {
    perfect: '🎉 PERFECT SHRINK!',
    dry: '🏁 SHRUNK DRY!',
    hearts: '💔 OUT OF HEARTS',
    banked: '🏦 BANKED!',
  };
  const last = game.roundIndex + 1 >= ROUNDS_PER_GAME;
  return `
    <div class="panel">
      <h2>${titles[game.roundEndReason] ?? 'ROUND OVER'}</h2>
      <p class="big-score">${round.start.toUpperCase()} → <b>${round.current.toUpperCase()}</b></p>
      <p class="round-score">Round points: <b>${round.roundScore}</b> &nbsp;·&nbsp; Total: <b>${game.totalScore}</b></p>
      <p class="feedback ${game.message.kind}">${game.message.text}</p>
      <div class="chips">${chainHtml(round)}</div>
      <div class="actions"><button type="button" id="nextBtn">${last ? 'See final score →' : 'Next word →'}</button></div>
    </div>`;
}

function overHtml(game, best) {
  const s = game.stats;
  return `
    <div class="panel">
      <h2>🏆 GAME OVER</h2>
      <p class="final-label">FINAL SCORE</p>
      <p class="final-score">${game.totalScore}</p>
      <p class="best-line">${game.totalScore >= best && game.totalScore > 0 ? '🎉 New best score!' : `Best: ${best}`}</p>
      <div class="stats">
        <div><span class="label">GOOD CUTS</span><b>${s.cuts}</b></div>
        <div><span class="label">PERFECT SHRINKS</span><b>${s.perfects}</b></div>
        <div><span class="label">LONGEST CHAIN</span><b>${s.bestChain} cuts</b></div>
        <div><span class="label">MISTAKES</span><b>${s.mistakes}</b></div>
      </div>
      <div class="actions">
        <button type="button" id="againBtn">↻ Play again</button>
        <button type="button" id="titleBtn">Title screen</button>
      </div>
    </div>`;
}

function titleHtml(best) {
  return `
    <div class="panel title-panel">
      <h1>SHRINK<span>WORD</span></h1>
      <p class="tagline">The word that eats itself — one letter at a time.</p>
      <div class="howto">
        <h2>HOW TO PLAY</h2>
        <p><b>The twist:</b> every word you are dealt must be <b>shrunk</b>. Cut one letter — but the letters left must still spell a <b>real word</b>.</p>
        <p>STARTLING → STARLING → STARING → STRING → STING → SING → SIN. Reach a 3-letter word for a <b>+50 PERFECT SHRINK</b>.</p>
        <p>Cut a letter that leaves gibberish and a heart breaks — 3 hearts per word. Cut 3 in a row and you are <b>🔥 ON FIRE</b>: the next cut pays double. Stuck? <b>Bank it</b> and keep the points, or spend a <b>💡 hint</b>.</p>
        <p>5 words per game. Best chain wins the day.</p>
      </div>
      <div class="actions"><button type="button" id="startBtn">▶ Start shrinking</button></div>
      <p class="controls">Controls: click a letter (or type it) to cut · ← → to pick a letter, Enter to cut · H hint · U undo · B bank · Esc title</p>
      ${best > 0 ? `<p class="best-line">Best score: ${best}</p>` : ''}
    </div>`;
}

/** Paint the whole screen for `game`'s current state. */
export function draw(game, best) {
  const root = el('screen');
  if (game.screen === SCREEN_TITLE) root.innerHTML = titleHtml(best);
  else if (game.screen === SCREEN_PLAY) root.innerHTML = playHtml(game);
  else if (game.screen === SCREEN_ROUND_END) root.innerHTML = roundEndHtml(game);
  else if (game.screen === SCREEN_OVER) root.innerHTML = overHtml(game, best);
  const status = el('status');
  if (status) status.textContent = `${game.message.text} Score ${game.totalScore}.`;
}
