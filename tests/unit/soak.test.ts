import { expect, it } from 'vitest';
import { ROLES } from '../../src/characters/roles';
import { DISTRICT_IDS, districtAt, onRiver } from '../../src/districts/geometry';
import { createWorld, tickWorld } from '../../src/engines/world';
import { FACTION_IDS } from '../../src/factions/data';
import { edgeBetween } from '../../src/navigation/graph';

it('vive 30 dias sozinha sem travar, esvaziar ou quebrar regras', { timeout: 300_000 }, () => {
  const s = createWorld(1859);
  const stats: Record<string, number> = {};
  const outcomes: Record<string, number> = {};
  const seen = new Set<string>();
  const closed = new Set<string>();
  const lastMove = new Map<string, number>();
  let wet = 0;
  let longest = 0;
  let who = '';
  let trains = 0;
  let worst = 0;
  const started = performance.now();
  for (let i = 0; i < 43_200; i++) {
    const before = performance.now();
    tickWorld(s);
    worst = Math.max(worst, performance.now() - before);
    for (const ev of Object.values(s.events)) {
      if (!seen.has(ev.id)) {
        seen.add(ev.id);
        stats[ev.template] = (stats[ev.template] ?? 0) + 1;
      }
      if (ev.status !== 'ativo' && !closed.has(ev.id)) {
        closed.add(ev.id);
        outcomes[ev.status] = (outcomes[ev.status] ?? 0) + 1;
      }
    }
    for (const e of Object.values(s.entities)) {
      if (e.aboard) trains++;
      if (e.phase === 'indo' || e.goal === 'ordem') lastMove.set(e.id, i);
      const idle = i - (lastMove.get(e.id) ?? i);
      if (idle > longest)
        [longest, who] = [
          idle,
          `${e.type} ${e.goal} ${e.phase} ${e.activity} ate ${e.until - s.tick} inside ${e.inside}`,
        ];
      if (!lastMove.has(e.id)) lastMove.set(e.id, i);
      if (e.layer !== 'rua' || e.aboard || i % 10) continue;
      const crossing =
        e.route[0] !== undefined && e.along > 0 ? edgeBetween('rua', e.node, e.route[0])?.id : null;
      if (onRiver(e) && !districtAt(e) && !crossing && Math.hypot(e.x - 1130, e.y - 622) > 1) {
        wet++;
      }
    }
  }
  const people = Object.values(s.entities).filter((e) => e.kind === 'pessoa');
  if (process.env.RELATORIO)
    console.log({
      msPorTick: ((performance.now() - started) / 43_200).toFixed(3),
      pior: worst.toFixed(1),
      estadoKB: Math.round(JSON.stringify(s).length / 1024),
      stats,
      outcomes,
      wet,
      longest,
      who,
      trains,
      gente: people.length,
      criaturas: Object.values(s.entities).filter((e) => e.kind === 'criatura').length,
      desaparecidos: s.missing.length,
      capturados: s.captured.length,
      medo: DISTRICT_IDS.map((d) => s.districts[d].fear.toFixed(2)).join(' '),
      pop: DISTRICT_IDS.map((d) => s.districts[d].population).join(' '),
      prosp: DISTRICT_IDS.map((d) => s.districts[d].prosperity.toFixed(2)).join(' '),
      rep: FACTION_IDS.map(
        (f) => `${f} ${s.factions[f].reputation.toFixed(0)} $${s.factions[f].resources.toFixed(0)}`,
      ).join(', '),
      casos: s.cases.map((c) => c.status).join(' '),
    });
  const target = Object.values(ROLES).reduce((n, r) => n + r.count, 0);
  expect(people.length).toBeGreaterThan(target * 0.8);
  expect(wet).toBe(0);
  expect(worst).toBeLessThan(250);
  expect(Object.keys(stats).length).toBeGreaterThan(18);
  expect(trains).toBeGreaterThan(0);
  expect(longest).toBeLessThan(1440);
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
});
