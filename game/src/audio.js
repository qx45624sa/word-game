// Sounds: tiny synthesized blips from the Web Audio API, no audio files and no
// network. The forge hums when a word lands, chimes on a rune, and buzzes low
// when a word is not in the book. Silent until the player first interacts.

/** A sound board with one master gain; `muted` silences everything. */
export function createAudio() {
  let ctx = null;
  let muted = false;

  function context() {
    if (!ctx) {
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        ctx = AC ? new AC() : null;
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, when, dur, type, vol) {
    const ac = context();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ac.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(vol, ac.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.05);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Waking the context on first interaction (browsers require a gesture). */
    unlock() {
      context();
    },
    click() {
      tone(660, 0, 0.06, 'triangle', 0.08);
    },
    select() {
      tone(520, 0, 0.05, 'sine', 0.06);
    },
    /** A forged word: a rising two-note chime, higher with the combo. */
    forge(combo) {
      const base = 440 + Math.min(combo, 5) * 40;
      tone(base, 0, 0.12, 'triangle', 0.14);
      tone(base * 1.5, 0.07, 0.16, 'triangle', 0.12);
    },
    /** A rune letter was used: a bright sparkle. */
    rune() {
      tone(880, 0, 0.1, 'sine', 0.12);
      tone(1320, 0.06, 0.14, 'sine', 0.1);
    },
    /** Not in the wordbook: a low buzz. */
    invalid() {
      tone(140, 0, 0.16, 'sawtooth', 0.08);
    },
    /** Level cleared: a little fanfare. */
    levelClear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.12));
    },
    /** Time ran out: a falling note. */
    gameOver() {
      [392, 330, 262].forEach((f, i) => tone(f, i * 0.12, 0.2, 'triangle', 0.1));
    },
  };
}
