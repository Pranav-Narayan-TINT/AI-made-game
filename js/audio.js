/**
 * Microverse — Procedural Web Audio API synthesizer for sci-fi pixel SFX.
 * Zero external audio files required; unlocks cleanly on first user gesture.
 */
(function () {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.24;
        this.masterGain.connect(this.ctx.destination);
      } catch (_err) {
        this.ctx = null;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.02);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      if (!this.muted) this.playUiClick();
      return this.muted;
    }

    _tone(type, startFreq, endFreq, duration, volume = 0.28, delay = 0) {
      if (this.muted || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playUiClick() {
      this._tone("square", 620, 880, 0.055, 0.14);
    }

    playPickup() {
      this._tone("triangle", 520, 780, 0.09, 0.28, 0);
      this._tone("square", 780, 1170, 0.11, 0.16, 0.05);
    }

    playDash() {
      this._tone("sawtooth", 340, 110, 0.14, 0.16, 0);
      this._tone("triangle", 680, 220, 0.12, 0.12, 0.02);
    }

    playEmp() {
      this._tone("sawtooth", 960, 140, 0.28, 0.26, 0);
      this._tone("sine", 480, 90, 0.36, 0.3, 0.03);
      this._tone("square", 1400, 320, 0.12, 0.1, 0.04);
    }

    playSwitch(pitchMul = 1) {
      this._tone("square", 440 * pitchMul, 660 * pitchMul, 0.09, 0.18, 0);
      this._tone("triangle", 660 * pitchMul, 880 * pitchMul, 0.12, 0.2, 0.06);
    }

    playError() {
      this._tone("sawtooth", 210, 140, 0.14, 0.22, 0);
      this._tone("sawtooth", 170, 110, 0.16, 0.2, 0.12);
    }

    playPlateLock() {
      this._tone("triangle", 392, 587, 0.11, 0.24, 0);
      this._tone("square", 587, 784, 0.12, 0.12, 0.06);
    }

    playCratePush() {
      this._tone("triangle", 110, 82, 0.06, 0.16, 0);
    }

    playDoorOpen() {
      this._tone("sawtooth", 160, 290, 0.26, 0.15, 0);
      this._tone("triangle", 320, 640, 0.28, 0.18, 0.1);
    }

    playOverride() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => {
        this._tone("square", n, n * 1.02, 0.16, 0.16, i * 0.075);
        this._tone("triangle", n * 0.5, n * 0.5, 0.2, 0.16, i * 0.075);
      });
    }

    playHeal() {
      this._tone("sine", 392, 523.25, 0.14, 0.22, 0);
      this._tone("sine", 523.25, 783.99, 0.22, 0.24, 0.09);
    }

    playHurt() {
      this._tone("sawtooth", 260, 68, 0.22, 0.34, 0);
      this._tone("square", 150, 54, 0.18, 0.22, 0.02);
    }

    playAlert() {
      this._tone("square", 720, 960, 0.06, 0.12, 0);
      this._tone("square", 960, 720, 0.06, 0.1, 0.065);
    }

    playGameOver() {
      const notes = [392, 349.23, 311.13, 220];
      notes.forEach((n, i) => {
        this._tone("sawtooth", n, n * 0.94, 0.24, 0.18, i * 0.16);
      });
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this._tone("square", n, n, 0.18, 0.14, i * 0.09);
        this._tone("triangle", n * 0.5, n * 0.5, 0.24, 0.18, i * 0.09);
      });
    }
  }

  window.MV.AudioEngine = AudioEngine;
})();
