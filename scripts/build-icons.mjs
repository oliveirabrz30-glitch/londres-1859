// Recorta a folha de ícones do criador (art/) em public/icons/. Uso: node scripts/build-icons.mjs [contato.png]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/** [x, y, largura, altura] na folha de 1500 × 1000. */
const CUT = {
  'pino-neutro': [24, 187, 66, 88],
  'pino-informacao': [100, 187, 64, 88],
  'pino-missao': [172, 187, 64, 88],
  'pino-evento': [244, 187, 64, 88],
  'pino-perigo': [317, 187, 64, 88],
  'pino-sobrenatural': [389, 187, 64, 88],
  palacio: [482, 186, 91, 88],
  parlamento: [574, 174, 85, 102],
  'st-paul': [663, 175, 100, 101],
  relogio: [771, 176, 62, 100],
  torre: [843, 182, 90, 92],
  teatro: [937, 189, 86, 83],
  fabrica: [1026, 164, 86, 108],
  hospital: [1114, 181, 89, 91],
  estacao: [1205, 187, 88, 87],
  porto: [1294, 176, 97, 98],
  ogrm: [1397, 181, 78, 91],
  trem: [21, 384, 114, 85],
  carruagem: [133, 402, 93, 66],
  omnibus: [232, 394, 82, 75],
  barco: [320, 380, 98, 87],
  navio: [410, 368, 88, 98],
  balsa: [498, 419, 72, 48],
  vampiro: [20, 558, 107, 92],
  lobisomem: [126, 558, 86, 92],
  espectro: [214, 558, 78, 92],
  aquatica: [296, 557, 82, 92],
  demonio: [380, 555, 88, 94],
  fada: [470, 556, 85, 93],
  automato: [556, 557, 82, 92],
  homunculo: [641, 557, 80, 92],
  sombra: [725, 558, 78, 88],
  conflito: [826, 560, 80, 86],
  investigacao: [911, 560, 78, 86],
  ritual: [995, 560, 80, 86],
  experimento: [1080, 560, 78, 86],
  desaparecimento: [1163, 560, 75, 86],
  noticia: [1242, 560, 75, 86],
  missao: [1319, 561, 80, 85],
  ocorrencia: [1402, 561, 71, 85],
  dia: [21, 748, 66, 66],
  noite: [88, 751, 58, 60],
  nublado: [146, 754, 61, 50],
  chuva: [207, 751, 60, 62],
  tempestade: [266, 751, 61, 63],
  neblina: [327, 754, 60, 57],
  neve: [388, 754, 46, 56],
  lua: [434, 754, 58, 56],
  seguranca: [518, 750, 54, 62],
  hostil: [576, 750, 57, 62],
  influencia: [633, 751, 57, 60],
  comercio: [690, 752, 57, 60],
  populacao: [746, 752, 57, 60],
  saude: [802, 752, 55, 60],
  tempo: [860, 750, 42, 62],
  incendio: [906, 750, 57, 62],
  coroa: [986, 737, 79, 77],
  'emblema-ogrm': [1068, 737, 80, 80],
  igreja: [1155, 737, 74, 77],
  industria: [1234, 737, 76, 77],
  corvo: [1314, 737, 78, 77],
  ordem: [1396, 737, 76, 77],
  'ponto-bairro': [341, 883, 68, 68],
  'ponto-residencia': [416, 883, 69, 68],
  'ponto-loja': [488, 883, 69, 68],
  'ponto-taverna': [562, 884, 64, 66],
  'ponto-biblioteca': [630, 884, 67, 66],
  'ponto-universidade': [701, 884, 68, 66],
  'ponto-hospital': [775, 883, 68, 68],
  'ponto-industria': [849, 882, 68, 69],
  'ponto-armazem': [924, 881, 68, 70],
  'ponto-igreja': [999, 881, 56, 70],
  'ponto-parque': [1063, 879, 75, 73],
  'ponto-ponte': [1149, 880, 80, 72],
  'ponto-ruina': [1239, 880, 73, 72],
  'ponto-caverna': [1319, 881, 75, 71],
  'ponto-desconhecido': [1400, 882, 66, 69],
};
/** Bustos: centro x e topo do recorte quadrado. */
const BUST = {
  policial: [641, 382],
  guarda: [726, 377],
  aristocrata: [813, 380],
  operario: [902, 384],
  investigador: [992, 377],
  medico: [1086, 378],
  marinheiro: [1172, 383],
  cultista: [1262, 381],
  agente: [1342, 374],
  civil: [1427, 378],
};
const RING = {
  policial: '#1f3350',
  guarda: '#a3231f',
  aristocrata: '#8a5a9a',
  operario: '#6a675a',
  investigador: '#9a7138',
  medico: '#efe6d0',
  marinheiro: '#3a72a0',
  cultista: '#5a1238',
  agente: '#1f6f6a',
  civil: '#8d7a66',
  comerciante: '#c9942e',
  criminoso: '#25211d',
  cacador: '#4f6b32',
};

const sheet = `data:image/webp;base64,${readFileSync('art/icones-londres-1859.webp', 'base64')}`;
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
const icons = await page.evaluate(
  async ({ sheet, CUT, BUST, RING }) => {
    const img = new Image();
    img.src = sheet;
    await img.decode();
    const make = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      return [c, g];
    };
    const out = {};
    const K = 2;

    /** O papel ligado à borda vira transparente; a sombra do traço fica como transparência parcial. */
    const cut = ([x, y, w, h], keepSpecks, tolerance = 26) => {
      const [c, g] = make(w * K, h * K);
      g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height);
      const { width: W, height: H } = c;
      const lum = new Float32Array(W * H);
      for (let i = 0; i < lum.length; i++)
        lum[i] = d.data[i * 4] * 0.35 + d.data[i * 4 + 1] * 0.45 + d.data[i * 4 + 2] * 0.2;
      const edge = [];
      for (let i = 0; i < W; i++) edge.push(i, (H - 1) * W + i);
      for (let j = 0; j < H; j++) edge.push(j * W, j * W + W - 1);
      const sorted = edge.map((i) => lum[i]).sort((a, b) => a - b);
      const paper = sorted[Math.floor(sorted.length * 0.6)];
      const out = new Uint8Array(W * H);
      const queue = edge.filter((i) => lum[i] > paper - tolerance);
      for (const i of queue) out[i] = 1;
      while (queue.length) {
        const i = queue.pop();
        const px = i % W;
        for (const n of [px && i - 1, px < W - 1 && i + 1, i - W, i + W])
          if (n !== false && n >= 0 && n < out.length && !out[n] && lum[n] > paper - tolerance) {
            out[n] = 1;
            queue.push(n);
          }
      }
      for (let i = 0; i < out.length; i++)
        if (out[i]) d.data[i * 4 + 3] = Math.max(0, Math.min(110, (paper - 12 - lum[i]) * 8));
      // Restos dos vizinhos e da moldura: ilhas pequenas, soltas do desenho.
      const seen = new Uint8Array(W * H);
      for (let i = 0; i < seen.length && !keepSpecks; i++) {
        if (seen[i] || !d.data[i * 4 + 3]) continue;
        const island = [i];
        seen[i] = 1;
        for (let k = 0; k < island.length; k++) {
          const at = island[k];
          const px = at % W;
          for (const n of [px && at - 1, px < W - 1 && at + 1, at - W, at + W])
            if (n !== false && n >= 0 && n < seen.length && !seen[n] && d.data[n * 4 + 3]) {
              seen[n] = 1;
              island.push(n);
            }
        }
        if (island.length < seen.length * 0.05) for (const at of island) d.data[at * 4 + 3] = 0;
      }
      g.putImageData(d, 0, 0);
      return c;
    };
    /** Encaixa num quadrado, apoiado embaixo ou centrado. */
    const square = (c, base = false, halo = 0) => {
      const [q, g] = make(160, 160);
      const k = Math.min(148 / c.width, 148 / c.height);
      const [w, h] = [c.width * k, c.height * k];
      const [x, y] = [(160 - w) / 2, base ? 154 - h : (160 - h) / 2];
      if (halo) {
        g.filter = 'brightness(0) invert(.93) sepia(.35)';
        for (let a = 0; a < 16; a++)
          g.drawImage(
            c,
            x + Math.cos((a * Math.PI) / 8) * halo,
            y + Math.sin((a * Math.PI) / 8) * halo,
            w,
            h,
          );
        g.filter = 'none';
      }
      g.drawImage(c, x, y, w, h);
      return q;
    };
    const tint = (c, filter) => {
      const [q, g] = make(c.width, c.height);
      g.filter = filter;
      g.drawImage(c, 0, 0);
      return q;
    };
    const bases = new Set([
      'palacio',
      'parlamento',
      'st-paul',
      'relogio',
      'torre',
      'teatro',
      'fabrica',
      'hospital',
      'estacao',
      'porto',
      'ogrm',
    ]);
    const vehicles = new Set(['trem', 'carruagem', 'omnibus', 'barco', 'navio', 'balsa']);
    for (const [id, box] of Object.entries(CUT))
      out[id] = square(
        cut(box, box[1] > 745 && box[1] < 760, id === 'espectro' ? 10 : 26),
        bases.has(id) || vehicles.has(id),
        vehicles.has(id) ? 3 : bases.has(id) ? 2 : 0,
      );

    /** Camafeu: busto em círculo, com aro na cor do ofício. */
    const cameo = (from, ring, { filter = 'none', flip = false, badge } = {}) => {
      const [cx, top] = BUST[from];
      const side = 82;
      const [q, g] = make(160, 160);
      g.save();
      g.beginPath();
      g.arc(80, 80, 72, 0, 7);
      g.clip();
      if (flip) {
        g.translate(160, 0);
        g.scale(-1, 1);
      }
      g.filter = filter;
      g.drawImage(img, cx - side / 2, top, side, side, 6, 8, 148, 148);
      g.restore();
      for (const [w, color, r] of [
        [14, '#1d130b', 71],
        [9, ring, 71],
        [2, '#f3e3b0', 65],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = color;
        g.beginPath();
        g.arc(80, 80, r, 0, 7);
        g.stroke();
      }
      if (badge) g.drawImage(badge, 96, 96, 64, 64);
      return q;
    };
    for (const id of Object.keys(BUST)) out[id] = cameo(id, RING[id]);
    out.comerciante = cameo('aristocrata', RING.comerciante, {
      flip: true,
      filter: 'sepia(.6) brightness(1.08)',
      badge: out.comercio,
    });
    out.criminoso = cameo('operario', RING.criminoso, {
      flip: true,
      filter: 'grayscale(.7) brightness(.62) contrast(1.2)',
      badge: out.hostil,
    });
    out.cacador = cameo('investigador', RING.cacador, {
      flip: true,
      filter: 'hue-rotate(35deg) saturate(1.2)',
      badge: out.conflito,
    });

    // Metamorfo: metade gente, metade sombra.
    {
      const [q, g] = make(160, 160);
      g.drawImage(out.sombra, 0, 0);
      g.save();
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(88, 0);
      g.lineTo(72, 160);
      g.lineTo(0, 160);
      g.clip();
      g.beginPath();
      g.ellipse(80, 80, 58, 66, 0, 0, 7);
      g.clip();
      g.drawImage(img, BUST.civil[0] - 41, BUST.civil[1], 82, 82, 6, 8, 148, 148);
      g.restore();
      out.metamorfo = q;
    }
    out.devorador = tint(out.desaparecimento, 'hue-rotate(45deg) saturate(.6) brightness(.85)');
    {
      const q = tint(out.sombra, 'grayscale(1) brightness(.55) contrast(1.2)');
      const g = q.getContext('2d');
      g.filter = 'none';
      g.font = 'bold 84px Georgia';
      g.textAlign = 'center';
      g.lineWidth = 9;
      g.strokeStyle = '#1d130b';
      g.strokeText('?', 80, 110);
      g.fillStyle = '#e8c66a';
      g.fillText('?', 80, 110);
      out.silhueta = q;
    }
    out['trem-fantasma'] = tint(
      out.trem,
      'grayscale(1) sepia(1) hue-rotate(120deg) saturate(.9) brightness(1.2) opacity(.85)',
    );
    out['navio-fantasma'] = tint(
      out.navio,
      'grayscale(1) sepia(1) hue-rotate(120deg) saturate(.9) brightness(1.15) opacity(.85)',
    );

    // Folha de contato para conferência, sobre fundo escuro e claro.
    const ids = Object.keys(out);
    const [contact, g] = make(14 * 110, Math.ceil(ids.length / 14) * 125);
    ids.forEach((id, i) => {
      const [x, y] = [(i % 14) * 110, Math.floor(i / 14) * 125];
      g.fillStyle = i % 2 ? '#4a5560' : '#8a7a50';
      g.fillRect(x, y, 110, 125);
      g.drawImage(out[id], x + 5, y, 100, 100);
      g.fillStyle = '#fff';
      g.font = '11px Arial';
      g.fillText(id, x + 4, y + 118);
    });
    return {
      contact: contact.toDataURL('image/png'),
      ...Object.fromEntries(ids.map((id) => [`/${id}`, out[id].toDataURL('image/webp', 0.92)])),
    };
  },
  { sheet, CUT, BUST, RING },
);
await browser.close();
const bytes = (url) => Buffer.from(url.split(',')[1], 'base64');
rmSync('public/icons', { recursive: true, force: true });
mkdirSync('public/icons', { recursive: true });
for (const [id, url] of Object.entries(icons))
  if (id.startsWith('/')) writeFileSync(`public/icons${id}.webp`, bytes(url));
if (process.argv[2]) writeFileSync(process.argv[2], bytes(icons.contact));
console.log(`${Object.keys(icons).length - 1} ícones`);
