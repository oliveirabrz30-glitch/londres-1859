import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DISTRICTS } from '../districts/data';
import { DISTRICT_IDS } from '../districts/geometry';
import { VEHICLE_NAMES, addCreature, addEntity, addPerson } from '../entities/factory';
import { FACTIONS, FACTION_IDS } from '../factions/data';
import { RAIL_LINES } from '../locations/data';
import { DISTRICT_NODES, LINE_STOPS, STATION_NODE } from '../navigation/graph';
import type { DistrictId, RoleId, SpeciesId, WorldState } from '../types/world';
import { createRng } from '../utils/rng';
import { tickCombat } from './combat';
import type { EngineId, Signal, TickContext, TickFn } from './contracts';
import { tickCreatures } from './creature';
import { tickEconomy } from './economy';
import { startEvent, tickEvents } from './event';
import { tickFactions } from './faction';
import { tickInvestigation } from './investigation';
import { addLog, addRumor, tickNarrative } from './narrative';
import { tickNewspaper } from './newspaper';
import { tickPeople, tickVehicles } from './npc';
import { ENGINE_REGISTRY, resolveOrder } from './registry';
import { tickReputation } from './reputation';
import { tickTime, toClock } from './time';
import { tickWeather } from './weather';

const TICKS: Partial<Record<EngineId, TickFn>> = {
  time: tickTime,
  weather: tickWeather,
  economy: tickEconomy,
  navigation: tickVehicles,
  npc: (ctx) =>
    tickPeople(
      ctx,
      (thief) => void startEvent(ctx, 'crime-comum', { at: { x: thief.x, y: thief.y } }),
    ),
  creature: tickCreatures,
  combat: tickCombat,
  faction: tickFactions,
  event: tickEvents,
  reputation: tickReputation,
  investigation: tickInvestigation,
  narrative: tickNarrative,
  newspaper: tickNewspaper,
};
const ORDER = (resolveOrder() as EngineId[])
  .filter((id) => ENGINE_REGISTRY[id].kind === 'simulacao')
  .map((id) => {
    const tick = TICKS[id];
    if (!tick) throw new Error(`Módulo sem implementação: ${id}`);
    return tick;
  });

/** Avança um minuto de jogo. Devolve avisos para som e efeitos. */
export function tickWorld(s: WorldState): Signal[] {
  const rng = createRng(s.rng);
  const ctx: TickContext = { s, rng, signals: [], newHour: false, newDay: false };
  for (const tick of ORDER) tick(ctx);
  s.rng = rng.getState();
  return ctx.signals;
}

const byDistrict = <T>(make: (id: DistrictId) => T) =>
  Object.fromEntries(DISTRICT_IDS.map((id) => [id, make(id)])) as Record<DistrictId, T>;

export function createWorld(seed: number): WorldState {
  const s: WorldState = {
    tick: 0,
    clock: toClock(1859, 10, 13, 17, 30),
    rng: seed >>> 0,
    nextId: 1,
    moonShift: 0,
    weather: {
      kind: 'nublado',
      fog: 0.25,
      rain: 0,
      wind: 0.3,
      temperature: 11,
      until: 150,
      locked: 0,
    },
    districts: byDistrict((id) => ({
      population: DISTRICTS[id].population,
      fear: 0.1 + DISTRICTS[id].danger[1] * 0.05,
      prosperity: 0.75 - DISTRICTS[id].danger[0] * 0.15,
      dangerShift: 0,
    })),
    entities: {},
    events: {},
    log: [],
    rumors: [],
    cases: [],
    missions: [],
    factions: Object.fromEntries(
      FACTION_IDS.map((id) => [
        id,
        {
          resources: FACTIONS[id].resources,
          reputation: 0,
          reputationCause: '',
          stance: 'normal',
          operation: 'Sem operação em curso',
          influence: byDistrict((d) => FACTIONS[id].influence[d] ?? 0),
          relations: Object.fromEntries(
            FACTION_IDS.map((o) => [o, FACTIONS[id].relations[o] ?? 0]),
          ),
        },
      ]),
    ) as WorldState['factions'],
    editions: [],
    revealed: [],
    explorations: {},
    exploreAfter: {},
    blocked: [],
    missing: [],
    captured: [],
    tension: 0,
    lastByTemplate: {},
  };
  const rng = createRng(s.rng);
  for (const type of Object.keys(ROLES) as RoleId[])
    for (let i = 0; i < ROLES[type].count; i++) addPerson(s, rng, type);
  for (const type of Object.keys(SPECIES) as SpeciesId[])
    for (let i = 0; i < SPECIES[type].count; i++) addCreature(s, rng, type);
  for (const line of RAIL_LINES)
    for (const end of [0, 1]) {
      const stops = LINE_STOPS[line.id] as string[];
      const stop = end ? stops.length - 1 : 0;
      const train = addEntity(
        s,
        'transporte',
        'trem',
        `Trem da ${line.name}`,
        'ferrovia',
        STATION_NODE.get(stops[stop] as string) as number,
      );
      Object.assign(train, { line: line.id, stop, dir: end ? -1 : 1, until: end * 6 });
    }
  for (const name of [
    'Balsa Santa Úrsula',
    'Rebocador Greyhound',
    'Barcaça Molly',
    'Veleiro Andorinha',
    'Mercante Boa Esperança',
    'Patrulha Fluvial',
  ])
    addEntity(s, 'transporte', 'barco', name, 'rio', rng.int(0, 22));
  for (let i = 0; i < 7; i++)
    addEntity(
      s,
      'transporte',
      'carruagem',
      VEHICLE_NAMES.carruagem,
      'rua',
      rng.pick(DISTRICT_NODES.altacoroa),
    );
  addLog(s, {
    title: 'Crônicas de Londres',
    text: 'Uma cidade. Mil histórias. Inúmeros segredos. Os lampiões começam a ser acesos.',
    gravity: 0,
    ...DISTRICTS.altacoroa.label,
  });
  for (const id of DISTRICT_IDS) addRumor(s, rng, id);
  const ctx = { s, rng, signals: [] as Signal[] };
  startEvent(ctx, 'espetaculo');
  startEvent(ctx, 'criatura-avistada', {
    districtId: 'ravenshade',
    subject: Object.values(s.entities).find((e) => e.type === 'lobisomem'),
  });
  s.rng = rng.getState();
  return s;
}
