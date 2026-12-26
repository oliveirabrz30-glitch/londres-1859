import { z } from 'zod';
import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DISTRICT_IDS } from '../districts/geometry';
import { VEHICLE_NAMES } from '../entities/factory';
import { FACTION_IDS } from '../factions/data';
import { GRAPHS } from '../navigation/graph';
import type { WorldState } from '../types/world';

export const SAVE_SCHEMA_VERSION = 1;

const n = z.number();
const int = z.number().int();
const t = z.string();
const maybe = t.nullable();
const gravity = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const districtId = z.enum(DISTRICT_IDS as [(typeof DISTRICT_IDS)[number]]);
const factionId = z.enum(FACTION_IDS as [(typeof FACTION_IDS)[number]]);
const point = z.object({ x: n, y: n });

const entity = z
  .object({
    id: t,
    kind: z.enum(['pessoa', 'criatura', 'transporte']),
    type: t,
    name: t,
    x: n,
    y: n,
    layer: z.enum(['rua', 'rio', 'ferrovia', 'ar']),
    node: int,
    route: z.array(int),
    along: n,
    fly: point.nullable(),
    home: int,
    work: int,
    goal: t,
    phase: z.enum(['parado', 'indo', 'fazendo']),
    until: n,
    inside: z.boolean(),
    hunger: n,
    fatigue: n,
    fear: n,
    health: n,
    sociability: n,
    memory: z.array(z.object({ text: t, tick: n, intensity: n, certainty: n })),
    target: maybe,
    eventId: maybe,
    causeId: maybe,
    trip: z.object({ from: t, to: t, goal: int, since: n }).nullable(),
    aboard: maybe,
    known: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    cooldown: n,
    activity: t,
    activityTick: n,
    notes: t,
    alias: t,
    line: maybe,
    stop: int,
    dir: z.union([z.literal(1), z.literal(-1)]),
  })
  // Um arquivo adulterado não pode derrubar a simulação depois de aberto.
  .refine(
    (e) => e.type in { pessoa: ROLES, criatura: SPECIES, transporte: VEHICLE_NAMES }[e.kind],
    'Tipo de personagem desconhecido',
  )
  .refine((e) => {
    const nodes = GRAPHS[e.layer === 'ar' ? 'rua' : e.layer].nodes;
    return [e.node, e.home, ...e.route].every((i) => i in nodes);
  }, 'Personagem fora do mapa');

const world = z.object({
  tick: int,
  clock: int,
  rng: int.min(0).max(0xffffffff),
  nextId: int,
  moonShift: n,
  weather: z.object({
    kind: z.enum(['limpo', 'nublado', 'neblina', 'chuva', 'tempestade']),
    fog: n,
    rain: n,
    wind: n,
    temperature: n,
    until: n,
    locked: n,
  }),
  districts: z.record(
    districtId,
    z.object({ population: n, fear: n, prosperity: n, dangerShift: n }),
  ),
  entities: z.record(t, entity),
  events: z.record(
    t,
    z.object({
      id: t,
      template: t,
      title: t,
      text: t,
      secret: t,
      gravity,
      x: n,
      y: n,
      districtId: districtId.nullable(),
      placeId: maybe,
      start: n,
      startClock: n,
      deadline: n,
      progress: n,
      need: n,
      status: z.enum(['ativo', 'resolvido', 'evoluiu', 'expirado']),
      public: z.boolean(),
      causeId: maybe,
      subjectId: maybe,
      outcome: t,
    }),
  ),
  log: z.array(
    z.object({
      id: int,
      clock: n,
      title: t,
      text: t,
      gravity,
      districtId: districtId.nullable(),
      where: t,
      x: n,
      y: n,
      public: z.boolean(),
      eventId: maybe,
    }),
  ),
  rumors: z.array(z.object({ id: int, clock: n, districtId, text: t, truth: t })),
  cases: z.array(
    z.object({
      id: t,
      title: t,
      districtId,
      eventId: maybe,
      x: n,
      y: n,
      opened: n,
      deadline: n,
      suspects: z.array(
        z.object({ id: t, name: t, traits: z.array(t), entityId: maybe, discarded: z.boolean() }),
      ),
      culprit: t,
      clues: z.array(
        z.object({ trait: int.min(0).max(3), text: t, source: t, found: z.boolean() }),
      ),
      investigatorId: maybe,
      searchLeft: n,
      status: z.enum(['aberto', 'solucionado', 'erro', 'arquivado']),
      outcome: t,
    }),
  ),
  missions: z.array(
    z.object({
      id: t,
      title: t,
      text: t,
      districtId,
      visible: z.boolean(),
      status: z.enum(['aberta', 'cumprida', 'fracassada']),
    }),
  ),
  factions: z.record(
    factionId,
    z.object({
      resources: n,
      reputation: n,
      reputationCause: t,
      stance: z.enum(['normal', 'agressiva', 'recolhida']),
      influence: z.record(districtId, n),
      relations: z.record(factionId, n),
      operation: t,
    }),
  ),
  editions: z.array(z.object({ day: t, headline: t, items: z.array(t) })),
  revealed: z.array(t),
  explorations: z.record(t, n),
  exploreAfter: z.record(t, n),
  blocked: z.array(t),
  missing: z.array(z.object({ name: t, clock: n, eventId: maybe, entity })),
  captured: z.array(z.object({ name: t, type: t, clock: n })),
  tension: n,
  lastByTemplate: z.record(t, n),
});

/** Envelope de um save. */
export const saveSchema = z.object({
  schemaVersion: z.literal(SAVE_SCHEMA_VERSION, 'Este arquivo é de outra versão do jogo.'),
  campaignId: t.min(1),
  name: t.min(1).max(80),
  savedAt: z.iso.datetime(),
  world,
});

export interface SaveEnvelope {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  campaignId: string;
  name: string;
  savedAt: string;
  world: WorldState;
}

export function parseSave(data: unknown): SaveEnvelope {
  const result = saveSchema.safeParse(data);
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Arquivo inválido.');
  return result.data as SaveEnvelope;
}
