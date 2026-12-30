'use strict';

/* =========================================================
   YEAR
   ========================================================= */
document.getElementById('year').textContent = new Date().getFullYear();

/* =========================================================
   INTRO — hands over to the page by itself. Scrolling skips it;
   a click or key does not, as that is what lets sound join in.
   ========================================================= */
(function intro() {
  const root = document.documentElement;
  if (!root.classList.contains('intro')) return;
  const skips = ['wheel', 'touchmove'];

  // A reload may still restore the old position, and the intro lives at the top
  const stayOnTop = () => { if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' }); };
  stayOnTop();
  window.addEventListener('scroll', stayOnTop);

  function finish() {
    clearTimeout(timer);
    skips.forEach(t => window.removeEventListener(t, finish));
    window.removeEventListener('scroll', stayOnTop);
    root.classList.replace('intro', 'intro-done');
    document.dispatchEvent(new CustomEvent('intro:done'));   // heard by sound.js
  }
  const timer = setTimeout(finish, 2900);
  skips.forEach(t => window.addEventListener(t, finish, { passive: true }));
})();

/* =========================================================
   TYPEWRITER
   ========================================================= */
(function typewriter() {
  const el = document.getElementById('typewriter');
  const phrases = [
    'AI agents',
    'MCP architectures',
    'forecasting apps',
    'data pipelines',
  ];
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // keeps the first phrase
  let phraseIdx = 0, charIdx = phrases[0].length, deleting = true;
  const SPEED_TYPE = 52, SPEED_DEL = 26, PAUSE_END = 2400, PAUSE_START = 500;

  function tick() {
    const phrase = phrases[phraseIdx];
    if (!deleting) {
      charIdx++;
      el.textContent = phrase.slice(0, charIdx);
      if (charIdx === phrase.length) { deleting = true; setTimeout(tick, PAUSE_END); return; }
      setTimeout(tick, SPEED_TYPE);
    } else {
      charIdx--;
      el.textContent = phrase.slice(0, charIdx);
      if (charIdx === 0) {
        deleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        setTimeout(tick, PAUSE_START); return;
      }
      setTimeout(tick, SPEED_DEL);
    }
  }
  setTimeout(tick, PAUSE_END);
})();

/* =========================================================
   JOURNEY — each section is a stop. It stays pinned while you
   scroll through it, then one more screen of scrolling travels
   to the next. scene3d.js asks here where the reader is, and
   turns it on by adding html.journey.
   ========================================================= */
window.journey = (function journey() {
  const root  = document.documentElement;
  const names = { hero: 'Brain', about: 'Neuron', experience: 'Hidden layers', projects: 'Transformer', stack: 'Embedding space', contact: 'Synapse' };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const stops = Array.from(document.querySelectorAll('.stop')).map(el => ({
    el, id: el.id, pin: el.querySelector('.pin'),
    panels: Array.from(el.querySelectorAll('.panel')).map(p => ({
      el: p, body: p.querySelector('.panel__body'), from: +p.dataset.from, to: +p.dataset.to, extra: 0,
    })),
  }));
  const steps  = Array.from(document.querySelectorAll('#steps .step'));
  const groups = Array.from(document.querySelectorAll('#groups .group'));
  const dive   = document.querySelector('.dive');
  const hud    = { num: document.getElementById('hudNum'), name: document.getElementById('hudName'), depth: document.getElementById('hudDepth') };
  const hush   = { x: 0, y: 0, w: 0, h: 0, on: 0 };
  let vh = window.innerHeight, max = 1;
  const on = () => root.classList.contains('journey');

  function layout() {
    vh = window.innerHeight;
    max = Math.max(1, root.scrollHeight - vh);
    stops.forEach(s => {
      s.top = s.el.offsetTop;
      s.hold = Math.max(1, s.el.offsetHeight - s.pin.offsetHeight);
      s.panels.forEach(p => { const tallest = p.body.contains(steps[0]) ? Math.max(...steps.map((_, i) => { mark(steps, i); return p.body.offsetHeight; })) : p.body.offsetHeight;
        p.extra = Math.max(0, tallest + 16 - p.el.clientHeight); p.el.classList.toggle('long', p.extra > 16); });
    });
    update();
  }

  function at(scroll) {
    let i = 0;
    stops.forEach((s, k) => { if (scroll >= s.top - 0.5) i = k; });
    const s = stops[i], next = stops[i + 1];
    return {
      id: s.id, index: i, next: next && next.id,
      p: clamp((scroll - s.top) / s.hold),
      travel: next ? clamp((scroll - s.top - s.hold) / Math.max(1, next.top - s.top - s.hold)) : 0,
      whole: clamp(scroll / max),
    };
  }

  function mark(list, active) {
    list.forEach((el, i) => {
      el.classList.toggle('on', i === active);
      const b = el.querySelector('button');
      if (i === active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  function update() {
    if (!on()) {
      stops.forEach(s => { s.pin.style.transform = ''; s.panels.forEach(p => { p.el.style.opacity = ''; p.el.classList.remove('off'); p.body.style.transform = ''; }); });
      return;
    }
    const y = window.scrollY, where = at(y);
    hush.on = 0;
    stops.forEach(s => {
      const end = s.top + s.hold;
      if (y < s.top - vh || y > end + vh) return;
      const away = y < s.top ? y - s.top : Math.max(0, y - end);
      s.pin.style.transform = away ? `translateY(${(away * 0.8).toFixed(1)}px)` : '';    // drifts, rather than scrolling away
      s.panels.forEach(p => {
        const a = s.top + p.from * s.hold, b = s.top + p.to * s.hold;
        // Fades never overlap: one text is gone before the next appears
        const enter = p.from === 0 ? clamp((y - (a - vh * 0.42)) / (vh * 0.36)) : clamp((y - a) / (vh * 0.2));
        const leave = p.to === 1 ? (s === stops[stops.length - 1] ? 1 : clamp((b + vh * 0.42 - y) / (vh * 0.36))) : clamp((b - y) / (vh * 0.2));
        const o = Math.min(enter, leave);
        p.el.style.opacity = o.toFixed(3);
        p.el.classList.toggle('off', o < 0.05);
        if (p.extra) {                                    // text taller than the screen moves with the scroll
          const t = clamp(((y - a) / Math.max(1, b - a) - 0.12) / 0.68);
          p.body.style.transform = `translateY(${(-p.extra * t).toFixed(1)}px)`;
        } else p.body.style.transform = '';
        if (o > hush.on) {
          const r = p.el.getBoundingClientRect(), t = p.body.getBoundingClientRect();    // the text you can see
          const top = Math.max(r.top, t.top), bottom = Math.min(r.bottom, t.bottom);
          Object.assign(hush, { x: r.left + r.width / 2, y: (top + bottom) / 2, w: r.width / 2, h: Math.max(0, bottom - top) / 2, on: o });
        }
      });
    });
    if (dive) dive.style.opacity = clamp(1 - y / (vh * 0.25));
    if (where.id === 'projects') mark(steps, Math.min(7, Math.floor(clamp((where.p - 0.2) / 0.8) * 8)));
    if (where.id === 'stack') mark(groups, Math.min(4, Math.floor(where.p * 5)));
    const shown = where.travel > 0.5 ? where.index + 1 : where.index;
    hud.num.textContent = shown;
    hud.name.textContent = names[stops[shown].id];
    hud.depth.textContent = Math.round(where.whole * 100) + '%';
  }

  // Jump to a part of a stop
  const go = (id, p) => {
    const s = stops.find(x => x.id === id);
    if (on()) window.scrollTo({ top: s.top + p * s.hold, behavior: 'smooth' });
  };
  steps.forEach((el, i) => el.querySelector('button').addEventListener('click', () => go('projects', 0.2 + (i + 0.5) / 8 * 0.8)));
  groups.forEach((el, i) => el.querySelector('button').addEventListener('click', () => go('stack', (i + 0.5) / 5)));
  // Tabbing to a link in a part that is not showing brings that part up
  document.addEventListener('focusin', e => {
    const p = on() && e.target.closest('.panel');
    if (!p || !p.classList.contains('off')) return;
    const s = stops.find(x => x.el.contains(p)), q = s.panels.find(x => x.el === p);
    window.scrollTo({ top: s.top + (q.from === 0 ? 0 : (q.from + 0.06)) * s.hold, behavior: 'instant' });
  });

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  window.addEventListener('load', layout);
  return { layout, at, go, on, quiet: () => hush };
})();

/* =========================================================
   SKILLS — each one lights up in the 3D world and says where
   it was used, read from the jobs and the project on this page
   ========================================================= */
(function skills() {
  const trip = window.journey;
  const say  = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }));   // heard by scene3d.js
  const project = document.getElementById('projects');
  const places = Array.from(document.querySelectorAll('#experience .panel')).map(el => ({
    name: el.querySelector('.role span').textContent, text: el.textContent,
    open: () => trip.on() ? trip.go('experience', +el.dataset.from + 0.05) : el.scrollIntoView({ behavior: 'smooth' }),
  }));
  places.push({
    name: document.getElementById('project-name').textContent,
    text: project.textContent + document.getElementById('project').textContent,
    open: () => project.scrollIntoView({ behavior: 'smooth' }),
  });

  const all = [], used = document.createElement('p');
  let picked = null;
  used.className = 'used';
  used.setAttribute('role', 'status');

  function pick(skill) {
    if (picked) { picked.btn.classList.remove('on'); picked.btn.setAttribute('aria-pressed', 'false'); }
    picked = skill === picked ? null : skill;
    used.remove();
    if (picked) {
      const word = new RegExp(`(?<!\\w)${picked.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'i');
      const found = places.filter(p => word.test(p.text));
      picked.btn.classList.add('on');
      picked.btn.setAttribute('aria-pressed', 'true');
      used.textContent = found.length ? `${picked.name} at work: ` : `${picked.name} is part of my toolkit.`;
      found.forEach(p => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'used__btn'; b.textContent = `${p.name} →`;
        b.addEventListener('click', p.open);
        used.append(b);
      });
      picked.group.append(used);
    }
    trip.layout();
    if (picked) trip.go('stack', (picked.g + 0.5) / 5);
    say('skill:pick', picked && picked.name);
  }

  document.querySelectorAll('#groups .group').forEach((group, g) => group.querySelectorAll('li').forEach(li => {
    const btn = document.createElement('button'), name = li.textContent.trim(), skill = { name, btn, group, g };
    btn.type = 'button'; btn.className = 'skill'; btn.textContent = name;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => pick(skill));
    btn.addEventListener('pointerenter', () => say('skill:hover', name));
    btn.addEventListener('pointerleave', () => say('skill:hover', null));
    li.replaceChildren(btn);
    all.push(skill);
  }));

  // A label clicked in the 3D world
  document.addEventListener('skill:open', e => {
    const skill = all.find(s => s.name === e.detail);
    if (skill && skill !== picked) pick(skill); else if (skill) trip.go('stack', (skill.g + 0.5) / 5);
  });
})();

/* =========================================================
   ASK — sends an example question through the eight steps.
   Scrolling, a tap or a key takes back control.
   ========================================================= */
(function ask() {
  const trip = window.journey, STEPS = 8, PACE = 1500;
  const buttons = Array.from(document.querySelectorAll('.ask__btn'));
  const last = document.querySelector('#steps [data-step="7"] .step__more');
  const answer = document.createElement('div');
  const quote = document.createElement('p'), source = document.createElement('small');
  let timer = 0;
  answer.className = 'answer';
  answer.append(quote, source);

  function stop() {
    clearTimeout(timer);
    buttons.forEach(b => b.classList.remove('running'));
  }
  function run(btn) {
    stop();
    quote.textContent = btn.dataset.answer;
    source.textContent = `Example answer · Source: ${btn.dataset.source}`;
    last.prepend(answer);
    trip.layout();
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    btn.classList.add('running');
    document.dispatchEvent(new CustomEvent('question:ask', { detail: btn.dataset.words.split('|') }));   // heard by scene3d.js
    let i = 0;
    (function next() {
      trip.go('projects', 0.2 + (i + 0.5) / STEPS * 0.8);
      document.dispatchEvent(new CustomEvent('question:step', { detail: i }));
      if (++i < STEPS) timer = setTimeout(next, PACE); else stop();
    })();
  }
  buttons.forEach(b => {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => run(b));
  });
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => window.addEventListener(t, stop, { passive: true }));
})();

/* =========================================================
   NAV — scroll + active section
   ========================================================= */
(function navBehavior() {
  const nav      = document.getElementById('nav');
  const sections = Array.from(document.querySelectorAll('section[id]'));
  const links    = Array.from(document.querySelectorAll('.nav__link'));
  const glider   = nav.querySelector('.nav__glider');

  let here = null;

  function updateNav() {
    nav.classList.toggle('scrolled', window.scrollY > 20);

    // Find the last section whose top is at or above the viewport midpoint.
    // This correctly handles short final sections (like contact) that never
    // fully fill the viewport.
    const trigger = window.scrollY + window.innerHeight * 0.35;
    let current = sections[0];
    sections.forEach(sec => {
      if (sec.offsetTop <= trigger) current = sec;
    });

    if (here && here !== current) {
      document.dispatchEvent(new CustomEvent('section:change', { detail: sections.indexOf(current) }));   // heard by sound.js
    }
    here = current;

    let active = null;
    links.forEach(link => {
      const on = link.getAttribute('href') === `#${current.id}`;
      link.classList.toggle('active', on);
      if (on) { active = link; link.setAttribute('aria-current', 'true'); }
      else link.removeAttribute('aria-current');
    });

    glider.classList.toggle('on', Boolean(active));
    if (active) {
      glider.style.setProperty('--x', `${active.parentElement.offsetLeft}px`);
      glider.style.setProperty('--w', `${active.parentElement.offsetWidth}px`);
    }

    const max = document.documentElement.scrollHeight - window.innerHeight;
    nav.style.setProperty('--progress', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
  }

  window.addEventListener('scroll', updateNav, { passive: true });
  window.addEventListener('resize', updateNav);
  if (document.fonts) document.fonts.ready.then(updateNav);
  updateNav();
})();

/* =========================================================
   MOBILE MENU
   ========================================================= */
(function mobileMenu() {
  const btn   = document.getElementById('hamburger');
  const menu  = document.getElementById('mobile-menu');
  const links = menu.querySelectorAll('.nav__mobile-link');

  function toggle(open) {
    btn.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    open ? menu.removeAttribute('hidden') : menu.setAttribute('hidden', '');
  }
  btn.addEventListener('click', () => toggle(btn.getAttribute('aria-expanded') !== 'true'));
  links.forEach(l => l.addEventListener('click', () => toggle(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
})();

/* =========================================================
   SMOOTH SCROLL
   ========================================================= */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href'));
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
});

/* =========================================================
   PROJECT DETAILS
   ========================================================= */
(function projectDialog() {
  const dialog = document.getElementById('project');
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => dialog.showModal()));
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('.project__close')) dialog.close();   // the backdrop counts as the dialog
  });
})();
