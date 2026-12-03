// Sound made from oscillators, no audio files: a two-oscillator engine hum
// that follows the player's speed, short beeps for the countdown and the
// lights, a chime at each lap and a scrape noise while a car drifts on the
// grass. Everything is guarded: with no user gesture yet, or no WebAudio at
// all, the game simply stays silent.

/** Create the sound kit. Call `unlock` from a key press before expecting noise. */
export function createSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let scrapeGain = null;

  function unlock() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const scrapeBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = scrapeBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const scrape = ctx.createBufferSource();
      scrape.buffer = scrapeBuffer;
      scrape.loop = true;
      const scrapeFilter = ctx.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 900;
      scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0;
      scrape.connect(scrapeFilter).connect(scrapeGain).connect(ctx.destination);
      scrape.start();
    } catch {
      ctx = null;
    }
  }

  function beep(freq, seconds, when = 0, gain = 0.12) {
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    osc.connect(g).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds + 0.02);
  }

  return {
    unlock,
    /** Engine note and grass scrape for this frame, from the player's speed and surface. */
    drive(speedRatio, onGrass, drifting) {
      if (ctx === null || engineOsc === null) return;
      const now = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, now, 0.06);
      engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, now, 0.09);
      const scrapeLevel = onGrass && speedRatio > 0.1 ? 0.05 : drifting ? 0.02 : 0;
      scrapeGain.gain.setTargetAtTime(scrapeLevel, now, 0.08);
    },
    /** Silence the engine (title and results screens). */
    idle() {
      if (ctx === null || engineGain === null) return;
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      scrapeGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.34 : 0.14); },
    lapChime() { beep(660, 0.12); beep(990, 0.2, 0.1); },
    bump() { beep(120, 0.09, 0, 0.16); },
  };
}
