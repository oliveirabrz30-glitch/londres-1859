import { expect, test } from '@playwright/test';

test.setTimeout(120_000);
test('todos os botões de som tocam sem erro', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => {
    const w = window as unknown as { tocados: number };
    w.tocados = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      if (this.context instanceof AudioContext) w.tocados++;
      return start.apply(this, a);
    };
  });
  await page.goto('/');
  await page.locator('[data-pronto=true]').waitFor();
  await page.getByRole('button', { name: 'Filtros e conforto' }).click();
  const played = () => page.evaluate(() => (window as unknown as { tocados: number }).tocados);
  for (const name of [
    'Sino do relógio',
    'Trovão',
    'Trem',
    'Carruagem',
    'Alerta',
    'Captura',
    'Passos',
    'Chuva',
    'Vento',
    'Fundo da cidade',
    'Gente na rua',
    'Taverna cheia',
    'Multidão',
  ]) {
    const before = await played();
    await page.getByRole('button', { name, exact: true }).click();
    await expect.poll(played, { timeout: 12_000 }).toBeGreaterThan(before);
  }
  await expect(page.getByLabel('Sons da cidade').first()).toBeChecked();
  expect(errors).toEqual([]);
});
