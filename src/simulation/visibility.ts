import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DANGER_LABELS, DISTRICTS } from '../districts/data';
import { districtAt } from '../districts/geometry';
import { darkness, hourOf } from '../engines/time';
import { whereIs } from '../engines/narrative';
import { FACTIONS, FACTION_IDS } from '../factions/data';
import { nodeAt } from '../navigation/graph';
import type {
  DistrictId,
  Entity,
  MapPoint,
  RoleId,
  SpeciesId,
  ViewMode,
  WorldEvent,
  WorldState,
} from '../types/world';

/**
 * Única porta entre o estado e a tela. O que o Jogador não pode saber não sai daqui,
 * então nunca chega ao DOM.
 */
export type Look =
  | RoleId
  | SpeciesId
  | 'silhueta'
  | 'trem'
  | 'barco'
  | 'carruagem'
  | 'omnibus'
  | 'trem-fantasma'
  | 'navio-fantasma';

export interface EntityView {
  id: string;
  kind: Entity['kind'];
  look: Look;
  name: string;
  type: string;
  state: string;
  where: string;
  destination: string;
  threat: string | null;
  behavior: string;
  notes: string;
  memory: string[];
  known: Entity['known'];
  ordered: boolean;
  inside: boolean;
}

const THREATS = ['Nenhuma', 'Mínima', 'Baixa', 'Moderada', 'Alta', 'Extrema'];

/** Uma criatura disfarçada parece gente comum até ser desmascarada. */
export function lookOf(e: Entity, mode: ViewMode): Look | null {
  if (e.kind === 'transporte')
    return e.type === 'carruagem' && Number(e.id.slice(1)) % 3 === 0 ? 'omnibus' : (e.type as Look);
  if (mode === 'mestre') return e.type as Look;
  if (e.kind === 'pessoa') return e.known === 0 ? 'civil' : (e.type as Look);
  if (e.known === 2) return e.type as Look;
  const disguise = SPECIES[e.type as SpeciesId].disguise;
  if (disguise) return disguise === 'Aristocrata' ? 'aristocrata' : 'civil';
  if (e.type === 'corvo') return 'corvo';
  return e.known === 1 ? 'silhueta' : null;
}

/**
 * Rosto na multidão: civis, aristocratas, quem esconde o ofício e criaturas disfarçadas
 * mostram exatamente os mesmos dados. Qualquer diferença denunciaria o disfarce.
 */
export function isAnonymous(e: Entity, mode: ViewMode): boolean {
  if (mode === 'mestre' || e.kind === 'transporte') return false;
  if (e.kind === 'pessoa') return e.known === 0 || e.type === 'civil' || e.type === 'aristocrata';
  return e.known < 2 && SPECIES[e.type as SpeciesId].disguise !== null;
}

const STATES: Record<string, string> = {
  indo: 'Em movimento',
  fazendo: 'Parado',
  parado: 'Parado',
};

export function viewEntity(e: Entity, mode: ViewMode): EntityView | null {
  const look = lookOf(e, mode);
  if (!look) return null;
  const last = e.route.at(-1);
  const goal: MapPoint | null =
    e.fly ?? (last !== undefined && e.layer !== 'ar' ? nodeAt(e.layer, last) : null);
  const base = {
    id: e.id,
    kind: e.kind,
    look,
    where: whereIs(e),
    destination: goal ? whereIs(goal) : 'Nenhum',
    known: e.known,
    ordered: e.goal === 'ordem',
    inside: e.inside,
  };
  if (e.kind === 'transporte')
    return {
      ...base,
      name: e.name,
      type: 'Transporte',
      state: e.activity || 'Parado',
      threat: null,
      behavior: '',
      notes: mode === 'mestre' ? e.notes : '',
      memory: [],
    };

  if (e.kind === 'pessoa') {
    const cover = isAnonymous(e, mode);
    const role = ROLES[e.type as RoleId];
    return {
      ...base,
      name: e.name,
      known: cover ? 2 : e.known,
      type: cover && e.type !== 'aristocrata' ? 'Civil' : role.name,
      state: cover ? (STATES[e.phase] as string) : e.activity || (STATES[e.phase] as string),
      destination: cover ? 'Desconhecido' : base.destination,
      threat: null,
      behavior: cover ? '' : e.fear > 0.5 ? 'Assustado' : e.fatigue > 0.8 ? 'Exausto' : 'Tranquilo',
      notes: mode === 'mestre' ? e.notes : '',
      memory: cover
        ? []
        : [...e.memory]
            .sort((a, b) => b.tick - a.tick)
            .slice(0, 4)
            .map((m) => `${m.text}${m.certainty < 0.7 ? ' (ouviu dizer)' : ''}`),
    };
  }
  const sp = SPECIES[e.type as SpeciesId];
  if (mode === 'mestre' || e.known === 2) {
    return {
      ...base,
      name: e.name,
      type: sp.name,
      state: e.activity || 'À espreita',
      threat: THREATS[sp.threat] as string,
      behavior: sp.behavior,
      notes:
        mode === 'mestre'
          ? [e.notes, sp.disguise ? `Disfarce: ${sp.disguise}, sob o nome de ${e.alias}` : '']
              .filter(Boolean)
              .join('. ')
          : '',
      memory: [],
    };
  }
  if (look === 'silhueta')
    return {
      ...base,
      name: 'Presença desconhecida',
      type: 'Não identificada',
      state: STATES[e.phase] as string,
      destination: 'Desconhecido',
      threat: 'Incerta',
      behavior: sp.silhouette,
      notes: '',
      memory: [],
    };
  if (look === 'corvo')
    return {
      ...base,
      name: 'Corvo',
      type: 'Ave',
      state: 'Observando',
      destination: 'Desconhecido',
      threat: null,
      behavior: 'Parece prestar atenção demais.',
      notes: '',
      memory: [],
    };
  // Disfarce: nada aqui pode denunciar a criatura, nem o tipo interno.
  return {
    ...base,
    kind: 'pessoa',
    known: 2,
    name: e.alias,
    type: sp.disguise as string,
    state: STATES[e.phase] as string,
    destination: 'Desconhecido',
    threat: null,
    behavior: '',
    notes: '',
    memory: [],
  };
}

export const visibleEvents = (s: WorldState, mode: ViewMode): WorldEvent[] =>
  Object.values(s.events)
    .filter((e) => e.status === 'ativo' && (mode === 'mestre' || e.public))
    .sort((a, b) => b.gravity - a.gravity || b.start - a.start)
    .map((e) => (mode === 'mestre' ? e : { ...e, secret: '', subjectId: null, causeId: null }));

/** Está no meio de um caso em curso. Para o Jogador, nunca denuncia quem esconde o ofício. */
export function isInvolved(s: WorldState, e: Entity, mode: ViewMode): boolean {
  if (mode === 'mestre') {
    if (e.kind === 'criatura')
      return Object.values(s.events).some((v) => v.status === 'ativo' && v.subjectId === e.id);
    return e.eventId !== null;
  }
  return e.eventId !== null && !isAnonymous(e, mode) && !!s.events[e.eventId]?.public;
}

export function dangerLevel(s: WorldState, id: DistrictId): number {
  const [day, night] = DISTRICTS[id].danger;
  let level = day + (night - day) * darkness(s.clock);
  for (const e of Object.values(s.events))
    if (e.status === 'ativo' && e.public && e.districtId === id)
      level += e.gravity >= 2 ? 0.6 : 0.1;
  level += s.districts[id].fear * 1.2 - 0.3 + s.districts[id].dangerShift;
  return Math.max(0, Math.min(4, Math.round(level)));
}

const CROWD = [
  0.12, 0.1, 0.08, 0.08, 0.1, 0.2, 0.45, 0.7, 0.9, 1, 1, 1, 1, 1, 1, 1, 0.95, 0.95, 0.9, 0.75, 0.6,
  0.45, 0.32, 0.2,
];
const LEVELS = ['Nenhuma', 'Reduzida', 'Moderada', 'Elevada', 'Extrema'];

export interface DistrictView {
  danger: number;
  dangerLabel: string;
  population: number;
  creatures: number;
  supernatural: string;
  police: string;
  mood: string;
  prosperity: string;
  factions: { name: string; share: number }[];
}

export function viewDistrict(s: WorldState, id: DistrictId, mode: ViewMode): DistrictView {
  let people = 0;
  let police = 0;
  let creatures = 0;
  let threat = 0;
  for (const e of Object.values(s.entities)) {
    if (districtAt(e) !== id) continue;
    const view = lookOf(e, mode);
    if (e.kind === 'pessoa' || (e.kind === 'criatura' && view && view in ROLES)) people++;
    else if (e.kind === 'criatura' && view && view !== 'corvo') {
      creatures++;
      threat += SPECIES[e.type as SpeciesId].threat;
    }
    if (e.type === 'policial' || e.type === 'guarda') police++;
  }
  for (const ev of visibleEvents(s, mode)) if (ev.districtId === id && ev.gravity >= 2) threat += 3;
  const d = s.districts[id];
  const danger = dangerLevel(s, id);
  return {
    danger,
    dangerLabel: DANGER_LABELS[danger] as string,
    creatures,
    population:
      Math.round(d.population * (CROWD[hourOf(s.clock)] as number) * (1 - d.fear * 0.4)) + people,
    supernatural: LEVELS[Math.min(4, Math.ceil(threat / 4))] as string,
    police:
      police === 0 ? 'Ausente' : police < 4 ? 'Reduzida' : police < 8 ? 'Regular' : 'Reforçada',
    mood:
      d.fear > 0.6 ? 'Pânico' : d.fear > 0.35 ? 'Medo' : d.fear > 0.15 ? 'Inquietação' : 'Calma',
    prosperity: d.prosperity > 0.65 ? 'Próspero' : d.prosperity > 0.35 ? 'Remediado' : 'Miserável',
    factions: FACTION_IDS.filter((f) => mode === 'mestre' || !FACTIONS[f].secret)
      .map((f) => ({ name: FACTIONS[f].name, share: s.factions[f].influence[id] }))
      .filter((f) => f.share >= 0.05)
      .sort((a, b) => b.share - a.share),
  };
}

export const publicLog = (s: WorldState, mode: ViewMode) =>
  mode === 'mestre' ? s.log : s.log.filter((l) => l.public);
