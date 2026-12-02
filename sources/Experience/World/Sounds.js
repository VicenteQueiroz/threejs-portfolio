import { clamp } from "../Utils/math.js";

/**
 * All sound is synthesised with the Web Audio API — no audio files.
 * Sea, the wind in the rigging and the water along the hull are all the same
 * loop of noise through different filters. The bell, the sails, bumps and the
 * mooring chime are one-shots.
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

    // Two seconds of noise, reused by everything that hisses or thumps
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

    // Wind in the rigging: a narrow band that rises and swells with the gusts
    const wind = context.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    wind.playbackRate.value = 1.31; // so it never lines up with the sea loop
    this.windFilter = context.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 520;
    this.windFilter.Q.value = 1.4;
    this.windGain = context.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();

    // Water rushing along the hull
    const wash = context.createBufferSource();
    wash.buffer = this.noise;
    wash.loop = true;
    wash.playbackRate.value = 1.77;
    this.washFilter = context.createBiquadFilter();
    this.washFilter.type = "bandpass";
    this.washFilter.frequency.value = 900;
    this.washFilter.Q.value = 0.6;
    this.washGain = context.createGain();
    this.washGain.gain.value = 0;
    wash.connect(this.washFilter).connect(this.washGain).connect(this.master);
    wash.start();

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
    const wind = this.world.wind.strength;
    const canvas = boat.caravel.set; // bare poles whistle less than full sails

    this.windFilter.frequency.setTargetAtTime(380 + wind * 420, now, 0.4);
    this.windGain.gain.setTargetAtTime((0.05 + 0.12 * canvas) * wind * wind, now, 0.4);

    const way = clamp(speed / 14, 0, 1.3);
    this.washFilter.frequency.setTargetAtTime(700 + way * 900, now, 0.2);
    this.washGain.gain.setTargetAtTime(way * way * 0.3, now, 0.2);

    this.seaGain.gain.setTargetAtTime(0.2 + wind * 0.06, now, 0.3);
  }

  /** A burst of the shared noise through a low-pass filter. */
  thump(frequency, gain, length) {
    if (!this.context) return;
    const context = this.context;
    const now = context.currentTime;

    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length);

    source.connect(filter).connect(envelope).connect(this.master);
    source.start(now, Math.random());
    source.stop(now + length + 0.03);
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

  /** The ship's bell: two strokes. A bell's overtones are not harmonic, hence the odd ratios. */
  bell() {
    for (const delay of [0, 0.34]) {
      this.tone(784, { attack: 0.004, hold: 0.02, release: 1.3, gain: 0.13, delay });
      this.tone(784 * 2.76, { attack: 0.004, hold: 0.01, release: 0.7, gain: 0.05, delay });
      this.tone(784 * 5.4, { attack: 0.004, hold: 0.01, release: 0.3, gain: 0.025, delay });
    }
  }

  /** Canvas snapping full as the sail goes over to the other side. */
  flap(strength = 1) {
    this.thump(420 + strength * 260, 0.3 + strength * 0.25, 0.3);
  }

  chime() {
    this.tone(660, { hold: 0.05, release: 0.5, gain: 0.08 });
    this.tone(990, { hold: 0.05, release: 0.7, gain: 0.06, delay: 0.11 });
  }

  bump(strength = 0.5) {
    if (!this.context) return;
    const now = this.context.currentTime;

    // Rate-limit: a pile-up should not turn into a drum roll
    if (now - (this.lastBump ?? 0) < 0.07) return;
    this.lastBump = now;

    this.thump(300 + strength * 500, 0.25 + strength * 0.5, 0.22);
    this.tone(70 + strength * 40, { type: "sine", attack: 0.005, hold: 0.02, release: 0.16, gain: 0.25 * strength + 0.08, slide: -30 });
  }
}
