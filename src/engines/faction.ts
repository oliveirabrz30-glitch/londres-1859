import { DISTRICT_IDS } from '../districts/geometry';
import { FACTIONS, FACTION_IDS } from '../factions/data';
import type { DistrictId, FactionId, WorldState } from '../types/world';
import type { TickContext } from './contracts';
import { activeEvents, startEvent } from './event';
import { addLog } from './narrative';
import { DISTRICTS } from '../districts/data';

/** Aumenta a influência no bairro tirando dos rivais, sem passar de 1 no total. */
export function shiftInfluence(s: WorldState, id: FactionId, d: DistrictId, delta: number): void {
  const mine = s.factions[id].influence;
  mine[d] = Math.max(0, Math.min(1, mine[d] + delta));
  const others = FACTION_IDS.filter((f) => f !== id);
  const total = others.reduce((sum, f) => sum + s.factions[f].influence[d], 0);
  const room = 1 - mine[d];
  if (total > room)
    for (const f of others) s.factions[f].influence[d] *= total > 0 ? room / total : 0;
}

export function runOperation(
  ctx: TickContext | Pick<TickContext, 's' | 'rng' | 'signals'>,
  id: FactionId,
): void {
  const { s, rng } = ctx;
  const f = s.factions[id];
  const d = rng.weighted(DISTRICT_IDS, (x) => 0.05 + f.influence[x]);
  f.resources = Math.max(0, f.resources - 12);
  const provoke = FACTIONS[id].provokes.find((t) => !activeEvents(s).some((e) => e.template === t));
  if (provoke && rng.next() < (f.stance === 'agressiva' ? 0.8 : 0.35)) {
    f.operation = `Operação em curso: ${startEvent(ctx, provoke).title}`;
    return;
  }
  shiftInfluence(s, id, d, f.stance === 'agressiva' ? 0.08 : 0.04);
  f.operation = `${rng.pick(FACTIONS[id].operations)} em ${DISTRICTS[d].name}`;
  addLog(s, {
    title: FACTIONS[id].name,
    text: f.operation,
    gravity: 0,
    ...DISTRICTS[d].label,
    public: false,
  });
}

export function tickFactions(ctx: TickContext): void {
  const { s, rng } = ctx;
  if (!ctx.newHour) return;
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const income = DISTRICT_IDS.reduce(
      (sum, d) => sum + f.influence[d] * s.districts[d].prosperity,
      0,
    );
    f.resources = Math.min(100, f.resources + income * 0.7);
    // Em média uma operação por dia; retorno lento à influência natural impede domínio total.
    const pace = f.stance === 'recolhida' ? 0 : f.stance === 'agressiva' ? 0.09 : 0.04;
    if (f.resources > 15 && rng.next() < pace) runOperation(ctx, id);
    if (ctx.newDay)
      for (const d of DISTRICT_IDS)
        f.influence[d] += ((FACTIONS[id].influence[d] ?? 0) - f.influence[d]) * 0.05;
  }
}
