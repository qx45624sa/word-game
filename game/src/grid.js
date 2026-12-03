// The letter grid: a 6x6 board of tiles. Words are paths of adjacent tiles
// (including diagonals), never reusing a tile. Forged words melt away and new
// letters rain down from the top, so the board never stops changing.
import { PREFIX_SET, WORD_SET, isWord } from './dictionary.js';
import { drawLetter } from './letters.js';

export const ROWS = 6;
export const COLS = 6;

/** A fresh board: every cell holds a letter and a rune flag. */
export function createGrid(rng) {
  const cells = [];
  for (let i = 0; i < ROWS * COLS; i += 1) {
    cells.push({ letter: drawLetter(rng), rune: false, id: i });
  }
  return { cells, rows: ROWS, cols: COLS };
}

export function rowOf(index) {
  return Math.floor(index / COLS);
}

export function colOf(index) {
  return index % COLS;
}

/** Two tiles are neighbours when they touch, sides or corners, and differ. */
export function isAdjacent(a, b) {
  if (a === b) return false;
  const dr = Math.abs(rowOf(a) - rowOf(b));
  const dc = Math.abs(colOf(a) - colOf(b));
  return dr <= 1 && dc <= 1;
}

/** A path is legal when every step is adjacent and no tile repeats. */
export function pathIsLegal(path) {
  const seen = new Set();
  for (let i = 0; i < path.length; i += 1) {
    if (seen.has(path[i])) return false;
    seen.add(path[i]);
    if (i > 0 && !isAdjacent(path[i - 1], path[i])) return false;
  }
  return true;
}

/** The word a path spells, in lowercase. */
export function pathWord(grid, path) {
  return path.map((i) => grid.cells[i].letter).join('').toLowerCase();
}

/** Letters a rune can land on: common ones, so a rune is always forgeable. */
const RUNE_FRIENDLY = new Set(['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'L', 'N', 'D', 'C', 'M', 'P', 'G', 'H', 'B', 'F', 'W', 'Y']);

/** Mark `count` random tiles as runes (the glowing letters a level asks for). */
export function placeRunes(grid, count, rng) {
  const open = grid.cells.map((_, i) => i).filter((i) => !grid.cells[i].rune);
  const friendly = open.filter((i) => RUNE_FRIENDLY.has(grid.cells[i].letter));
  const pool = friendly.length > 0 ? friendly : open;
  for (let n = 0; n < count && pool.length > 0; n += 1) {
    const pick = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    grid.cells[pick].rune = true;
  }
}

/** How many rune tiles are on the board right now. */
export function runeCount(grid) {
  return grid.cells.filter((c) => c.rune).length;
}

/**
 * Melt the forged path away: those cells empty, the letters above fall down,
 * and fresh letters rain in at the top. Returns the letters that fell, for the
 * renderer, and keeps the board full.
 */
export function meltPath(grid, path, rng) {
  const gone = new Set(path);
  for (const i of gone) grid.cells[i] = null;
  for (let col = 0; col < COLS; col += 1) {
    let write = ROWS - 1;
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      const i = row * COLS + col;
      if (grid.cells[i] !== null) {
        if (write !== row) {
          grid.cells[write * COLS + col] = grid.cells[i];
          grid.cells[i] = null;
        }
        write -= 1;
      }
    }
    for (let row = write; row >= 0; row -= 1) {
      grid.cells[row * COLS + col] = { letter: drawLetter(rng), rune: false, id: row * COLS + col };
    }
  }
  return gone;
}

/** Shuffle the board's letters in place (keeps the rune tiles where they are). */
export function shuffleGrid(grid, rng) {
  const letters = grid.cells.map((c) => c.letter);
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  grid.cells.forEach((cell, i) => {
    cell.letter = letters[i];
  });
}

/**
 * Find a playable word on the board, for the hint button and the screenshot
 * autopilot: depth-first search over adjacent paths, pruned by word prefixes,
 * longest word first (lengths 7 down to 3), a few random starts each length.
 * With `preferRune`, only words that forge at least one rune tile count.
 */
export function findWordPath(grid, rng, preferRune = false) {
  const starts = grid.cells.map((_, i) => i);
  for (let i = starts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [starts[i], starts[j]] = [starts[j], starts[i]];
  }
  for (let len = 7; len >= 3; len -= 1) {
    for (const start of starts) {
      const found = searchFrom(grid, start, len, [start], grid.cells[start].letter.toLowerCase(), grid.cells[start].rune, preferRune);
      if (found) return found;
    }
  }
  return null;
}

function searchFrom(grid, index, targetLen, path, word, hasRune, needRune) {
  if (path.length === targetLen) return isWord(word) && (!needRune || hasRune) ? [...path] : null;
  if (!PREFIX_SET.has(word)) return null;
  const neighbours = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = rowOf(index) + dr;
      const c = colOf(index) + dc;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
      const ni = r * COLS + c;
      if (!path.includes(ni)) neighbours.push(ni);
    }
  }
  for (const ni of neighbours) {
    const hit = searchFrom(grid, ni, targetLen, [...path, ni], word + grid.cells[ni].letter.toLowerCase(), hasRune || grid.cells[ni].rune, needRune);
    if (hit) return hit;
  }
  return null;
}

/** Every word in the wordbook, for the dossier outline; not used at play time. */
export function wordbookSize() {
  return WORD_SET.size;
}
