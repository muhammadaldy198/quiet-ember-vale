// Procedural sound: wind, birdsong, beacon chimes and the buggy engine.
// No audio files, no network; everything is synthesized after first input.
export class ValleyAudio {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.birdTimer = 2;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Wind: filtered looping noise, very quiet.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 3.2;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    // Engine hum, gain follows speed while driving.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 340;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();
  }

  tone(freq, when, duration, volume = 0.12, type = 'sine') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + duration + 0.05);
  }

  shardChime() { this.tone(1318, 0, 0.35, 0.09); this.tone(1760, 0.07, 0.4, 0.07); }
  beaconChime() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.14, 1.4, 0.13));
    this.tone(261, 0, 2.2, 0.08, 'triangle');
  }
  contractChime() { this.tone(784, 0, 0.3, 0.1); this.tone(988, 0.1, 0.45, 0.1); }
  sluiceRush(opening) {
    // Gate creak, then water rushing through the sluice.
    this.tone(opening ? 140 : 180, 0, 0.7, 0.07, 'sawtooth');
    this.tone(opening ? 210 : 160, 0.25, 0.8, 0.05, 'triangle');
    [420, 560, 720, 940].forEach((f, i) =>
      this.tone(opening ? f : 1100 - f, 0.35 + i * 0.18, 0.9, 0.045));
  }
  step() { this.tone(90 + Math.random() * 30, 0, 0.09, 0.025, 'triangle'); }
  splash() { this.tone(300 + Math.random() * 160, 0, 0.16, 0.035, 'sine'); }

  update(dt, driving, speed, daylight) {
    if (!this.ctx) return;
    const targetGain = driving ? 0.028 + Math.min(0.05, Math.abs(speed) * 0.0016) : 0;
    this.engineGain.gain.value += (targetGain - this.engineGain.gain.value) * Math.min(1, dt * 5);
    this.engineOsc.frequency.value = 52 + Math.abs(speed) * 3.4;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 2.5 + Math.random() * 6;
      if (daylight > 0.45) {
        const base = 2200 + Math.random() * 1400;
        this.tone(base, 0, 0.12, 0.018);
        this.tone(base * 1.18, 0.14, 0.1, 0.014);
      }
    }
  }
}
