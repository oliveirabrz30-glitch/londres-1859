// Abre programa/Londres-1859.exe sem o Node no caminho e confere se a cidade funciona.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const URL = 'http://127.0.0.1:18590/';
const alive = async () => {
  try {
    return (await (await fetch(`${URL}quem`)).text()) === 'londres-1859';
  } catch {
    return false;
  }
};
if (await alive()) throw new Error('O jogo já está aberto: feche-o antes de testar.');

const { SystemRoot, TEMP } = process.env;
const game = spawn(path.resolve('programa/Londres-1859.exe'), {
  env: { SystemRoot, TEMP, PATH: path.join(SystemRoot, 'System32'), LONDRES_SEM_JANELA: '1' },
  stdio: 'ignore',
});
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (let i = 0; i < 60 && !(await alive()); i++) await wait(500);
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  // Sem placa de vídeo, como nos computadores do GitHub, o desenho é bem mais lento.
  await page.locator('[data-graficos=prontos]').waitFor({ timeout: 120_000 });
  await page.locator('[data-pronto=true]').waitFor({ timeout: 120_000 });
  const clock = () => page.evaluate(() => JSON.stringify(window.londres.sim.state.clock));
  const before = await clock();
  await page.waitForFunction((b) => JSON.stringify(window.londres.sim.state.clock) !== b, before, {
    timeout: 60_000,
  });
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('O executável abre, desenha a cidade e o tempo passa.');
} finally {
  await browser.close();
  game.kill();
}
