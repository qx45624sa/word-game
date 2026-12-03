# Wordforge — Forge words. Feed the fire.

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/qx45624sa/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/qx45624sa/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original browser word game for the make.fun bounty
“Build a Word Game People Want to Play”. No install, no network, no build
step: serve `game/` with any static server and open `index.html`.

## The game

Drag across touching letters (sides or corners count) to spell words of 3+
letters, then release. Every forged word **melts its letters away** — fresh
letters rain down from the top, so the board never stops changing.

- **Score:** each letter is worth its number; longer words pay a length bonus.
  Rare letters (J, Q, X, Z) are worth the most.
- **Combo:** every valid word in a row raises the multiplier, up to ×5. One
  word outside the book resets it to ×1.
- **Runes ✦:** each level asks for glowing rune letters — forge them into
  words. A rune doubles its letter and pays +25.
- **Levels:** five levels, 90 seconds each. Reach the score target *and* forge
  every rune before the clock burns out. Leftover time becomes bonus points.
- **Tools:** 💡 Hint reveals a word on the board, 🔀 Shuffle re-deals the
  letters — 3 of each per game. Synthesized sound effects (Web Audio, no
  files) with a mute toggle. Best score is kept in localStorage.

Controls: mouse / touch drag, **Enter** forge, **Esc** clear / pause,
**H** hint, **S** shuffle, **P** pause, **M** mute.

## Files

- `game/index.html`, `game/styles.css` — page and look.
- `game/src/dictionary.js` — the wordbook (~2,000 common words) and lookup.
- `game/src/letters.js` — letter values, the weighted bag, seeded random.
- `game/src/grid.js` — the 6×6 board, paths, gravity/refill, word search.
- `game/src/game.js` — levels, scoring, combos, timer, runes, power-ups.
- `game/src/render.js` — DOM rendering, HUD, screens, feedback.
- `game/src/audio.js` — synthesized sounds (Web Audio, no audio files).
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots.
- `game/src/main.js` — boot, input, main loop.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — 1-menu, 2-howto, 3-play, 4-end (see `shots.json`).

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Screenshot scenes (deterministic, seed 7):

```sh
http://localhost:8080/?shot=menu&seed=7
http://localhost:8080/?shot=howto&seed=7
http://localhost:8080/?shot=play&seed=7
http://localhost:8080/?shot=end&seed=7
```

Hand in (outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
