import { ROLES, personName } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { ROLE_HOMES } from '../districts/data';
import { DISTRICT_NODES, PLACE_NODE, nearestNode, nodeAt } from '../navigation/graph';
import type {
  Entity,
  Layer,
  MapPoint,
  RoleId,
  SpeciesId,
  VehicleId,
  WorldState,
} from '../types/world';
import type { Rng } from '../utils/rng';

export const VEHICLE_NAMES: Record<VehicleId, string> = {
  trem: 'Trem',
  barco: 'Embarcação',
  carruagem: 'Carruagem de aluguel',
  'trem-fantasma': 'Trem sem identificação',
  'navio-fantasma': 'Navio sem tripulação',
};
/** "Sem prazo": Infinity não sobrevive ao JSON. */
export const FOREVER = 1e12;

export function addEntity(
  s: WorldState,
  kind: Entity['kind'],
  type: Entity['type'],
  name: string,
  layer: Layer,
  node: number,
  at?: MapPoint,
): Entity {
  const p = at ?? nodeAt(layer === 'ar' ? 'rua' : layer, node);
  const e: Entity = {
    id: `e${s.nextId++}`,
    kind,
    type,
    name,
    x: p.x,
    y: p.y,
    layer,
    node,
    route: [],
    along: 0,
    fly: null,
    home: node,
    work: node,
    goal: 'ocioso',
    phase: 'parado',
    until: 0,
    inside: false,
    hunger: 0.2,
    fatigue: 0.2,
    fear: 0,
    health: 1,
    sociability: 0.5,
    memory: [],
    target: null,
    eventId: null,
    causeId: null,
    trip: null,
    aboard: null,
    known: 2,
    cooldown: 0,
    activity: '',
    activityTick: s.tick,
    notes: '',
    alias: '',
    line: null,
    stop: 0,
    dir: 1,
  };
  s.entities[e.id] = e;
  return e;
}

export function addPerson(
  s: WorldState,
  rng: Rng,
  type: RoleId,
  node?: number,
  name = personName(rng.int),
): Entity {
  const role = ROLES[type];
  const home = rng.pick(DISTRICT_NODES[rng.pick(ROLE_HOMES[type])]);
  const e = addEntity(s, 'pessoa', type, name, 'rua', node ?? home);
  e.home = home;
  const place =
    role.workPlaces.length && rng.next() < 0.6
      ? PLACE_NODE.get(rng.pick(role.workPlaces))
      : undefined;
  e.work = place ?? rng.pick(DISTRICT_NODES[rng.pick(role.workDistricts)]);
  e.hunger = rng.next() * 0.6;
  e.fatigue = rng.next() * 0.5;
  e.sociability = rng.next();
  e.known = role.covert ? 0 : 2;
  return e;
}

export function addCreature(s: WorldState, rng: Rng, type: SpeciesId, at?: MapPoint): Entity {
  const species = SPECIES[type];
  const street = species.layer !== 'rio';
  const layer = street ? 'rua' : 'rio';
  const node = at
    ? nearestNode(layer, at)
    : street
      ? rng.pick(DISTRICT_NODES[rng.pick(species.habitats)])
      : rng.int(9, 22);
  const e = addEntity(s, 'criatura', type, species.name, species.layer, node);
  e.home = node;
  e.known = 0;
  e.hunger = rng.next();
  // Quem se disfarça tem um nome humano.
  if (species.disguise) e.alias = personName(rng.int);
  return e;
}
