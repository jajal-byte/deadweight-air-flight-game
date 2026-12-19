// All sound is synthesised with WebAudio — no audio files. Engine hum tracks
// throttle and load, wind rises with speed, a chime marks each rescue, and a
// stall horn warns before the wing lets go. Starts only after a user gesture.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, horn = null, hornGain = null;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engine.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();

    horn = ctx.createOscillator(); horn.type = 'square'; horn.frequency.value = 880;
    hornGain = ctx.createGain(); hornGain.gain.value = 0.0;
    horn.connect(hornGain).connect(ctx.destination);
    horn.start();
  }

  function update(state) {
    if (!ctx) return;
    const p = state.plane;
    const flying = state.mode === 'fly';
    engine.frequency.value = 52 + p.throttle * 74 + state.passengers * 1.6; // heavier = harder work
    engineGain.gain.value = flying ? 0.028 + p.throttle * 0.05 : 0.008;
    windGain.gain.value = flying ? Math.min(0.09, p.speed / 1600 + (state.inGate ? 0.05 : 0)) : 0.0;
    hornGain.gain.value = flying && state.stalling ? 0.035 : 0.0;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.12) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }

  return {
    ensureStarted, update,
    chime() { tone(880, 0.35); setTimeout(() => tone(1318, 0.45), 110); },
    thud() { tone(90, 0.4, 'triangle', 0.2); },
    whoosh() { tone(300, 0.5, 'sawtooth', 0.05); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.6), i * 140)); },
  };
}
