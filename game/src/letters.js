// Letters: values, the weighted bag new tiles are drawn from, and the seeded random
// the game and its screenshot scenes share, so one seed always deals one board.
// Values follow the familiar tile-game shape: rare letters are worth more.

/** Seeded random (mulberry32): the same seed deals the same letters, every time. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Point value of each letter tile. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** How often each letter appears in the bag, Scrabble-style. */
const LETTER_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

const BAG = [];
for (const [letter, count] of Object.entries(LETTER_COUNTS)) {
  for (let i = 0; i < count; i += 1) BAG.push(letter);
}

/** Draw one letter from the weighted bag. */
export function drawLetter(rng) {
  return BAG[Math.floor(rng() * BAG.length)];
}

/** Value of a letter tile; a rune tile is worth double, handled by the scorer. */
export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}
