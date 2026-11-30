import { clamp } from "../Utils/math.js";

/**
 * All sound is synthesised with the Web Audio API — no audio files.
 * Sea: filtered noise. Engine: two detuned oscillators following the throttle.
 * Horn, bumps and the mooring chime are one-shots.
 */
export default class Sounds {
  constructor(world) {
    this.world = world;
    this.context = null;
    this.muted = false;

    try {
      this.muted = localStorage.getItem("muted") === "1";
    } catch {
      // Storage can be unavailable (private mode): sound simply starts on
    }
  }

  /** Must be called from a user gesture (the "Set sail" button). */
  start() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext || this.context) return;

    const context = (this.context = new AudioContext());

    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(context.destination);

    // Two seconds of noise, reused by the sea and the bumps
    const length = context.sampleRate * 2;
    this.noise = context.createBuffer(1, length, context.sampleRate);
    const data = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      // Brown-ish noise: smoother than white, closer to surf
      last = (last + (Math.random() * 2 - 1) * 0.04) / 1.01;
      data[i] = last * 4;
    }

    // Sea
    const sea = context.createBufferSource();
    sea.buffer = this.noise;
    sea.loop = true;
    const seaFilter = context.createBiquadFilter();
    seaFilter.type = "lowpass";
    seaFilter.frequency.value = 700;
    this.seaGain = context.createGain();
    this.seaGain.gain.value = 0.22;
    sea.connect(seaFilter).connect(this.seaGain).connect(this.master);
    sea.start();

    // Engine
    this.engineFilter = context.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 220;
    this.engineGain = context.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.master);

    this.engine = [0, 1].map((i) => {
      const oscillator = context.createOscillator();
      oscillator.type = i ? "square" : "sawtooth";
      oscillator.frequency.value = 40;
      oscillator.detune.value = i * 12;
      oscillator.connect(this.engineFilter);
      oscillator.start();
      return oscillator;
    });

    // Tabs in the background should be quiet
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) context.suspend();
      else context.resume();
    });
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      localStorage.setItem("muted", muted ? "1" : "0");
    } catch {
      // See constructor
    }
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.05);
  }

  update() {
    const boat = this.world.boat;
    if (!this.context || !boat) return;

    const now = this.context.currentTime;
    const speed = Math.abs(boat.speed);
    const effort = clamp(Math.abs(boat.throttle) * 0.6 + speed / 22, 0, 1.2);
    const pitch = 38 + speed * 3.2 + Math.abs(boat.throttle) * 14;

    for (const oscillator of this.engine) oscillator.frequency.setTargetAtTime(pitch, now, 0.12);
    this.engineFilter.frequency.setTargetAtTime(180 + effort * 320, now, 0.12);
    this.engineGain.gain.setTargetAtTime(0.012 + effort * 0.05, now, 0.15);

    // The sea gets louder with the wind in your ears
    this.seaGain.gain.setTargetAtTime(0.2 + clamp(speed / 20, 0, 1) * 0.16, now, 0.3);
  }

  tone(frequency, { type = "sine", attack = 0.01, hold = 0.1, release = 0.3, gain = 0.2, delay = 0, slide = 0 } = {}) {
    if (!this.context) return;
    const context = this.context;
    const start = context.currentTime + delay;

    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slide) oscillator.frequency.linearRampToValueAtTime(frequency + slide, start + attack + hold);

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.setValueAtTime(gain, start + attack + hold);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);

    oscillator.connect(envelope).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + attack + hold + release + 0.05);
  }

  horn() {
    this.tone(174, { type: "sawtooth", attack: 0.04, hold: 0.55, release: 0.25, gain: 0.09 });
    this.tone(220, { type: "sawtooth", attack: 0.04, hold: 0.55, release: 0.25, gain: 0.07 });
    this.tone(87, { type: "triangle", attack: 0.04, hold: 0.55, release: 0.3, gain: 0.12 });
  }

  chime() {
    this.tone(660, { hold: 0.05, release: 0.5, gain: 0.08 });
    this.tone(990, { hold: 0.05, release: 0.7, gain: 0.06, delay: 0.11 });
  }

  bump(strength = 0.5) {
    if (!this.context) return;
    const context = this.context;
    const now = context.currentTime;

    // Rate-limit: a pile-up should not turn into a drum roll
    if (now - (this.lastBump ?? 0) < 0.07) return;
    this.lastBump = now;

    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300 + strength * 500;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.25 + strength * 0.5, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    source.connect(filter).connect(envelope).connect(this.master);
    source.start(now, Math.random());
    source.stop(now + 0.25);

    this.tone(70 + strength * 40, { type: "sine", attack: 0.005, hold: 0.02, release: 0.16, gain: 0.25 * strength + 0.08, slide: -30 });
  }
}
