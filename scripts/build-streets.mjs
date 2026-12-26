// Extrai a malha de ruas dos traços claros da imagem e grava data/streets.json.
// Uso: node scripts/build-streets.mjs [arquivo-svg-de-conferencia]
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  BRIDGES,
  DISTRICT_IDS,
  DISTRICT_POLYGONS,
  FERRY,
  RIVER_POLYGON,
  insidePolygon,
} from '../src/districts/geometry.ts';
import { STREET_ANCHORS } from '../src/locations/anchors.ts';

const W = 1536,
  H = 1024,
  SPACING = 21,
  REACH = 44;
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
const src =
  'data:image/webp;base64,' + readFileSync('public/maps/londres-1859.webp').toString('base64');
const b64 = await page.evaluate(
  async ([src, W, H]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    let s = '';
    for (let i = 0; i < W * H; i++)
      s += String.fromCharCode((d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10);
    return btoa(s);
  },
  [src, W, H],
);
await browser.close();
const lum = Buffer.from(b64, 'base64');

// Contraste local: rua = mais clara que a vizinhança.
const integral = new Float64Array((W + 1) * (H + 1));
for (let y = 0; y < H; y++)
  for (let x = 0, row = 0; x < W; x++) {
    row += lum[y * W + x];
    integral[(y + 1) * (W + 1) + x + 1] = integral[y * (W + 1) + x + 1] + row;
  }
const mean = (x, y, r) => {
  const x0 = Math.max(0, x - r),
    y0 = Math.max(0, y - r),
    x1 = Math.min(W, x + r + 1),
    y1 = Math.min(H, y + r + 1);
  const I = (a, b) => integral[b * (W + 1) + a];
  return (I(x1, y1) - I(x0, y1) - I(x1, y0) + I(x0, y0)) / ((x1 - x0) * (y1 - y0));
};

// Rótulos e ícones claros não são ruas.
const LABELS = [
  [558, 138, 665, 165],
  [403, 158, 540, 185],
  [220, 328, 332, 356],
  [416, 368, 492, 390],
  [607, 372, 733, 396],
  [702, 425, 834, 450],
  [426, 490, 573, 516],
  [596, 484, 727, 511],
  [908, 238, 1016, 266],
  [985, 411, 1132, 441],
  [126, 638, 274, 669],
  [417, 671, 491, 696],
  [181, 723, 287, 748],
  [634, 615, 720, 639],
  [598, 834, 725, 860],
  [669, 791, 802, 818],
  [414, 886, 522, 911],
  [946, 869, 1081, 900],
  [536, 190, 622, 240],
  [804, 210, 880, 265],
  [292, 374, 380, 430],
  [592, 440, 694, 468],
  [1052, 366, 1140, 392],
  [252, 588, 400, 618],
  [622, 710, 700, 768],
  [946, 760, 1030, 816],
  [538, 382, 577, 420],
  [778, 464, 818, 503],
  [1099, 304, 1139, 343],
  [701, 98, 741, 138],
  [768, 276, 810, 316],
  [274, 492, 313, 526],
  [435, 637, 468, 672],
  [907, 824, 942, 862],
  [390, 880, 414, 912],
];
const blocked = new Uint8Array(W * H);
for (const [a, b, c, d] of LABELS)
  for (let y = b; y < d; y++) blocked.fill(1, y * W + a, y * W + c);
const land = new Int8Array(W * H).fill(-1);
for (let y = 0; y < H; y++)
  for (let x = 40; x < 1250; x++)
    land[y * W + x] = DISTRICT_IDS.findIndex((id) => insidePolygon(x, y, DISTRICT_POLYGONS[id]));
const score = new Float32Array(W * H);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++)
    if (land[y * W + x] >= 0 && !blocked[y * W + x])
      score[y * W + x] = Math.max(0, Math.min(1, (mean(x, y, 1) - mean(x, y, 7)) / 28));
const cost = (i) => (land[i] < 0 ? Infinity : blocked[i] ? 9 : 1 + 6 * (1 - score[i]) ** 2);

const nodes = [];
const far = (x, y, d) => nodes.every((n) => (n[0] - x) ** 2 + (n[1] - y) ** 2 >= d * d);
for (const b of [...BRIDGES, FERRY]) nodes.push([...b.north], [...b.south]);
const fixedCount = nodes.length;
for (const [x, y] of STREET_ANCHORS) if (far(x, y, 6)) nodes.push([x, y]);
const candidates = [];
for (let i = 0; i < W * H; i++) if (score[i] > 0.45) candidates.push(i);
candidates.sort((a, b) => score[b] - score[a] || a - b);
for (const i of candidates) {
  const x = i % W,
    y = (i / W) | 0;
  if (far(x, y, SPACING)) nodes.push([x, y]);
}

const owner = new Map(nodes.map(([x, y], i) => [Math.round(y) * W + Math.round(x), i]));
function reach(from, limit) {
  const [sx, sy] = nodes[from].map(Math.round);
  const dist = new Map([[sy * W + sx, 0]]),
    prev = new Map(),
    heap = [[0, sy * W + sx]],
    found = [],
    done = new Set();
  while (heap.length) {
    let m = 0;
    for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[m][0]) m = k;
    const [d, i] = heap[m];
    heap[m] = heap[heap.length - 1];
    heap.pop();
    if (done.has(i)) continue;
    done.add(i);
    const hit = owner.get(i);
    if (hit !== undefined && hit !== from) {
      const path = [];
      for (let c = i; c !== undefined; c = prev.get(c)) path.push([c % W, (c / W) | 0]);
      found.push([hit, path.reverse()]);
      continue;
    }
    const x = i % W,
      y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx,
          ny = y + dy,
          n = ny * W + nx;
        if (Math.hypot(nx - sx, ny - sy) > limit) continue;
        const nd = d + Math.hypot(dx, dy) * cost(n);
        if (nd < (dist.get(n) ?? Infinity)) {
          dist.set(n, nd);
          prev.set(n, i);
          heap.push([nd, n]);
        }
      }
  }
  return found;
}
const len = (p) =>
  p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const simplify = (p) => {
  const out = [p[0]];
  for (let i = 4; i < p.length - 2; i += 4) out.push(p[i]);
  out.push(p[p.length - 1]);
  return out;
};
const edges = new Map();
const link = (a, b, pts, id) => {
  const [i, j, p] = a < b ? [a, b, pts] : [b, a, [...pts].reverse()];
  const k = `${i}-${j}`;
  if (!edges.has(k) || id) edges.set(k, { a: i, b: j, pts: p, ...(id ? { id } : {}) });
};
for (let i = 0; i < nodes.length; i++)
  for (const [j, path] of reach(i, REACH))
    if (len(path) <= 1.45 * Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]) + 4)
      link(i, j, simplify(path));
[...BRIDGES, FERRY].forEach((b, k) => link(k * 2, k * 2 + 1, [b.north, b.south], b.id));

// Mantém só o componente principal.
const adj = nodes.map(() => []);
for (const e of edges.values()) {
  adj[e.a].push(e.b);
  adj[e.b].push(e.a);
}
const comp = new Int32Array(nodes.length).fill(-1);
const sizes = [];
nodes.forEach((_, s) => {
  if (comp[s] >= 0) return;
  const st = [s];
  let n = 0;
  comp[s] = sizes.length;
  while (st.length) {
    const c = st.pop();
    n++;
    for (const o of adj[c])
      if (comp[o] < 0) {
        comp[o] = sizes.length;
        st.push(o);
      }
  }
  sizes.push(n);
});
const main = sizes.indexOf(Math.max(...sizes));
const lost = nodes.filter((_, i) => comp[i] !== main);
console.log({
  nodes: nodes.length,
  edges: edges.size,
  componentes: sizes.sort((a, b) => b - a).slice(0, 8),
  perdidos: lost.slice(0, 12),
});
const lostAnchors = nodes
  .slice(0, fixedCount + STREET_ANCHORS.length)
  .filter((_, i) => comp[i] !== main);
if (lostAnchors.length) console.log('ANCORAS PERDIDAS', lostAnchors);
const map = new Map();
const outNodes = [];
nodes.forEach((n, i) => {
  if (comp[i] === main) {
    map.set(i, outNodes.length);
    outNodes.push(n.map(Math.round));
  }
});
const outEdges = [...edges.values()]
  .filter((e) => map.has(e.a) && map.has(e.b))
  .map((e) => ({
    a: map.get(e.a),
    b: map.get(e.b),
    pts: e.pts.flat().map(Math.round),
    ...(e.id ? { id: e.id } : {}),
  }));
writeFileSync('data/streets.json', JSON.stringify({ nodes: outNodes, edges: outEdges }) + '\n');
if (process.argv[2]) {
  const poly = (p, c) =>
    `<polygon points="${p.join(' ')}" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-width="2"/>`;
  writeFileSync(
    process.argv[2],
    DISTRICT_IDS.map((id, i) => poly(DISTRICT_POLYGONS[id], `hsl(${i * 45} 100% 50%)`)).join('') +
      poly(RIVER_POLYGON, '#0ff') +
      outEdges
        .map(
          (e) =>
            `<polyline points="${e.pts}" fill="none" stroke="${e.id ? '#0f0' : '#f00'}" stroke-width="${e.id ? 3 : 1}"/>`,
        )
        .join('') +
      outNodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#ff0"/>`).join(''),
  );
}
