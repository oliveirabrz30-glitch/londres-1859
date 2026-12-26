import { expect, test, type Page } from '@playwright/test';
import type { WorldState } from '../../src/types/world';

interface Handle {
  londres: {
    map: {
      latLngToContainerPoint(p: [number, number]): { x: number; y: number };
      setView(p: [number, number], z: number, o: object): void;
      getZoom(): number;
    };
    renderer: {
      screenPosition(id: string): { x: number; y: number } | null;
      names: { parent: { children: unknown[] } | null; texture: { width: number } };
      visibleIds(): string[];
      pick(x: number, y: number, r: number): string | null;
    };
    sim: { state: WorldState };
    useGame: {
      getState(): {
        set(p: object): void;
        command(c: object): boolean;
        selected: { type: string; id: string } | null;
        mode: string;
        follow: string | null;
      };
    };
  };
}
declare const window: Handle & Window;

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.accept());
  await page.goto('/');
  await ready(page);
});
test.afterEach(() => expect(errors).toEqual([]));

async function ready(page: Page) {
  await page.locator('[data-graficos=prontos]').waitFor();
  await page.locator('[data-pronto=true]').waitFor();
}
const open = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Painéis' })
    .getByRole('button', { name, exact: true })
    .click();
const pause = (page: Page) => page.getByRole('button', { name: 'Pausar o tempo' }).click();
const clock = (page: Page) => page.evaluate(() => window.londres.sim.state.clock);
/** Clica num ponto do mapa que não esteja coberto por marcador nem janela. */
async function clickMap(page: Page, x: number, y: number) {
  await page.evaluate(([a, b]) => window.londres.map.setView([-b, a], 1, { animate: false }), [
    x,
    y,
  ] as const);
  await page.waitForTimeout(200);
  // Quem estiver passando pelo ponto receberia o clique: procura um lugar vago ao redor.
  const p = await page.evaluate(
    ([a, b]) => {
      const { map, renderer } = window.londres;
      for (let i = 0; i < 40; i++) {
        const q = map.latLngToContainerPoint([-(b + (i % 5) * 9), a + Math.floor(i / 5) * 9]);
        const covered = document
          .elementFromPoint(q.x, q.y)
          ?.closest('.leaflet-marker-icon, .fala, .pregao');
        if (!covered && !renderer.pick(q.x, q.y, 22)) return q;
      }
      throw new Error('nenhum ponto livre');
    },
    [x, y] as const,
  );
  await page.mouse.click(p.x, p.y);
}

test('o tempo passa, pausa e acelera', async ({ page }) => {
  const start = await clock(page);
  await page.getByRole('button', { name: 'Velocidade 20 vezes' }).click();
  await expect.poll(() => clock(page)).toBeGreaterThan(start + 15);
  await pause(page);
  const stopped = await clock(page);
  await page.waitForTimeout(600);
  expect(await clock(page)).toBe(stopped);
});

test('bairro: balão ao passar o mouse, documento ao clicar e seis ações', async ({
  page,
}, info) => {
  await pause(page);
  await clickMap(page, 860, 172);
  const doc = page.getByRole('region', { name: 'Ravenshade' });
  await expect(doc).toBeVisible();
  for (const field of [
    'Horário',
    'Clima',
    'Nível de perigo',
    'População presente',
    'Criaturas detectadas',
    'Atividade sobrenatural',
    'Presença policial',
  ])
    await expect(doc.getByText(field, { exact: true })).toBeVisible();
  await doc.getByRole('button', { name: 'Explorar região' }).click();
  await expect(page.locator('.avisos p').first()).toBeVisible();
  await doc.getByRole('button', { name: 'Consultar histórico' }).click();
  await expect(
    page.getByRole('region', { name: 'Crônicas de Londres' }).getByLabel('Bairro'),
  ).toHaveValue('ravenshade');
  if (info.project.name === 'celular') return;
  await doc.getByRole('button', { name: 'Visualizar personagens' }).click();
  await expect(page.getByRole('region', { name: 'Índice' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const p = await page.evaluate(() => window.londres.map.latLngToContainerPoint([-172, 830]));
  await page.mouse.move(p.x, p.y);
  await page.mouse.move(p.x + 3, p.y);
  await expect(page.getByRole('tooltip')).toBeVisible();
});

test('estação e personagem abrem a própria janela, e dá para acompanhar', async ({ page }) => {
  await pause(page);
  await open(page, 'Índice');
  await page.getByLabel(/Procurar por nome/).fill('victoria');
  await page
    .getByRole('region', { name: 'Índice' })
    .getByRole('button', { name: /Estação Victoria/ })
    .click();
  await expect(
    page.getByRole('region', { name: 'Estação Victoria' }).getByText('Trens a caminho'),
  ).toBeVisible();
  await open(page, 'Filtros e conforto');
  await page.getByRole('button', { name: 'Mostrar todos' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const target = await page.evaluate(() => {
    const { renderer, map } = window.londres;
    map.setView([-400, 700], 1.5, { animate: false });
    return new Promise<{ id: string; x: number; y: number } | null>((done) =>
      setTimeout(() => {
        const found = renderer
          .visibleIds()
          .map((id) => ({ id, ...renderer.screenPosition(id)! }))
          .find(
            (e) =>
              e.x > 60 &&
              e.x < innerWidth - 60 &&
              e.y > 220 &&
              e.y < innerHeight - 130 &&
              renderer.pick(e.x, e.y, 9) === e.id &&
              document.elementFromPoint(e.x, e.y)?.closest('.mapa') &&
              !document.elementFromPoint(e.x, e.y)?.closest('.selo'),
          );
        done(found ?? null);
      }, 300),
    );
  });
  expect(target).not.toBeNull();
  await page.mouse.click(target!.x, target!.y);
  expect(await page.evaluate(() => window.londres.useGame.getState().selected)).toEqual({
    type: 'entidade',
    id: target!.id,
  });
  await page.getByRole('button', { name: 'Acompanhar no mapa' }).click();
  expect(await page.evaluate(() => window.londres.useGame.getState().follow)).toBe(target!.id);
});

test('Mestre cria personagem, provoca acontecimento, muda o tempo e desfaz', async ({ page }) => {
  await pause(page);
  await open(page, 'Mesa do Mestre');
  await page.getByRole('button', { name: 'Tempo', exact: true }).click();
  await page.getByLabel('Hora').fill('02:15');
  await page.getByRole('button', { name: 'Acertar o relógio' }).click();
  await expect(page.locator('.hora time')).toHaveText('02h15');
  await page.getByLabel('Clima').selectOption('tempestade');
  await page.getByLabel('Fase da lua').selectOption({ label: 'Lua nova' });
  await expect(page.locator('.tempo')).toContainText('Lua nova');

  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Agatha Prova');
  await page.getByRole('button', { name: 'Posicionar no mapa' }).click();
  await clickMap(page, 700, 330);
  const has = () =>
    page.evaluate(() =>
      Object.values(window.londres.sim.state.entities).some((e) => e.name === 'Agatha Prova'),
    );
  expect(await has()).toBe(true);
  await page.getByRole('button', { name: /Desfazer última ordem/ }).click();
  expect(await has()).toBe(false);

  await page.getByRole('button', { name: 'Acontecimentos', exact: true }).click();
  await page.getByRole('combobox', { name: /^Acontecimento/ }).selectOption('incendio');
  await page.getByRole('button', { name: 'No lugar de costume' }).click();
  await expect(page.locator('.selo').first()).toBeAttached();
  await page.getByRole('button', { name: 'Bairros', exact: true }).click();
  await page.getByRole('button', { name: /Aumentar perigo de Asterhall/ }).click();
  expect(await page.evaluate(() => window.londres.sim.state.districts.asterhall.dangerShift)).toBe(
    1,
  );
});

test('Modo Jogador esconde segredos do que chega à tela', async ({ page }) => {
  await page.getByRole('button', { name: 'Velocidade 60 vezes' }).click();
  await page.waitForTimeout(4000);
  await pause(page);
  await page.getByRole('button', { name: 'Mudar para o Modo Jogador' }).click();
  await expect(page.getByRole('button', { name: 'Mesa do Mestre' })).toHaveCount(0);
  const secrets = await page.evaluate(() => {
    const s = window.londres.sim.state;
    // Espécie já capturada em público deixa de ser segredo.
    const famous = new Set(s.captured.map((c) => c.name));
    return [
      ...Object.values(s.entities)
        .filter(
          (e) => e.kind === 'criatura' && e.known < 2 && e.type !== 'corvo' && !famous.has(e.name),
        )
        .map((e) => e.name),
      ...Object.values(s.events)
        .filter((e) => !e.public)
        .map((e) => e.text),
      'Segredo do Mestre',
    ];
  });
  for (const panel of ['Índice', 'Crônicas de Londres', 'Investigações', 'Organizações']) {
    await open(page, panel);
    const html = await page.locator('#root').innerHTML();
    expect(secrets.filter((x) => html.includes(x))).toEqual([]);
  }
});

test('campanha sobrevive a salvar, recarregar, exportar e importar', async ({ page }) => {
  await pause(page);
  await open(page, 'Arquivo');
  await page.getByLabel('Nome da campanha').fill('Noite de prova');
  await page.getByRole('button', { name: 'Salvar cópia' }).click();
  await expect(page.locator('.lista strong', { hasText: 'Noite de prova' }).first()).toBeVisible();
  const saved = await clock(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar arquivo' }).click(),
  ]);
  const file = await download.path();

  await page.reload();
  await ready(page);
  await pause(page);
  await open(page, 'Arquivo');
  await page
    .locator('.lista li', { hasText: 'Noite de prova' })
    .last()
    .getByRole('button', { name: 'Abrir' })
    .click();
  await expect.poll(() => clock(page)).toBe(saved);
  await page.getByRole('button', { name: 'Começar cidade nova' }).click();
  await page.getByLabel('Arquivo de campanha').setInputFiles({
    name: 'ruim.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"nada":1}'),
  });
  await expect(page.locator('.avisos .ruim')).toBeVisible();
  await page.getByLabel('Arquivo de campanha').setInputFiles(file);
  await expect(page.getByText('Campanha importada: Noite de prova')).toBeVisible();
  expect(await clock(page)).toBe(saved);
});

test('filtros escondem o que dizem esconder, e nada sai da tela', async ({ page }) => {
  await open(page, 'Filtros e conforto');
  for (const name of ['Mostrar sempre quem está em um caso', 'Trens, barcos e carruagens'])
    await page.getByLabel(name, { exact: true }).uncheck();
  await expect.poll(() => page.evaluate(() => window.londres.renderer.visibleIds().length)).toBe(0);
  await page.getByLabel('Estações', { exact: true }).uncheck();
  await expect(page.locator('.marco-estacao')).toHaveCount(0);
  await page.getByLabel('Linhas de trem', { exact: true }).check();
  const overflow = await page.evaluate(
    () =>
      [...document.querySelectorAll('.barra button, .ritmo button, .fechar')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight;
      }).length,
  );
  expect(overflow).toBe(0);
});

test('toda linha da legenda responde', async ({ page }) => {
  await pause(page);
  const row = (name: string) => page.getByRole('button', { name: `Legenda: ${name}`, exact: true });
  await expect(page.locator('.legenda')).toHaveCount(23);
  const press = async (name: string) => {
    // Pelo ponteiro, no lugar em que a linha está desenhada.
    const y = Number(await row(name).getAttribute('y'));
    await page.evaluate((at) => {
      window.londres.map.setView([-at, 1390], 0.25, { animate: false });
    }, y);
    const box = (await row(name).boundingBox())!;
    if (name.includes('Crônicas')) await page.mouse.click(box.x + box.width / 2, box.y + 12);
    else await row(name).click();
  };
  for (const [name, title] of [
    ['White Hollow', 'White Hollow'],
    ['Altacoroa, Setor Sul', 'Altacoroa'],
    ['Porto', 'Porto de Saint Harrow'],
    ['Fábrica', 'Fábrica de Armas'],
    ['Fábrica', 'Fábrica Abandonada'],
    ['Rio Tâmisa', 'Rio Tâmisa'],
  ] as const) {
    await press(name);
    await expect(page.getByRole('region', { name: title, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
  }
  for (const name of [
    'Limite dos setores',
    'Principais ruas',
    'Ruas secundárias',
    'Trilhas e caminhos: linhas de trem',
  ]) {
    await press(name);
    await expect(row(name)).toHaveAttribute('aria-pressed', 'true');
  }
  await press('Abrir as Crônicas de Londres');
  await expect(page.getByRole('region', { name: 'Crônicas de Londres' })).toBeVisible();
});

test('painel ao vivo: crimes por nível, com o Mestre no comando', async ({ page }) => {
  await pause(page);
  await open(page, 'Mesa do Mestre');
  for (const level of ['baixa', 'moderada', 'alta', 'extrema'])
    await page.getByRole('button', { name: `Crime de gravidade ${level}` }).click();
  await page.getByRole('button', { name: 'Crimes', exact: true }).click();
  await page.getByRole('button', { name: /^Extrema/ }).click();
  await expect(page.getByRole('heading', { name: 'Gravidade extrema' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gravidade baixa' })).toHaveCount(0);
  const row = page.locator('.ao-vivo-3 .linha').first();
  await row.click();
  const id = await page.evaluate(() => window.londres.useGame.getState().selected?.id ?? '');
  const event = () => page.evaluate((e) => window.londres.sim.state.events[e]!, id);
  const card = page.getByRole('region', { name: (await event()).title, exact: true });
  await card.getByLabel('Nível de gravidade').selectOption({ label: 'Moderada' });
  expect((await event()).gravity).toBe(1);
  await card.getByRole('button', { name: 'Resolver agora' }).click();
  expect((await event()).status).toBe('resolvido');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ações', exact: true }).click();
});

test('os nomes dos setores ficam acima dos ícones', async ({ page }) => {
  const names = await page.evaluate(() => {
    const { names } = window.londres.renderer;
    return { last: names.parent?.children.at(-1) === names, width: names.texture.width };
  });
  expect(names.last).toBe(true);
  expect(names.width).toBeGreaterThan(1000);
});

test('a população começa oculta e aparece grupo por grupo', async ({ page }) => {
  await pause(page);
  await open(page, 'Filtros e conforto');
  await page.getByLabel('Mostrar sempre quem está em um caso').uncheck();
  await page.getByLabel('Trens, barcos e carruagens').uncheck();
  const kinds = () =>
    page.evaluate(() => {
      const { renderer, sim } = window.londres;
      return [...new Set(renderer.visibleIds().map((id) => sim.state.entities[id]!.type))].sort();
    });
  await expect.poll(kinds).toEqual([]);
  await page.getByRole('button', { name: 'Aristocratas', exact: true }).click();
  await expect.poll(kinds).toEqual(['aristocrata']);
  await page.getByRole('button', { name: 'Mostrar todos' }).click();
  await expect.poll(async () => (await kinds()).length).toBeGreaterThan(12);
  await page.getByRole('button', { name: 'Ocultar todos' }).click();
  await expect.poll(kinds).toEqual([]);
  // Escolher alguém o traz ao mapa, mesmo com o grupo oculto.
  const id = await page.evaluate(() => {
    const { sim, useGame } = window.londres;
    const one = Object.values(sim.state.entities).find(
      (e) => e.kind === 'pessoa' && !e.inside && !e.aboard,
    )!;
    useGame.getState().set({ selected: { type: 'entidade', id: one.id } });
    return one.id;
  });
  await expect.poll(() => page.evaluate(() => window.londres.renderer.visibleIds())).toEqual([id]);
});

test('clicar no setor mostra a população dele, e fechar esconde', async ({ page }) => {
  await pause(page);
  await open(page, 'Filtros e conforto');
  await page.getByLabel('Mostrar sempre quem está em um caso').uncheck();
  await page.getByLabel('Trens, barcos e carruagens').uncheck();
  await page.keyboard.press('Escape');
  const shown = () => page.evaluate(() => window.londres.renderer.visibleIds().length);
  await expect.poll(shown).toBe(0);
  await clickMap(page, 700, 330);
  const card = page.getByRole('region', { name: 'Altacoroa', exact: true });
  await expect(card).toBeVisible();
  await expect.poll(shown).toBeGreaterThan(5);
  const all = await shown();
  await page.evaluate(() => {
    const { renderer, useGame } = window.londres;
    useGame.getState().set({ selected: { type: 'entidade', id: renderer.visibleIds()[0]! } });
  });
  await page.waitForTimeout(200);
  expect(await shown()).toBe(all);
  await page.keyboard.press('Escape');
  await expect.poll(shown).toBe(0);
});

test('a janela diminui, aumenta, fica transparente e lembra a escolha', async ({ page }) => {
  await open(page, 'Crônicas de Londres');
  const sheet = page.getByRole('region', { name: 'Crônicas de Londres' });
  const area = async () => {
    const box = (await sheet.boundingBox())!;
    return box.width * box.height;
  };
  const smaller = sheet.getByRole('button', { name: 'Diminuir janela' });
  const bigger = sheet.getByRole('button', { name: 'Aumentar janela' });
  const areas = [await area()];
  await smaller.click();
  areas.unshift(await area());
  await smaller.click();
  areas.unshift(await area());
  await expect(smaller).toBeDisabled();
  await expect(sheet.locator('.folha-corpo')).toBeHidden();
  for (let i = 0; i < 4; i++) await bigger.click();
  await expect(bigger).toBeDisabled();
  areas.push(await area());
  expect(areas).toEqual([...areas].sort((a, b) => a - b));
  expect(new Set(areas).size).toBe(4);
  const box = (await sheet.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
  await sheet.getByLabel('Opacidade da janela').fill('0.5');
  await expect(sheet.locator('.folha-papel')).toHaveCSS('opacity', '0.5');
  await page.reload();
  await ready(page);
  await open(page, 'Crônicas de Londres');
  await expect(sheet.locator('.folha-papel')).toHaveCSS('opacity', '0.5');
  await expect(bigger).toBeDisabled();
});

test('notícia nova aparece em uma linha discreta, sem revelar segredos', async ({ page }) => {
  await pause(page);
  const notice = page.locator('.pregao');
  const happen = (title: string, secret: boolean) =>
    page.evaluate(
      ([title, secret]) => {
        window.londres.useGame.getState().command({
          type: 'evento-proprio',
          title,
          text: 'Texto de prova.',
          gravity: 3,
          secret,
          at: { x: 700, y: 330 },
        });
      },
      [title, secret] as const,
    );
  await happen('Aviso de prova', false);
  await expect(notice).toContainText('Aviso de prova', { timeout: 10_000 });
  await expect(page.locator('.com-noticia')).toHaveCount(1);
  await notice.click();
  await expect(page.getByRole('region', { name: 'Aviso de prova' })).toBeVisible();
  await expect(notice).toHaveCount(0);
  await open(page, 'Crônicas de Londres');
  await expect(page.locator('.com-noticia')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await happen('Coisa secreta', true);
  await expect(notice).toContainText('Coisa secreta', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Mudar para o Modo Jogador' }).click();
  await expect(notice).toHaveCount(0);
  await page.getByRole('button', { name: 'Mudar para o Modo Mestre' }).click();

  await open(page, 'Filtros e conforto');
  await page.getByLabel('Aviso de notícias novas').uncheck();
  await happen('Ninguém avisa', false);
  await page.waitForTimeout(4500);
  await expect(notice).toHaveCount(0);
});

test('testemunha conta em um balão o que viu e como terminou', async ({ page }) => {
  await pause(page);
  const speech = page.locator('.fala:visible');
  await page.evaluate(() => window.londres.map.setView([-330, 700], 0.5, { animate: false }));
  const happen = (title: string, secret: boolean) =>
    page.evaluate(
      ([title, secret]) => {
        window.londres.useGame.getState().command({
          type: 'evento-proprio',
          title,
          text: `${title}: eu vi tudo.`,
          gravity: 3,
          secret,
          at: { x: 700, y: 330 },
        });
      },
      [title, secret] as const,
    );
  await happen('Queda do lustre', false);
  await expect(speech).toHaveText('Queda do lustre: eu vi tudo.');
  await speech.click();
  await expect(page.getByRole('region', { name: 'Queda do lustre' })).toBeVisible();
  await page.getByRole('button', { name: 'Resolver agora' }).click();
  await page.keyboard.press('Escape');
  await expect(speech).toContainText('controlada');
  await expect(speech).toHaveCount(0, { timeout: 12_000 });

  await happen('Porta secreta', true);
  await expect(speech).toContainText('Porta secreta');
  await page.getByRole('button', { name: 'Mudar para o Modo Jogador' }).click();
  await expect(speech).toHaveCount(0);
  await page.getByRole('button', { name: 'Mudar para o Modo Mestre' }).click();

  await open(page, 'Filtros e conforto');
  await page.getByLabel('Balões de fala das testemunhas').uncheck();
  await happen('Silêncio', false);
  await page.waitForTimeout(1500);
  await expect(speech).toHaveCount(0);
});
