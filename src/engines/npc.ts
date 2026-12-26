import { ROLES } from '../characters/roles';
import {
  DISTRICT_NODES,
  LINE_STOPS,
  NODE_DISTRICT,
  PLACE_NODE,
  STATION_NODE,
  nodeAt,
} from '../navigation/graph';
import { PLACES, trainsRunning } from '../locations/data';
import type { DistrictId, Entity, Goal, RoleId, WorldState } from '../types/world';
import type { Rng } from '../utils/rng';
import { FOREVER } from '../entities/factory';
import type { TickContext } from './contracts';
import { activeEvents, remember } from './event';
import { gap, goTo, advance } from './navigation';
import { hourOf, inHours, isNight, minuteOfDay } from './time';

const TEXT: Partial<Record<Goal, [going: string, doing: string]>> = {
  comer: ['Indo a uma taverna', 'Comendo em uma taverna'],
  descansar: ['Voltando para casa', 'Dormindo'],
  socializar: ['A caminho de um encontro', 'Em conversa animada'],
  passear: ['Passeando', 'Observando o movimento'],
  tratar: ['A caminho do hospital', 'Recebendo tratamento'],
  fugir: ['Fugindo em pânico', 'Escondido e com medo'],
  investigar: ['A caminho de uma ocorrência', 'Atendendo a ocorrência'],
  perseguir: ['Seguindo um rastro', 'Cercando o alvo'],
};

/** Utility AI: nota de cada objetivo, de 0 a 1. Função pura. */
export function scoreGoals(
  e: Pick<Entity, 'type' | 'hunger' | 'fatigue' | 'health' | 'sociability' | 'goal'>,
  hour: number,
  party: boolean,
): { goal: Goal; score: number }[] {
  const role = ROLES[e.type as RoleId];
  const onDuty = inHours(hour, role.shift);
  const nocturnal = role.shift[0] >= 18;
  const sleepTime = nocturnal ? inHours(hour, [6, 14]) : inHours(hour, [22, 6]);
  const scores: { goal: Goal; score: number }[] = [
    { goal: 'tratar', score: e.health < 0.5 ? 0.95 : 0 },
    {
      goal: 'descansar',
      score:
        e.fatigue ** 1.5 * (sleepTime ? 1.4 : 0.75) +
        (sleepTime && !(role.shift[1] - role.shift[0] === 24) ? 0.25 : 0),
    },
    { goal: 'comer', score: e.hunger ** 2 * 0.95 },
    { goal: role.duty, score: onDuty ? 0.58 : 0 },
    {
      goal: 'socializar',
      score: (inHours(hour, [18, 23]) ? 0.3 : 0.12) + e.sociability * 0.2 + (party ? 0.12 : 0),
    },
    { goal: 'passear', score: inHours(hour, [8, 20]) ? 0.28 : 0.08 },
  ];
  // Histerese: quem já está fazendo algo tende a continuar.
  return scores
    .map((x) => ({
      ...x,
      score: Math.max(0, Math.min(1, x.score * (x.goal === e.goal ? 1.1 : 1))),
    }))
    .sort((a, b) => b.score - a.score);
}

function act(s: WorldState, e: Entity, goal: Goal, activity: string) {
  e.goal = goal;
  e.activity = activity;
  e.activityTick = s.tick;
}

/** Usa o trem quando a viagem é longa e há estações perto das duas pontas. */
function planTrip(s: WorldState, rng: Rng, e: Entity, to: number): boolean {
  const target = nodeAt('rua', to);
  if (
    ROLES[e.type as RoleId].carriage ||
    !trainsRunning(minuteOfDay(s.clock)) ||
    gap(e, target) < 300 ||
    rng.next() < 0.4
  )
    return false;
  let best: { from: string; to: string; walk: number } | null = null;
  for (const stops of Object.values(LINE_STOPS))
    for (const from of stops)
      for (const dest of stops) {
        if (from === dest) continue;
        const walk =
          gap(e, nodeAt('rua', PLACE_NODE.get(from) as number)) +
          gap(target, nodeAt('rua', PLACE_NODE.get(dest) as number));
        if (walk < 230 && (!best || walk < best.walk)) best = { from, to: dest, walk };
      }
  if (!best || !goTo(s, e, PLACE_NODE.get(best.from) as number)) return false;
  e.trip = { from: best.from, to: best.to, goal: to, since: 0 };
  return true;
}

function travel(s: WorldState, rng: Rng, e: Entity, goal: Goal, to: number, going?: string): void {
  e.inside = false;
  e.trip = null;
  act(s, e, goal, going ?? TEXT[goal]?.[0] ?? 'A caminho');
  if (planTrip(s, rng, e, to)) e.activity = 'A caminho da estação';
  else if (!goTo(s, e, to)) {
    // Sem caminho (pontes interditadas): espera e tenta outra coisa.
    e.phase = 'fazendo';
    e.until = s.tick + 20;
    e.activity = 'Sem passagem para o outro lado';
  }
}

/** Estabelecimento aberto no bairro, dentre os ícones pedidos. */
function openPlace(rng: Rng, hour: number, district: DistrictId, icons: string[]) {
  const open = PLACES.filter(
    (p) =>
      p.kind === 'comercio' &&
      icons.includes(p.icon) &&
      NODE_DISTRICT[PLACE_NODE.get(p.id) as number] === district &&
      (!p.hours || inHours(hour, p.hours)),
  );
  return open.length ? rng.pick(open) : null;
}
const MEALS = ['ponto-taverna', 'ponto-loja'];
const MEETINGS = ['ponto-taverna', 'ponto-parque', 'ponto-biblioteca', 'ponto-igreja'];

function decide({ s, rng }: TickContext, e: Entity): void {
  const role = ROLES[e.type as RoleId];
  const hour = hourOf(s.clock);
  const parties = activeEvents(s).filter(
    (ev) =>
      ev.public &&
      [
        'baile',
        'espetaculo',
        'procissao',
        'chegada-navio',
        'leilao',
        'votacao',
        'protesto',
        'greve',
      ].includes(ev.template),
  );
  const party = parties.sort((a, b) => gap(a, e) - gap(b, e))[0];
  const near = party && gap(party, e) < 260;
  const goal = scoreGoals(e, hour, Boolean(near))[0]?.goal ?? 'passear';
  const here = NODE_DISTRICT[e.node] ?? 'altacoroa';
  switch (goal) {
    case 'descansar':
      return travel(s, rng, e, goal, e.home);
    case 'tratar':
      return travel(s, rng, e, goal, PLACE_NODE.get('hospital') as number);
    case 'comer': {
      const shop = rng.next() < 0.6 ? openPlace(rng, hour, here, MEALS) : null;
      return shop
        ? travel(s, rng, e, goal, PLACE_NODE.get(shop.id) as number, `Indo comer: ${shop.name}`)
        : travel(s, rng, e, goal, rng.pick(DISTRICT_NODES[here]));
    }
    case 'socializar':
      if (near && party)
        return travel(
          s,
          rng,
          e,
          goal,
          nearestStreet(party.placeId, e),
          `A caminho: ${party.title.toLowerCase()}`,
        );
      {
        const spot = rng.next() < 0.5 ? openPlace(rng, hour, here, MEETINGS) : null;
        if (spot)
          return travel(
            s,
            rng,
            e,
            goal,
            PLACE_NODE.get(spot.id) as number,
            `A caminho: ${spot.name}`,
          );
      }
      return travel(
        s,
        rng,
        e,
        goal,
        rng.pick(DISTRICT_NODES[rng.next() < 0.25 && isNight(s.clock) ? 'asterhall' : here]),
      );
    case 'passear':
    case 'patrulhar': {
      const area = goal === 'patrulhar' || role.duty === goal ? rng.pick(role.workDistricts) : here;
      // Rondas curtas: quase sempre no mesmo bairro.
      const place =
        role.workPlaces.length && rng.next() < 0.25
          ? PLACE_NODE.get(rng.pick(role.workPlaces))
          : undefined;
      const nodes =
        DISTRICT_NODES[role.workDistricts.includes(here) && rng.next() < 0.75 ? here : area];
      return travel(
        s,
        rng,
        e,
        goal,
        place ?? rng.pick(nodes),
        goal === 'patrulhar' ? role.dutyText : undefined,
      );
    }
    case 'ritual':
    case 'crime':
      return travel(
        s,
        rng,
        e,
        goal,
        rng.pick(DISTRICT_NODES[rng.pick(role.workDistricts)]),
        role.dutyText,
      );
    default:
      return travel(s, rng, e, 'trabalhar', e.work, 'A caminho do trabalho');
  }
}
const nearestStreet = (placeId: string | null, e: Entity) =>
  (placeId ? PLACE_NODE.get(placeId) : undefined) ?? e.node;

const STAY: Partial<Record<Goal, [number, number]>> = {
  comer: [25, 50],
  descansar: [300, 480],
  socializar: [40, 110],
  passear: [3, 12],
  patrulhar: [2, 8],
  trabalhar: [150, 260],
  ritual: [60, 140],
  crime: [10, 40],
  tratar: [180, 360],
  fugir: [60, 180],
  ordem: [FOREVER, FOREVER],
};

function arrive(ctx: TickContext, e: Entity): void {
  const { s, rng } = ctx;
  e.phase = 'fazendo';
  if (e.trip) {
    e.trip.since = s.tick;
    e.until = FOREVER;
    e.activity = 'Aguardando o trem';
    return;
  }
  if (e.goal === 'investigar' || e.goal === 'perseguir') {
    e.until = FOREVER;
    e.activity = TEXT[e.goal]?.[1] ?? '';
    return;
  }
  const stay = STAY[e.goal] ?? [5, 15];
  e.until = s.tick + (e.goal === 'ordem' ? FOREVER : rng.int(...stay));
  e.inside =
    ['comer', 'descansar', 'trabalhar', 'tratar', 'fugir', 'ritual'].includes(e.goal) ||
    (e.goal === 'socializar' && rng.next() < 0.6);
  e.activity =
    e.goal === 'ordem'
      ? 'Aguardando ordens do Mestre'
      : (TEXT[e.goal]?.[1] ?? ROLES[e.type as RoleId].dutyText);
}

function finish({ s, rng }: TickContext, e: Entity, crimes: (e: Entity) => void): void {
  if (e.goal === 'comer') e.hunger = 0;
  if (e.goal === 'descansar') e.fatigue = 0;
  if (e.goal === 'tratar') e.health = 1;
  if (e.goal === 'fugir') e.fear = 0.2;
  if (e.goal === 'crime' && rng.next() < 0.07) crimes(e);
  if (e.goal === 'socializar') {
    // Conversa: passa adiante a lembrança mais forte, com menos certeza.
    const strongest = [...e.memory].sort((a, b) => b.intensity - a.intensity)[0];
    const other =
      strongest &&
      Object.values(s.entities).find((o) => o.kind === 'pessoa' && o.id !== e.id && gap(o, e) < 25);
    if (
      strongest &&
      other &&
      strongest.certainty > 0.2 &&
      !other.memory.some((m) => m.text === strongest.text)
    )
      remember(s, other, strongest.text, strongest.intensity * 0.7, strongest.certainty * 0.6);
  }
  e.phase = 'parado';
  e.inside = false;
}

/** O que não pode esperar: ocorrências, perseguição e pânico. */
function interrupt({ s, rng }: TickContext, e: Entity): void {
  if (e.goal === 'ordem') return;
  const role = ROLES[e.type as RoleId];
  const ev = e.eventId ? s.events[e.eventId] : undefined;
  // Ocorrência encerrada, ou exaustão: ninguém trabalha dias seguidos.
  if (e.eventId && (ev?.status !== 'ativo' || e.fatigue >= 1)) e.eventId = null;
  if ((e.goal === 'investigar' || e.goal === 'perseguir') && !e.eventId) {
    e.phase = 'parado';
    e.goal = 'ocioso';
    return;
  }
  if (e.health < 0.35 && e.goal !== 'tratar') {
    e.eventId = null;
    return travel(s, rng, e, 'tratar', PLACE_NODE.get('hospital') as number);
  }
  if (ev?.status === 'ativo') {
    const hunting = ev.template === 'perseguicao';
    const goal: Goal = hunting ? 'perseguir' : 'investigar';
    if (
      e.goal !== goal ||
      (e.phase === 'fazendo' && gap(e, ev) > 20) ||
      (hunting && s.tick % 5 === 0 && gap(e, ev) > 12)
    ) {
      e.inside = false;
      e.trip = null;
      act(s, e, goal, `${TEXT[goal]?.[0]}: ${ev.title.toLowerCase()}`);
      if (!goTo(s, e, { x: ev.x, y: ev.y })) e.eventId = null;
    }
    return;
  }
  if (e.fear > 0.75 && !role.trained && e.goal !== 'fugir') travel(s, rng, e, 'fugir', e.home);
}

export function tickPeople(ctx: TickContext, crimes: (e: Entity) => void): void {
  const { s } = ctx;
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'pessoa' || e.aboard) continue;
    const asleep = e.goal === 'descansar' && e.phase === 'fazendo';
    e.hunger = Math.min(1, e.hunger + (asleep ? 0.0006 : 0.0018));
    if (!asleep) e.fatigue = Math.min(1, e.fatigue + 0.00095);
    e.fear *= 0.996;
    interrupt(ctx, e);
    if (e.phase === 'indo') {
      const role = ROLES[e.type as RoleId];
      const speed =
        (role.carriage ? 11 : 6) *
        (e.goal === 'fugir' || e.goal === 'perseguir' ? 1.7 : e.goal === 'investigar' ? 1.35 : 1) *
        (1 - s.weather.rain * 0.15);
      if (advance(s, e, speed)) arrive(ctx, e);
    } else if (e.phase === 'fazendo') {
      if (e.trip && s.tick - e.trip.since > 90) {
        const to = e.trip.goal;
        e.trip = null;
        if (!goTo(s, e, to)) e.phase = 'parado';
      } else if (s.tick >= e.until) finish(ctx, e, crimes);
    }
    if (e.phase === 'parado') decide(ctx, e);
  }
}

/** Trens, barcos e carruagens. */
export function tickVehicles({ s, rng, signals }: TickContext): void {
  const riders = Object.values(s.entities).filter((e) => e.trip);
  for (const v of Object.values(s.entities)) {
    if (v.kind !== 'transporte') continue;
    const rail = v.layer === 'ferrovia';
    if (v.phase === 'indo') {
      const speed = rail ? 24 : v.layer === 'rio' ? 6 : 12;
      if (advance(s, v, speed)) {
        v.phase = 'fazendo';
        v.until = s.tick + (rail ? 4 : rng.int(8, 40));
        v.activity = rail
          ? 'Parado na plataforma'
          : v.layer === 'rio'
            ? 'Ancorada'
            : 'Aguardando passageiro';
        if (rail && v.type === 'trem') {
          const here = LINE_STOPS[v.line ?? '']?.[v.stop];
          for (const e of riders)
            if (e.aboard === v.id && e.trip?.to === here) disembark(s, e, here as string);
          signals.push('trem');
        }
      }
      for (const e of riders) if (e.aboard === v.id) [e.x, e.y] = [v.x, v.y];
      continue;
    }
    if (rail) {
      const stops = LINE_STOPS[v.line ?? ''] as string[];
      const here = stops[v.stop] as string;
      if (v.type === 'trem') {
        const running = trainsRunning(minuteOfDay(s.clock));
        v.inside = !running;
        if (!running) {
          v.activity = 'Recolhido até as 5h30';
          for (const e of riders) if (e.aboard === v.id) disembark(s, e, here);
          continue;
        }
        for (const e of riders)
          if (
            !e.aboard &&
            e.trip?.from === here &&
            e.trip.since &&
            e.phase === 'fazendo' &&
            stops.includes(e.trip.to)
          )
            Object.assign(e, {
              aboard: v.id,
              inside: true,
              activity: `Viajando no ${v.name}`,
              x: v.x,
              y: v.y,
            });
      }
      if (s.tick < v.until) continue;
      if (v.stop + v.dir < 0 || v.stop + v.dir >= stops.length) v.dir = v.dir === 1 ? -1 : 1;
      v.stop += v.dir;
      goTo(s, v, STATION_NODE.get(stops[v.stop] as string) as number);
      v.activity = 'Em viagem';
    } else if (s.tick >= v.until) {
      goTo(
        s,
        v,
        v.layer === 'rio'
          ? rng.int(0, 22)
          : rng.pick(
              DISTRICT_NODES[
                rng.pick([
                  'altacoroa',
                  'altacoroa',
                  'white-hollow',
                  'asterhall',
                  'altacoroa-sul',
                ] as const)
              ],
            ),
      );
      v.activity = v.layer === 'rio' ? 'Navegando pelo Tâmisa' : 'Levando um passageiro';
    }
  }
}

function disembark(s: WorldState, e: Entity, station: string): void {
  const node = PLACE_NODE.get(station) as number;
  const to = e.trip?.goal ?? e.home;
  Object.assign(
    e,
    { aboard: null, trip: null, inside: false, node, along: 0, route: [] },
    nodeAt('rua', node),
  );
  if (!goTo(s, e, to)) e.phase = 'parado';
  e.activity = 'Deixando a estação';
}
