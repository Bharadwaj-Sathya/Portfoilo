'use strict';

/* =========================================================
   SOUND — generated with Web Audio, no files. Nothing plays
   continuously: only the entrance, scrolling, reaching a
   section, and buttons make a sound.
   On by default. Browsers hold audio back until a click, tap
   or key press, so it starts on the first one (or at once,
   where the browser allows it). The header button mutes it,
   and that choice lasts until the tab is closed.
   ========================================================= */
(function sound() {
  const root = document.documentElement;
  const btn  = document.getElementById('soundToggle');
  const Ctx  = window.AudioContext || window.webkitAudioContext;
  if (!btn) return;
  if (!Ctx) { btn.hidden = true; return; }

  const VOLUME = 0.55;
  let ctx, master, echo, hiss, air, airTone;
  let on = sessionStorage.getItem('sound-muted') !== 'yes';
  let section = 0, owed = true, sleep, settle;    // owed: the arrival sound has not been heard yet

  /* ---------- instruments ---------- */
  function build() {
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);

    // A soft echo gives everything some space
    echo = ctx.createDelay(1);
    echo.delayTime.value = 0.31;
    const repeat = ctx.createGain(), damp = ctx.createBiquadFilter();
    repeat.gain.value = 0.38;
    damp.type = 'lowpass'; damp.frequency.value = 1800;
    echo.connect(damp).connect(repeat).connect(echo);
    repeat.connect(master);

    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Air that moves only while the page is scrolling
    const n = ctx.createBufferSource();
    airTone = ctx.createBiquadFilter(); air = ctx.createGain();
    n.buffer = hiss; n.loop = true;
    airTone.type = 'bandpass'; airTone.frequency.value = 400; airTone.Q.value = 0.9;
    air.gain.value = 0;
    n.connect(airTone).connect(air).connect(master);
    n.start();
  }

  const playing = () => on && master && ctx.state === 'running';

  function note(freq, level, length, { type = 'sine', at = 0, attack = 0.008, to } = {}) {
    if (!playing()) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g); g.connect(master); g.connect(echo);
    o.start(t); o.stop(t + length + 0.05);
  }

  // Air rushing past: filtered noise gliding between two pitches
  function whoosh(from, to, length, level, peak = 0.5) {
    if (!playing()) return;
    const t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = hiss; n.loop = true;
    f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + length * peak);
    g.gain.linearRampToValueAtTime(0, t + length);
    n.connect(f).connect(g); g.connect(master); g.connect(echo);
    n.start(t); n.stop(t + length + 0.05);
  }

  /* ---------- the sounds ---------- */
  // Neurons gathering into the brain
  function gather() {
    whoosh(250, 1400, 1.9, 0.16, 0.8);
    [220, 329.63, 440, 554.37, 659.25].forEach((f, i) => note(f, 0.09, 1.6, { at: i * 0.3 }));
  }

  // Landing page to home: a deep swell that opens into a bright chord
  function arrive() {
    owed = false;
    whoosh(180, 2600, 1.3, 0.34, 0.6);
    note(55, 0.32, 1.8, { attack: 0.25, to: 110 });
    [440, 554.37, 659.25, 880].forEach((f, i) => note(f, 0.1, 2.4, { at: 0.75 + i * 0.07, attack: 0.03 }));
  }

  const SECTIONS = [
    () => {                                              // home: warm chord settling down
      whoosh(1800, 300, 0.9, 0.12, 0.3);
      [659.25, 554.37, 440].forEach((f, i) => note(f, 0.1, 1.8, { at: i * 0.11 }));
    },
    () => {                                              // about: a mellow bell
      [[293.66, 0.16, 2.6], [587.33, 0.08, 1.9], [811, 0.035, 1.1], [1586, 0.018, 0.6]].forEach(([f, l, d]) => note(f, l, d));
    },
    () => {                                              // experience: rushing through the tunnel
      whoosh(300, 3200, 0.55, 0.3, 0.75);
      note(92.5, 0.28, 1.1, { attack: 0.12, to: 185 });
    },
    () => {                                              // projects: data sparkling across a network
      [1318.5, 987.77, 1480, 1108.7, 1975.5, 1661.2].forEach((f, i) => note(f, 0.05, 0.3, { at: i * 0.065 + Math.random() * 0.02, attack: 0.003 }));
    },
    () => {                                              // stack: five blocks landing on each other
      [146.83, 220, 293.66, 369.99, 440].forEach((f, i) => note(f, 0.2, 0.22, { type: 'triangle', at: i * 0.09, attack: 0.003 }));
    },
    () => {                                              // contact: a call going out, and its answer
      note(880, 0.14, 0.9, { to: 830 });
      note(1108.7, 0.1, 1.3, { at: 0.42 });
    },
  ];

  /* ---------- on / off ---------- */
  function show() {
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Sound on' : 'Sound off';
  }

  function fade(to, seconds) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + seconds);
  }

  function start() {
    if (!on || document.hidden) return;
    clearTimeout(sleep);
    ctx = ctx || new Ctx();
    ctx.resume().then(() => {              // waits here until the browser allows audio
      if (!on || document.hidden) return;
      GESTURES.forEach(t => window.removeEventListener(t, unlock));
      const first = !master;
      if (first) build();
      fade(VOLUME, first ? 0.1 : 0.6);
      show();
      if (!first) return;
      if (root.classList.contains('intro')) gather();
      else if (owed && section === 0) arrive();
    }).catch(() => {});
  }

  function stop() {
    if (!master) return;
    fade(0, 0.25);
    clearTimeout(sleep);
    sleep = setTimeout(() => ctx.suspend(), 350);
  }

  const GESTURES = ['pointerup', 'keydown', 'click'];
  const unlock = e => { if (!btn.contains(e.target)) start(); };   // the button decides for itself
  GESTURES.forEach(t => window.addEventListener(t, unlock));

  btn.addEventListener('click', () => {
    on = !on;
    sessionStorage.setItem('sound-muted', on ? 'no' : 'yes');
    show();
    if (on) start(); else stop();
  });

  document.addEventListener('visibilitychange', () => {
    if (on) document.hidden ? stop() : start();
  });

  show();
  start();

  /* ---------- what makes a sound ---------- */
  document.addEventListener('intro:done', () => {
    if (playing()) arrive();                 // otherwise it plays as soon as audio is allowed
  });

  // A jump across the page plays only where it lands, so wait while it is moving fast
  document.addEventListener('section:change', e => {
    clearInterval(settle);
    let y = window.scrollY;
    settle = setInterval(() => {
      const moved = Math.abs(window.scrollY - y);
      y = window.scrollY;
      if (moved > window.innerHeight * 0.3) return;
      clearInterval(settle);
      if (e.detail === section) return;
      section = e.detail;
      if (playing()) SECTIONS[section]();
    }, 150);
  });

  // Louder and brighter the faster the page moves, silent once it stops
  let lastY = window.scrollY, lastT = 0;
  window.addEventListener('scroll', () => {
    const now = performance.now(), y = window.scrollY;
    const speed = Math.min(1, Math.abs(y - lastY) / Math.max(8, now - lastT) / 4);   // 1 = 4px per ms
    lastY = y; lastT = now;
    if (!playing()) return;
    const t = ctx.currentTime;
    air.gain.cancelScheduledValues(t);
    air.gain.setTargetAtTime(0.05 + speed * 0.2, t, 0.06);
    air.gain.setTargetAtTime(0, t + 0.12, 0.1);
    airTone.frequency.setTargetAtTime(350 + speed * 1100, t, 0.1);
  }, { passive: true });

  // Neurons fired by a click on the 3D world: higher up the screen, higher the note
  const FIRE = [220, 277.18, 329.63, 369.99, 440, 554.37, 659.25, 739.99, 880];
  document.addEventListener('scene:fire', e => {
    const f = FIRE[Math.max(0, Math.min(FIRE.length - 1, Math.floor(e.detail * FIRE.length)))];
    whoosh(500, 2400, 0.45, 0.08, 0.2);
    note(f, 0.16, 1.1);
    note(f * 1.5, 0.06, 1.3, { at: 0.09 });
  });

  const TARGETS = 'a, button, [role="button"]';
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest(TARGETS);
    if (el && !el.contains(e.relatedTarget)) note(1318.5, 0.018, 0.07);
  });
  document.addEventListener('click', e => {
    const el = e.target.closest(TARGETS);
    if (el && el !== btn) note(329.63, 0.13, 0.28, { type: 'triangle' });
  });
})();
