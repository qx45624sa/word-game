// Boot and the one loop: pointer and keyboard input, the clock, and the
// renderer painting the state every frame. The game moves between menu,
// how-to, play, paused, level-clear and game-over screens.
//
// ?seed=N fixes the dealt board. ?shot=menu|howto|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createAudio } from './audio.js';
import {
  createGame, nextLevel, pauseGame, quitToMenu, resumeGame, startGame,
  startLevel, submitPath, tick, useHint, useShuffle,
} from './game.js';
import { isAdjacent } from './grid.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const game = createGame(seed);
const audio = createAudio();
let selection = [];
let dragging = false;
let dragged = false;
let prevScreen = 'menu';

const renderer = createRenderer(game, audio, {
  onPlay() {
    startGame(game);
    selection = [];
    renderer.setSelection(selection);
  },
  onHowto() {
    prevScreen = game.screen === 'howto' ? prevScreen : game.screen;
    game.screen = 'howto';
  },
  onHowtoClose() {
    game.screen = prevScreen === 'howto' ? 'menu' : prevScreen;
  },
  onHint() {
    if (useHint(game)) audio.click();
  },
  onShuffle() {
    if (useShuffle(game)) audio.click();
  },
  onPause() {
    pauseGame(game);
  },
  onResume() {
    resumeGame(game);
  },
  onRestart() {
    startLevel(game);
  },
  onQuit() {
    selection = [];
    renderer.setSelection(selection);
    quitToMenu(game);
  },
  onNextLevel() {
    nextLevel(game);
  },
  onTileDown(index) {
    audio.unlock();
    if (game.screen !== 'play' || game.paused) return;
    dragging = true;
    dragged = false;
    pressTile(index);
  },
});

/** Add a tile to the drag path, or start a new path from it. */
function pressTile(index) {
  if (selection.length > 0 && selection[selection.length - 1] === index) {
    selection.pop();
  } else if (selection.includes(index)) {
    // A tile already in the path cannot be reused.
  } else if (selection.length === 0 || isAdjacent(selection[selection.length - 1], index)) {
    selection.push(index);
    audio.select();
  } else {
    selection = [index];
    audio.select();
  }
  renderer.setSelection(selection);
}

window.addEventListener('pointermove', (e) => {
  if (!dragging || game.screen !== 'play') return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const tile = el ? el.closest('.tile') : null;
  if (!tile) return;
  const index = Number(tile.dataset.index);
  if (Number.isInteger(index) && !selection.includes(index)) {
    const before = selection.length;
    pressTile(index);
    if (selection.length > before) dragged = true;
  }
});

window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  if (selection.length >= 3) {
    submitPath(game, selection);
    selection = [];
    renderer.setSelection(selection);
  } else if (dragged) {
    // A short drag is abandoned; a plain click keeps its tile selected so
    // click-click spelling still works.
    selection = [];
    renderer.setSelection(selection);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && game.screen === 'play') {
    if (selection.length >= 3) {
      submitPath(game, selection);
      selection = [];
      renderer.setSelection(selection);
    } else if (selection.length > 0) {
      renderer.showToast('Words need 3 letters or more — keep dragging', 'info');
    }
  } else if (e.key === 'Escape') {
    if (selection.length > 0) {
      selection = [];
      renderer.setSelection(selection);
    } else if (game.screen === 'play') pauseGame(game);
    else if (game.screen === 'paused') resumeGame(game);
    else if (game.screen === 'howto') game.screen = prevScreen;
  } else if ((e.key === 'h' || e.key === 'H') && game.screen === 'play') {
    if (useHint(game)) audio.click();
  } else if ((e.key === 's' || e.key === 'S') && game.screen === 'play') {
    if (useShuffle(game)) audio.click();
  } else if ((e.key === 'p' || e.key === 'P') && game.screen === 'play') {
    pauseGame(game);
  } else if (e.key === 'm' || e.key === 'M') {
    document.getElementById('btn-mute').click();
  }
});

/** Stage one screenshot scene and mark it ready once painted. */
function runShot(name) {
  try {
    const scene = stageShot(name, game);
    game.screen = scene.screen;
    if (scene.screen === 'howto') prevScreen = 'menu';
    selection = scene.selection;
    renderer.setSelection(selection);
    let painted = 0;
    const paint = () => {
      renderer.update();
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    };
    requestAnimationFrame(paint);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    window.__shotReady = true;
  }
}

if (shot) {
  runShot(shot);
} else {
  renderer.update();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    tick(game, dt);
    renderer.update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
