// The game's own sounds, synthesised with WebAudio: no files, no requests, nothing borrowed. A
// filtered-noise surf runs underneath; digs, placements, shards, the swell bell and the Lamp all
// come from oscillators and noise shaped here. The context opens on the first key or click, as
// browsers require, and M mutes everything.

export function createSound() {
  let ctx = null;
  let master = null;
  let surf = null;
  let muted = false;
  let noiseBuffer = null;

  function makeNoise() {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function noiseSource() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    return src;
  }

  /** Open the audio context (called from a real key or click). */
  function unlock() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return;
    ctx = new Ctor();
    noiseBuffer = makeNoise();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // A slow, low surf bed.
    const src = noiseSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(master);
    src.start();
    lfo.start();
    surf = { gain, filter };
  }

  function now() {
    return ctx === null ? 0 : ctx.currentTime;
  }

  function envelope(node, start, peak, attack, decay) {
    node.gain.setValueAtTime(0.0001, start);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  }

  function tone(freq, start, peak, attack, decay, type = 'sine') {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    const gain = ctx.createGain();
    envelope(gain, start, peak, attack, decay);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + attack + decay + 0.05);
    return osc;
  }

  function hiss(start, peak, attack, decay, frequency, type = 'bandpass', q = 0.9, sweepTo = null) {
    const src = noiseSource();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, start);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(sweepTo, start + attack + decay);
    filter.Q.value = q;
    const gain = ctx.createGain();
    envelope(gain, start, peak, attack, decay);
    src.connect(filter).connect(gain).connect(master);
    src.start(start);
    src.stop(start + attack + decay + 0.05);
  }

  const DIG_PITCH = { 1: 240, 2: 190, 3: 150, 4: 300, 5: 120, 9: 220 };

  function play(name, detail = {}) {
    if (ctx === null || muted) return;
    const t = now();
    switch (name) {
      case 'dig': {
        const pitch = DIG_PITCH[detail.id] ?? 200;
        hiss(t, 0.18, 0.005, 0.1, pitch * 3, 'bandpass', 1.4);
        tone(pitch, t, 0.1, 0.004, 0.12, 'triangle');
        break;
      }
      case 'place':
        hiss(t, 0.1, 0.003, 0.05, 900, 'bandpass', 1.2);
        tone(160, t, 0.07, 0.004, 0.07, 'square');
        break;
      case 'shard':
        tone(880, t, 0.16, 0.01, 0.5);
        tone(1320, t + 0.06, 0.12, 0.01, 0.55);
        tone(1760, t + 0.12, 0.07, 0.01, 0.6);
        hiss(t + 0.03, 0.06, 0.01, 0.5, 4200, 'highpass', 0.7);
        break;
      case 'salt':
        hiss(t, 0.12, 0.004, 0.3, 3600, 'highpass', 0.7);
        break;
      case 'splash':
        hiss(t, 0.2, 0.01, 0.3, 900, 'lowpass', 0.8, 180);
        break;
      case 'warn':
        tone(660, t, 0.09, 0.02, 0.7, 'sine');
        tone(990, t, 0.05, 0.02, 0.7, 'sine');
        tone(660, t + 0.75, 0.08, 0.02, 0.7, 'sine');
        break;
      case 'rise':
        hiss(t, 0.22, 0.25, 1.1, 320, 'lowpass', 0.7, 140);
        tone(52, t, 0.16, 0.3, 1.4, 'sine');
        tone(78, t, 0.08, 0.3, 1.2, 'sine');
        break;
      case 'lamp':
        [523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.09, 0.1, 0.02, 1.1));
        break;
      case 'win': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((f, i) => tone(f, t + i * 0.13, 0.14, 0.01, 0.9));
        hiss(t + 0.5, 0.07, 0.05, 1.2, 5000, 'highpass');
        break;
      }
      case 'lose':
        [392, 311.1, 246.9, 196].forEach((f, i) => tone(f, t + i * 0.18, 0.13, 0.01, 0.7, 'triangle'));
        hiss(t, 0.12, 0.02, 0.9, 500, 'lowpass', 0.8, 120);
        break;
      case 'bubble':
        tone(420 + Math.random() * 260, t, 0.035, 0.005, 0.08, 'sine');
        break;
      case 'ui':
        tone(700, t, 0.05, 0.004, 0.05, 'triangle');
        break;
      default:
        break;
    }
  }

  function setMuted(value) {
    muted = value;
    if (master !== null) master.gain.value = muted ? 0 : 0.5;
  }

  /** Duck the surf while a run is going on, so the swell and the digs read clearly. */
  function setSurf(level) {
    if (surf !== null) surf.gain.gain.value = level;
  }

  return { unlock, play, setMuted, setSurf, isMuted: () => muted };
}
