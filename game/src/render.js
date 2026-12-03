// The renderer: everything the player sees. It builds the tile board once and
// then paints the game state onto it every frame, shows the screens (menu,
// how-to, pause, level clear, game over), and turns game events into toasts,
// floating points, shakes and sounds. It never changes the rules.
import { LEVELS, accuracy, levelOf, rankFor, readBest, saveBest } from './game.js';
import { COLS, ROWS, pathWord } from './grid.js';
import { letterValue } from './letters.js';

const $ = (id) => document.getElementById(id);

/**
 * Wire the page to the game. `hooks` are the actions the buttons take, owned
 * by main.js (start, hint, shuffle, pause, ...). Returns the live renderer.
 */
export function createRenderer(game, audio, hooks) {
  const gridEl = $('grid');
  const tiles = [];
  for (let i = 0; i < ROWS * COLS; i += 1) {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.type = 'button';
    tile.dataset.index = String(i);
    tile.innerHTML = '<span class="tile-letter"></span><span class="tile-value"></span><span class="tile-rune">✦</span>';
    tile.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hooks.onTileDown(i, e);
    });
    gridEl.appendChild(tile);
    tiles.push(tile);
  }

  let selection = [];
  let toastTimer = 0;
  let best = readBest();
  let newBest = false;
  // The best-score update must run once, when the results screen first opens:
  // repainting it every frame would compare the score against itself and hide
  // the NEW BEST badge on the second paint.
  let overHandled = false;

  function showToast(text, kind) {
    const toast = $('toast');
    toast.textContent = text;
    toast.className = `show ${kind || ''}`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.className = '';
    }, 2200);
  }

  function announce(text) {
    $('status').textContent = text;
  }

  /** Floating "+N" over the first tile of the forged word. */
  function floatPoints(path, points) {
    if (!path.length) return;
    const tile = tiles[path[0]];
    const wrap = $('board-wrap');
    const a = tile.getBoundingClientRect();
    const b = wrap.getBoundingClientRect();
    const bubble = document.createElement('div');
    bubble.className = 'float-points';
    bubble.textContent = `+${points}`;
    bubble.style.left = `${a.left - b.left + a.width / 2}px`;
    bubble.style.top = `${a.top - b.top}px`;
    wrap.appendChild(bubble);
    window.setTimeout(() => bubble.remove(), 1100);
  }

  function paintTiles() {
    const selected = new Set(selection);
    for (let i = 0; i < tiles.length; i += 1) {
      const cell = game.grid.cells[i];
      const tile = tiles[i];
      const letterEl = tile.querySelector('.tile-letter');
      if (letterEl.textContent !== cell.letter) letterEl.textContent = cell.letter;
      const valueEl = tile.querySelector('.tile-value');
      const value = String(letterValue(cell.letter));
      if (valueEl.textContent !== value) valueEl.textContent = value;
      tile.classList.toggle('rune', cell.rune);
      tile.classList.toggle('selected', selected.has(i));
      const order = selection.indexOf(i);
      tile.style.setProperty('--order', order >= 0 ? `"${order + 1}"` : '""');
      tile.setAttribute('aria-label', `Tile ${cell.letter}, ${letterValue(cell.letter)} points${cell.rune ? ', rune letter' : ''}`);
    }
    const word = selection.length ? pathWord(game.grid, selection) : '';
    const preview = $('current-word');
    preview.textContent = word ? word.toUpperCase() : 'Drag across touching letters to forge a word';
    preview.classList.toggle('active', selection.length > 0);
  }

  function paintHud() {
    const level = levelOf(game);
    $('hud-level').textContent = `${game.levelIndex + 1} / ${LEVELS.length}`;
    $('hud-score').textContent = String(game.score);
    $('hud-target').textContent = `${Math.min(game.levelScore, level.target)} / ${level.target}`;
    $('hud-runes').textContent = `${Math.min(game.runesUsed, level.runes)} / ${level.runes}`;
    const comboEl = $('hud-combo');
    comboEl.textContent = `×${Math.min(game.combo, 5)}`;
    comboEl.classList.toggle('hot', game.combo >= 3);
    $('hud-hints').textContent = String(game.hintsLeft);
    $('hud-shuffles').textContent = String(game.shufflesLeft);
    const seconds = Math.ceil(game.timeLeft);
    $('timer-text').textContent = `${seconds}s`;
    const fill = $('timer-fill');
    fill.style.width = `${Math.max(0, (game.timeLeft / game.timeMax) * 100)}%`;
    fill.classList.toggle('low', game.timeLeft <= 15);
    $('btn-hint').disabled = game.hintsLeft <= 0 || game.screen !== 'play';
    $('btn-shuffle').disabled = game.shufflesLeft <= 0 || game.screen !== 'play';
    const found = $('found-list');
    found.innerHTML = game.wordsFound
      .slice(0, 8)
      .map((w) => `<li><span class="found-word">${w.word.toUpperCase()}</span><span class="found-points">+${w.points}</span></li>`)
      .join('') || '<li class="empty">No words forged yet — drag across the letters!</li>';
    $('found-count').textContent = String(game.wordsFound.length);
  }

  function showScreen() {
    const screens = ['menu', 'howto', 'paused', 'level', 'over'];
    for (const name of screens) {
      $(`overlay-${name}`).classList.toggle('open', game.screen === name || (name === 'howto' && game.screen === 'howto'));
    }
    document.body.dataset.screen = game.screen;
    if (game.screen === 'menu') {
      $('menu-best').textContent = String(best);
    }
    if (game.screen === 'level') {
      $('level-title').textContent = `Level ${game.levelIndex + 1} cleared!`;
      $('level-bonus').textContent = `+${game.levelBonus} time bonus`;
      $('level-total').textContent = String(game.score);
      $('btn-next').textContent = game.levelIndex + 1 >= LEVELS.length ? 'See results' : `Start level ${game.levelIndex + 2}`;
    }
    if (game.screen === 'over') {
      const isWin = game.won;
      $('over-title').textContent = isWin ? 'Master of the Forge!' : 'The forge goes cold…';
      $('over-sub').textContent = isWin
        ? 'You cleared every level. The forge is yours.'
        : 'Time ran out before the level goal. The words remain — try again.';
      $('over-score').textContent = String(game.score);
      $('over-rank').textContent = rankFor(game.score);
      $('over-words').textContent = String(game.wordsFound.length);
      $('over-bestword').textContent = game.bestWord ? `${game.bestWord.word.toUpperCase()} (+${game.bestWord.points})` : '—';
      $('over-accuracy').textContent = `${accuracy(game)}%`;
      $('over-combo').textContent = `×${Math.min(game.bestCombo, 5)}`;
      if (!overHandled) {
        overHandled = true;
        newBest = game.score > best && game.score > 0;
        if (newBest) {
          best = game.score;
          saveBest(best);
        }
      }
      $('over-best').textContent = String(best);
      $('over-newbest').classList.toggle('show', newBest);
    } else {
      overHandled = false;
      newBest = false;
    }
  }

  /** Play every queued game event as feedback: toasts, sounds, floating points. */
  function drainEvents() {
    while (game.events.length > 0) {
      const event = game.events.shift();
      if (event.kind === 'word') {
        floatPoints(event.path, event.points);
        showToast(
          `${event.word.toUpperCase()}  +${event.points}${event.mult > 1 ? `  (combo ×${event.mult})` : ''}${event.runes ? `  ✦ ${event.runes} rune${event.runes > 1 ? 's' : ''}!` : ''}`,
          'good',
        );
        announce(`Forged ${event.word} for ${event.points} points.`);
        audio.forge(event.mult);
        if (event.runes) audio.rune();
      } else if (event.kind === 'invalid') {
        gridEl.classList.remove('shake');
        void gridEl.offsetWidth;
        gridEl.classList.add('shake');
        showToast(`“${event.word.toUpperCase()}” is not in the wordbook — combo lost`, 'bad');
        announce(`${event.word} is not in the wordbook.`);
        audio.invalid();
      } else if (event.kind === 'hint') {
        for (const i of event.path) tiles[i].classList.add('hint');
        window.setTimeout(() => {
          for (const i of event.path) tiles[i].classList.remove('hint');
        }, 1600);
        showToast('Hint: the glowing tiles spell a word — forge it!', 'info');
      } else if (event.kind === 'shuffle') {
        showToast('Board shuffled', 'info');
        audio.click();
      } else if (event.kind === 'level') {
        showToast(`Level ${event.level} cleared! Time bonus +${event.bonus}`, 'good');
        audio.levelClear();
      } else if (event.kind === 'over') {
        audio.gameOver();
      }
    }
  }

  // Buttons.
  $('btn-play').addEventListener('click', () => {
    audio.unlock();
    audio.click();
    hooks.onPlay();
  });
  $('btn-howto').addEventListener('click', () => {
    audio.click();
    hooks.onHowto();
  });
  $('btn-howto-close').addEventListener('click', () => {
    audio.click();
    hooks.onHowtoClose();
  });
  $('btn-howto-play').addEventListener('click', () => {
    audio.unlock();
    audio.click();
    hooks.onPlay();
  });
  $('btn-hint').addEventListener('click', () => hooks.onHint());
  $('btn-shuffle').addEventListener('click', () => hooks.onShuffle());
  $('btn-pause').addEventListener('click', () => hooks.onPause());
  $('btn-mute').addEventListener('click', () => {
    const muted = audio.toggleMute();
    $('btn-mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
    $('btn-mute').setAttribute('aria-pressed', String(muted));
  });
  $('btn-resume').addEventListener('click', () => hooks.onResume());
  $('btn-restart').addEventListener('click', () => hooks.onRestart());
  $('btn-quit').addEventListener('click', () => hooks.onQuit());
  $('btn-next').addEventListener('click', () => {
    audio.click();
    hooks.onNextLevel();
  });
  $('btn-again').addEventListener('click', () => {
    audio.unlock();
    audio.click();
    hooks.onPlay();
  });
  $('btn-over-menu').addEventListener('click', () => hooks.onQuit());

  return {
    get tiles() {
      return tiles;
    },
    get gridEl() {
      return gridEl;
    },
    setSelection(path) {
      selection = [...path];
    },
    get selection() {
      return [...selection];
    },
    /** Repaint everything from the game state; call once a frame. */
    update() {
      drainEvents();
      paintTiles();
      paintHud();
      showScreen();
    },
    showToast,
  };
}
