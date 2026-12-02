// Synthesised sound effects, all WebAudio, no audio files. Everything is guarded so a
// browser without audio (or a headless one) never throws.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, endFreq, dur, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), ctx.currentTime + dur);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // A failed blip must never break the game.
    }
  }

  function noise(dur, gain, low) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      src.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      src.start();
    } catch {
      // A failed burst must never break the game.
    }
  }

  return {
    /** Unlock audio on the first real gesture (browsers require one). */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(880, 220, 0.08, 'square', 0.05);
    },
    pickup(combo) {
      const base = 520 + Math.min(combo, 40) * 12;
      tone(base, base * 1.5, 0.09, 'sine', 0.09);
    },
    shatter(big) {
      noise(big ? 0.35 : 0.18, big ? 0.22 : 0.12, big ? 900 : 1600);
      tone(big ? 160 : 240, 50, 0.25, 'triangle', 0.12);
    },
    hit() {
      noise(0.4, 0.3, 700);
      tone(220, 40, 0.4, 'sawtooth', 0.16);
    },
    comet() {
      tone(1200, 2400, 0.35, 'sine', 0.1);
      tone(600, 1800, 0.4, 'triangle', 0.07);
    },
    wave() {
      tone(440, 660, 0.12, 'sine', 0.09);
      setTimeout(() => tone(660, 880, 0.14, 'sine', 0.09), 110);
    },
    over() {
      tone(392, 196, 0.5, 'triangle', 0.12);
      setTimeout(() => tone(294, 147, 0.6, 'triangle', 0.12), 220);
    },
    click() {
      tone(700, 900, 0.05, 'sine', 0.06);
    },
  };
}
