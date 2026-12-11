// Modul efek suara sintetis menggunakan Web Audio API (tanpa file audio & tanpa internet)
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});
  let audioCtx = null;

  function getContext() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function unlock() {
    getContext();
  }

  function isSoundEnabled() {
    try {
      const state = SUD.Storage.load();
      return !(state.settings && state.settings.soundEnabled === false);
    } catch (err) {
      return true;
    }
  }

  function playToneSequence(notes) {
    if (!isSoundEnabled()) return;
    const ctx = getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type || 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.vol || 0.12, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  }

  function playMissionComplete() {
    playToneSequence([
      { freq: 523.25, start: 0, dur: 0.1, type: 'triangle', vol: 0.13 },
      { freq: 659.25, start: 0.08, dur: 0.14, type: 'triangle', vol: 0.13 }
    ]);
  }

  function playRewardRedeem() {
    playToneSequence([
      { freq: 587.33, start: 0, dur: 0.09, type: 'sine', vol: 0.12 },
      { freq: 783.99, start: 0.08, dur: 0.15, type: 'sine', vol: 0.12 }
    ]);
  }

  function playLevelUp() {
    playToneSequence([
      { freq: 523.25, start: 0, dur: 0.1, type: 'triangle', vol: 0.14 },
      { freq: 659.25, start: 0.09, dur: 0.1, type: 'triangle', vol: 0.14 },
      { freq: 783.99, start: 0.18, dur: 0.12, type: 'triangle', vol: 0.14 },
      { freq: 1046.5, start: 0.28, dur: 0.24, type: 'triangle', vol: 0.15 }
    ]);
  }

  function playMilestoneOrTarget() {
    playToneSequence([
      { freq: 659.25, start: 0, dur: 0.1, type: 'triangle', vol: 0.13 },
      { freq: 783.99, start: 0.09, dur: 0.1, type: 'triangle', vol: 0.13 },
      { freq: 987.77, start: 0.18, dur: 0.2, type: 'triangle', vol: 0.14 }
    ]);
  }

  function playError() {
    playToneSequence([
      { freq: 240, start: 0, dur: 0.1, type: 'sawtooth', vol: 0.08 },
      { freq: 185, start: 0.09, dur: 0.14, type: 'sawtooth', vol: 0.08 }
    ]);
  }

  SUD.Sound = {
    unlock,
    playMissionComplete,
    playRewardRedeem,
    playLevelUp,
    playMilestoneOrTarget,
    playError
  };
})(window);
