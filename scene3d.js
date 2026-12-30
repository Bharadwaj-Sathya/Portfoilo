'use strict';

/* =========================================================
   3D SCENE — raw WebGL, no dependencies.
   One continuous world. Scrolling flies the camera along -z
   from stop to stop, like a forward pass through a network:

     home        a brain; scrolling dives inside it
     about       one neuron, whose axon leads to the next stop
     experience  a neural network, one hidden layer per role
     projects    a transformer, one block per pipeline step
     stack       an embedding space, one cluster per skill group
     contact     a synapse, where a connection happens

   main.js owns the page (window.journey) and says where the
   reader is; this file draws it. Without WebGL, or with
   reduced motion, the page stays an ordinary document.
   ========================================================= */
(async function scene3d() {
  const root   = document.documentElement;
  const canvas = document.getElementById('scene3d');
  const trip   = window.journey;
  if (!canvas || !trip || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Show the page first: building the world takes a moment, so it is done in short breaths
  const breath = () => new Promise(go => setTimeout(go));
  const giveUp = () => { root.classList.remove('journey'); trip.layout(); };
  root.classList.add('journey');
  trip.layout();
  await new Promise(go => requestAnimationFrame(() => setTimeout(go)));

  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true });
  if (!gl) return giveUp();

  const small = window.matchMedia('(max-width: 768px)');
  const MANY  = small.matches ? 0.5 : 1;       // particle budget
  const FOCAL = 2.414;                         // 45 degree field of view

  /* ---------- helpers ---------- */
  const rnd   = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp  = (a, b, t) => a + (b - a) * t;
  const ease  = t => t * t * t * (t * (t * 6 - 15) + 10);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const add   = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mix3  = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const unit  = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot   = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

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

  /* ---------- geometry ----------
     Every vertex: x y z, hue, size, seed, group, path.
     hue    position in the palette: 0 violet 1 cyan 2 pink 3 green 4 amber 5 white
     size   points: diameter in world units; lines: brightness
     group  what lights up together (a layer, a block, a cluster)
     path   distance along a fibre, for the signals; -1 for none        */
  const STRIDE = 8;
  function mesh(z0, z1) {
    const pts = [], lin = [];
    return {
      z0, z1, pts, lin,
      dot(p, hue, size, group = 0, path = -1) { pts.push([p[0], p[1], p[2], hue, size, Math.random(), group, path]); },
      line(a, b, hue, bright, group = 0, pa = -1, pb = pa, hueB = hue) {
        const s = Math.random();
        lin.push([a[0], a[1], a[2], hue, bright, s, group, pa], [b[0], b[1], b[2], hueB, bright, s, group, pb]);
      },
    };
  }

  /* The brain is a solid, sculpted as a distance field (negative inside) and
     then turned into triangles. Only the right half is made; the left mirrors it. */
  const ball = (x, y, z, cx, cy, cz, rx, ry, rz) => {
    const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.sqrt(a * a + b * b + c * c);
    return k * (k - 1) / (Math.sqrt(a * a / (rx * rx) + b * b / (ry * ry) + c * c / (rz * rz)) || 1);
  };
  const join = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
  const soft = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };
  const FLESH = { d: 0, crest: 1 };                      // crest: 0 in a groove, 1 on top of a fold, 3 the cerebellum
  function flesh(x, y, z) {
    let cortex = ball(x, y, z, 0.3, 0.1, -0.02, 0.36, 0.53, 0.86);
    cortex = join(cortex, ball(x, y, z, 0.26, 0.02, 0.47, 0.3, 0.42, 0.46), 0.12);       // frontal lobe
    cortex = join(cortex, ball(x, y, z, 0.25, -0.01, -0.52, 0.3, 0.4, 0.44), 0.12);      // occipital lobe
    cortex = -join(-cortex, y + 0.27 - 0.1 * z * z, 0.12);                               // flat underneath
    cortex = -join(-cortex, x - 0.016, 0.05);                                            // the gap between the halves
    const temporal = ball(x, y + 0.12 * (z - 0.1), z, 0.4, -0.27, 0.14, 0.22, 0.2, 0.52);
    const bark = join(cortex, temporal, 0.012);
    const small = join(ball(x, y, z, 0.19, -0.4, -0.5, 0.31, 0.2, 0.3), ball(x, y, z, 0, -0.42, -0.5, 0.16, 0.17, 0.27), 0.06);
    const h = clamp((-0.3 - y) / 0.68), stem = (Math.hypot(x, z + 0.2 + h * 0.16) - (0.105 - h * 0.045 + 0.022 * Math.exp(-Math.pow((h - 0.22) * 6, 2)))) * 0.9;
    const cut = Math.max(stem, -0.98 - y, y + 0.3);
    FLESH.crest = 1;
    let d = bark;
    if (Math.abs(bark) < 0.1) {
      const w = 1.35 * (Math.sin(x * 4.1 + 1.6 * Math.sin(z * 3.3 + 1)) + Math.sin(y * 4.7 + 1.6 * Math.sin(x * 3.9 + 2)) + Math.sin(z * 3.7 + 1.6 * Math.sin(y * 4.3))), F = 16.5;
      const a = x * F + w, b = y * F + w * 0.7, c = z * F - w;
      const f = Math.abs(Math.sin(a) * Math.cos(b) + Math.sin(b) * Math.cos(c) + Math.sin(c) * Math.cos(a));
      const crease = 1 - soft(0, 0.035, Math.abs(cortex - temporal));                     // the cleft above the temporal lobe
      FLESH.crest = soft(0.02, 0.6, f) * (1 - 0.8 * crease);
      d += 0.05 * (1 - soft(0, 0.6, f)) - 0.01 * soft(0.5, 1.2, f) + 0.016 * crease;
    }
    if (small < d) { d = small; FLESH.crest = 3; }
    if (cut < d) { d = join(d, cut, 0.03); FLESH.crest = 0.75; }
    return (FLESH.d = d);
  }

  const SEATS = [[0.3, 0.5, 0.5], [-0.4, 0.3, -0.5], [0.5, -0.3, 0.3], [-0.3, 0.1, 0.85], [0.1, -0.5, -0.6]];
  const ripple = (x, y, z) => Math.min(...SEATS.map(q => Math.hypot(x - q[0], y - q[1], z - q[2]))) * 0.7 + 1;   // thoughts spread from here

  // Surface nets: one vertex in every cell the surface passes through
  async function sculpt(cell) {
    let since = performance.now();
    const rest = async () => { if (performance.now() - since > 12) { await breath(); since = performance.now(); } };
    const lo = [-cell, -1.04, -1.08], n = [0.8, 0.72, 1.06].map((hi, k) => Math.ceil((hi - lo[k]) / cell));
    const [nx, ny, nz] = n, at = (i, j, k) => (i * ny + j) * nz + k, field = new Float32Array(nx * ny * nz);
    for (let i = 0; i < nx; i++, await rest()) for (let j = 0; j < ny; j++) for (let k = 0; k < nz;) {
      const d = flesh(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
      let hop = Math.max(1, Math.floor((Math.abs(d) - 0.12) / cell * 0.6));              // nothing to see far from the surface
      while (hop-- && k < nz) field[at(i, j, k++)] = d;
    }
    const corner = [0, 1, 2, 3, 4, 5, 6, 7].map(c => at(c & 1, c >> 1 & 1, c >> 2)), v = new Float32Array(8);
    const verts = [], cells = [], index = new Int32Array(field.length).fill(-1), faces = [];
    for (let i = 0; i < nx - 1; i++, await rest()) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
      let mask = 0, hits = 0, x = 0, y = 0, z = 0;
      const o = at(i, j, k);
      for (let c = 0; c < 8; c++) if ((v[c] = field[o + corner[c]]) < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) {
        if (c & b || (v[c] < 0) === (v[c | b] < 0)) continue;
        const t = v[c] / (v[c] - v[c | b]);
        x += (c & 1) + (b === 1 ? t : 0); y += (c >> 1 & 1) + (b === 2 ? t : 0); z += (c >> 2) + (b === 4 ? t : 0); hits++;
      }
      index[at(i, j, k)] = verts.length;
      cells.push(at(i, j, k));
      verts.push([Math.max(0, lo[0] + (i + x / hits) * cell), lo[1] + (j + y / hits) * cell, lo[2] + (k + z / hits) * cell]);
      const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) faces.push(a, b, c, a, c, d); };
      const me = verts.length - 1, inside = v[0] < 0;
      if (inside !== (v[1] < 0) && j && k) quad(me, index[at(i, j - 1, k)], index[at(i, j - 1, k - 1)], index[at(i, j, k - 1)]);
      if (inside !== (v[2] < 0) && i && k) quad(me, index[at(i - 1, j, k)], index[at(i - 1, j, k - 1)], index[at(i, j, k - 1)]);
      if (inside !== (v[4] < 0) && i && j) quad(me, index[at(i - 1, j, k)], index[at(i - 1, j - 1, k)], index[at(i, j - 1, k)]);
    }
    return {
      faces,
      verts: verts.map(([x, y, z], v) => {               // which way it faces: the slope of the field across the cell
        const c = cells[v], f = [x, y, z].map((q, k) => clamp((q - lo[k]) / cell - Math.floor(c / [ny * nz, nz, 1][k]) % n[k]));
        const mix = (o, a, b, s, t) => lerp(lerp(field[c + o], field[c + o + a], s), lerp(field[c + o + b], field[c + o + a + b], s), t);
        const X = ny * nz, Y = nz, Z = 1;
        const nrm = unit([mix(X, Y, Z, f[1], f[2]) - mix(0, Y, Z, f[1], f[2]), mix(Y, X, Z, f[0], f[2]) - mix(0, X, Z, f[0], f[2]), mix(Z, X, Y, f[0], f[1]) - mix(0, X, Y, f[0], f[1])]);
        flesh(x, y, z);
        return [x, y, z, ...nrm, FLESH.crest];
      }),
    };
  }

  function web(m, nodes, reach, count, draw) {           // join neighbours
    for (let i = 0; i < nodes.length; i++) {
      const near = [];
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1], nodes[i][2] - nodes[j][2]);
        if (d < reach) near.push([d, j]);
      }
      near.sort((a, b) => a[0] - b[0]).slice(0, count).forEach(n => draw(nodes[i], nodes[n[1]]));
    }
  }

  async function buildBrain() {
    const m = mesh(1.6, -1.6), S = 1.5, nodes = [], half = await sculpt(small.matches ? 0.023 : 0.019);
    m.skin = []; m.faces = half.faces;
    [1, -1].forEach(side => half.verts.forEach(v => m.skin.push([v[0] * side * S, v[1] * S, v[2] * S, v[3] * side, v[4], v[5], v[6], ripple(v[0] * side, v[1], v[2])])));
    for (let i = 0; i < 15000 * MANY; i++) {             // neurons on the surface: what it forms from, and what you fly through
      const v = m.skin[Math.floor(Math.random() * m.skin.length)], out = 0.006 + rnd(0.012);
      const p = [v[0] + v[3] * out + gauss() * 0.012, v[1] + v[4] * out + gauss() * 0.012, v[2] + v[5] * out + gauss() * 0.012], hue = clamp(0.55 - v[2] * 0.42, 0, 1.1);
      m.dot(p, hue, rnd(0.008, 0.02), 0, v[7]);
      if (nodes.length < 1100 && v[6] > 0.7) nodes.push([...p, hue, v[7]]);
    }
    web(m, nodes, 0.27, 3, (a, b) => m.line(a, b, a[3], 0.32, 0, a[4], b[4], b[3]));
    // Inside, for the dive: long fibres joining the two halves
    for (let i = 0; i < 130; i++) {
      const a = onSphere(), b = onSphere();
      let prev = null;
      for (let k = 0; k <= 14; k++) {
        const t = k / 14, bow = Math.sin(t * Math.PI) * 0.35;
        const p = [lerp(a[0], b[0], t) * 0.85, lerp(a[1], b[1], t) * 0.55 + bow * a[1], lerp(a[2], b[2], t) * 1.25];
        if (prev) m.line(prev, p, 1 + a[0], 0.16, 0, (k - 1) / 14 * 1.5, t * 1.5);
        if (k % 3 === 0) m.dot(p, 1 + a[0], 0.014, 0, t * 1.5);
        prev = p;
      }
    }
    return m;
  }

  /* one neuron: cell body, branching dendrites, and an axon that reaches the network */
  const NEURON = [0, 0, -16], NET_Z = -32;
  function buildNeuron() {
    const m = mesh(-12, NET_Z);
    const tube = (p, dir, r, hue, n, path) => {
      const side = unit(cross(dir, [0.31, 0.95, 0.1])), up = cross(side, dir);
      for (let i = 0; i < n; i++) {
        const a = rnd(Math.PI * 2);
        m.dot(add(add(add(p, side, Math.cos(a) * r), up, Math.sin(a) * r), dir, rnd(0.09)), hue, rnd(0.008, 0.02), 0, path);
      }
    };
    const limbs = Array.from({ length: 9 }, (_, i) => {
      const y = 0.95 - i / 8 * 1.7, a = i * 2.4 + 0.6, r = Math.sqrt(Math.max(0.05, 1 - y * y));
      return unit([Math.cos(a) * r, y, Math.sin(a) * r + 0.25]);
    });
    for (let i = 0; i < 6500 * MANY; i++) {              // cell body, stretched towards its branches
      const d = onSphere();
      const pull = Math.max(...limbs.map(l => Math.pow(Math.max(0, dot(d, l)), 14)));
      const r = 0.62 * (0.9 + 0.12 * noise(d[0] * 3 + 5, d[1] * 3 + 5, d[2] * 3 + 5)) + pull * 0.32;
      m.dot(add(NEURON, d, r), 0.25 + pull * 0.8, rnd(0.01, 0.022));
    }
    for (let i = 0; i < 900 * MANY; i++) m.dot(add(NEURON, onSphere(), 0.24 * Math.cbrt(Math.random())), 2, rnd(0.012, 0.03));
    m.dot(NEURON, 2, 1.5); m.dot(NEURON, 0.4, 2.6);      // glow

    limbs.forEach(l => branch(add(NEURON, l, 0.8), l, 0.85, 0.085, 0, 0));

    function branch(p, dir, len, r, depth, path) {
      const steps = Math.ceil(len / 0.09);
      let prev = p, d = dir;
      for (let i = 0; i < steps; i++) {
        d = unit(add(d, [gauss(), gauss(), gauss()], 0.16));
        const next = add(prev, d, 0.09), hue = 0.5 + depth * 0.32;
        path += 0.09;
        tube(next, d, r * (1 - i / steps * 0.35), hue, Math.ceil((r > 0.03 ? 9 : 3) * MANY), 40 - path * 0.35);
        m.line(prev, next, hue, 0.4, 0, 40 - (path - 0.09) * 0.35, 40 - path * 0.35);
        if (depth && Math.random() < 0.3) m.dot(add(next, onSphere(), r + 0.035), 2, 0.026);   // spines
        prev = next;
      }
      if (depth === 2) { m.dot(prev, 2, 0.07); return; }
      for (let k = 0; k < (depth ? 2 : 3); k++) branch(prev, unit(add(d, onSphere(), 0.75)), len * rnd(0.6, 0.85), r * 0.6, depth + 1, path);
    }

    // Axon, wrapped in myelin with gaps between the segments
    const along = t => [Math.sin(t * 5) * 0.5 * t, -0.35 * Math.sin(t * Math.PI) - 0.1 * t, lerp(NEURON[2] - 0.55, NET_Z + 1.6, t)];
    let prev = along(0);
    for (let i = 1; i <= 220; i++) {
      const p = along(i / 220), d = unit(add(p, prev, -1)), s = (i / 220 * 11) % 1, wrap = i > 14 && s > 0.14;
      tube(p, d, wrap ? 0.12 * Math.pow(Math.sin(clamp((s - 0.14) / 0.86) * Math.PI), 0.35) + 0.02 : 0.03, wrap ? 1 : 2, Math.ceil((wrap ? 16 : 6) * MANY), 40 + i * 0.02);
      m.line(prev, p, 1, 0.7, 0, 40 + (i - 1) * 0.02, 40 + i * 0.02);
      prev = p;
    }
    layerNodes(0).filter((_, i) => i % 2 === 0).forEach(n => {
      const mid = add(mix3(prev, n, 0.5), [gauss() * 0.3, gauss() * 0.3, 0]);
      m.line(prev, mid, 1, 0.35, 0, 44.4, 44.7); m.line(mid, n, 1, 0.35, 0, 44.7, 45);
    });
    return m;
  }

  /* a network: input, three hidden layers, output */
  const LAYER_GAP = 4;
  const layerZ = k => NET_Z - k * LAYER_GAP;
  const nodeCache = {};
  function layerNodes(k) {
    if (nodeCache[k]) return nodeCache[k];
    const rings = k === 0 || k === 4 ? [1, 6] : [1, 6, 12], out = [];
    rings.forEach((n, r) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + r * 0.3 + k * 0.4;
        out.push([Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, layerZ(k)]);
      }
    });
    return (nodeCache[k] = out);
  }
  function buildNetwork() {
    const m = mesh(NET_Z, layerZ(4)), HUES = [1, 0.15, 1.1, 2, 4];
    for (let k = 0; k < 5; k++) {
      const nodes = layerNodes(k), hue = HUES[k];
      nodes.forEach(n => {
        for (let i = 0; i < 130 * MANY; i++) m.dot(add(n, onSphere(), 0.15), hue, rnd(0.01, 0.02), k);
        m.dot(n, 5, 0.12, k); m.dot(n, hue, 0.62, k);
        if (k < 4) {
          const next = layerNodes(k + 1).slice().sort(() => Math.random() - 0.5).slice(0, 7);
          next.forEach(q => m.line(n, q, hue, rnd(0.12, 0.42), k + 0.5, k * 0.8, k * 0.8 + 0.8, HUES[k + 1]));
        }
      });
      for (let i = 0; i < 500 * MANY; i++) {             // the plane each layer sits on
        const a = rnd(Math.PI * 2);
        m.dot([Math.cos(a) * 2.45, Math.sin(a) * 2.45, layerZ(k) + gauss() * 0.01], hue, 0.012, k);
      }
    }
    return m;
  }

  /* a transformer: the same tokens pass through eight blocks of attention */
  const BLOCK_Z = -61, BLOCK_GAP = 2.7, BLOCKS = 8, TOKENS = 6;
  const blockZ = k => BLOCK_Z - k * BLOCK_GAP;
  const tokenX = i => (i - (TOKENS - 1) / 2) * 0.82;
  const TOKEN_Y = -0.95, OUT_Y = 1.15;
  function buildTransformer() {
    const m = mesh(BLOCK_Z, blockZ(BLOCKS - 1));
    const box = (c, s, hue, bright, g) => {
      const v = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [c[0] + x * s, c[1] + y * s, c[2] + z * s])));
      v.forEach((a, i) => [1, 2, 4].forEach(b => { if (!(i & b)) m.line(a, v[i | b], hue, bright, g); }));
    };
    for (let k = 0; k < BLOCKS; k++) {
      const z = blockZ(k);
      for (let i = 0; i < TOKENS; i++) {
        const t = [tokenX(i), TOKEN_Y, z], o = [tokenX(i), OUT_Y, z];
        box(t, 0.15, 1, 0.9, k);
        for (let n = 0; n < 70 * MANY; n++) m.dot(add(t, [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], 0.13), 1, rnd(0.01, 0.022), k);
        for (let n = 0; n < 40 * MANY; n++) m.dot(add(o, onSphere(), 0.09), 0, rnd(0.01, 0.02), k);
        m.dot(t, 1, 0.55, k); m.dot(o, 0, 0.4, k);
        if (k < BLOCKS - 1) {                            // residual stream
          m.line(t, [t[0], t[1], blockZ(k + 1)], 1, 0.35, k + 0.5, k * 0.6, k * 0.6 + 0.6);
          m.line(o, [o[0], o[1], blockZ(k + 1)], 0, 0.22, k + 0.5, k * 0.6, k * 0.6 + 0.6);
        }
      }
      for (let a = 0; a < TOKENS; a++) for (let b = 0; b < TOKENS; b++) {     // attention, three heads
        const w = Math.pow(hash(a + 1.3, b * 2.1 + 3, k + 0.7), 2.2);
        if (a === b || w < 0.06) continue;
        const head = (a * 3 + b + k) % 3, hue = [0, 2, 4][head];
        let prev = null;
        for (let s = 0; s <= 18; s++) {
          const t = s / 18, high = 0.35 + Math.abs(a - b) * 0.27;
          const p = [lerp(tokenX(a), tokenX(b), t), TOKEN_Y + 0.17 + Math.sin(t * Math.PI) * high, z + (head - 1) * 0.14 * Math.sin(t * Math.PI)];
          if (prev) m.line(prev, p, hue, 0.12 + w * 0.95, k, (s - 1) / 18 * 0.8, t * 0.8);
          if (w > 0.35 && s % 2) m.dot(p, hue, 0.01 + w * 0.022, k, t * 0.8);
          prev = p;
        }
        if (w > 0.3) m.line([tokenX(b), TOKEN_Y + 0.17, z], [tokenX(a), OUT_Y, z], 0.4, w * 0.35, k, 0, 0.9);
      }
      const X = 2.55, lo = -1.4, hi = 1.5, frame = [[-X, lo], [X, lo], [X, hi], [-X, hi]];
      frame.forEach((c, i) => {
        const d = frame[(i + 1) % 4];
        m.line([...c, z], [...d, z], 0.3, 0.4, k);
        for (let n = 0; n < 90 * MANY; n++) { const t = Math.random(); m.dot([lerp(c[0], d[0], t), lerp(c[1], d[1], t), z], 0.3, 0.012, k); }
      });
    }
    return m;
  }

  /* an embedding space: skills that belong together sit together */
  const SPACE = [0, 0, -100];
  const CENTRES = [[-2.6, 1, 1.4], [0.2, 1.7, -1.6], [2.7, 0.5, 0.8], [1.3, -1.6, -1.8], [-1.9, -1.3, -0.4]].map(c => add(SPACE, c));
  const HUE_OF = [3, 0, 1, 2, 4];                        // the colours used in the skills list
  const skillEls = Array.from(document.querySelectorAll('#stack .group')).map(g =>
    Array.from(g.querySelectorAll('li')).map(li => li.textContent.trim()));
  const skillAt = (g, i, n) => {
    const a = i / n * Math.PI * 2 + g, y = ((i * 0.618) % 1 - 0.5) * 1.5;
    return add(CENTRES[g], [Math.cos(a) * 1.15, Math.sin(a) * 0.95, y * 0.5]);
  };
  function buildSpace() {
    const m = mesh(SPACE[2] + 4, SPACE[2] - 4);
    CENTRES.forEach((c, g) => {
      const hue = HUE_OF[g];
      for (let i = 0; i < 1500 * MANY; i++) m.dot(add(c, [gauss(), gauss() * 0.8, gauss()], 1.05), hue, rnd(0.008, 0.024), g);
      m.dot(c, hue, 2.2, g); m.dot(c, 5, 0.16, g);
      const pts = skillEls[g] ? skillEls[g].map((_, i, all) => skillAt(g, i, all.length)) : [];
      pts.forEach((p, i) => {
        m.dot(p, 5, 0.09, g); m.dot(p, hue, 0.42, g);
        for (let n = 0; n < 60 * MANY; n++) m.dot(add(p, onSphere(), 0.07), hue, 0.012, g);
        m.line(c, p, hue, 0.55, g, 0, 0.8);
        m.line(p, pts[(i + 1) % pts.length], hue, 0.18, g);
      });
      m.line(c, CENTRES[(g + 1) % 5], hue, 0.16, g, 0, 2.5, HUE_OF[(g + 1) % 5]);
    });
    for (let i = 0; i < 1400 * MANY; i++) m.dot(add(SPACE, [gauss() * 6, gauss() * 4, gauss() * 5]), rnd(0, 2), rnd(0.008, 0.02), -9);
    return m;
  }

  /* a synapse: signals crossing the gap between two cells */
  const GAP = [0, 0, -122], CROSSING = 90;
  function buildSynapse() {
    const m = mesh(GAP[2] + 2, GAP[2] - 2);
    const bend = x => 0.22 * Math.sin(x * 0.55);
    [-1, 1].forEach(side => {
      const hue = side < 0 ? 1 : 0, put = (x, r, a, size, g) => m.dot(add(GAP, [side * x, Math.sin(a) * r + bend(side * x) * clamp(x - 1.5), Math.cos(a) * r]), g || hue + rnd(0.35), size, 0, side < 0 ? 20 - x * 0.35 : 20 + x * 0.35);
      for (let i = 0; i < 9000 * MANY; i++) {            // a bulb narrowing into its fibre
        const x = 0.24 + Math.pow(Math.random(), 1.7) * 7, a = rnd(Math.PI * 2);
        const bulb = 1.02 * Math.sqrt(clamp((x - 0.22) / 0.16)) * (1 - ease(clamp((x - 0.7) / 1.5)));
        put(x, bulb + 0.17 * clamp((x - 0.24) / 0.4) + 0.02 * gauss(), a, rnd(0.009, 0.022));
      }
      for (let i = 0; i < 2400 * MANY; i++) put(0.26 + 0.05 * Math.random(), Math.sqrt(Math.random()) * 1.08, rnd(Math.PI * 2), rnd(0.009, 0.02), 2);
      for (let i = 0; i < 46; i++) {                     // vesicles waiting on one side, receptors on the other
        const c = [side * rnd(0.5, 1.15), rnd(-0.6, 0.6), rnd(-0.6, 0.6)];
        if (side < 0) for (let n = 0; n < 40 * MANY; n++) m.dot(add(add(GAP, c), onSphere(), 0.075), 2, 0.012);
      }
      m.dot(add(GAP, [side * 0.9, 0, 0]), hue, 2.6);
    });
    for (let i = 0; i < 700 * MANY; i++) {
      const a = rnd(Math.PI * 2), r = Math.sqrt(Math.random()) * 0.95;
      m.dot(add(GAP, [0, Math.sin(a) * r, Math.cos(a) * r]), rnd(1.7, 2.2), rnd(0.018, 0.045), CROSSING);
    }
    return m;
  }

  /* loose neurons that travel with the camera, and long fibres joining every stop */
  const WRAP = 36;
  function buildField() {
    const m = mesh(0, 0), nodes = [];
    for (let i = 0; i < 1500 * MANY; i++) {
      const a = rnd(Math.PI * 2), r = 2 + Math.pow(Math.random(), 0.7) * 11, z = rnd(WRAP);
      const p = [Math.cos(a) * r, Math.sin(a) * r * 0.75, z, rnd(0, 2)];
      m.dot(p, p[3], rnd(0.02, 0.055), z);
      if (i < 900) nodes.push(p);
    }
    web(m, nodes, 2.3, 2, (a, b) => m.line(a, b, a[3], 0.3, a[2], 0, 0.9, b[3]));
    return m;
  }
  function buildFibres() {
    const m = mesh(999, -999);
    for (let f = 0; f < 12; f++) {
      const a0 = f / 12 * Math.PI * 2, r0 = rnd(3.6, 5.6), hue = rnd(0, 2), off = rnd(9);
      let prev = null;
      for (let i = 0; i <= 420; i++) {
        const z = 5 - i * 0.33, a = a0 + Math.sin(z * 0.045 + f) * 0.7, r = r0 + Math.sin(z * 0.12 + f * 2) * 0.7;
        const p = [Math.cos(a) * r, Math.sin(a) * r * 0.8, z];
        if (prev) m.line(prev, p, hue, 0.5, 0, off + (i - 1) * 0.05, off + i * 0.05);
        if (i % 2) m.dot(p, hue, 0.022, 0, off + i * 0.05);
        prev = p;
      }
    }
    return m;
  }

  /* ---------- shaders ---------- */
  const VERT = `
    attribute vec3 aPos;
    attribute vec3 aLook;      // hue, size, seed
    attribute vec2 aTag;       // group, path
    uniform mat3 uSpin, uView;
    uniform vec3 uAt, uEye, uPal[6];
    uniform vec2 uShift;
    uniform vec3 uTouch[2], uWave[3];        // glows: x, y, strength; shockwaves: x, y, age
    uniform float uAspect, uFocal, uTime, uForm, uShell, uPoint, uPx, uActive, uFocus, uWrap, uAlpha;
    varying vec3 vCol;
    uniform vec2 uSize;        // of the picture, in pixels
    varying vec3 vDot;         // centre and width of a dot, in pixels
    varying float vA, vPath, vSeed, vHot;

    void main() {
      vec3 p = aPos;
      float seed = aLook.z;
      if (uWrap > 0.0) {                       // the field repeats around the camera
        float z = mod(aTag.x - uEye.z, uWrap) - uWrap + 2.0;
        p.z = uEye.z + z + (aPos.z - aTag.x);
      }
      if (aTag.x > 80.0 && uWrap == 0.0) p.x += mix(-0.24, 0.24, fract(seed * 7.0 + uTime * (0.12 + seed * 0.16)));
      p += 0.018 * sin(uTime * 0.7 + p.yzx * 1.7);
      vec3 r = uSpin * p;
      float back = mix(1.0, mix(0.03, 1.0, smoothstep(-0.05, 0.5, r.z / max(length(r), 0.001))), uShell);
      r += uAt;

      // Assemble out of loose dust
      float t = clamp(uForm * 1.6 - seed * 0.6, 0.0, 1.0);
      t = t * t * (3.0 - 2.0 * t);
      vec3 dust = vec3(sin(seed * 911.0), cos(seed * 577.0), sin(seed * 337.0 + 1.0)) * vec3(4.5, 2.8, 3.0) * (0.35 + fract(seed * 53.0));
      r += dust * (1.0 - t);

      vec3 v = uView * (r - uEye);             // looks along -z
      float w = -v.z;
      gl_Position = vec4(v.x * uFocal / uAspect + uShift.x * w, v.y * uFocal + uShift.y * w, w - 0.2, w);

      // The reader's touch, measured on the screen: 1 = half its height
      float hot = 0.0, ring = 0.0;
      if (w > 0.1) {
        vec2 scr = vec2(gl_Position.x * uAspect, gl_Position.y) / w, push = vec2(0.0);
        for (int k = 0; k < 2; k++) {
          vec2 d = scr - uTouch[k].xy;
          float g = uTouch[k].z * exp(-dot(d, d) * 26.0);
          hot += g; push += d * g * 0.22;
        }
        for (int k = 0; k < 3; k++) {
          vec2 d = scr - uWave[k].xy;
          float far = length(d), g = exp(-pow((far - uWave[k].z * 1.5) * 8.0, 2.0) - uWave[k].z * 1.5);
          ring += g; push += d / max(far, 0.01) * g * 0.09;
        }
        gl_Position.xy += push * vec2(1.0 / uAspect, 1.0) * w;
      }

      float a = smoothstep(0.12, 1.3, w) * exp(-pow(max(w, 0.0) / 21.0, 2.0)) * back * mix(0.35, 1.0, t);
      float lit = exp(-pow((aTag.x - uActive) * 1.5, 2.0));
      a *= mix(1.0, mix(0.2, 1.25, lit), uFocus);

      vDot = vec3(0.0, 0.0, 1.0);
      if (uPoint > 0.5) {
        float px = aLook.y * uPx * uFocal / max(w, 0.05);
        gl_PointSize = clamp(px * (1.0 + (ring + hot * 0.4) * step(aLook.y, 0.2)), 1.0, 420.0);
        vDot = vec3((gl_Position.xy / max(w, 0.05) * 0.5 + 0.5) * uSize, gl_PointSize);
        a *= min(px, 1.0) * mix(1.0, 0.13, smoothstep(0.2, 0.5, aLook.y));   // big ones are soft glows
      } else a *= aLook.y;

      int i = int(floor(aLook.x));
      vec3 c1 = uPal[0], c2 = uPal[0];
      for (int k = 0; k < 6; k++) { if (k == i) c1 = uPal[k]; if (k == i + 1) c2 = uPal[k]; }
      vCol = mix(c1, c2, fract(aLook.x));
      vA = a * uAlpha * (1.0 + (hot * 1.8 + ring * 4.0) * mix(1.0, 0.12, uPoint * smoothstep(0.1, 0.4, aLook.y)));
      vHot = min(hot * 0.25 + ring, 1.0);
      vPath = aTag.y;
      vSeed = uWrap > 0.0 || uPoint < 0.5 ? floor(seed * 5.0) / 5.0 : 0.0;
    }`;

  const FRAG = `
    precision highp float;
    uniform float uPoint, uTime, uDpr;
    uniform vec4 uQuiet;         // text to keep readable: centre, half size (px)
    uniform float uHush, uCalm;
    varying vec3 vCol;
    varying vec3 vDot;
    varying float vA, vPath, vSeed, vHot;
    void main() {
      float a = vA;
      // Measured by hand: some graphics drivers get gl_PointCoord wrong and draw squares
      if (uPoint > 0.5) a *= smoothstep(0.5, 0.08, length(gl_FragCoord.xy - vDot.xy) / max(vDot.z, 1.5));
      float d = length(max(abs(gl_FragCoord.xy - uQuiet.xy) - uQuiet.zw, 0.0));
      a *= mix(1.0, mix(0.07, 1.0, smoothstep(0.0, 110.0 * uDpr, d)), uHush);
      float fire = 0.0;                        // signals running along the fibres
      if (vPath > -0.5) {
        float s = fract(vPath - uTime * 0.32 + vSeed);
        fire = smoothstep(0.80, 0.97, s) * smoothstep(1.0, 0.985, s) * (1.0 - uCalm);
      }
      vec3 c = mix(vCol, vec3(1.0), max(fire, vHot) * 0.65);
      gl_FragColor = vec4(c, min(a * (1.0 + fire * 2.6), 1.0));
    }`;

  /* the solid brain: lit from the upper left, bright at its edges, signals in its grooves */
  const SKIN_V = `
    attribute vec3 aPos, aNorm;
    attribute vec2 aFold;      // crest, path
    uniform mat3 uSpin, uView;
    uniform vec3 uEye;
    uniform vec2 uShift;
    uniform float uAspect, uFocal, uTime;
    varying vec3 vPos, vNorm, vSight;
    varying vec2 vFold, vScr;
    void main() {
      vec3 p = aPos + 0.018 * sin(uTime * 0.7 + aPos.yzx * 1.7), r = uSpin * p, v = uView * (r - uEye);
      float w = -v.z;
      gl_Position = vec4(v.x * uFocal / uAspect + uShift.x * w, v.y * uFocal + uShift.y * w, w - 0.2, w);
      vScr = vec2(gl_Position.x * uAspect, gl_Position.y) / max(w, 0.05);
      vPos = aPos; vFold = aFold;
      vNorm = uView * (uSpin * aNorm);
      vSight = -v;
    }`;
  const SKIN_F = `
    precision highp float;
    uniform vec3 uPal[6], uTouch[2], uWave[3];
    uniform float uTime, uSolid, uBody;
    varying vec3 vPos, vNorm, vSight;
    varying vec2 vFold, vScr;
    float grain(vec3 p) { return fract(sin(dot(floor(p * 170.0), vec3(12.99, 78.23, 37.72))) * 43758.55); }
    void main() {
      if (grain(vPos) >= uSolid * smoothstep(-1.5, -1.0, vPos.y)) discard;   // comes and goes grain by grain, as does the end of the stem
      vec3 n = normalize(vNorm), e = normalize(vSight);
      float crest = min(vFold.x, 1.0);
      if (vFold.x > 1.5) {                               // the cerebellum's fine level ridges
        float s = vPos.y * 88.0 + sin(vPos.x * 9.0) * 1.3 + sin(vPos.z * 8.0) * 1.1;
        crest = 0.42 + 0.3 * smoothstep(0.0, 0.8, abs(sin(s)));
        n = normalize(n + vec3(0.0, 0.13 * cos(s) * sign(sin(s)), 0.0));
      }
      n = normalize(n + 0.07 * vec3(sin(vPos.y * 61.0 + sin(vPos.z * 43.0) * 2.0), sin(vPos.z * 57.0 + sin(vPos.x * 47.0) * 2.0), 0.0));   // living tissue, not plastic
      float face = abs(dot(n, e)), rim = pow(1.0 - face, 2.6);
      vec3 key = normalize(vec3(-0.45, 0.75, 0.55));
      float light = max(dot(n, key), 0.0), fill = max(dot(n, normalize(vec3(0.8, -0.1, 0.35))), 0.0);
      float gloss = pow(max(dot(n, normalize(key + e)), 0.0), 24.0);
      vec3 tint = mix(uPal[0], uPal[1], smoothstep(1.0, -0.9, vPos.z));
      float shade = mix(0.16, 1.0, crest);
      vec3 c = tint * (0.09 + 0.62 * light * light + 0.12 * light + 0.16 * fill) * shade;
      c += vec3(0.75, 0.85, 1.0) * gloss * 0.2 * shade;
      c *= uBody;
      c += mix(tint, vec3(0.7, 0.9, 1.0), 0.25) * rim * 0.85 * mix(0.5, 1.0, crest);
      float s = fract(vFold.y - uTime * 0.2), fire = smoothstep(0.72, 0.97, s) * smoothstep(1.0, 0.98, s);
      c += mix(uPal[1], vec3(1.0), 0.35) * fire * (1.0 - smoothstep(0.0, 0.5, crest)) * 0.95;
      float hot = 0.0;                                   // the reader's touch
      for (int k = 0; k < 2; k++) { vec2 d = vScr - uTouch[k].xy; hot += uTouch[k].z * exp(-dot(d, d) * 26.0) * 0.35; }
      for (int k = 0; k < 3; k++) { float far = length(vScr - uWave[k].xy) - uWave[k].z * 1.5; hot += exp(-far * far * 64.0 - uWave[k].z * 1.5); }
      c += mix(tint, vec3(1.0), 0.3) * hot * (0.25 + 0.75 * (1.0 - crest));
      gl_FragColor = vec4(c, 1.0);
    }`;

  const FLAT = 'attribute vec2 p; varying vec2 uv; void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
  const SKY = `
    precision highp float;
    varying vec2 uv;
    uniform vec3 night, glowA, glowB;
    uniform float time, wide, depth;
    float blob(vec2 at, float r) { float d = length((uv - at) * vec2(wide, 1.0)) / r; return exp(-d * d); }
    void main() {
      float a = blob(vec2(0.74 + 0.10 * sin(time * 0.11 + depth * 5.0), 0.60 + 0.12 * cos(time * 0.09 + depth * 7.0)), 0.62);
      float b = blob(vec2(0.18 + 0.10 * cos(time * 0.10 + depth * 6.0), 0.30 + 0.12 * sin(time * 0.12 + depth * 4.0)), 0.55);
      float room = mix(0.45, 1.0, smoothstep(0.5, 1.4, wide));      // the glows overlap on a narrow screen
      vec3 c = night + (glowA * a + glowB * b) * room;
      c *= 1.0 - 0.45 * pow(length(uv - 0.5) * 1.25, 2.0);
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 140.0;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const BLUR = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D tex;
    uniform vec2 dir;
    uniform float gain;
    void main() {
      vec3 c = texture2D(tex, uv).rgb * 0.227;
      c += (texture2D(tex, uv + dir * 1.385).rgb + texture2D(tex, uv - dir * 1.385).rgb) * 0.316;
      c += (texture2D(tex, uv + dir * 3.231).rgb + texture2D(tex, uv - dir * 3.231).rgb) * 0.0703;
      gl_FragColor = vec4(c * gain, 1.0);
    }`;

  function program(vs, fs, attribs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    });
    attribs.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    const u = { p };
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
    }
    return u;
  }
  let U, S, B, K;
  try {
    U = program(VERT, FRAG, ['aPos', 'aLook', 'aTag']);
    K = program(SKIN_V, SKIN_F, ['aPos', 'aNorm', 'aFold']);
    S = program(FLAT, SKY, ['p']);
    B = program(FLAT, BLUR, ['p']);
  } catch (err) { console.warn('3D scene disabled:', err.message); return giveUp(); }

  /* ---------- upload ---------- */
  function upload(m, extra) {
    if (m.skin) {
      const elements = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.faces), gl.STATIC_DRAW);
      extra = { elements, ne: m.faces.length, half: m.skin.length / 2 };
    }
    for (let i = m.pts.length - 1; i > 0; i--) {         // shuffled, so drawing fewer thins them evenly
      const j = Math.floor(Math.random() * (i + 1)), t = m.pts[i]; m.pts[i] = m.pts[j]; m.pts[j] = t;
    }
    const buffer = rows => {
      const data = new Float32Array(rows.length * STRIDE);
      rows.forEach((r, i) => data.set(r, i * STRIDE));
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    if (m.skin) extra.skin = buffer(m.skin);
    return Object.assign({ z0: m.z0, z1: m.z1, points: buffer(m.pts), lines: buffer(m.lin), np: m.pts.length, nl: m.lin.length }, extra);
  }
  const FIELD = upload(buildField(), { field: true }); await breath();
  const FIBRES = upload(buildFibres()); await breath();
  const STOPS = {};
  for (const [id, build] of Object.entries({ hero: buildBrain, about: buildNeuron, experience: buildNetwork, projects: buildTransformer, stack: buildSpace, contact: buildSynapse })) {
    STOPS[id] = upload(await build());
    await breath();
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const targets = [0, 1].map(() => ({ tex: gl.createTexture(), fb: gl.createFramebuffer(), depth: gl.createRenderbuffer() }));
  function sizeTargets(w, h) {
    targets.forEach(t => {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
      t.w = w; t.h = h;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---------- the camera at every stop ----------
     p runs 0..1 while the reader is at the stop. shift moves the subject
     aside for the text: [x, y] on wide screens; phones lift it instead.   */
  const CAMERA = {
    hero(p) {
      const k = ease(clamp((p - 0.12) / 0.88));
      return { eye: [0, lerp(0.15, 0.05, k), lerp(5.4, 0.35, k)], at: [0, 0, lerp(0, -3, k)], shift: [0.4 * (1 - k), 0], lift: 0.5 * (1 - k) };
    },
    about(p) {
      const a = lerp(0.42, -0.35, p);
      return { eye: [Math.sin(a) * 5.3, lerp(1.1, -0.1, p), NEURON[2] + Math.cos(a) * 5.3], at: NEURON, shift: [-0.42, 0], lift: 0.56 };
    },
    experience(p) {
      const k = step(p, 3), z = layerZ(1 + k);
      return { eye: [lerp(-3.1, -2.5, k / 2), 1.5, z + 4.9], at: [0.1, 0, z - 0.4], shift: [0.4, 0], lift: 0.56 };
    },
    projects(p) {
      if (p < 0.2) {                                    // the whole stack first
        const k = ease(clamp((p - 0.1) / 0.1));
        return { eye: mix3([4.6, 3, BLOCK_Z + 6.4], [2.5, 1.5, blockZ(0) + 4.7], k), at: mix3([0, -0.3, BLOCK_Z - 6], [0, 0.05, blockZ(0) - 0.6], k), shift: [-0.42, 0], lift: 0.56 };
      }
      const z = blockZ(step((p - 0.2) / 0.8, BLOCKS));
      return { eye: [2.5, 1.5, z + 4.7], at: [0, 0.05, z - 0.6], shift: [-0.42, 0], lift: 0.56 };
    },
    stack(p) {
      const k = step(p, 5), i = Math.min(3, Math.floor(k)), c = mix3(CENTRES[i], CENTRES[i + 1], k - i);
      return { eye: add(c, [0.7, 0.35, 4]), at: c, shift: [0.42, 0], lift: 0.56 };
    },
    contact() { return { eye: [Math.sin(time * 0.15) * 0.5, 0.35, GAP[2] + 7.4], at: GAP, shift: [0, 0.4], lift: 0.56 }; },
  };
  // Rest on each of n parts, moving quickly between them
  function step(p, n) {
    const x = clamp(p) * n - 0.5, i = Math.floor(x);
    return clamp(i + ease(clamp((x - i - 0.28) / 0.44)), 0, n - 1);
  }

  /* ---------- labels pinned to things in the world ---------- */
  const layerEl = document.getElementById('labels');
  const labels = [];
  let still = false, turn = 0;                            // turn: how far the brain has spun by itself
  function label(text, stop, hue, group, at, big) {
    const el = document.createElement('span');
    el.className = 'label' + (big ? ' label--chip' : '');
    el.style.setProperty('--c', `var(--dot-${hue + 1})`);
    el.textContent = text;
    layerEl.append(el);
    const l = { el, text, stop, group, at, shown: -1 };
    labels.push(l);
    return l;
  }
  const open = (l, skill) => {                            // a label that leads to a skill in the list
    l.el.classList.add('label--open');
    l.el.addEventListener('pointerenter', () => { still = true; });     // holds still to be clicked
    l.el.addEventListener('pointerleave', () => { still = false; });
    l.el.addEventListener('click', () => document.dispatchEvent(new CustomEvent('skill:open', { detail: skill })));
  };
  ['Deep Learning', 'Generative AI', 'Computer Vision', 'NLP', 'Machine Learning'].forEach((t, i) => {
    const y = 1.3 - i * 0.6, a = i * 2.4 + 0.5, r = 1.95 - Math.abs(y) * 0.35;
    const p = [Math.cos(a) * r, y, Math.sin(a) * r];
    open(label(t, 'hero', [1, 2, 3, 0, 4][i], 0, () => spin(p), true), ['TensorFlow', 'Claude', 'OpenCV', 'NLP', 'scikit-learn'][i]);
  });
  if (!small.matches) {
    ['Current', 'equivalent', 'of', 'IPC', '420', '?'].forEach((t, i) =>
      label(t, 'projects', 1, i, () => [tokenX(i), TOKEN_Y - 0.36, blockZ(clamp(state.active, 0, BLOCKS - 1))]));
  }
  skillEls.forEach((list, g) => list.forEach((t, i) => {    // phones have room only for the chosen one
    const p = skillAt(g, i, list.length);
    const l = label(t, 'stack', HUE_OF[g], g, () => add(p, [0, -0.17, 0]));
    l.skill = true;
    open(l, t);
  }));

  /* ---------- state ---------- */
  let W, H, dpr, maxDpr = 2, time = 0, last = 0, frameId = 0, alive = true, slow = 0, thin = 1, bloom = true;
  let smooth = window.scrollY, speed = 0, formed = 0;
  let intro = root.classList.contains('intro') ? 1 : 0;   // 1: brain in the middle, 0: in its place
  const state = { active: 0, spin: [1, 0, 0, 0, 1, 0, 0, 0, 1], stop: 'hero' };
  const spin = p => { const m = state.spin; return [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]]; };

  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      sizeTargets(Math.max(2, w >> 2), Math.max(2, h >> 2));
    }
  }

  const read = v => {                                     // a colour from style.css
    const n = parseInt(getComputedStyle(root).getPropertyValue(v).trim().slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255].map(c => c / 255);
  };
  const GLOW = [read('--glow-a'), read('--glow-b')], NIGHT = [0.012, 0.012, 0.032];
  [U, K].forEach(u => { gl.useProgram(u.p); gl.uniform3fv(u.uPal, [1, 2, 3, 4, 5, 6].flatMap(n => read(`--dot-${n}`))); });

  /* ---------- input ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const drag  = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vel: 0, far: 0 };
  const orbit = { yaw: 0, pitch: 0 };                     // looking around a stop; settles back when released
  const glow  = { x: 0, y: 0, on: 0, want: 0 };           // the cursor
  const waves = [0, 1, 2].map(() => ({ x: 0, y: 0, born: -99 }));
  const pick  = { name: null, hover: null, wave: null, x: 0, y: 0, on: 0, lit: false };
  const toScreen = (x, y) => [(x / W * 2 - 1) * W / H, 1 - y / H * 2];
  function fire(x, y) {                                   // a shockwave through the neurons
    const [sx, sy] = toScreen(x, y);
    waves.unshift(Object.assign(waves.pop(), { x: sx, y: sy, born: time }));
  }
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || drag.on) { [glow.x, glow.y] = toScreen(e.clientX, e.clientY); glow.want = 1; }
    if (e.pointerType === 'mouse') { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; }
    if (!drag.on) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.far += Math.abs(dx) + Math.abs(dy);
    if (state.stop === 'hero') {                          // the brain itself turns
      drag.vel = dx * 0.008;
      drag.yaw += drag.vel;
      drag.pitch = clamp(drag.pitch + dy * 0.006, -0.9, 0.9);
    } else {
      orbit.yaw = clamp(orbit.yaw - dx * 0.004, -1.1, 1.1);
      orbit.pitch = clamp(orbit.pitch + dy * 0.003, -0.5, 0.6);
    }
    drag.x = e.clientX; drag.y = e.clientY;
  }, { passive: true });
  document.querySelector('main').addEventListener('pointerdown', e => {
    if (e.target.closest('.panel__body') || intro || e.button) return;
    drag.on = true; drag.far = 0; drag.x = e.clientX; drag.y = e.clientY; drag.vel = 0;
    root.classList.add('dragging');
  });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => {
    if (drag.on && t === 'pointerup' && drag.far < 8) {   // a click, not a drag
      fire(e.clientX, e.clientY);
      document.dispatchEvent(new CustomEvent('scene:fire', { detail: 1 - e.clientY / H }));   // heard by sound.js
    }
    if (e.pointerType !== 'mouse') glow.want = 0;
    drag.on = false;
    root.classList.remove('dragging');
  }));
  root.addEventListener('pointerleave', () => { glow.want = 0; });

  // From the skills list and the example questions (main.js)
  document.addEventListener('skill:hover', e => { pick.hover = e.detail; });
  document.addEventListener('skill:pick', e => {
    pick.name = e.detail;
    pick.wave = labels.find(l => l.skill && l.text === e.detail) || null;
    labels.forEach(l => l.el.classList.toggle('on', Boolean(l.skill && l.text === e.detail)));
  });
  const tokens = labels.filter(l => l.stop === 'projects');
  document.addEventListener('question:ask', e => tokens.forEach((l, i) => { l.el.textContent = e.detail[i]; }));
  document.addEventListener('question:step', e => { pick.wave = tokens[e.detail % TOKENS] || null; });

  /* ---------- frame ---------- */
  function bind(buf, from = 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, at], i) => gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, from * STRIDE * 4 + at));
  }
  function flat(u) {
    gl.useProgram(u.p);
    gl.disable(gl.DEPTH_TEST);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function drawWorld(cam, view, focal, scale) {          // scale: size of the target against the screen
    const seen = 1 - intro, shell = clamp((cam.eye[2] - 2) / 2);
    const touch = [glow.x, glow.y, glow.on * seen, pick.x, pick.y, pick.on], shocks = waves.flatMap(v => [v.x, v.y, Math.min(9, time - v.born)]);
    [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i));
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // The solid brain goes first; it dissolves into neurons as the camera dives in
    const solid = clamp((formed - 0.62) / 0.38) * clamp((cam.eye[2] - 2.1) / 1.5);
    if (solid > 0) {
      gl.useProgram(K.p);
      gl.disable(gl.BLEND);
      gl.uniformMatrix3fv(K.uSpin, false, state.spin); gl.uniformMatrix3fv(K.uView, false, view);
      gl.uniform3fv(K.uEye, cam.eye); gl.uniform2fv(K.uShift, cam.shift);
      gl.uniform1f(K.uAspect, W / H); gl.uniform1f(K.uFocal, focal); gl.uniform1f(K.uTime, time);
      gl.uniform1f(K.uSolid, solid); gl.uniform1f(K.uBody, scale < 1 ? 0.12 : 1);         // only its edges and signals bloom
      gl.uniform3fv(K.uTouch, touch); gl.uniform3fv(K.uWave, shocks);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, STOPS.hero.elements);
      [0, STOPS.hero.half].forEach(from => { bind(STOPS.hero.skin, from); gl.drawElements(gl.TRIANGLES, STOPS.hero.ne, gl.UNSIGNED_SHORT, 0); });
    }
    gl.depthMask(false);                                 // what glows is hidden by it, but hides nothing

    gl.useProgram(U.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniformMatrix3fv(U.uView, false, view);
    gl.uniform3fv(U.uEye, cam.eye);
    gl.uniform2fv(U.uShift, cam.shift);
    gl.uniform1f(U.uAspect, W / H);
    gl.uniform1f(U.uFocal, focal);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uDpr, dpr * scale);
    gl.uniform2f(U.uSize, scale < 1 ? targets[0].w : canvas.width, scale < 1 ? targets[0].h : canvas.height);
    gl.uniform1f(U.uPx, H * dpr * scale / 2);
    const q = trip.quiet();
    gl.uniform4f(U.uQuiet, q.x * dpr * scale, (H - q.y) * dpr * scale, q.w * dpr * scale, q.h * dpr * scale);
    gl.uniform1f(U.uHush, q.on * (1 - intro));   // the text is not there yet during the intro

    gl.uniform3fv(U.uTouch, touch);
    gl.uniform3fv(U.uWave, shocks);

    const draw = (m, o) => {
      gl.uniformMatrix3fv(U.uSpin, false, o.spin || IDENTITY);
      gl.uniform3f(U.uAt, 0, 0, 0);
      gl.uniform1f(U.uForm, o.form === undefined ? 1 : o.form);
      gl.uniform1f(U.uShell, o.shell || 0);
      gl.uniform1f(U.uCalm, o.calm || 0);                  // how much to hold the signals back
      gl.uniform1f(U.uActive, o.active || 0);
      gl.uniform1f(U.uFocus, o.focus || 0);
      gl.uniform1f(U.uWrap, o.wrap || 0);
      gl.uniform1f(U.uPoint, 0);
      gl.uniform1f(U.uAlpha, o.lines * 0.62);
      bind(m.lines); gl.drawArrays(gl.LINES, 0, m.nl);
      gl.uniform1f(U.uPoint, 1);
      gl.uniform1f(U.uAlpha, o.points * 0.85);
      bind(m.points); gl.drawArrays(gl.POINTS, 0, Math.floor(m.np * thin));
    };

    draw(FIELD, { wrap: WRAP, points: 0.75, lines: 0.45 });
    draw(FIBRES, { points: 0.6 * (1 - intro), lines: 0.5 * (1 - intro) });
    Object.entries(STOPS).forEach(([id, m]) => {
      if (m.z1 > cam.eye[2] + 1 || m.z0 < cam.eye[2] - 40) return;
      const form = id === 'hero' ? formed : 1 - clamp((cam.eye[2] - m.z0 - 8) / 13);
      const o = { form, points: 1, lines: clamp(form * 3 - 2) };
      if (id === 'hero') { o.spin = state.spin; o.shell = shell * solid; o.calm = 0.8; o.points = lerp(lerp(0.4, 0.8, shell), 0.3, solid); o.lines *= 1 - solid; }
      if (id === state.stop && state.focus) { o.active = state.active + (id === 'experience' ? 1 : 0); o.focus = state.focus; }
      draw(m, o);
    });
  }

  function placeLabels(cam, view, focal, at) {
    pick.lit = false;
    labels.forEach(l => {
      let o = 0;
      if (l.stop === at.id && at.travel < 0.4) {
        const v = l.at(), d = [v[0] - cam.eye[0], v[1] - cam.eye[1], v[2] - cam.eye[2]];
        const x = view[0] * d[0] + view[3] * d[1] + view[6] * d[2], y = view[1] * d[0] + view[4] * d[1] + view[7] * d[2];
        const w = -(view[2] * d[0] + view[5] * d[1] + view[8] * d[2]);
        if (w > 0.6) {
          const half = (l.el.offsetWidth || 80) / 2 + 8;
          const px = (x * focal / (W / H) / w + cam.shift[0] + 1) * W / 2, py = (1 - y * focal / w - cam.shift[1]) * H / 2;
          if (at.id === 'hero') o = clamp(1 - at.p * 5) * clamp(1 - intro * 5) * clamp(formed * 3 - 2) * (0.45 + 0.55 * clamp((v[2] + 1.6) / 3.2));
          else if (at.id === 'projects') o = clamp((at.p - 0.17) * 20) * clamp(1 - at.travel * 4);
          else if (small.matches && l.text !== pick.name) o = 0;
          else o = clamp(1.4 - Math.abs(l.group - state.active) * 3) * clamp(1 - at.travel * 4);
          const q = trip.quiet();                         // never on top of the text
          if (px + half > q.x - q.w && px - half < q.x + q.w && py > q.y - q.h - 20 && py < q.y + q.h + 20) o = 0;
          if (o > 0.6 && l.skill && l.text === (pick.hover || pick.name)) { [pick.x, pick.y] = toScreen(px, py - 24); pick.lit = true; }
          if (o > 0.6 && l === pick.wave && Math.abs(smooth - window.scrollY) < 40) { fire(px, py - 24); pick.wave = null; }
          const cx = at.id === 'hero' ? clamp(px, half, W - half) : px;
          if (o > 0) l.el.style.transform = `translate(${cx.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      if (Math.abs(o - l.shown) > 0.01 || (o === 0) !== (l.shown === 0)) { l.el.style.opacity = o.toFixed(2); if (o <= 0.3 && l.el.matches('.live:hover')) still = false; l.el.classList.toggle('live', o > 0.3); l.shown = o; }
    });
  }

  function frame(now) {
    frameId = 0;
    if (!alive) return;
    const raw = now - last, dt = Math.min(raw, 60) / 1000;
    last = now;
    time += dt;

    // The camera glides after the scroll position
    const before = smooth;
    smooth = lerp(smooth, window.scrollY, 1 - Math.exp(-dt * 6));
    if (Math.abs(smooth - window.scrollY) < 0.3) smooth = window.scrollY;
    speed = lerp(speed, clamp(Math.abs(smooth - before) / Math.max(dt, 0.001) / H / 2.5), 1 - Math.exp(-dt * 6));

    if (!still) {
      turn += dt * 0.2;
      mouse.sx = lerp(mouse.sx, mouse.x, 1 - Math.exp(-dt * 4));
      mouse.sy = lerp(mouse.sy, mouse.y, 1 - Math.exp(-dt * 4));
    }
    if (!drag.on) { drag.yaw += drag.vel; drag.vel *= 0.95; }
    const soon = 1 - Math.exp(-dt * 7);
    glow.on = lerp(glow.on, glow.want, soon);
    pick.on = lerp(pick.on, pick.lit ? 1 : 0, soon);
    if (!drag.on) { orbit.yaw *= Math.exp(-dt * 1.6); orbit.pitch *= Math.exp(-dt * 1.6); }
    formed = Math.min(1, formed + Math.min(raw, 100) / 1900);
    if (!root.classList.contains('intro')) intro = Math.max(0, intro - Math.min(raw, 100) / 1300);

    // Where are we, and what does the camera see from there?
    const at = trip.at(smooth), here = CAMERA[at.id](at.p);
    const phone = W / H < 0.9, side = c => phone ? [0, c.lift] : c.shift;
    let cam = { eye: here.eye, at: here.at, shift: side(here) };
    if (at.travel > 0 && at.next) {
      const k = ease(at.travel), there = CAMERA[at.next](0), s = side(there);
      cam = { eye: mix3(here.eye, there.eye, k), at: mix3(here.at, there.at, k), shift: [lerp(cam.shift[0], s[0], k), lerp(cam.shift[1], s[1], k)] };
    }
    if (phone) cam.eye = add(cam.at, add(cam.eye, cam.at, -1), at.id === 'hero' ? 1 + 0.7 * (1 - at.p) * (1 - ease(intro)) + 0.35 * ease(intro) : 1.45);
    const k = ease(intro);
    cam.shift = [cam.shift[0] * (1 - k), lerp(cam.shift[1], 0.22, k)];
    if (at.id !== 'hero') {                               // dragged: swing around what is in view
      const d = add(cam.eye, cam.at, -1), flat = Math.hypot(d[0], d[2]), r = Math.hypot(...d), calm = 1 - at.travel;
      const a = Math.atan2(d[0], d[2]) + orbit.yaw * calm, b = clamp(Math.atan2(d[1], flat) + orbit.pitch * calm, -1.2, 1.2);
      cam.eye = add(cam.at, [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r]);
    }
    cam.eye = add(cam.eye, [mouse.sx * 0.22, -mouse.sy * 0.16, 0]);

    const fwd = unit(add(cam.at, cam.eye, -1)), roll = Math.sin(at.travel * Math.PI) * 0.16;
    const right = unit(cross(fwd, [Math.sin(roll), Math.cos(roll), 0])), up = cross(right, fwd);
    const view = [right[0], up[0], -fwd[0], right[1], up[1], -fwd[1], right[2], up[2], -fwd[2]];
    const focal = FOCAL * (1 - 0.22 * speed);            // widens as it speeds up

    const yaw = turn + 0.9 + drag.yaw, pitch = 0.14 + drag.pitch;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    state.spin = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];

    const parts = { experience: 3, stack: 5 }[at.id];
    state.stop = at.id;
    state.active = parts ? step(at.p, parts) : at.id === 'projects' ? step((at.p - 0.2) / 0.8, BLOCKS) : 0;
    state.focus = parts ? 1 - at.travel : at.id === 'projects' ? clamp((at.p - 0.12) * 12) * (1 - at.travel) : 0;

    // Sky, world, then a soft bloom over it
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    flat(S);
    gl.uniform3fv(S.night, NIGHT);
    gl.uniform3fv(S.glowA, GLOW[0]);
    gl.uniform3fv(S.glowB, GLOW[1]);
    gl.uniform1f(S.time, time); gl.uniform1f(S.wide, W / H); gl.uniform1f(S.depth, at.whole);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    drawWorld(cam, view, focal, 1);

    if (bloom) {
      const [a, b] = targets;
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
      gl.viewport(0, 0, a.w, a.h);
      gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      drawWorld(cam, view, focal, a.w / canvas.width);
      gl.disable(gl.BLEND);
      flat(B);
      const pass = (from, to, x, y, gain) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
        gl.bindTexture(gl.TEXTURE_2D, from.tex);
        gl.uniform2f(B.dir, x / a.w, y / a.h); gl.uniform1f(B.gain, gain);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      pass(a, b, 1, 0, 1); pass(b, a, 0, 1, 1); pass(a, b, 2.2, 0, 1);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pass(b, null, 0, 2.2, 0.95);
    }
    placeLabels(cam, view, focal, at);

    // Step quality down if the device can't keep up
    if (raw < 250) {
      slow = raw > 27 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) {
        slow = 0;
        if (maxDpr > 1.25) { maxDpr = 1.25; layout(); }
        else if (bloom) bloom = false;
        else if (maxDpr > 1) { maxDpr = 1; layout(); }
        else thin = Math.max(0.35, thin * 0.75);
      }
    }
    request();
  }
  function request() { if (!frameId && alive) frameId = requestAnimationFrame(frame); }

  /* ---------- start ---------- */
  smooth = window.scrollY;
  layout();
  window.addEventListener('resize', layout);
  canvas.addEventListener('webglcontextlost', () => {     // back to an ordinary page
    alive = false;
    root.classList.remove('journey');
    trip.layout();
  });
  request();
})();
