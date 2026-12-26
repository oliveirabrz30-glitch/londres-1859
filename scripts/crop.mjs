// Recorta partes do mapa com grade de coordenadas: node scripts/crop.mjs saida.png x y largura altura escala [overlay.json]
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [out, x, y, w, h, s, overlay] = process.argv.slice(2);
const [X, Y, W, H, S] = [x, y, w, h, s].map(Number);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: W * S, height: H * S } });
const img =
  'data:image/webp;base64,' + readFileSync('public/maps/londres-1859.webp').toString('base64');
const over = overlay ? readFileSync(overlay, 'utf8') : '';
let g = '';
for (let i = Math.ceil(X / 50) * 50; i < X + W; i += 50)
  g += `<line x1="${i}" x2="${i}" y1="0" y2="2000" stroke="#f0f" stroke-width=".4"/><text x="${i + 1}" y="${Y + 8}" font-size="8" fill="#f0f">${i}</text>`;
for (let i = Math.ceil(Y / 50) * 50; i < Y + H; i += 50)
  g += `<line y1="${i}" y2="${i}" x1="0" x2="2000" stroke="#f0f" stroke-width=".4"/><text x="${X + 1}" y="${i - 1}" font-size="8" fill="#f0f">${i}</text>`;
await p.setContent(
  `<body style="margin:0"><svg width="${W * S}" height="${H * S}" viewBox="${X} ${Y} ${W} ${H}"><image href="${img}"/>${over}${over ? '' : g}</svg>`,
);
console.log(
  await p.evaluate(async (src) => {
    const i = new Image();
    i.src = src;
    await i.decode();
    return [i.naturalWidth, i.naturalHeight];
  }, img),
);
await p.screenshot({ path: out });
await b.close();
