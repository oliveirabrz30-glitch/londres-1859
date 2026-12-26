// Copia do mapa os nomes dos setores para uma camada transparente, que fica acima dos ícones.
// Uso: node scripts/build-labels.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/** [x0, y0, x1, y1] em pixels do mapa. */
const PLAQUES = [
  [556, 137, 672, 167],
  [908, 238, 1016, 267],
  [219, 328, 333, 357],
  [595, 484, 728, 512],
  [983, 413, 1133, 442],
  [126, 640, 274, 669],
  [669, 791, 802, 819],
];
const LETTERING = [
  [532, 186, 626, 242],
  [800, 208, 882, 266],
  [288, 371, 382, 431],
  [588, 440, 698, 468],
  [1048, 366, 1144, 394],
  [250, 588, 402, 620],
  [618, 709, 702, 767],
  [943, 759, 1030, 816],
];
const map = `data:image/webp;base64,${readFileSync('public/maps/londres-1859.webp').toString('base64')}`;
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
const out = await page.evaluate(
  async ({ map, PLAQUES, LETTERING }) => {
    const image = new Image();
    image.src = map;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const k = canvas.width / 1536;
    const c = canvas.getContext('2d');
    // Primeiro a máscara, de borda macia; depois o mapa entra só dentro dela.
    for (const [list, blur, grow] of [
      [PLAQUES, 1, 0],
      [LETTERING, 4, 2],
    ]) {
      c.filter = `blur(${blur * k}px)`;
      for (const [x0, y0, x1, y1] of list) {
        c.beginPath();
        c.roundRect(
          (x0 - grow) * k,
          (y0 - grow) * k,
          (x1 - x0 + 2 * grow) * k,
          (y1 - y0 + 2 * grow) * k,
          (grow + 2) * 2 * k,
        );
        c.fill();
      }
    }
    c.filter = 'none';
    c.globalCompositeOperation = 'source-in';
    c.drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.92);
  },
  { map, PLAQUES, LETTERING },
);
await browser.close();
writeFileSync('public/maps/nomes-setores.webp', Buffer.from(out.split(',')[1], 'base64'));
