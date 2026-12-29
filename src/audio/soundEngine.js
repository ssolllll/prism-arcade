/**
 * Studio-Grade Procedural Web Audio API Engine (v3.0).
 * - Master Compressor + Spatial Delay Wet Bus
 * - Adaptive Minimal Darkroom Ambient Soundtrack (reacts to combo, Fever, Boss)
 * - Clean mute ramp + tab visibility auto-suspend + hover sound throttle
 */

import { triggerNativeHaptic } from '../meta/nativeBridge.js';

const PENTATONIC = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

const AMBIENT_ARP = [130.81, 196.0, 261.63, 293.66, 329.63, 392.0];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxBus = null;
    this.ambientBus = null;
    this.ambientFilter = null;
    this.compressor = null;
    this.noiseBuffer = null;

    this.soundEnabled = true;
    this.hapticsEnabled = true;
    this.lastHoverAt = 0;

    // Adaptive ambient state
    this.ambientStarted = false;
    this.ambientTimer = null;
    this.ambientStep = 0;
    this.mood = { combo: 0, feverTurns: 0, isBoss: false };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (this.soundEnabled) {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  setSettings({ sound, haptics }) {
    if (typeof sound === 'boolean') {
      this.soundEnabled = sound;
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(sound ? 0.85 : 0.0001, now, 0.03);
        if (!sound) {
          setTimeout(() => {
            if (!this.soundEnabled && this.ctx?.state === 'running') {
              this.ctx.suspend().catch(() => {});
            }
          }, 90);
        } else {
          this.ctx.resume().catch(() => {});
        }
      }
    }
    if (typeof haptics === 'boolean') this.hapticsEnabled = haptics;
  }

  updateAmbience({ combo = 0, feverTurns = 0, isBoss = false }) {
    this.mood = { combo, feverTurns, isBoss };
    if (this.ctx && this.ambientFilter) {
      const now = this.ctx.currentTime;
      const cutoff = feverTurns > 0 ? 1150 : isBoss ? 520 : Math.min(820, 260 + combo * 95);
      this.ambientFilter.frequency.setTargetAtTime(cutoff, now, 0.25);
    }
  }

  _ensureContext() {
    if (!this.soundEnabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      // Subtle spatial feedback delay for optical darkroom depth
      const delay = this.ctx.createDelay(0.4);
      delay.delayTime.value = 0.14;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.2;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.16;

      this.sfxBus.connect(this.masterGain);
      this.sfxBus.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wetGain);
      wetGain.connect(this.masterGain);

      // Ambient darkroom bus
      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 0.16;
      this.ambientFilter = this.ctx.createBiquadFilter();
      this.ambientFilter.type = 'lowpass';
      this.ambientFilter.frequency.value = 280;
      this.ambientBus.connect(this.ambientFilter);
      this.ambientFilter.connect(this.masterGain);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      const length = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      this._startAdaptiveAmbience();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _startAdaptiveAmbience() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;

    // Gentle low darkroom harmonic drone
    const drone1 = this.ctx.createOscillator();
    const drone2 = this.ctx.createOscillator();
    const droneGain = this.ctx.createGain();
    drone1.type = 'sine';
    drone2.type = 'triangle';
    drone1.frequency.value = 65.41; // C2
    drone2.frequency.value = 98.0;  // G2
    droneGain.gain.value = 0.22;
    drone1.connect(droneGain);
    drone2.connect(droneGain);
    droneGain.connect(this.ambientBus);
    drone1.start();
    drone2.start();

    // Subtle rhythmic pentatonic pulse (wakes up on combo >= 2 or Fever)
    const tick = () => {
      if (this.ctx && this.soundEnabled && this.ctx.state === 'running') {
        const { combo, feverTurns, isBoss } = this.mood;
        if (combo >= 2 || feverTurns > 0 || isBoss) {
          const now = this.ctx.currentTime;
          const note = AMBIENT_ARP[this.ambientStep % AMBIENT_ARP.length] * (feverTurns > 0 ? 2 : 1);
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = isBoss ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(note, now);
          const peak = feverTurns > 0 ? 0.14 : Math.min(0.12, 0.045 + combo * 0.015);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(peak, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
          osc.connect(g);
          g.connect(this.ambientBus);
          osc.start(now);
          osc.stop(now + 0.3);
          this.ambientStep++;
        }
      }
      const interval = this.mood.feverTurns > 0 ? 240 : 320;
      this.ambientTimer = setTimeout(tick, interval);
    };
    this.ambientTimer = setTimeout(tick, 400);
  }

  _connectOutput(node, pan = 0) {
    const ctx = this.ctx;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.75, Math.min(0.75, pan)), ctx.currentTime);
      node.connect(panner);
      panner.connect(this.sfxBus);
    } else {
      node.connect(this.sfxBus);
    }
  }

  vibrate(pattern) {
    if (!this.hapticsEnabled) return;
    const style = Array.isArray(pattern) ? 'heavy' : (pattern >= 20 ? 'medium' : 'light');
    if (triggerNativeHaptic(style)) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported
      }
    }
  }

  _tone(freq, startOffset, duration, type = 'sine', gainPeak = 0.14, freqEnd = null, pan = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    this._connectOutput(gain, pan);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noiseBurst(startOffset, duration, filterType, freqStart, freqEnd, gainPeak, pan = 0) {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + startOffset;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, pan);

    src.start(now, Math.random() * 0.4, duration + 0.02);
  }

  playPickup() {
    this._tone(460, 0, 0.065, 'triangle', 0.09, 640);
    this._noiseBurst(0, 0.018, 'bandpass', 3200, 3200, 0.04);
    this.vibrate(9);
  }

  playHoverClear(linesCount = 1) {
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 90) return;
    this.lastHoverAt = nowMs;
    const base = linesCount >= 2 ? 1174.66 : 880;
    this._tone(base, 0, 0.14, 'sine', 0.03, base * 1.01);
    this._tone(base * 1.5, 0.015, 0.12, 'sine', 0.018);
  }

  playPlace(cellCount = 3, colNorm = 0) {
    const jitter = 0.975 + Math.random() * 0.05;
    const bodyFreq = Math.max(125, 255 - cellCount * 13) * jitter;
    this._tone(bodyFreq, 0, 0.085, 'sine', 0.2, bodyFreq * 0.48, colNorm);
    this._tone(bodyFreq * 2.4, 0.003, 0.045, 'triangle', 0.075, bodyFreq * 1.8, colNorm);
    this._noiseBurst(0, 0.018, 'bandpass', 2700, 1900, 0.09, colNorm);
    this.vibrate(14);
  }

  playInvalid() {
    this._tone(175, 0, 0.09, 'triangle', 0.09, 115);
    this._tone(132, 0.04, 0.09, 'triangle', 0.07, 92);
    this.vibrate([12, 22, 12]);
  }

  playClear(linesCount = 1, combo = 1, colNorm = 0) {
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1));
    const root = PENTATONIC[idx];

    this._noiseBurst(0, 0.095, 'highpass', 3400, 5200, 0.11 + Math.min(0.08, linesCount * 0.025), colNorm);

    const notes = [root, root * 1.25, root * 1.5];
    if (linesCount >= 2) notes.push(root * 2);
    if (linesCount >= 3) notes.push(root * 2.5);

    notes.forEach((n, i) => {
      const offset = i * 0.038;
      this._tone(n, offset, 0.29, 'sine', 0.14, null, colNorm * 0.6);
      this._tone(n * 4, offset, 0.065, 'triangle', 0.045, null, colNorm * 0.6);
    });

    if (linesCount >= 2) {
      this._tone(138, 0, 0.2, 'sine', 0.24, 50, 0);
      this.vibrate([22, 18, 36]);
    } else {
      this.vibrate(22);
    }
  }

  playCascadeStep(stepIndex = 0) {
    const freq = 587.33 * Math.pow(1.11, Math.min(stepIndex, 10));
    this._tone(freq, 0, 0.14, 'triangle', 0.11);
    this._tone(freq * 2, 0.005, 0.08, 'sine', 0.04);
    this.vibrate(10);
  }

  playBomb() {
    this._noiseBurst(0, 0.34, 'lowpass', 950, 120, 0.34);
    this._tone(118, 0, 0.38, 'sine', 0.3, 28);
    this._noiseBurst(0.03, 0.16, 'highpass', 2600, 4400, 0.14);
    this.vibrate([40, 22, 52]);
  }

  playVault() {
    this._tone(520, 0, 0.06, 'sine', 0.1, 780);
    this._noiseBurst(0, 0.02, 'bandpass', 3600, 2400, 0.05);
    this.vibrate(10);
  }

  playFever() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, i) => {
      this._tone(f, i * 0.048, 0.34, 'triangle', 0.13);
      this._tone(f * 2, i * 0.048, 0.16, 'sine', 0.04);
    });
    this._noiseBurst(0, 0.22, 'bandpass', 1800, 4800, 0.08);
    this.vibrate([20, 18, 20, 18, 42]);
  }

  playStageClear() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 1567.98];
    melody.forEach((f, i) => {
      this._tone(f, i * 0.072, 0.38, 'triangle', 0.15);
      this._tone(f * 2, i * 0.072 + 0.01, 0.18, 'sine', 0.045);
    });
    this.vibrate([24, 28, 24, 28, 58]);
  }

  playGameOver() {
    const notes = [440, 392, 349.23, 261.63];
    notes.forEach((f, i) => {
      this._tone(f, i * 0.11, 0.32, 'sine', 0.12, f * 0.94);
    });
    this.vibrate([45, 36, 70]);
  }

  playClick() {
    this._tone(740, 0, 0.04, 'sine', 0.065, 880);
    this.vibrate(7);
  }

  playCoin() {
    this._tone(1174.66, 0, 0.11, 'sine', 0.11);
    this._tone(1567.98, 0.055, 0.22, 'sine', 0.12);
    this.vibrate(12);
  }

  // Round 5: Juicy Pentatonic Marimba + Squish-Pop for Suika & Neko merges
  playMergePop(tier = 1, chain = 1, colNorm = 0) {
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, (tier + chain - 1) % PENTATONIC.length));
    const octaveBoost = tier >= 7 ? 1.25 : 1;
    const root = PENTATONIC[idx] * octaveBoost;

    // Warm bubble squish pitch-up pop
    this._tone(root * 0.55, 0, 0.09, 'sine', 0.17, root * 1.18, colNorm);
    // Crisp wooden marimba fundamental + bell overtone
    this._tone(root, 0.014, 0.22, 'triangle', 0.14, root * 1.01, colNorm * 0.7);
    this._tone(root * 2, 0.018, 0.12, 'sine', 0.055, null, colNorm * 0.6);

    if (chain >= 2) {
      this._tone(root * 1.5, 0.045, 0.24, 'sine', 0.11, null, colNorm * 0.4);
    }
    if (tier >= 6) {
      this._tone(root * 0.5, 0, 0.24, 'sine', 0.2, root * 0.25, 0);
      this.vibrate([16, 16, 28]);
    } else {
      this.vibrate(14);
    }
  }

  // Soft plush/wood thud when items bounce (throttled)
  playBump(speed = 120, colNorm = 0) {
    const nowMs = performance.now();
    if (nowMs - (this._lastBumpAt || 0) < 65) return;
    this._lastBumpAt = nowMs;
    const intensity = Math.min(1, Math.max(0.15, (speed - 60) / 280));
    const base = 135 + Math.random() * 45;
    this._tone(base, 0, 0.055, 'sine', 0.09 * intensity, base * 0.55, colNorm);
  }

  // Accelerating heartbeat pulse when an orb is above the danger line
  playDangerTick(pct = 0.5) {
    const nowMs = performance.now();
    const interval = Math.max(150, 560 - pct * 390);
    if (nowMs - (this._lastDangerAt || 0) < interval) return;
    this._lastDangerAt = nowMs;
    const f = 140 + pct * 95;
    this._tone(f, 0, 0.07, 'sine', 0.11 + pct * 0.08, f * 0.65);
    this._tone(f * 1.5, 0.06, 0.055, 'triangle', 0.05 + pct * 0.04, f * 1.1);
  }

  playEvolutionFanfare(tier = 8) {
    const chord = tier >= 10
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((f, i) => {
      this._tone(f, i * 0.052, 0.42, 'triangle', 0.14);
      this._tone(f * 2, i * 0.052 + 0.01, 0.22, 'sine', 0.05);
    });
    this.vibrate([25, 20, 25, 20, 60]);
  }

  playTrophyFanfare() {
    const notes = [659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this._tone(f, i * 0.06, 0.34, 'sine', 0.13);
      this._tone(f * 1.5, i * 0.06 + 0.015, 0.18, 'triangle', 0.05);
    });
    this.vibrate([18, 16, 42]);
  }
}
