// The game itself: levels, scoring, combos, the timer, runes and power-ups.
// One game is five levels. Each level asks for a score target and a number of
// glowing rune letters forged into words, against a 90-second clock. Words
// melt their tiles away, new letters rain down, and every valid word in a row
// raises the combo multiplier. The renderer only reads this state; it never
// changes the rules.
import { createGrid, isAdjacent, meltPath, pathIsLegal, pathWord, placeRunes, runeCount, shuffleGrid, findWordPath } from './grid.js';
import { letterValue, makeRng } from './letters.js';
import { isWord } from './dictionary.js';

export const BEST_KEY = 'wordforge-best';

/** Five levels: a score target and the rune letters each one asks for. */
export const LEVELS = [
  { target: 250, runes: 3, time: 90 },
  { target: 400, runes: 4, time: 90 },
  { target: 550, runes: 5, time: 90 },
  { target: 750, runes: 6, time: 90 },
  { target: 1000, runes: 7, time: 90 },
];

export const MAX_COMBO = 5;
export const HINTS_PER_GAME = 3;
export const SHUFFLES_PER_GAME = 3;
export const RUNE_BONUS = 25;

/** Rank titles for the final score, shown on the game-over screen. */
export function rankFor(score) {
  if (score >= 3500) return 'Legend of the Forge';
  if (score >= 2500) return 'Master Forger';
  if (score >= 1500) return 'Wordsmith';
  if (score >= 700) return 'Journeyman Smith';
  return 'Apprentice';
}

/** A new game in its menu state, waiting for the player to press play. */
export function createGame(seed) {
  const rng = makeRng(seed);
  return {
    rng,
    screen: 'menu',
    paused: false,
    levelIndex: 0,
    score: 0,
    levelScore: 0,
    runesUsed: 0,
    timeLeft: LEVELS[0].time,
    timeMax: LEVELS[0].time,
    combo: 1,
    bestCombo: 1,
    wordsFound: [],
    bestWord: null,
    attempts: 0,
    validWords: 0,
    hintsLeft: HINTS_PER_GAME,
    shufflesLeft: SHUFFLES_PER_GAME,
    won: false,
    levelBonus: 0,
    grid: createGrid(rng),
    /** Events the renderer drains each frame: { kind, ... }. */
    events: [],
  };
}

export function levelOf(game) {
  return LEVELS[game.levelIndex];
}

function emit(game, event) {
  game.events.push(event);
}

/** Start (or restart) the current level: a fresh board, fresh runes, full clock. */
export function startLevel(game) {
  const level = levelOf(game);
  game.grid = createGrid(game.rng);
  placeRunes(game.grid, level.runes, game.rng);
  game.levelScore = 0;
  game.runesUsed = 0;
  game.timeLeft = level.time;
  game.timeMax = level.time;
  game.combo = 1;
  game.screen = 'play';
  game.paused = false;
  emit(game, { kind: 'level-start', level: game.levelIndex + 1 });
}

/** Begin a whole new game from level 1. */
export function startGame(game) {
  game.levelIndex = 0;
  game.score = 0;
  game.wordsFound = [];
  game.bestWord = null;
  game.attempts = 0;
  game.validWords = 0;
  game.bestCombo = 1;
  game.hintsLeft = HINTS_PER_GAME;
  game.shufflesLeft = SHUFFLES_PER_GAME;
  game.won = false;
  game.levelBonus = 0;
  startLevel(game);
}

/** Points for a word: letter values (runes double) plus a length bonus, times the combo. */
export function scoreWord(game, path) {
  const word = pathWord(game.grid, path);
  let base = 0;
  let runes = 0;
  for (const i of path) {
    const cell = game.grid.cells[i];
    const value = letterValue(cell.letter) * (cell.rune ? 2 : 1);
    if (cell.rune) runes += 1;
    base += value;
  }
  base += 2 * (word.length - 3);
  const mult = Math.min(game.combo, MAX_COMBO);
  return { word, points: base * mult + runes * RUNE_BONUS, runes, mult };
}

/**
 * Forge the selected path into a word. Returns 'word', 'short' or 'invalid':
 * too short a path just clears, a word outside the book breaks the combo.
 */
export function submitPath(game, path) {
  if (game.screen !== 'play' || game.paused) return 'idle';
  if (!pathIsLegal(path) || path.length < 3) return 'short';
  game.attempts += 1;
  const word = pathWord(game.grid, path);
  if (!isWord(word)) {
    game.combo = 1;
    emit(game, { kind: 'invalid', word });
    return 'invalid';
  }
  const { points, runes, mult } = scoreWord(game, path);
  game.validWords += 1;
  game.score += points;
  game.levelScore += points;
  game.runesUsed += runes;
  if (!game.bestWord || points > game.bestWord.points) game.bestWord = { word, points };
  game.wordsFound.unshift({ word, points });
  if (game.wordsFound.length > 40) game.wordsFound.pop();
  meltPath(game.grid, path, game.rng);
  // Keep the board's rune count topped up until the level's rune goal is met.
  const level = levelOf(game);
  const want = level.runes - game.runesUsed;
  const have = runeCount(game.grid);
  if (want > have) placeRunes(game.grid, want - have, game.rng);
  emit(game, { kind: 'word', word, points, mult, runes, path: [...path] });
  game.combo += 1;
  if (game.combo > game.bestCombo) game.bestCombo = game.combo;
  if (game.levelScore >= level.target && game.runesUsed >= level.runes) completeLevel(game);
  return 'word';
}

/** The level goal is met: bank the time bonus and open the level-clear screen. */
function completeLevel(game) {
  game.levelBonus = Math.ceil(game.timeLeft) * 5;
  game.score += game.levelBonus;
  game.screen = 'level';
  emit(game, { kind: 'level', level: game.levelIndex + 1, bonus: game.levelBonus });
}

/** Move on after a cleared level: next board, or the win screen after level 5. */
export function nextLevel(game) {
  if (game.levelIndex + 1 >= LEVELS.length) {
    game.won = true;
    game.screen = 'over';
    emit(game, { kind: 'over', won: true });
    return;
  }
  game.levelIndex += 1;
  startLevel(game);
}

/** The clock ran out before the level goal: the game is over. */
function endGame(game, won) {
  game.won = won;
  game.screen = 'over';
  emit(game, { kind: 'over', won });
}

/** Advance the clock; only runs while a level is being played. */
export function tick(game, dt) {
  if (game.screen !== 'play' || game.paused) return;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endGame(game, false);
  }
}

/** A hint: reveal one playable word on the board, if any hints remain. */
export function useHint(game) {
  if (game.screen !== 'play' || game.paused || game.hintsLeft <= 0) return null;
  // While runes are still owed, the hint points at a word that forges one.
  const level = levelOf(game);
  const path = findWordPath(game.grid, game.rng, game.runesUsed < level.runes)
    ?? findWordPath(game.grid, game.rng);
  if (!path) return null;
  game.hintsLeft -= 1;
  emit(game, { kind: 'hint', path });
  return path;
}

/** Shuffle the board's letters, if any shuffles remain. */
export function useShuffle(game) {
  if (game.screen !== 'play' || game.paused || game.shufflesLeft <= 0) return false;
  shuffleGrid(game.grid, game.rng);
  game.shufflesLeft -= 1;
  emit(game, { kind: 'shuffle' });
  return true;
}

export function pauseGame(game) {
  if (game.screen !== 'play') return;
  game.paused = true;
  game.screen = 'paused';
}

export function resumeGame(game) {
  if (game.screen !== 'paused') return;
  game.paused = false;
  game.screen = 'play';
}

export function quitToMenu(game) {
  game.screen = 'menu';
  game.paused = false;
}

/** Accuracy: valid words over all submitted attempts. */
export function accuracy(game) {
  if (game.attempts === 0) return 100;
  return Math.round((game.validWords / game.attempts) * 100);
}

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

// Re-exported for the renderer and the screenshot autopilot.
export { isAdjacent };
