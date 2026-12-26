import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRIDGES, FERRY } from '../../src/districts/geometry';
import { SPECIES } from '../../src/creatures/species';
import { TEMPLATES } from '../../src/events/templates';
import { TESTIMONY } from '../../src/events/testimony';
import { execute, type Command } from '../../src/engines/gameMaster';
import { TRAITS, openCase } from '../../src/engines/investigation';
import { createWorld, tickWorld } from '../../src/engines/world';
import { dateOf, moonName } from '../../src/engines/time';
import { DISTRICTS } from '../../src/districts/data';
import { PLACES } from '../../src/locations/data';
import {
  DISTRICT_NODES,
  NODE_DISTRICT,
  PLACE_NODE,
  GRAPHS,
  edgeBetween,
  findRoute,
} from '../../src/navigation/graph';
import { lookOf, publicLog, viewEntity, visibleEvents } from '../../src/simulation/visibility';
import { createRng } from '../../src/utils/rng';

const run = (s: ReturnType<typeof createWorld>, n: number) => {
  for (let i = 0; i < n; i++) tickWorld(s);
  return s;
};
const master = (s: ReturnType<typeof createWorld>, c: Command) => execute(s, c, false);

describe('determinismo', () => {
  it('a mesma seed dá a mesma cidade, mesmo salvando no meio', { timeout: 60_000 }, () => {
    const a = run(createWorld(42), 10_000);
    const half = run(createWorld(42), 5000);
    const b = run(JSON.parse(JSON.stringify(half)) as typeof half, 5000);
    expect(b).toEqual(a);
    expect(run(createWorld(43), 100)).not.toEqual(run(createWorld(42), 100));
  });
});

describe('caminhos', () => {
  const cost = (path: number[]) =>
    path.slice(1).reduce((sum, n, i) => sum + edgeBetween('rua', path[i]!, n)!.length, 0);
  /** Dijkstra simples, só para conferir o A*. */
  const dijkstra = (from: number, to: number) => {
    const dist = new Map([[from, 0]]);
    const done = new Set<number>();
    for (;;) {
      let best = -1;
      for (const [n, d] of dist) if (!done.has(n) && (best < 0 || d < dist.get(best)!)) best = n;
      if (best < 0) return Infinity;
      if (best === to) return dist.get(best)!;
      done.add(best);
      GRAPHS.rua.nodes.forEach((_, n) => {
        const e = done.has(n) ? null : edgeBetween('rua', best, n);
        if (e) dist.set(n, Math.min(dist.get(n) ?? Infinity, dist.get(best)! + e.length));
      });
    }
  };
  it('o A* acha o caminho mais curto', { timeout: 60_000 }, () => {
    const rng = createRng(3);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [
        rng.int(0, GRAPHS.rua.nodes.length - 1),
        rng.int(0, GRAPHS.rua.nodes.length - 1),
      ];
      expect(cost([a, ...findRoute('rua', a, b)!])).toBeCloseTo(dijkstra(a, b), 3);
    }
  });
  it('só se cruza o rio por ponte ou balsa', () => {
    const north = DISTRICT_NODES.altacoroa.find((n) => GRAPHS.rua.nodes[n]!.y < 500)!;
    const south = DISTRICT_NODES.ashenveil[0]!;
    expect(findRoute('rua', north, south)).not.toBeNull();
    expect(
      findRoute(
        'rua',
        north,
        south,
        [...BRIDGES, FERRY].map((b) => b.id),
      ),
    ).toBeNull();
  });
});

describe('lojas e tavernas', () => {
  it('ficam no bairro anunciado, têm ícone e recebem gente de verdade', () => {
    const shops = PLACES.filter((p) => p.kind === 'comercio');
    expect(shops).toHaveLength(20);
    for (const p of shops) {
      const district = NODE_DISTRICT[PLACE_NODE.get(p.id)!]!;
      expect(p.subtitle, p.id).toContain(DISTRICTS[district].name);
    }
    for (const p of PLACES.filter((x) => x.kind !== 'periferia'))
      expect(existsSync(`public/icons/${p.icon}.webp`), p.icon).toBe(true);
    const s = createWorld(5);
    const visited = new Set<string>();
    for (let i = 0; i < 2880; i++) {
      tickWorld(s);
      for (const e of Object.values(s.entities))
        for (const p of shops) if (e.activity.includes(p.name)) visited.add(p.id);
    }
    expect(visited.size).toBeGreaterThan(8);
  });
});

describe('investigações', () => {
  it('todo caso tem um só culpado possível, mesmo sem uma das pistas', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = createWorld(seed);
      const c = openCase(
        { s, rng: createRng(seed) },
        { id: 'x', title: 'Teste', x: 700, y: 400, districtId: 'altacoroa' },
        null,
        false,
      )!;
      const truth = c.suspects.find((x) => x.id === c.culprit)!;
      for (const lost of TRAITS.keys()) {
        const fits = c.suspects.filter((x) =>
          x.traits.every((t, i) => i === lost || t === truth.traits[i]),
        );
        expect(fits.map((x) => x.id)).toEqual([c.culprit]);
      }
      expect(new Set(c.clues.map((k) => k.trait)).size).toBe(4);
    }
  });
  it('do pedido de pista à acusação certa', () => {
    const s = run(createWorld(9), 60);
    expect(
      master(s, { type: 'criar-caso', districtId: 'altacoroa', title: 'O relógio roubado' }).ok,
    ).toBe(true);
    const c = s.cases.at(-1)!;
    for (let i = 0; i < 3000 && c.clues.some((k) => !k.found); i++) {
      if (!c.investigatorId) execute(s, { type: 'buscar-pista', caseId: c.id }, true);
      tickWorld(s);
    }
    expect(c.clues.every((k) => k.found)).toBe(true);
    expect(execute(s, { type: 'acusar', caseId: c.id, suspectId: c.culprit }, true).ok).toBe(true);
    expect(c.status).toBe('solucionado');
  });
});

it('todo acontecimento de gravidade moderada ou maior tem fala de testemunha', () => {
  const silent = Object.entries(TEMPLATES)
    .filter(([id, e]) => e.gravity >= 1 && !TESTIMONY[id])
    .map(([id]) => id);
  expect(silent).toEqual([]);
});

describe('Mesa do Mestre', () => {
  it('crimes surgem sozinhos e o Mestre muda o nível; o Jogador, não', () => {
    const s = run(createWorld(7), 1440);
    const crimes = Object.values(s.events).filter(
      (e) => TEMPLATES[e.template]?.crime !== undefined,
    );
    expect(crimes.length).toBeGreaterThan(10);
    expect(new Set(crimes.map((e) => e.gravity)).size).toBeGreaterThan(1);
    master(s, { type: 'iniciar-evento', template: 'arrombamento', at: null });
    const ev = Object.values(s.events).at(-1)!;
    const change = { type: 'gravidade-evento', eventId: ev.id, gravity: 3 } as const;
    expect(execute(s, change, true).ok).toBe(false);
    expect(ev.gravity).toBe(1);
    expect(master(s, change).ok).toBe(true);
    expect(ev.gravity).toBe(3);
  });
  it('cada comando funciona e o mundo segue válido depois dele', { timeout: 30_000 }, () => {
    const s = run(createWorld(7), 120);
    const at = { x: 700, y: 400 };
    const ok = (c: Command) => {
      const r = master(s, c);
      expect(r, `${c.type}: ${r.message}`).toMatchObject({ ok: true });
    };
    ok({ type: 'data-hora', year: 1859, month: 12, day: 24, hour: 23, minute: 30 });
    expect(dateOf(s.clock)).toMatchObject({ month: 12, day: 24, hour: 23, minute: 30 });
    ok({ type: 'lua', phase: 0.5 });
    expect(moonName(s)).toBe('Lua cheia');
    ok({ type: 'clima', kind: 'tempestade' });
    // Nem um acontecimento que traz neblina derruba a ordem do Mestre.
    ok({ type: 'iniciar-evento', template: 'neblina-sobrenatural', at: null });
    run(s, 60);
    expect(s.weather).toMatchObject({ kind: 'tempestade' });
    expect(s.weather.rain).toBeGreaterThan(0.5);

    ok({ type: 'criar-pessoa', role: 'medico', name: 'Dra. Teste', notes: 'Sabe demais', at });
    const person = Object.values(s.entities).at(-1)!;
    ok({ type: 'mover', entityId: person.id, at: { x: 700, y: 800 } });
    run(s, 900);
    expect(Math.hypot(person.x - 700, person.y - 800)).toBeLessThan(40);
    expect(person.goal).toBe('ordem');
    ok({ type: 'liberar', entityId: person.id });
    ok({ type: 'editar', entityId: person.id, name: 'Dra. Prova', notes: '' });
    ok({ type: 'conhecimento', entityId: person.id, known: 0 });

    ok({ type: 'iniciar-evento', template: 'incendio', at });
    ok({ type: 'enviar-agentes', eventId: Object.values(s.events).at(-1)!.id });
    for (const species of Object.keys(SPECIES))
      ok({ type: 'criar-criatura', species, notes: '', at });
    const beast = Object.values(s.entities).findLast((e) => e.type === 'lobisomem')!;
    ok({ type: 'perseguir', entityId: beast.id });
    ok({ type: 'remover', entityId: beast.id });
    expect(s.entities[beast.id]).toBeUndefined();

    for (const template of Object.keys(TEMPLATES).filter((t) => t !== 'perseguicao'))
      ok({ type: 'iniciar-evento', template, at: null });
    ok({ type: 'iniciar-evento', template: 'assassinato', at });
    ok({
      type: 'evento-proprio',
      title: 'O baile',
      text: 'Máscaras por toda parte.',
      gravity: 2,
      secret: true,
      at,
    });
    const own = Object.values(s.events).at(-1)!;
    const seen = () => visibleEvents(s, 'jogador').some((e) => e.id === own.id);
    expect(seen()).toBe(false);
    ok({ type: 'revelar-evento', eventId: own.id, public: true });
    expect(seen()).toBe(true);
    ok({ type: 'encerrar-evento', eventId: own.id });

    ok({ type: 'revelar-local', placeId: 'torre', revealed: true });
    ok({ type: 'perigo', districtId: 'altacoroa', shift: 4 });
    ok({
      type: 'criar-missao',
      districtId: 'asterhall',
      title: 'Achar a máscara',
      text: 'Antes da meia-noite.',
      visible: false,
    });
    ok({ type: 'missao', missionId: s.missions.at(-1)!.id, visible: true, status: 'cumprida' });
    ok({ type: 'boato', districtId: 'asterhall', text: 'O palco respira.' });
    ok({ type: 'ponte', bridgeId: BRIDGES[0]!.id, blocked: true });
    ok({
      type: 'faccao',
      factionId: 'gangues',
      resources: 80,
      reputation: -40,
      stance: 'agressiva',
    });
    ok({ type: 'influencia', factionId: 'gangues', districtId: 'altacoroa', value: 0.5 });
    expect(s.factions.gangues.influence.altacoroa).toBeCloseTo(0.5, 1);
    ok({ type: 'operacao', factionId: 'gangues' });
    ok({ type: 'explorar', target: 'altacoroa' });
    run(s, 4000);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('comando inválido ou proibido não muda nada', () => {
    const s = run(createWorld(7), 50);
    const before = JSON.stringify(s);
    expect(execute(s, { type: 'clima', kind: 'granizo' }, false).ok).toBe(false);
    expect(execute(s, { type: 'mover', entityId: 'e1', at: { x: 9999, y: 0 } }, false).ok).toBe(
      false,
    );
    expect(execute(s, { type: 'nada' }, false).ok).toBe(false);
    expect(execute(s, { type: 'clima', kind: 'chuva' }, true).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('Modo Jogador', () => {
  it('não vaza espécie, nome, disfarce nem notas de quem ainda não foi descoberto', () => {
    const s = run(createWorld(11), 1500);
    let hidden = 0;
    for (const e of Object.values(s.entities)) {
      e.notes = 'NOTA-SECRETA';
      const v = viewEntity(e, 'jogador');
      expect(JSON.stringify(v)).not.toContain('NOTA-SECRETA');
      if (e.kind === 'criatura' && e.known < 2) {
        hidden++;
        const text = JSON.stringify(v);
        expect(text).not.toContain(SPECIES[e.type as keyof typeof SPECIES].name);
        expect(text).not.toContain(e.name);
        if (e.type !== 'corvo') expect(lookOf(e, 'jogador')).not.toBe(e.type);
      }
    }
    expect(hidden).toBeGreaterThan(10);
    expect(publicLog(s, 'jogador').every((l) => l.public)).toBe(true);
  });
  it('disfarçados mostram exatamente os mesmos campos que um civil', () => {
    const s = run(createWorld(11), 1500);
    const shape = (e: Parameters<typeof viewEntity>[0]) => {
      const v = viewEntity(e, 'jogador')!;
      return {
        kind: v.kind,
        type: v.type,
        known: v.known,
        threat: v.threat,
        behavior: v.behavior,
        memory: v.memory,
        notes: v.notes,
        destination: v.destination,
        state: v.state,
      };
    };
    const people = Object.values(s.entities).filter((e) => !e.inside && !e.aboard);
    const states = new Set(people.filter((e) => e.type === 'civil').map((e) => shape(e).state));
    const civil = people.find((e) => e.type === 'civil')!;
    const cultist = people.find((e) => e.type === 'cultista' && e.known === 0)!;
    expect(states).toContain(shape(cultist).state);
    expect({ ...shape(cultist), state: '' }).toEqual({ ...shape(civil), state: '' });
  });
});
