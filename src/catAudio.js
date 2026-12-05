/**
 * Procedural Web Audio Synthesizer for Squishy Cat 3D:
 * - Tactile wet-rubbery jelly squish & elastic boing
 * - Realistic cozy cat purr (25.5 Hz amplitude-modulated rumble + filtered warm noise)
 * - Cute zone-aware cat meow / nose boop squeak / happy chirp
 * Zero external audio files needed -> instant & 100% reliable!
 */
export class CatAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.purrGain = null;
    this.purrTarget = 0;
    this.lastSquishTime = 0;
    this.lastMeowTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.55 : 0.0;
      this.master.connect(this.ctx.destination);
      this._initPurrRig();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.55 : 0.0, this.ctx.currentTime, 0.04);
    }
  }

  _initPurrRig() {
    const ctx = this.ctx;
    // Continuous quiet purr synthesizer whose gain smoothly rises while kneading/petting
    this.purrGain = ctx.createGain();
    this.purrGain.gain.value = 0.0001;
    this.purrGain.connect(this.master);

    // 25.5 Hz purr pulse LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 25.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.42;

    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0.52;
    lfo.connect(lfoDepth);
    lfoDepth.connect(carrierGain.gain);

    // Warm low feline rumble oscillators
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = 54;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 108;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 190;
    filter.Q.value = 2.2;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.25;

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(carrierGain);
    carrierGain.connect(this.purrGain);

    lfo.start();
    osc1.start();
    osc2.start();
  }

  setPurrIntensity(amount) {
    if (!this.purrGain || !this.ctx || !this.enabled) return;
    const clamped = Math.max(0, Math.min(1, amount));
    this.purrGain.gain.setTargetAtTime(clamped * 0.24, this.ctx.currentTime, 0.14);
  }

  playSquish(intensity = 0.7, pitchShift = 1.0) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSquishTime < 0.065) return;
    this.lastSquishTime = now;

    // 1. Elastic rubbery-jelly boing sine sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseF = (125 + Math.random() * 35) * pitchShift;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseF * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(baseF * (1.75 + intensity * 0.6), now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(baseF * 0.95, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(baseF * 1.25, now + 0.25);

    const vol = Math.min(0.45, 0.16 + intensity * 0.26);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.31);

    // 2. Soft gelatinous squishy squelch (resonant filtered noise burst)
    const bufLen = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 5.5;
    bp.frequency.setValueAtTime(420 * pitchShift, now);
    bp.frequency.exponentialRampToValueAtTime(1150 * pitchShift, now + 0.055);
    bp.frequency.exponentialRampToValueAtTime(340 * pitchShift, now + 0.11);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.11 * intensity, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.master);
    noise.start(now);
  }

  playSlamBoing() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Deep comical gelatinous pudding slam + spring wobble!
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.58);

    lfo.frequency.value = 14;
    lfoGain.gain.setValueAtTime(32, now);
    lfoGain.gain.exponentialRampToValueAtTime(2, now + 0.6);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.65);
    lfo.stop(now + 0.65);
  }

  playZoneReaction(zone = 'body') {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastMeowTime < 0.42) return;
    this.lastMeowTime = now;

    if (zone === 'nose') {
      // Cute tiny boop chirp!
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.20, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }

    // Melodic formant-shaped cat meow / mrrp!
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base =
      zone === 'white_toe' ? 620 :
      zone === 'ears' ? 540 :
      zone === 'tail' ? 580 :
      470 + (Math.random() - 0.5) * 60;

    osc.frequency.setValueAtTime(base * 0.88, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.36);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = 3.8;
    formant.frequency.setValueAtTime(950, now);
    formant.frequency.exponentialRampToValueAtTime(1750, now + 0.11);
    formant.frequency.exponentialRampToValueAtTime(880, now + 0.36);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(formant);
    formant.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.40);
  }
}
