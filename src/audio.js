import { TRACKS, TRACK_ORDER } from './music_tracks.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.14;

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/**
 * Count how many consecutive -1 (sustain) steps follow `step` so a held note
 * rings across the full tied duration.
 */
function getNoteDurationSteps(arr, step, totalSteps) {
  let len = 1;
  for (let i = 1; i < totalSteps; i++) {
    const idx = (step + i) % totalSteps;
    if (arr[idx] === -1) len += 1;
    else break;
  }
  return len;
}

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.delaySend = null;
    this.noiseBuffer = null;

    this.sfxMuted = false;
    this.bgmEnabled = true;
    this.ducked = false;

    this.currentTrackId = 'none';
    this.schedulerTimer = null;
    this.nextNoteTime = 0;
    this.currentStep = 0;
    this.barCount = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.12;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this._targetBgmGain();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.48;

      // Subtle stereo arcade echo/delay send for Lead & Harmony
      const delay = this.ctx.createDelay(0.5);
      delay.delayTime.value = 0.17;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2200;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.22;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.22;

      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 1.0;

      this.delaySend.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayWet);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayWet.connect(this.bgmGain);

      this.bgmGain.connect(this.compressor);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.master);
      this.master.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return Boolean(this.ctx);
  }

  _targetBgmGain() {
    if (!this.bgmEnabled) return 0;
    return this.ducked ? 0.15 : 0.42;
  }

  _refreshBgmGain() {
    if (!this.bgmGain || !this.ctx) return;
    this.bgmGain.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.04);
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    this._refreshBgmGain();
    return this.bgmEnabled;
  }

  toggleBgm() {
    return this.setBgmEnabled(!this.bgmEnabled);
  }

  setDucked(isDucked) {
    this.ducked = Boolean(isDucked);
    this._refreshBgmGain();
  }

  setMuted(muted) {
    this.sfxMuted = Boolean(muted);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.48, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.sfxMuted);
    return this.sfxMuted;
  }

  getTrackLabel() {
    const t = TRACKS[this.currentTrackId];
    return t ? `${t.id.toUpperCase()} · ${t.title}` : 'NONE';
  }

  cycleTrack() {
    this.unlock();
    const curIdx = TRACK_ORDER.indexOf(this.currentTrackId);
    const nextId = TRACK_ORDER[(curIdx + 1) % TRACK_ORDER.length];
    this.startBgm(nextId, true);
    return nextId;
  }

  _createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.0);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _createPan(panValue) {
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = panValue;
      return p;
    }
    return null;
  }

  // =========================================================================
  // 16-Bit Multi-Channel Synthesized Instruments
  // =========================================================================

  /** 2-Operator FM Synth Lead (classic Sega Genesis / YM2612 brassy lead) */
  _playFmLead(time, midi, dur, gainVal = 0.24) {
    const freq = midiToHz(midi);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.0, time);

    // Decaying FM brightness index for punchy brassy attack
    modGain.gain.setValueAtTime(freq * 2.6, time);
    modGain.gain.exponentialRampToValueAtTime(Math.max(10, freq * 0.45), time + Math.min(dur, 0.24));

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(gainVal, time + 0.012);
    env.gain.setValueAtTime(gainVal * 0.82, time + Math.max(0.02, dur * 0.55));
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(this.bgmGain);
    if (this.delaySend) env.connect(this.delaySend);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + dur + 0.02);
    mod.stop(time + dur + 0.02);
  }

  /** Warm Counter-Harmony Voice (filtered sawtooth/square, panned slightly left) */
  _playHarmony(time, midi, dur, gainVal = 0.13) {
    const freq = midiToHz(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.frequency.exponentialRampToValueAtTime(950, time + dur);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(gainVal, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(env);

    const pan = this._createPan(-0.24);
    if (pan) {
      env.connect(pan);
      pan.connect(this.bgmGain);
    } else {
      env.connect(this.bgmGain);
    }
    if (this.delaySend) env.connect(this.delaySend);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  /** Crisp 16th-Note Chord Arpeggio (square blip, panned slightly right) */
  _playArp(time, midi, dur, gainVal = 0.075) {
    const freq = midiToHz(midi);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);

    const d = Math.min(dur * 0.85, 0.11);
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(gainVal, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, time + d);

    osc.connect(env);
    const pan = this._createPan(0.26);
    if (pan) {
      env.connect(pan);
      pan.connect(this.bgmGain);
    } else {
      env.connect(this.bgmGain);
    }

    osc.start(time);
    osc.stop(time + d + 0.015);
  }

  /** Punchy 16-bit Synth Bass (sawtooth + sub triangle through resonant lowpass) */
  _playFmBass(time, midi, dur, gainVal = 0.28) {
    const freq = midiToHz(midi);
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1050, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + Math.min(dur, 0.18));

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(this.bgmGain);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
  }

  /** Synthesized 16-Bit Drum Kit */
  _playDrum(time, type, accent = 1) {
    if (!this.noiseBuffer) return;
    if (type === 'kick') {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
      const v = accent >= 2 ? 0.42 : 0.34;
      env.gain.setValueAtTime(v, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      osc.connect(env);
      env.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.14);
      if (accent === 3) {
        this._playDrum(time, 'crash', 1);
      }
    } else if (type === 'snare') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2200;
      const nEnv = this.ctx.createGain();
      const v = accent >= 2 ? 0.24 : 0.14;
      nEnv.gain.setValueAtTime(v, time);
      nEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      src.connect(filter);
      filter.connect(nEnv);
      nEnv.connect(this.bgmGain);
      src.start(time);
      src.stop(time + 0.13);

      const body = this.ctx.createOscillator();
      const bEnv = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(190, time);
      body.frequency.exponentialRampToValueAtTime(85, time + 0.06);
      bEnv.gain.setValueAtTime(v * 0.7, time);
      bEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      body.connect(bEnv);
      bEnv.connect(this.bgmGain);
      body.start(time);
      body.stop(time + 0.08);
    } else if (type === 'hat') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.065, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.038);
      src.connect(hp);
      hp.connect(env);
      env.connect(this.bgmGain);
      src.start(time);
      src.stop(time + 0.045);
    } else if (type === 'tom') {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, time);
      osc.frequency.exponentialRampToValueAtTime(92, time + 0.11);
      env.gain.setValueAtTime(0.24, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      osc.connect(env);
      env.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.13);
    } else if (type === 'crash') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3600;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.2, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.45);
      src.connect(hp);
      hp.connect(env);
      env.connect(this.bgmGain);
      src.start(time);
      src.stop(time + 0.48);
    }
  }

  // =========================================================================
  // Sample-Accurate Lookahead Sequencer
  // =========================================================================

  _scheduleStep(track, step, time, stepDur) {
    const total = track.steps;

    const leadMidi = track.lead[step];
    if (leadMidi > 0) {
      const holdSteps = getNoteDurationSteps(track.lead, step, total);
      this._playFmLead(time, leadMidi, holdSteps * stepDur * 0.94, 0.24);
    }

    const harmMidi = track.harmony[step];
    if (harmMidi > 0) {
      const holdSteps = getNoteDurationSteps(track.harmony, step, total);
      this._playHarmony(time, harmMidi, holdSteps * stepDur * 0.9, 0.12);
    }

    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      const holdSteps = getNoteDurationSteps(track.bass, step, total);
      this._playFmBass(time, bassMidi, holdSteps * stepDur * 0.88, 0.27);
    }

    const arpMidi = track.arp[step];
    if (arpMidi > 0) {
      this._playArp(time, arpMidi, stepDur, 0.072);
    }

    const k = track.kick[step];
    if (k > 0) this._playDrum(time, 'kick', k);
    const sn = track.snare[step];
    if (sn > 0) this._playDrum(time, 'snare', sn);
    const ht = track.hat[step];
    if (ht > 0) this._playDrum(time, 'hat', ht);
    const tm = track.tom[step];
    if (tm > 0) this._playDrum(time, 'tom', tm);
  }

  _schedulerTick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const track = TRACKS[this.currentTrackId];
    if (!track) return;

    const stepDur = 60 / track.bpm / 4; // 16th note duration
    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this._scheduleStep(track, this.currentStep, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.currentStep += 1;

      if (this.currentStep >= track.steps) {
        if (track.loop) {
          this.currentStep = 0;
          this.barCount += 1;
        } else {
          // One-shot track (e.g. gameover) stops scheduling after finishing
          clearInterval(this.schedulerTimer);
          this.schedulerTimer = null;
          break;
        }
      }
    }
  }

  startBgm(trackId, forceRestart = false) {
    if (!TRACKS[trackId]) return;
    if (this.currentTrackId === trackId && !forceRestart && this.schedulerTimer !== null) {
      return;
    }

    this.stopBgm();
    this.currentTrackId = trackId;
    this.currentStep = 0;
    this.barCount = 0;

    if (!this.unlock()) return;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    this.schedulerTimer = window.setInterval(() => this._schedulerTick(), LOOKAHEAD_MS);
  }

  stopBgm() {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.currentTrackId = 'none';
  }

  // =========================================================================
  // Arcade Sound Effects (SFX)
  // =========================================================================

  _sfxTone(type, f0, f1, dur, gainVal = 0.25, delay = 0) {
    if (!this.ctx || this.sfxMuted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    }
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  _sfxNoise(dur, gainVal = 0.25, filterFreq = 1200, filterType = 'lowpass', delay = 0) {
    if (!this.ctx || !this.noiseBuffer || this.sfxMuted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playSfx(name) {
    this.unlock();
    if (!this.ctx || this.sfxMuted) return;
    switch (name) {
      case 'rifle':
        this._sfxTone('square', 680, 140, 0.075, 0.18);
        this._sfxNoise(0.055, 0.16, 2400, 'bandpass');
        break;
      case 'spread':
        this._sfxTone('sawtooth', 420, 95, 0.12, 0.22);
        this._sfxNoise(0.09, 0.2, 1600, 'lowpass');
        break;
      case 'laser':
        this._sfxTone('sawtooth', 1280, 220, 0.13, 0.2);
        this._sfxTone('square', 960, 180, 0.11, 0.14);
        break;
      case 'jump':
        this._sfxTone('square', 220, 560, 0.11, 0.16);
        break;
      case 'hit':
        this._sfxTone('triangle', 260, 110, 0.055, 0.2);
        break;
      case 'explosion':
        this._sfxNoise(0.32, 0.38, 750, 'lowpass');
        this._sfxTone('sawtooth', 120, 32, 0.28, 0.26);
        break;
      case 'bridgeBlast':
        this._sfxNoise(0.24, 0.3, 920, 'lowpass');
        this._sfxTone('square', 160, 45, 0.2, 0.2);
        break;
      case 'powerUp':
        [523, 659, 784, 1046].forEach((f, idx) => {
          this._sfxTone('square', f, f, 0.07, 0.18, idx * 0.055);
        });
        break;
      case 'playerHit':
        this._sfxTone('sawtooth', 320, 75, 0.28, 0.28);
        this._sfxNoise(0.25, 0.26, 1100, 'lowpass');
        break;
      case 'bossExplode':
        for (let i = 0; i < 5; i++) {
          this._sfxNoise(0.35, 0.36, 650 + i * 120, 'lowpass', i * 0.18);
          this._sfxTone('sawtooth', 140 - i * 15, 28, 0.3, 0.24, i * 0.18);
        }
        break;
      case 'stageClear': {
        const notes = [523, 659, 784, 1046, 784, 1046, 1318];
        const times = [0, 0.1, 0.2, 0.3, 0.45, 0.56, 0.7];
        notes.forEach((f, i) => {
          this._sfxTone('square', f, f, i === notes.length - 1 ? 0.35 : 0.12, 0.22, times[i]);
        });
        break;
      }
      case 'menuMove':
        this._sfxTone('square', 520, 640, 0.045, 0.14);
        break;
      case 'menuSelect':
        this._sfxTone('square', 660, 990, 0.09, 0.2);
        break;
      default:
        break;
    }
  }
}

export const audio = new ArcadeAudio();
