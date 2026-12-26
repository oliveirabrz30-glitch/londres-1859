import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { FOREVER } from '../entities/factory';
import { DISTRICT_NODES, PLACE_NODE, nodeAt } from '../navigation/graph';
import type { Entity, Goal, RoleId, SpeciesId, WorldState } from '../types/world';
import type { Rng } from '../utils/rng';
import type { TickContext } from './contracts';
import { remember, removeEntity, sighting, startEvent } from './event';
import { addLog } from './narrative';
import { advance, gap, goTo } from './navigation';
import { hourOf, inHours, isNight, moonLight } from './time';

/** Utility AI das criaturas. Função pura. */
export function scoreInstincts(
  type: SpeciesId,
  x: {
    hunger: number;
    night: boolean;
    moon: number;
    fog: number;
    hunters: number;
    rested: boolean;
  },
): { goal: Goal; score: number }[] {
  const sp = SPECIES[type];
  const lunar = sp.lunar ? 0.4 + 1.4 * x.moon : 1;
  return [
    {
      goal: 'cacar' as Goal,
      score: x.rested
        ? sp.aggression * (0.4 + x.hunger) * (x.night ? 1 : 0.35) * lunar * (1 + sp.fogLove * x.fog)
        : 0,
    },
    { goal: 'vagar' as Goal, score: 0.3 },
    { goal: 'esconder' as Goal, score: x.hunters * (sp.bold ? 0.12 : 0.22) },
  ].sort((a, b) => b.score - a.score);
}

const set = (s: WorldState, e: Entity, goal: Goal, activity: string) =>
  Object.assign(e, { goal, activity, activityTick: s.tick });

function wanderNode(rng: Rng, e: Entity): number {
  const sp = SPECIES[e.type as SpeciesId];
  if (e.layer === 'rio') return rng.int(4, 22);
  const haunt =
    sp.haunts.length && rng.next() < 0.3 ? PLACE_NODE.get(rng.pick(sp.haunts)) : undefined;
  return haunt ?? rng.pick(DISTRICT_NODES[rng.pick(sp.habitats)]);
}

function decide({ s, rng }: TickContext, e: Entity, people: Entity[]): void {
  const sp = SPECIES[e.type as SpeciesId];
  const hour = hourOf(s.clock);
  e.inside = false;
  if (e.goal === 'partir') return void goTo(s, e, e.home);
  // Um fugitivo faminto não respeita horário.
  if (!inHours(hour, sp.hours) && !(e.causeId && e.hunger > 0.9)) {
    set(s, e, 'repousar', 'Recolhendo-se ao covil');
    if (!goTo(s, e, e.home)) e.phase = 'parado';
    return;
  }
  const hunters = people.filter(
    (p) => ROLES[p.type as RoleId].trained && !p.inside && gap(p, e) < 50,
  ).length;
  const [best] = scoreInstincts(e.type as SpeciesId, {
    hunger: e.hunger,
    night: isNight(s.clock),
    moon: moonLight(s),
    fog: s.weather.fog,
    hunters,
    rested: s.tick >= e.cooldown,
  });
  if (best?.goal === 'cacar') {
    const reach = e.layer === 'rio' ? 60 : 170;
    const prey = people
      .filter(
        (p) =>
          !p.inside &&
          !p.aboard &&
          (sp.bold || !ROLES[p.type as RoleId].trained) &&
          gap(p, e) < reach,
      )
      .sort((a, b) => gap(a, e) - gap(b, e))[0];
    if (prey && goTo(s, e, prey)) {
      set(s, e, 'cacar', 'Perseguindo uma presa');
      e.target = prey.id;
      e.until = s.tick + 90;
      return;
    }
  }
  // Esconde-se uma vez; se o perigo continua por perto, muda de lugar.
  if (best?.goal === 'esconder' && e.goal !== 'esconder') {
    set(s, e, 'esconder', 'Imóvel, à espera');
    Object.assign(e, { phase: 'fazendo', until: s.tick + rng.int(20, 60) });
    return;
  }
  set(s, e, 'vagar', sp.wander);
  // Corvos acompanham pessoas; fadas procuram quem passeia.
  const followed =
    e.layer === 'ar' && rng.next() < 0.6
      ? people.filter((p) => !p.inside)[rng.int(0, people.length)]
      : undefined;
  if (!goTo(s, e, followed ? { x: followed.x + 8, y: followed.y - 10 } : wanderNode(rng, e)))
    e.phase = 'parado';
}

function attack(ctx: TickContext, e: Entity, prey: Entity): void {
  const { s, rng } = ctx;
  const sp = SPECIES[e.type as SpeciesId];
  Object.assign(e, { hunger: 0, cooldown: s.tick + rng.int(1500, 3600), target: null });
  set(s, e, 'esconder', 'Afastando-se do local do ataque');
  Object.assign(e, { phase: 'fazendo', until: s.tick + rng.int(40, 90) });
  if (rng.next() < 0.12 + sp.threat * 0.06) {
    startEvent(ctx, 'pessoa-desaparecida', {
      at: { x: prey.x, y: prey.y },
      victim: prey,
      subject: e,
      causeId: e.causeId,
    });
    return;
  }
  prey.fear = 1;
  prey.health = Math.max(0.1, prey.health - 0.3);
  remember(s, prey, `Foi atacado: ${sp.silhouette.toLowerCase()}`, 1);
  addLog(s, {
    title: 'Ataque nas ruas',
    text: `${prey.name} escapou por pouco. Descreve ${sp.silhouette.toLowerCase()}.`,
    gravity: 1,
    x: prey.x,
    y: prey.y,
  });
  sighting(ctx, e, 0.4);
}

export function tickCreatures(ctx: TickContext): void {
  const { s, rng } = ctx;
  const people = Object.values(s.entities).filter((p) => p.kind === 'pessoa');
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'criatura') continue;
    const sp = SPECIES[e.type as SpeciesId];
    e.hunger = Math.min(1, e.hunger + 0.0009);
    if (e.goal === 'cacar') {
      const prey = e.target ? s.entities[e.target] : undefined;
      if (!prey || prey.inside || prey.aboard || s.tick >= e.until)
        Object.assign(e, { target: null, phase: 'parado', goal: 'vagar' });
      else if (gap(prey, e) < (e.layer === 'rio' ? 30 : 9)) {
        attack(ctx, e, prey);
        if (!s.entities[e.id]) continue;
      } else if (s.tick % 4 === 0 && !goTo(s, e, prey)) e.phase = 'parado';
    }
    if (e.phase === 'indo') {
      const speed = sp.speed * (e.goal === 'cacar' || e.goal === 'fugir' ? 1.35 : 0.75);
      if (advance(s, e, speed)) {
        if (e.goal === 'partir') {
          addLog(s, {
            title: 'Rastro perdido',
            text: 'Pegadas terminam na estrada. O que quer que fosse, deixou a cidade.',
            gravity: 1,
            x: e.x,
            y: e.y,
          });
          removeEntity(s, e.id);
          continue;
        }
        e.phase = 'fazendo';
        if (e.goal === 'repousar')
          Object.assign(e, { inside: true, activity: 'Repousando no covil', until: s.tick + 30 });
        else if (e.goal === 'ordem') e.until = FOREVER;
        else e.until = s.tick + rng.int(4, 25);
      }
    } else if (e.phase === 'fazendo' && s.tick >= e.until) e.phase = 'parado';
    if (e.phase === 'parado') decide(ctx, e, people);

    // Percepção: quem está por perto pode ver o que não devia.
    if (s.tick % 3 !== 0 || e.inside || e.type === 'corvo' || (sp.disguise && e.goal !== 'cacar'))
      continue;
    const range = 26 * (1 - s.weather.fog * 0.5) * (isNight(s.clock) ? 0.75 : 1);
    for (const p of people) {
      if (
        p.inside ||
        p.aboard ||
        !s.entities[p.id] ||
        Math.abs(p.x - e.x) > range ||
        Math.abs(p.y - e.y) > range
      )
        continue;
      p.fear = Math.min(1, p.fear + sp.threat * 0.02);
      if (p.memory.at(-1)?.text !== sp.silhouette)
        remember(s, p, sp.silhouette, sp.threat / 5, 0.8);
      if (rng.next() < 0.012 * sp.threat) sighting(ctx, e, 0.03);
    }
  }
}

/** Foge para longe; depois de escapar por pouco, pode deixar a cidade. */
export function flee({ s, rng }: Pick<TickContext, 's' | 'rng'>, e: Entity): void {
  if (rng.next() < 0.3 && e.layer === 'rua') {
    const edge = [
      ...DISTRICT_NODES.blackmoor,
      ...DISTRICT_NODES.ravenshade,
      ...DISTRICT_NODES.ashenveil,
    ].filter(
      (n) => nodeAt('rua', n).y < 90 || nodeAt('rua', n).y > 900 || nodeAt('rua', n).x > 1040,
    );
    e.home = rng.pick(edge);
    set(s, e, 'partir', 'Tentando deixar a cidade');
    goTo(s, e, e.home);
    return;
  }
  set(s, e, 'fugir', 'Fugindo dos perseguidores');
  if (!goTo(s, e, wanderNode(rng, e))) e.phase = 'parado';
}
