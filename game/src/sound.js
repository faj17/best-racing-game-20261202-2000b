// Kiln Rush — synthesised sound, no audio files.
// WebAudio only: a sawtooth engine hum whose pitch follows speed, a
// filtered-noise scrape when a car grinds the barrier, and short beeps
// for the countdown and the finish. Nothing plays before the first
// user gesture; M toggles mute.

export function createSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      // Looping white noise for the barrier scrape, silent until needed.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1400;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when = 0) {
    if (!ctx || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from any user gesture; unlocks the audio context. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    isMuted() { return muted; },
    /** Engine pitch + scrape level, called every frame while racing. */
    update(speedRatio, scraping, drifting, racing) {
      if (!ctx || muted) return;
      try {
        const target = racing ? 0.045 + speedRatio * 0.05 : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165 + (drifting ? 18 : 0), ctx.currentTime, 0.06);
        engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, ctx.currentTime, 0.1);
        noiseGain.gain.setTargetAtTime(scraping ? 0.09 : 0, ctx.currentTime, 0.05);
      } catch {
        // Ignore audio errors mid-race.
      }
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.5 : 0.18); },
    finishJingle() {
      beep(523, 0.16, 0);
      beep(659, 0.16, 0.16);
      beep(784, 0.3, 0.32);
    },
  };
}
