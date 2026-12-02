// Every sound is synthesised with WebAudio — no audio files, no network.
// The engine is two detuned oscillators through a low-pass filter, and the
// effects are short envelopes over noise or a sine blip.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOscA: null,
    engineOscB: null,
    engineFilter: null,
    engineGain: null,
    skidGain: null,
    skidSource: null,
    musicTimer: null,
    musicStep: 0,
    ready: false,
  };

  /** Must run from a user gesture (Enter / click) — browsers block audio before it. */
  function ensure() {
    if (audio.ready) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      const ctx = audio.ctx;

      // Engine: saw + square, one octave apart, through one low-pass.
      audio.engineFilter = ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 420;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOscA = ctx.createOscillator();
      audio.engineOscA.type = 'sawtooth';
      audio.engineOscA.frequency.value = 62;
      audio.engineOscB = ctx.createOscillator();
      audio.engineOscB.type = 'square';
      audio.engineOscB.frequency.value = 31;
      const oscGainB = ctx.createGain();
      oscGainB.gain.value = 0.4;
      audio.engineOscA.connect(audio.engineFilter);
      audio.engineOscB.connect(oscGainB);
      oscGainB.connect(audio.engineFilter);
      audio.engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(ctx.destination);
      audio.engineOscA.start();
      audio.engineOscB.start();

      // Skid: looped white noise through a band-pass, gain 0 until needed.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      audio.skidSource = ctx.createBufferSource();
      audio.skidSource.buffer = buffer;
      audio.skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidFilter.Q.value = 0.8;
      audio.skidGain = ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSource.connect(skidFilter);
      skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(ctx.destination);
      audio.skidSource.start();

      audio.ready = true;
      startMusic();
    } catch {
      audio.ready = false;
    }
  }

  /** A quiet synthwave bass pulse: A minor, one note a beat, 100 BPM. */
  function startMusic() {
    if (audio.musicTimer !== null) return;
    const notes = [55, 0, 55, 65.41, 0, 55, 49, 61.74]; // A1 A1 C2 E2 G1 B1
    audio.musicTimer = window.setInterval(() => {
      if (!audio.ctx || audio.muted) return;
      const freq = notes[audio.musicStep % notes.length];
      audio.musicStep += 1;
      if (!freq) return;
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    }, 300);
  }

  /** A short sine blip: countdown ticks, the GO note, pickups. */
  function blip(freq, duration, volume, type = 'sine') {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /** A burst of filtered noise: collisions, overtakes, the finish. */
  function noiseBurst(duration, volume, filterFreq) {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(t);
  }

  return {
    ensure,
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return audio.muted;
    },
    get muted() {
      return audio.muted;
    },
    /** Called every frame: engine pitch follows speed, skid follows sliding. */
    update(speedRatio, offRoad, drifting, racing) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime;
      const target = racing ? 0.055 + speedRatio * 0.075 : 0;
      audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
      const freq = 55 + speedRatio * 175;
      audio.engineOscA.frequency.setTargetAtTime(freq, t, 0.05);
      audio.engineOscB.frequency.setTargetAtTime(freq / 2, t, 0.05);
      audio.engineFilter.frequency.setTargetAtTime(380 + speedRatio * 1600, t, 0.1);
      const skid = racing && (offRoad || drifting) && speedRatio > 0.25 ? 0.06 : 0;
      audio.skidGain.gain.setTargetAtTime(skid, t, 0.06);
    },
    countTick(final) {
      blip(final ? 880 : 440, final ? 0.5 : 0.16, 0.16, final ? 'triangle' : 'sine');
    },
    overtake() {
      noiseBurst(0.35, 0.14, 2600);
      blip(1320, 0.12, 0.08, 'triangle');
    },
    crash() {
      noiseBurst(0.3, 0.3, 500);
      blip(110, 0.25, 0.2, 'sawtooth');
    },
    finish() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, 0.35, 0.14, 'triangle'), i * 140);
      });
    },
  };
}
