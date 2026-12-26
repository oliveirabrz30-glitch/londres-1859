// Programa que vai dentro do .exe: entrega o jogo só para este computador, abre a janela
// e termina quando ela é fechada. Gerado por scripts/exe/gerar.mjs.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import sea from 'node:sea';

const HOST = '127.0.0.1';
/** Porta fixa: a cidade salva pertence ao endereço, e mudar de porta a esconderia. */
const PORTS = [18590, 18591, 18592];
const WHO = 'londres-1859';
/** Folga para recarregar a página ou acordar o computador sem encerrar o jogo. */
const GRACE = 60_000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};
const files = new Set(sea.getAssetKeys());

function open(url) {
  if (process.env.LONDRES_SEM_JANELA) return;
  const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
    .filter(Boolean)
    .map((root) => path.join(root, 'Microsoft/Edge/Application/msedge.exe'))
    .find((file) => existsSync(file));
  // Pelo Edge o jogo ganha janela própria, sem abas; sem ele, usa o navegador padrão.
  const [program, args] = edge
    ? [edge, [`--app=${url}`, '--start-maximized']]
    : [path.join(process.env.SystemRoot || 'C:/Windows', 'explorer.exe'), [url]];
  spawn(program, args, { detached: true, stdio: 'ignore' })
    .on('error', () => {})
    .unref();
}

let windows = 0;
let ending = setTimeout(() => process.exit(0), 3 * GRACE);
function watch(req, res) {
  windows++;
  clearTimeout(ending);
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  res.write(':\n\n');
  req.on('close', () => {
    windows--;
    clearTimeout(ending);
    if (!windows) ending = setTimeout(() => process.exit(0), GRACE);
  });
}

function answer(req, res) {
  let name;
  try {
    name = decodeURIComponent(new URL(req.url, 'http://local').pathname).slice(1) || 'index.html';
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (name === 'vivo') return watch(req, res);
  if (name === 'quem') return void res.end(WHO);
  const send = (body) => {
    res.writeHead(200, {
      'content-type': TYPES[path.extname(name)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  if (files.has(name)) return send(Buffer.from(sea.getRawAsset(name)));
  // Gravações de voz são opcionais: valem se estiverem numa pasta "sounds" ao lado do programa.
  if (/^sounds\/voz-[a-z]+\.wav$/.test(name)) {
    const file = path.join(path.dirname(process.execPath), name);
    if (existsSync(file)) return send(readFileSync(file));
    // Sem gravação não há erro: o jogo sintetiza o murmúrio.
    res.writeHead(204).end();
    return;
  }
  res.writeHead(404, { 'content-type': TYPES['.txt'] }).end('Não encontrado');
}

function isOurs(port) {
  return new Promise((done) => {
    http
      .get({ host: HOST, port, path: '/quem', timeout: 1500 }, (res) => {
        let text = '';
        res.on('data', (d) => (text += d)).on('end', () => done(text === WHO));
      })
      .on('timeout', function () {
        this.destroy();
      })
      .on('error', () => done(false));
  });
}

function start([port, ...others]) {
  if (!port) process.exit(1);
  const server = http.createServer(answer);
  server.once('error', async () => {
    // Já aberto: mostra outra janela do mesmo jogo em vez de começar um segundo.
    if (await isOurs(port)) {
      open(`http://${HOST}:${port}/`);
      setTimeout(() => process.exit(0), 500);
    } else start(others);
  });
  server.listen(port, HOST, () => open(`http://${HOST}:${port}/`));
}
start(PORTS);
