// The screenshot scenes behind ?shot=menu|howto|play|end. Each one plays the
// real rules forward from a fresh game for a fixed seed, steered by a simple
// autopilot (find a word on the board with findWordPath and forge it), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { nextLevel, startGame, submitPath, tick } from './game.js';
import { findWordPath } from './grid.js';

/** Forge words until the level clears (or the guard runs out). */
function autopilotLevel(game, maxWords) {
  for (let n = 0; n < maxWords; n += 1) {
    if (game.screen !== 'play') return;
    // Chase the runes first: they gate the level, so the autopilot forges
    // words that use them whenever it can.
    let path = findWordPath(game.grid, game.rng, true) ?? findWordPath(game.grid, game.rng);
    if (!path) {
      // A board with no word is rare; re-deal once by forging nothing and trying again.
      game.grid.cells.forEach((c) => {
        c.letter = 'AEIOURSTLN'.charAt(Math.floor(game.rng() * 10));
      });
      path = findWordPath(game.grid, game.rng);
      if (!path) return;
    }
    submitPath(game, path);
  }
}

/**
 * Set `game` to the named scene and return the screen to show and, for the
 * play scene, the mid-drag selection to leave on the board.
 */
export function stageShot(name, game) {
  if (name === 'howto') return { screen: 'howto', selection: [] };
  if (name === 'play') {
    startGame(game);
    autopilotLevel(game, 3);
    const path = findWordPath(game.grid, game.rng, true) ?? findWordPath(game.grid, game.rng);
    game.timeLeft = 62;
    return {
      screen: 'play',
      selection: path ? path.slice(0, Math.min(4, path.length)) : [],
    };
  }
  if (name === 'end') {
    startGame(game);
    // Play levels 1-4 for real, then leave level 5 short and let the clock run out.
    for (let level = 0; level < 4; level += 1) {
      autopilotLevel(game, 60);
      if (game.screen === 'level') nextLevel(game);
      else break;
    }
    if (game.screen === 'play') {
      autopilotLevel(game, 2);
      game.timeLeft = 0.5;
      tick(game, 1);
    }
    if (game.screen !== 'over') {
      // Fallback: whatever the board gave, end the game here so the frame is
      // still the real results screen.
      game.timeLeft = 0;
      tick(game, 1);
      if (game.screen === 'play') game.screen = 'over';
    }
    return { screen: 'over', selection: [] };
  }
  return { screen: 'menu', selection: [] };
}
