'use strict';
/* Embervale sound: a gentle synthesized folk loop (plucked melody over a
   soft pad) plus small effects. Everything is generated with WebAudio —
   no audio files, no network. Starts on the first user gesture. */
EV.Audio = (function makeAudio() {
  let ctx = null, master = null, muted = false, timer = null, step = 0;
  /* A slow C-major pentatonic wander, one note per beat over two chords. */
  const MELODY = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0,
    523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25];
  const CHORDS = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
  function tone(freq, when, dur, type, gain, slideTo) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g); g.connect(master);
    osc.start(when); osc.stop(when + dur + 0.05);
  }
  function scheduleBar() {
    if (!ctx || muted) return;
    const t = ctx.currentTime + 0.06, beat = 0.52;
    const chord = CHORDS[Math.floor(step / 4) % CHORDS.length];
    if (step % 4 === 0) for (const f of chord) tone(f, t, beat * 4.2, 'sine', 0.035);
    tone(MELODY[step % MELODY.length], t, beat * 1.7, 'triangle', 0.075);
    if (step % 2 === 0) tone(chord[0] / 2, t, beat * 1.8, 'sine', 0.06);
    step++;
  }
  return {
    get muted() { return muted; },
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(ctx.destination);
      timer = setInterval(scheduleBar, 520);
      scheduleBar();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    blip() { if (ctx && !muted) tone(880, ctx.currentTime, 0.12, 'sine', 0.08, 1320); },
    coin() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      tone(1318.5, t, 0.1, 'square', 0.035); tone(1760, t + 0.07, 0.16, 'square', 0.035);
    },
    pickup() { if (ctx && !muted) tone(659.25, ctx.currentTime, 0.22, 'triangle', 0.09, 987.77); },
    talk() { if (ctx && !muted) tone(440, ctx.currentTime, 0.09, 'sine', 0.05, 554.37); },
    fanfare() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.14, 0.5, 'triangle', 0.1));
    },
    bell() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      tone(784, t, 2.4, 'sine', 0.14); tone(1174.7, t, 1.6, 'sine', 0.05);
      tone(784, t + 0.7, 2.4, 'sine', 0.12);
    },
    splash() { if (ctx && !muted) tone(300, ctx.currentTime, 0.25, 'sine', 0.05, 140); },
  };
})();
