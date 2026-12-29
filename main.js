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
   ROTATING QUOTES
   ========================================================= */
(function rotatingQuotes() {
  const quotes = [
    { text: "Torture the data and it will confess to anything.", author: "— Ronald Coase" },
    { text: "In God we trust. All others must bring data.", author: "— W. Edwards Deming" },
    { text: "The goal is to turn data into information, and information into insight.", author: "— Carly Fiorina" },
    { text: "Without data, you're just another person with an opinion.", author: "— W. Edwards Deming" },
    { text: "AI is not magic. It is mathematics, data, and engineering.", author: "— Anonymous" },
    { text: "The best model is the simplest one that explains the data.", author: "— George Box" },
    { text: "All models are wrong, but some are useful.", author: "— George Box" },
    { text: "Data is the new oil. AI is the new electricity.", author: "— Andrew Ng" },
    { text: "Machine learning is the last invention that humanity will ever need to make.", author: "— Nick Bostrom" },
  ];

  const textEl   = document.getElementById('quoteText');
  const authorEl = document.getElementById('quoteAuthor');
  const figure   = textEl && textEl.closest('.hero__quote');
  if (!textEl || !authorEl || !figure) return;

  let idx = 0;

  function showQuote(i) {
    figure.classList.add('fade-out');
    setTimeout(() => {
      textEl.textContent   = quotes[i].text;
      authorEl.textContent = quotes[i].author;
      figure.classList.remove('fade-out');
    }, 500);
  }

  // show first immediately
  showQuote(0);

  setInterval(() => {
    idx = (idx + 1) % quotes.length;
    showQuote(idx);
  }, 5000);
})();

/* =========================================================
   THEME TOGGLE (light / dark)
   ========================================================= */
(function themeToggle() {
  const root = document.documentElement;
  const btn  = document.getElementById('themeToggle');

  // Every visit starts dark; a switch to light lasts until the tab is closed
  const saved = sessionStorage.getItem('theme');
  if (saved) root.setAttribute('data-theme', saved);

  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    sessionStorage.setItem('theme', next);
  });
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
   REVEAL ON SCROLL
   ========================================================= */
(function reveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('visible')); return;
  }
  const obs = new IntersectionObserver(
    entries => entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        entry.target.style.transitionDelay = `${i * 70}ms`;
        entry.target.classList.add('visible');
        obs.unobserve(entry.target);
      }
    }),
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );
  items.forEach(el => obs.observe(el));
})();

/* =========================================================
   MCP SVG CONNECTOR LINES
   ========================================================= */
(function mcpLines() {
  const svg    = document.getElementById('mcpSvg');
  const canvas = document.getElementById('mcpCanvas');
  if (!svg || !canvas) return;

  const ns = 'http://www.w3.org/2000/svg';
  const CX = 180, CY = 180; // centre of 360x360 viewBox

  // Matches --nx / --ny percentages in HTML
  const nodePositions = [
    { nx: 85, ny: 44 },  // Deep Learning
    { nx: 58, ny: 86 },  // Generative AI
    { nx: 10, ny: 72 },  // Computer Vision
    { nx: 6,  ny: 32 },  // NLP
    { nx: 48, ny: 5  },  // MLOps
  ];

  const nodeColors = [
    'rgba(34,211,238,0.8)',   // Deep Learning — teal
    'rgba(244,114,182,0.8)',  // Generative AI — pink
    'rgba(52,211,153,0.8)',   // Computer Vision — green
    'rgba(167,139,250,0.8)',  // NLP — purple
    'rgba(251,191,36,0.8)',   // MLOps — amber
  ];

  // Draw a dashed gradient line from centre to each node
  nodePositions.forEach((pos, i) => {
    const x = pos.nx / 100 * 360;
    const y = pos.ny / 100 * 360;

    const gradId = `lineGrad${i}`;
    const defs   = svg.querySelector('defs') || (() => {
      const d = document.createElementNS(ns, 'defs');
      svg.prepend(d); return d;
    })();

    const grad = document.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', gradId);
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1', CX); grad.setAttribute('y1', CY);
    grad.setAttribute('x2', x);  grad.setAttribute('y2', y);

    const s1 = document.createElementNS(ns, 'stop');
    s1.setAttribute('offset', '0%');   s1.setAttribute('stop-color', 'rgba(108,99,255,0.9)');
    const s2 = document.createElementNS(ns, 'stop');
    s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', nodeColors[i]);
    grad.append(s1, s2);
    defs.appendChild(grad);

    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', CX); line.setAttribute('y1', CY);
    line.setAttribute('x2', x);  line.setAttribute('y2', y);
    line.setAttribute('stroke', `url(#${gradId})`);
    line.setAttribute('stroke-width', '1');
    line.setAttribute('stroke-dasharray', '5 4');

    // Animated dash offset for "data flowing" effect
    const anim = document.createElementNS(ns, 'animate');
    anim.setAttribute('attributeName', 'stroke-dashoffset');
    anim.setAttribute('from', '0');
    anim.setAttribute('to', '-90');
    anim.setAttribute('dur', `${2 + i * 0.4}s`);
    anim.setAttribute('repeatCount', 'indefinite');
    line.appendChild(anim);

    svg.appendChild(line);
  });
})();

/* =========================================================
   NEURAL NETWORK BACKGROUND (Canvas 2D)
   Animated particle nodes + weighted edges — AI theme
   ========================================================= */
(function neuralBackground() {
  const canvas = document.getElementById('neuralCanvas');
  // Fallback only: scene3d.js replaces this when WebGL is available
  if (!canvas || document.documentElement.classList.contains('has-3d')) return;
  const ctx = canvas.getContext('2d');

  let W, H, nodes, animId;
  const NODE_COUNT    = 60;
  const CONNECT_DIST  = 160;
  const SPEED         = 0.35;

  function resize() {
    W = canvas.width  = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }

  function randomNode() {
    return {
      x:  Math.random() * W,
      y:  Math.random() * H,
      vx: (Math.random() - 0.5) * SPEED,
      vy: (Math.random() - 0.5) * SPEED,
      r:  Math.random() * 2 + 1,
      pulse: Math.random() * Math.PI * 2,
    };
  }

  function init() {
    resize();
    nodes = Array.from({ length: NODE_COUNT }, randomNode);
  }

  function getColors() {
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    return {
      node:   dark ? 'rgba(108,99,255,0.8)'  : 'rgba(91,82,240,0.6)',
      edge:   dark ? 'rgba(108,99,255,'       : 'rgba(91,82,240,',
      pulse:  dark ? 'rgba(34,211,238,0.9)'   : 'rgba(8,145,178,0.7)',
    };
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const c = getColors();

    // update positions
    nodes.forEach(n => {
      n.x += n.vx; n.y += n.vy; n.pulse += 0.025;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    });

    // draw edges
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < CONNECT_DIST) {
          const alpha = (1 - dist / CONNECT_DIST) * 0.35;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = c.edge + alpha + ')';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    // draw nodes
    nodes.forEach(n => {
      const pulsed = n.r + Math.sin(n.pulse) * 0.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, pulsed, 0, Math.PI * 2);
      ctx.fillStyle = Math.sin(n.pulse) > 0.7 ? c.pulse : c.node;
      ctx.fill();
    });

    animId = requestAnimationFrame(draw);
  }

  function start() {
    cancelAnimationFrame(animId);
    init();
    draw();
  }

  window.addEventListener('resize', () => {
    resize();
    nodes = Array.from({ length: NODE_COUNT }, randomNode);
  });

  // re-render on theme change (colour shift)
  new MutationObserver(() => {}).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-theme']
  });

  start();
})();

/* =========================================================
   3D CARD TILT — follows the mouse, with real perspective
   ========================================================= */
(function cardTilt() {
  if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;

  // Larger surfaces get a smaller angle
  const targets = { '.timeline__card': 4, '.contact__link--email': 10 };

  Object.entries(targets).forEach(([selector, max]) => {
    document.querySelectorAll(selector).forEach(card => {
      card.addEventListener('mousemove', e => {
        const rect = card.getBoundingClientRect();
        const dx = (e.clientX - rect.left - rect.width  / 2) / (rect.width  / 2);
        const dy = (e.clientY - rect.top  - rect.height / 2) / (rect.height / 2);
        card.style.transform =
          `perspective(1100px) translateY(-4px) rotateX(${-dy * max}deg) rotateY(${dx * max}deg)`;
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
  });
})();

/* =========================================================
   AUTO TOUR — steps through a widget while it is on screen,
   until the returned stop() is called by the visitor
   ========================================================= */
function autoTour(el, next, ms) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let onScreen = false;
  const obs = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }, { threshold: 0.3 });
  obs.observe(el);
  const timer = setInterval(() => { if (onScreen) next(); }, ms);
  return () => { clearInterval(timer); obs.disconnect(); };
}

/* =========================================================
   STACK — 3D tower linked to the list of skills
   ========================================================= */
(function stackTower() {
  const wrap = document.getElementById('stack3d');
  if (!wrap) return;
  const body  = wrap.querySelector('.tower__body');
  const parts = Array.from(wrap.querySelectorAll('[data-layer]'));
  const count = wrap.querySelectorAll('.layer').length;
  const calm  = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 1;

  function select(layer) {
    current = layer;
    parts.forEach(p => {
      const on = Number(p.dataset.layer) === layer;
      p.classList.toggle('active', on);
      const btn = p.querySelector('.layer__btn');
      if (btn) btn.setAttribute('aria-pressed', String(on));
    });
  }

  parts.forEach(p => {
    const pick = () => { stop(); select(Number(p.dataset.layer)); };
    p.addEventListener('click', pick);
    p.addEventListener('focusin', pick);
    p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(); });
  });

  const stop = autoTour(wrap, () => select((current + 1) % count), 2600);

  // The tower turns slightly with the mouse
  if (!calm) wrap.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const rect = wrap.getBoundingClientRect();
    body.style.setProperty('--turn', `${((e.clientX - rect.left) / rect.width - 0.5) * -16}deg`);
  });

  select(current);
})();

/* =========================================================
   3D WINDOWS — code editor and app window turn with the mouse
   ========================================================= */
(function windows() {
  if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
  // area that listens, window that turns, degrees of turn
  [['hero', '.editor__window', -14], ['showcase', '.window', 18]].forEach(([id, selector, turn]) => {
    const area = document.getElementById(id);
    const win  = area && area.querySelector(selector);
    if (!win) return;
    area.addEventListener('pointermove', e => {
      const rect = area.getBoundingClientRect();
      win.style.setProperty('--ry', `${((e.clientX - rect.left) / rect.width) * turn}deg`);
      win.style.setProperty('--rx', `${((e.clientY - rect.top) / rect.height - 0.5) * -10}deg`);
    });
    area.addEventListener('pointerleave', () => {
      win.style.removeProperty('--ry');
      win.style.removeProperty('--rx');
    });
  });
})();

/* =========================================================
   PROJECT — pipeline walkthrough (3D card carousel)
   ========================================================= */
(function pipelineFlow() {
  const flow = document.getElementById('flow');
  if (!flow) return;
  const track = flow.querySelector('.flow__track');
  const cards = Array.from(flow.querySelectorAll('.flow__card'));
  const steps = Array.from(flow.querySelectorAll('.flow__step'));
  let current = 0;

  function show(index) {
    current = Math.max(0, Math.min(cards.length - 1, index));
    cards.forEach((card, i) => {
      const d = i - current, side = Math.sign(d), far = Math.abs(d);
      card.classList.toggle('active', !d);
      card.classList.toggle('after', d > 0);
      card.classList.toggle('far', far > 1);
      card.style.setProperty('--x', `${side * (far ? 250 + (far - 1) * 100 : 0)}px`);
      card.style.setProperty('--z', `${far ? -120 - far * 50 : 0}px`);
      card.style.setProperty('--r', `${side * -46}deg`);
      card.style.zIndex = 10 - far;
      steps[i].setAttribute('aria-pressed', String(!d));
    });
  }

  const stop = autoTour(track, () => show((current + 1) % cards.length), 3400);
  const pick = i => { stop(); show(i); };

  steps.forEach((step, i) => step.addEventListener('click', () => pick(i)));
  flow.addEventListener('keydown', e => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    pick(current + move);
    steps[current].focus();
  });

  // A drag or swipe moves one step; a plain click picks that card
  let startX = null;
  track.addEventListener('pointerdown', e => { startX = e.clientX; });
  track.addEventListener('pointercancel', () => { startX = null; });
  track.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) { pick(current - Math.sign(dx)); return; }
    const card = e.target.closest('.flow__card');
    if (card) pick(Number(card.dataset.step));
  });

  show(0);
})();

/* =========================================================
   ABOUT — each card isolates its half of the 3D shape
   ========================================================= */
(function aboutSides() {
  const sides = Array.from(document.querySelectorAll('.side'));

  function focus(name) {
    sides.forEach(s => {
      const on = s.dataset.focus === name;
      s.classList.toggle('active', on);
      s.querySelector('.side__btn').setAttribute('aria-pressed', String(on));
    });
    document.dispatchEvent(new CustomEvent('scene:focus', { detail: name }));   // heard by scene3d.js
  }

  sides.forEach(s => {
    s.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') focus(s.dataset.focus); });
    s.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') focus(null); });
    s.addEventListener('click', () => focus(s.dataset.focus));
    s.addEventListener('focusin', () => focus(s.dataset.focus));
    s.addEventListener('focusout', () => focus(null));
  });
})();
