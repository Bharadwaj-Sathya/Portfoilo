'use strict';

/* =========================================================
   3D SCENE — raw WebGL, no dependencies.
   Every section has its own shape, drawn only inside that
   section. As a section scrolls in, its particles assemble
   out of the previous section's shape:

     hero        brain among loose neurons (drag to rotate)
     experience  tunnel you travel through
     stack       stacked network layers
     projects    embedding clusters
     about       a model inside the system around it
     contact     rings around the call to action

   While html.intro is set, the brain forms large in the middle
   of the screen; it then glides to its place in the hero.

   If WebGL is unavailable the page keeps its original 2D hero.
   ========================================================= */
(function scene3d() {
  const root   = document.documentElement;
  const canvas = document.getElementById('scene3d');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: false });
  if (!gl) return;

  const small  = window.matchMedia('(max-width: 768px)');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const COUNT  = small.matches ? 6000 : 15000;
  const LINKED = 900;        // particles that also get connecting lines
  const CAM    = 4;          // camera distance; at z=0 the view is 2 units tall
  const TUNNEL_LEN = 12;

  /* ---------- helpers ---------- */
  const rnd   = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp  = (a, b, t) => a + (b - a) * t;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

  function onSphere() {
    const z = rnd(-1, 1), a = rnd(Math.PI * 2), r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), r * Math.sin(a), z];
  }

  function hash(x, y, z) {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const f = t => t * t * (3 - 2 * t);
    const u = f(x - X), v = f(y - Y), w = f(z - Z);
    const row = (j, k) => lerp(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
    return lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w);
  }

  /* ---------- shapes: each returns [x, y, z, tone 0..1] ---------- */
  function brain() {
    const part = Math.random();

    if (part < 0.04) {                                   // brain stem
      const a = rnd(Math.PI * 2), h = Math.random();
      const r = 0.1 - h * 0.03;
      return [Math.cos(a) * r, -0.42 - h * 0.42, -0.2 - h * 0.12 + Math.sin(a) * r, 0.1];
    }
    if (part < 0.16) {                                   // cerebellum, finely ridged
      let d;
      do { d = onSphere(); } while (Math.abs(Math.sin(d[1] * 17)) < 0.45);
      return [d[0] * 0.42, -0.42 + d[1] * 0.23, -0.6 + d[2] * 0.3, 0.55];
    }
    for (;;) {                                           // folded hemispheres
      const d = onSphere(), side = d[0] < 0 ? -1 : 1;
      let x = d[0] * 0.68 * (1 - 0.16 * d[2]);
      let y = d[1] * (d[1] > 0 ? 0.7 : 0.42);
      let z = d[2] * 0.98;
      if (part < 0.34) {                                 // temporal lobes
        x = side * 0.44 + d[0] * 0.2;
        y = -0.27 + d[1] * 0.2;
        z = 0.14 + d[2] * 0.46;
      }
      const fold = Math.abs(Math.sin(noise(x * 3 + 9, y * 3 + 5, z * 3 + 7) * 11));
      if (Math.random() > 0.02 + 0.98 * clamp((fold - 0.5) / 0.2, 0, 1)) continue;
      const s = 0.93 + 0.08 * fold;
      const gap = Math.exp(-Math.pow(x / 0.09, 2));      // central fissure
      return [x * s + side * 0.035, y * s - (d[1] > 0 ? 0.14 * gap : 0), z * s, clamp(fold * 0.45 + d[2] * 0.25, 0, 1)];
    }
  }

  // Loose neurons filling the space around the brain
  function neurons() {
    return [rnd(-4.2, 4.2), rnd(-2, 2), rnd(-4, 1.2), Math.random()];
  }

  function tunnel() {
    const rib = Math.random() < 0.6;
    const a = rib ? rnd(Math.PI * 2) : Math.floor(rnd(14)) / 14 * Math.PI * 2;
    const z = rib ? Math.floor(rnd(20)) / 20 * TUNNEL_LEN : rnd(TUNNEL_LEN);
    const r = 1.5 + gauss() * 0.05;
    return [Math.cos(a) * r * 1.35, Math.sin(a) * r, z, rib ? 0.15 : 0.6];
  }

  function layers() {
    const k = Math.floor(rnd(5));
    return [
      (Math.floor(rnd(45)) / 44 - 0.5) * 3.4,
      (k - 2) * 0.42,
      (Math.floor(rnd(28)) / 27 - 0.5) * 2,
      k / 4,
    ];
  }

  const centres = Array.from({ length: 11 }, (_, i) => {
    const a = i / 11 * Math.PI * 2 * 2.4, r = 0.55 + i / 11 * 1.25;
    return [Math.cos(a) * r, Math.sin(i * 2.1) * 0.62, Math.sin(a) * r, (i * 0.37) % 1, rnd(0.16, 0.32)];
  });
  function clusters() {
    if (Math.random() < 0.12) return [gauss() * 2.4, gauss() * 1.2, gauss() * 2, Math.random()];
    const c = centres[Math.floor(rnd(centres.length))];
    return [c[0] + gauss() * c[4], c[1] + gauss() * c[4], c[2] + gauss() * c[4], c[3]];
  }

  function system() {
    if (Math.random() < 0.42) {
      const d = onSphere();
      return [d[0] * 0.5, d[1] * 0.5, d[2] * 0.5, 0.95];
    }
    const g = [-0.9, 0, 0.9], p = [0, 0, 0], axis = Math.floor(rnd(3));
    do {
      p[0] = g[Math.floor(rnd(3))]; p[1] = g[Math.floor(rnd(3))]; p[2] = g[Math.floor(rnd(3))];
    } while (!p[(axis + 1) % 3] && !p[(axis + 2) % 3]);  // keep lines out of the model
    p[axis] = rnd(-0.9, 0.9);
    return [p[0], p[1], p[2], 0.35];
  }

  function rings() {
    const k = Math.floor(rnd(4)), a = rnd(Math.PI * 2);
    const r = 1.02 + k * 0.1 + gauss() * 0.02;
    const tilt = (k - 1.5) * 0.3;
    const x = Math.cos(a) * r * 1.65, y = Math.sin(a) * r;
    return [x, y * Math.cos(tilt), y * Math.sin(tilt) + x * tilt * 0.4, k / 3];
  }

  // link: max length of a connecting line · shell: fade the far side · spin: rad/s
  const SHAPES = [
    { id: 'hero',       make: brain,    link: 0.17, shell: 1, spin: 0.22, tilt: 0.16, alpha: 1 },
    { id: 'experience', make: tunnel,   link: 0,    shell: 0, spin: 0,    tilt: 0,    alpha: 0.7, flow: 1 },
    { id: 'stack',      make: layers,   link: 0.24, shell: 0, sway: 0.35, tilt: 0.42, alpha: 0.35, scale: 1.05 },
    { id: 'projects',   make: clusters, link: 0.2,  shell: 0, spin: 0.06, tilt: 0.3,  alpha: 0.5 },
    { id: 'about',      make: system,   link: 0.2,  shell: 0, spin: 0.14, tilt: 0.38, alpha: 0.8 },
    { id: 'contact',    make: rings,    link: 0,    shell: 0, sway: 0.3,  tilt: 0,    alpha: 0.8 },
  ];
  // The background of the hero, and what the brain assembles from
  const FIELD = { id: 'field', make: neurons, link: 0.6, shell: 0, sway: 0.1, tilt: 0, alpha: 1 };
  if (SHAPES.some(s => !document.getElementById(s.id))) return;

  /* ---------- shaders ---------- */
  const VERT = `
    attribute vec4 aA, aB;
    attribute float aSeed;
    uniform mat3 uRotA, uRotB;
    uniform vec3 uPosA, uPosB;      // x, y, scale
    uniform vec2 uShell, uFlow, uAlpha;
    uniform float uMorph, uTime, uAspect, uSize, uFlowZ;
    varying float vTone, vAlpha, vFire;

    vec3 place(vec4 p, mat3 rot, vec3 pos, float flow, float shell, out float fade) {
      vec3 q = p.xyz;
      q.z = mix(q.z, mod(q.z + uFlowZ, ${TUNNEL_LEN.toFixed(1)}) - 8.5, flow);
      vec3 r = rot * q;
      fade = mix(1.0, mix(0.07, 1.0, smoothstep(-0.25, 0.55, r.z / max(length(r), 0.001))), shell);
      fade *= mix(1.0, smoothstep(-8.5, -3.0, q.z), flow);
      return r * pos.z + vec3(pos.xy, 0.0);
    }

    void main() {
      float fa, fb;
      vec3 a = place(aA, uRotA, uPosA, uFlow.x, uShell.x, fa);
      vec3 b = place(aB, uRotB, uPosB, uFlow.y, uShell.y, fb);
      float t = clamp(uMorph * 1.5 - aSeed * 0.5, 0.0, 1.0);
      t = t * t * (3.0 - 2.0 * t);
      vec3 p = mix(a, b, t);
      float burst = sin(t * 3.14159);
      p += burst * 0.22 * vec3(sin(aSeed * 91.0 + p.y * 3.0), cos(aSeed * 57.0 + p.x * 3.0), sin(aSeed * 33.0));

      float w = ${CAM.toFixed(1)} - p.z;
      gl_Position = vec4(p.x * ${CAM.toFixed(1)} / uAspect, p.y * ${CAM.toFixed(1)}, 0.0, w);
      gl_PointSize = clamp(uSize * (0.65 + aSeed * 0.9) * ${CAM.toFixed(1)} / max(w, 0.2), 1.0, uSize * 5.0);

      // signal wave travelling through the network
      float d = aA.z * 0.8 + aA.y * 0.5 + aSeed * 0.12;
      vFire = exp(-pow((fract(uTime * 0.16) * 4.0 - 2.0 - d) * 6.0, 2.0)) * (1.0 - t) * uShell.x + exp(-pow((fract(uTime * 0.16) * 4.0 - 2.0 - (aB.z * 0.8 + aB.y * 0.5 + aSeed * 0.12)) * 6.0, 2.0)) * t * uShell.y;
      vTone = mix(aA.w, aB.w, t);
      vAlpha = mix(fa * uAlpha.x, fb * uAlpha.y, t);
    }`;

  const FRAG = `
    precision highp float;
    uniform vec3 uC1, uC2, uC3;
    uniform float uPoint, uOpacity, uFocus;   // uFocus: 1 = model only, -1 = system only
    uniform vec2 uBand;       // bottom and top of this section, in pixels
    uniform vec4 uQuiet[2];   // text to keep clear: centre x, y, half width, half height
    uniform float uDpr;
    varying float vTone, vAlpha, vFire;

    float clear(vec4 q) {
      if (q.z <= 0.0) return 1.0;
      float d = length(max(abs(gl_FragCoord.xy - q.xy) - q.zw, 0.0));
      return mix(0.04, 1.0, smoothstep(6.0 * uDpr, 70.0 * uDpr, d));
    }

    void main() {
      float a = vAlpha * uOpacity * clear(uQuiet[0]) * clear(uQuiet[1]);
      a *= smoothstep(0.0, 70.0 * uDpr, min(gl_FragCoord.y - uBand.x, uBand.y - gl_FragCoord.y));
      if (uPoint > 0.5) a *= smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5));
      float model = step(0.7, vTone);
      a *= 1.0 - 0.88 * (max(uFocus, 0.0) * (1.0 - model) + max(-uFocus, 0.0) * model);
      vec3 c = vTone < 0.5 ? mix(uC1, uC2, vTone * 2.0) : mix(uC2, uC3, vTone * 2.0 - 1.0);
      c = mix(c, uC2, vFire * 0.8);
      gl_FragColor = vec4(c, min(a * (1.0 + vFire * 1.5), 1.0));
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('3D scene disabled:', gl.getProgramInfoLog(prog));
    return;
  }
  gl.useProgram(prog);
  const U = {};
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(prog, i).name;
    U[n] = gl.getUniformLocation(prog, n);
  }
  const loc = { a: gl.getAttribLocation(prog, 'aA'), b: gl.getAttribLocation(prog, 'aB'), seed: gl.getAttribLocation(prog, 'aSeed') };
  Object.values(loc).forEach(l => gl.enableVertexAttribArray(l));

  /* ---------- sky: animated sunrise behind the light theme ---------- */
  const sky = gl.createProgram();
  gl.attachShader(sky, compile(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(sky, compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform vec3 top, bottom;
    uniform vec2 band, size;
    uniform float time, amount;
    float blob(vec2 at, vec2 uv, float r) { float d = length(uv - at) / r; return exp(-d * d); }
    void main() {
      float v = clamp((gl_FragCoord.y - band.x) / (band.y - band.x), 0.0, 1.0);
      vec2 uv = gl_FragCoord.xy / size.y;
      float wide = size.x / size.y;
      vec3 c = mix(bottom, top, v);
      float edge = smoothstep(0.0, 0.25, v) * smoothstep(1.0, 0.75, v);   // sections still meet in one colour
      float a = blob(vec2(wide * (0.78 + 0.08 * sin(time * 0.21)), 0.62 + 0.10 * cos(time * 0.17)), uv, 0.55);
      float b = blob(vec2(wide * (0.15 + 0.07 * cos(time * 0.19)), 0.30 + 0.12 * sin(time * 0.23)), uv, 0.50);
      c = mix(c, vec3(1.0, 0.90, 0.84), a * 0.6 * edge);
      c = mix(c, mix(top, vec3(1.0), 0.45), b * 0.7 * edge);
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;   // hides banding
      gl_FragColor = vec4(c, amount);
    }`));
  gl.bindAttribLocation(sky, 0, 'p');
  gl.linkProgram(sky);
  const S = {};
  ['top', 'bottom', 'band', 'size', 'time', 'amount'].forEach(n => { S[n] = gl.getUniformLocation(sky, n); });

  /* ---------- geometry ---------- */
  function buffer(data, target = gl.ARRAY_BUFFER) {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  }

  function links(pts, max) {           // join each point to its 3 nearest neighbours
    const out = [];
    for (let i = 0; max && i < LINKED; i++) {
      const near = [];
      for (let j = i + 1; j < LINKED; j++) {
        const d = Math.hypot(pts[i * 4] - pts[j * 4], pts[i * 4 + 1] - pts[j * 4 + 1], pts[i * 4 + 2] - pts[j * 4 + 2]);
        if (d > 0.001 && d < max) near.push([d, j]);
      }
      near.sort((p, q) => p[0] - q[0]).slice(0, 3).forEach(n => out.push(i, n[1]));
    }
    return new Uint16Array(out);
  }

  [FIELD, ...SHAPES].forEach(s => {
    const pts = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) pts.set(s.make(), i * 4);
    const idx = links(pts, s.link);
    s.points = buffer(pts);
    s.lines  = buffer(idx, gl.ELEMENT_ARRAY_BUFFER);
    s.lineCount = idx.length;
    s.section = document.getElementById(s.id);
  });
  const seeds = buffer(Float32Array.from({ length: COUNT }, () => Math.random()));

  const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

  function drawSky(k, low, high) {
    if (colour.light < 0.004) return;
    gl.useProgram(sky);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(S.top, colour.sky[k]);
    gl.uniform3fv(S.bottom, colour.sky[k + 1]);
    gl.uniform2f(S.band, low, high);
    gl.uniform2f(S.size, canvas.width, canvas.height);
    gl.uniform1f(S.time, time);
    gl.uniform1f(S.amount, colour.light);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(prog);
    gl.blendFunc(gl.SRC_ALPHA, dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  }

  /* ---------- hero labels, orbiting with the brain ---------- */
  const diagram = document.querySelector('.hero__diagram');
  const box     = document.getElementById('mcpCanvas');
  const stage   = document.getElementById('aboutStage');
  const labels  = Array.from(document.querySelectorAll('.mcp__node')).map((el, i, all) => {
    // One height each, so labels never collide as they pass one another
    const y = 0.95 - i / (all.length - 1) * 1.9;
    const a = i * 2.4 + 0.5, r = 1.28 - Math.abs(y) * 0.35;
    return { el, p: [Math.cos(a) * r, y, Math.sin(a) * r] };
  });
  const spokeData = new Float32Array(labels.flatMap(({ p }) =>
    [p[0] * 0.45, p[1] * 0.45, p[2] * 0.45, 0, p[0], p[1], p[2], 0.5]));
  const spokes = buffer(spokeData);

  /* ---------- layout + theme ---------- */
  const HERO = SHAPES[0];
  let W, H, dpr, maxDpr = 2, heroBox, aboutBox, contactBox;
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, canvas.width, canvas.height);

    const y = window.scrollY, maxScroll = Math.max(1, root.scrollHeight - H);
    const place = el => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + y + r.height / 2, w: r.width, h: r.height };
    };
    heroBox  = place(box);
    aboutBox = place(stage);
    contactBox = place(document.getElementById('contact'));
    SHAPES.forEach(s => {
      const top = s.section.getBoundingClientRect().top + y;
      s.top = top;
      s.bottom = top + s.section.offsetHeight;
      s.end = Math.max(1, Math.min(top - H * 0.35, maxScroll));   // fully assembled here
      s.start = Math.min(top - H * 0.95, s.end - 1);
      s.quiet = Array.from(s.section.querySelectorAll('.hero__content, .section__header, .flow .project__sub, .contact__links'))
        .slice(0, 2).map(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const q = range.getBoundingClientRect();
          return [q.left + q.width / 2, q.top + y + q.height / 2, q.width / 2, q.height / 2];
        });
    });
  }

  const BACKGROUNDS = ['--bg', '--bg', '--bg-2', '--bg-3', '--bg', '--bg-2'];   // one per section
  const colour = { bg: null, sky: null, light: null };
  let dark;
  function theme() {
    const css = getComputedStyle(root);
    const read = v => {
      const n = parseInt(css.getPropertyValue(v).trim().slice(1), 16);
      return [n >> 16 & 255, n >> 8 & 255, n & 255].map(c => c / 255);
    };
    dark = root.getAttribute('data-theme') !== 'light';
    colour.target = BACKGROUNDS.map(read);
    if (!dark) colour.sky = [0, 1, 2, 3, 4, 5, 6].map(n => read(`--sky-${n}`));
    if (colour.light === null) colour.light = dark ? 0 : 1;
    colour.bg = colour.bg || colour.target.map(c => c.slice());
    gl.uniform3fv(U.uC1, read('--dot-1'));
    gl.uniform3fv(U.uC2, read('--dot-2'));
    gl.uniform3fv(U.uC3, read('--dot-3'));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  }

  /* ---------- input ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const drag  = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vel: 0 };
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; }
    if (!drag.on) return;
    drag.vel = (e.clientX - drag.x) * 0.008;
    drag.yaw += drag.vel;
    drag.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.006, -0.9, 0.9);
    drag.x = e.clientX; drag.y = e.clientY;
    request();
  }, { passive: true });
  diagram.addEventListener('pointerdown', e => {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.vel = 0;
    diagram.classList.add('dragging');
  });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => {
    drag.on = false; diagram.classList.remove('dragging');
  }));

  const focus = { target: 0, value: 0 };
  document.addEventListener('scene:focus', e => {
    focus.target = { model: 1, system: -1 }[e.detail] || 0;
    request();
  });

  /* ---------- frame ---------- */
  function rotation(yaw, pitch) {      // column-major: pitch * yaw
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
  }

  let intro = root.classList.contains('intro') ? 1 : 0;   // 1: brain in the middle, 0: in its place
  const played = intro === 1;

  function pose(s, scroll) {
    const still = motion.matches;
    let yaw = s.sway ? (still ? 0.3 : Math.sin(time * 0.25) * s.sway) : time * (s.spin || 0);
    let pitch = s.tilt, x = 0, y = 0, scale = s.scale || 1;
    const aspect = W / H;

    if (s === FIELD) {
      y = scroll / H * 2;
    } else if (s.id === 'hero') {
      yaw += drag.yaw + 0.9; pitch += drag.pitch;
      x = (heroBox.x / W * 2 - 1) * aspect;
      y = 1 - (heroBox.y - scroll) / H * 2;
      scale = Math.min(heroBox.w * 0.36, heroBox.h * 0.42) / (H / 2);
      const k = intro * intro * (3 - 2 * intro);
      x = lerp(x, 0, k);
      y = lerp(y, 0.2, k);
      scale = lerp(scale, Math.min(0.62, aspect * 0.78), k);
    } else if (s.id === 'about') {
      x = (aboutBox.x / W * 2 - 1) * aspect;
      y = 1 - (aboutBox.y - scroll) / H * 2;
      scale = Math.min(aboutBox.w, aboutBox.h) * 0.34 / (H / 2);
    } else if (s.id === 'contact') {
      y = 1 - (contactBox.y - scroll) / H * 2;
      scale = contactBox.h * 0.4 / (H / 2);
    }
    if (!s.flow || !still) { yaw += mouse.sx * 0.12; pitch += mouse.sy * 0.08; }
    return { rot: rotation(yaw, pitch), pos: [x, y, scale] };
  }

  // Labels appear once the brain has formed and reached its place
  const labelsShown = () => clamp(HERO.progress * 3 - 2, 0, 1) * clamp(1 - intro * 5, 0, 1);

  function placeLabels(p, scroll) {
    box.style.opacity = labelsShown();
    const m = p.rot, k = p.pos[2];
    const left = heroBox.x - heroBox.w / 2, top = heroBox.y - heroBox.h / 2 - scroll;
    labels.forEach(({ el, p: q }) => {
      const x = (m[0] * q[0] + m[3] * q[1] + m[6] * q[2]) * k + p.pos[0];
      const y = (m[1] * q[0] + m[4] * q[1] + m[7] * q[2]) * k + p.pos[1];
      const z = (m[2] * q[0] + m[5] * q[1] + m[8] * q[2]);
      const persp = CAM / (CAM - z * k);
      const half = el.offsetWidth / 2;
      const px = clamp((x * persp * H + W) / 2 - left, half, heroBox.w - half);
      const py = (1 - y * persp) * H / 2 - top;
      const near = clamp((z + 1.2) / 2.4, 0, 1);
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) scale(${(0.8 + near * 0.28).toFixed(3)})`;
      el.style.opacity = (dark ? 0.4 + near * 0.6 : 0.7 + near * 0.3).toFixed(2);
      el.style.zIndex = near > 0.5 ? 5 : 3;
    });
  }

  function bind(bufA, bufB, seedBuf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, bufA); gl.vertexAttribPointer(loc.a, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.vertexAttribPointer(loc.b, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf); gl.vertexAttribPointer(loc.seed, 1, gl.FLOAT, false, 0, 0);
  }

  let time = 0, last = 0, frameId = 0, alive = true, slow = 0, drawn = COUNT;

  function drawNeurons() {                 // stays behind the brain
    const size = (dark ? 2.6 : 3.2) * dpr, show = clamp(time * 1.5, motion.matches ? 1 : 0, 1);
    bind(FIELD.points, FIELD.points, seeds);
    gl.uniform1f(U.uMorph, 0);
    gl.uniform1f(U.uPoint, 1);
    gl.uniform1f(U.uSize, size * 1.7);
    gl.uniform1f(U.uOpacity, show * lerp(0.5, 0.8, intro));
    gl.drawArrays(gl.POINTS, 0, LINKED);
    gl.uniform1f(U.uPoint, 0);
    gl.uniform1f(U.uOpacity, show * lerp(0.13, 0.24, intro));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FIELD.lines);
    gl.drawElements(gl.LINES, FIELD.lineCount, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(U.uSize, size);
    gl.uniform1f(U.uMorph, HERO.progress);
  }

  function drawSection(s, k, scroll) {
    const from = k ? SHAPES[k - 1] : FIELD, t = s.progress;
    const pa = pose(from, scroll), pb = pose(s, scroll);
    const low = Math.round((H - (s.bottom - scroll)) * dpr), high = Math.round((H - (s.top - scroll)) * dpr);
    const y0 = Math.max(0, low), y1 = Math.min(canvas.height, high);
    if (y1 <= y0) return;
    gl.scissor(0, y0, canvas.width, y1 - y0);
    gl.clearColor(colour.bg[k][0], colour.bg[k][1], colour.bg[k][2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    drawSky(k, low, high);

    const dim = small.matches ? 0.45 : 1;    // text covers more of a phone screen
    // Dark ink on a light page needs more weight than glow on black
    const alpha = q => Math.min(1, q.alpha * (dark ? 1 : 1.4)) * (['field', 'hero', 'about'].includes(q.id) ? 1 : dim);
    const open = k ? 1 : 1 - intro;          // the hero text is not there yet during the intro
    const quiet = new Float32Array(8);
    s.quiet.forEach(([x, y, w, h], i) => quiet.set([x * dpr, (H - (y - scroll)) * dpr, w * dpr * open, h * dpr * open], i * 4));

    gl.uniformMatrix3fv(U.uRotA, false, pa.rot);
    gl.uniformMatrix3fv(U.uRotB, false, pb.rot);
    gl.uniform3fv(U.uPosA, pa.pos);
    gl.uniform3fv(U.uPosB, pb.pos);
    gl.uniform2f(U.uShell, from.shell, s.shell);
    gl.uniform2f(U.uFlow, from.flow || 0, s.flow || 0);
    gl.uniform2f(U.uAlpha, alpha(from), alpha(s));
    gl.uniform2f(U.uBand, low, k ? high : high + canvas.height);
    gl.uniform4fv(U['uQuiet[0]'], quiet);
    gl.uniform1f(U.uFocus, s.id === 'about' ? focus.value : 0);
    gl.uniform1f(U.uMorph, t);

    if (!k) drawNeurons();
    bind(from.points, s.points, seeds);
    gl.uniform1f(U.uPoint, 1);
    gl.uniform1f(U.uOpacity, dark ? 0.8 : 0.9);
    gl.drawArrays(gl.POINTS, 0, drawn);

    // Lines only make sense once the shape has assembled
    gl.uniform1f(U.uPoint, 0);
    const lines = t * 3 - 2;
    if (lines <= 0) return;
    if (s.lineCount) {
      gl.uniform1f(U.uOpacity, lines * (dark ? 0.3 : 0.5));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.lines);
      gl.drawElements(gl.LINES, s.lineCount, gl.UNSIGNED_SHORT, 0);
    }
    if (s.id === 'hero') {
      bind(spokes, spokes, seeds);
      gl.uniform1f(U.uOpacity, 0.6 * labelsShown());
      gl.drawArrays(gl.LINES, 0, labels.length * 2);
    }
  }

  function frame(now) {
    frameId = 0;
    if (!alive) return;
    const raw = now - last, dt = Math.min(raw, 50) / 1000, still = motion.matches;
    last = now;
    const scroll = window.scrollY;

    const ease = still ? 1 : 1 - Math.exp(-dt * 7);
    if (!still) {
      time += dt;
      mouse.sx = lerp(mouse.sx, mouse.x, ease * 0.5);
      mouse.sy = lerp(mouse.sy, mouse.y, ease * 0.5);
      if (!drag.on) { drag.yaw += drag.vel; drag.vel *= 0.95; }
    }
    focus.value = lerp(focus.value, focus.target, ease);
    const fade = still ? 1 : 1 - Math.exp(-dt * 12);
    colour.bg.forEach((bg, k) => bg.forEach((c, n) => { bg[n] = lerp(c, colour.target[k][n], fade); }));

    colour.light = lerp(colour.light, dark ? 0 : 1, fade);

    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uFlowZ, time * 0.25 + (still ? 0 : scroll * 0.003));
    gl.uniform1f(U.uAspect, W / H);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uSize, (dark ? 2.6 : 3.2) * dpr);

    if (still) intro = 0;
    else if (!root.classList.contains('intro')) intro = Math.max(0, intro - Math.min(raw, 100) / 1300);

    gl.enable(gl.SCISSOR_TEST);
    SHAPES.forEach((s, k) => {
      // Assembly progress eases towards the scroll position
      const goal = k === 0 || still ? 1 : clamp((scroll - s.start) / (s.end - s.start), 0, 1);
      if (s.progress === undefined) s.progress = k === 0 && !still ? 0 : goal;
      if (k === 0 && played) s.progress = Math.min(1, s.progress + Math.min(raw, 100) / 1900);
      else s.progress = lerp(s.progress, goal, k === 0 && !still ? 1 - Math.exp(-dt * 2) : ease);
      if (s.bottom > scroll && s.top < scroll + H) drawSection(s, k, scroll);
    });
    gl.disable(gl.SCISSOR_TEST);
    if (scroll < heroBox.y + heroBox.h) placeLabels(pose(HERO, scroll), scroll);

    // Step quality down if the device can't keep up
    if (!still && raw < 250) {
      slow = raw > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 50) {
        slow = 0;
        if (maxDpr > 1) { maxDpr = 1; layout(); }
        else drawn = Math.max(2500, Math.round(drawn * 0.7));
      }
    }
    if (!still) request();
  }
  function request() { if (!frameId && alive) frameId = requestAnimationFrame(frame); }

  /* ---------- start ---------- */
  root.classList.add('has-3d');
  const caption = document.querySelector('.mcp__caption');
  const captionText = caption.textContent;
  caption.textContent = '// drag to rotate';
  layout();
  theme();
  bind(FIELD.points, FIELD.points, seeds);   // the sky draws first, and every attribute needs a buffer

  const relayout = () => { if (alive) { layout(); request(); } };
  window.addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(document.body);    // fonts, images
  document.addEventListener('transitionend', e => {       // a revealed block has reached its final place
    if (e.propertyName === 'transform' && e.target.hasAttribute('data-reveal')) relayout();
  });
  window.addEventListener('scroll', request, { passive: true });
  motion.addEventListener('change', request);
  new MutationObserver(() => { if (alive) { theme(); request(); } })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  canvas.addEventListener('webglcontextlost', () => {     // back to the flat hero
    alive = false;
    root.classList.remove('has-3d');
    box.style.opacity = '';
    caption.textContent = captionText;
    labels.forEach(({ el }) => ['transform', 'opacity', 'z-index'].forEach(k => el.style.removeProperty(k)));
  });
  request();
})();
