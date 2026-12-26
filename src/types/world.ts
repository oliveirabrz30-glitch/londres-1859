import type { DistrictId } from '../districts/geometry';

export type { DistrictId };

/** Pixels da imagem original do mapa. */
export interface MapPoint {
  x: number;
  y: number;
}

export type Layer = 'rua' | 'rio' | 'ferrovia' | 'ar';
/** 0 baixa, 1 moderada, 2 alta, 3 extrema. */
export type Gravity = 0 | 1 | 2 | 3;
export type ViewMode = 'mestre' | 'jogador';

export type RoleId =
  | 'guarda'
  | 'policial'
  | 'investigador'
  | 'operario'
  | 'aristocrata'
  | 'medico'
  | 'marinheiro'
  | 'cultista'
  | 'criminoso'
  | 'agente'
  | 'comerciante'
  | 'cacador'
  | 'civil';
export type SpeciesId =
  | 'vampiro'
  | 'lobisomem'
  | 'espectro'
  | 'metamorfo'
  | 'automato'
  | 'devorador'
  | 'aquatica'
  | 'demonio'
  | 'fada'
  | 'corvo'
  | 'sombra'
  | 'homunculo';
export type VehicleId = 'trem' | 'barco' | 'carruagem' | 'trem-fantasma' | 'navio-fantasma';
export type WeatherKind = 'limpo' | 'nublado' | 'neblina' | 'chuva' | 'tempestade';
export type FactionId = 'ogrm' | 'coroa' | 'policia' | 'gangues' | 'cultos' | 'contrabandistas';
export type Stance = 'normal' | 'agressiva' | 'recolhida';

export type Goal =
  | 'ocioso'
  | 'trabalhar'
  | 'comer'
  | 'descansar'
  | 'socializar'
  | 'passear'
  | 'patrulhar'
  | 'investigar'
  | 'perseguir'
  | 'fugir'
  | 'ritual'
  | 'crime'
  | 'tratar'
  | 'ordem'
  | 'vagar'
  | 'cacar'
  | 'repousar'
  | 'esconder'
  | 'partir'
  | 'viagem';

export interface Memory {
  text: string;
  tick: number;
  intensity: number;
  certainty: number;
}

export interface TrainTrip {
  from: string;
  to: string;
  goal: number;
  since: number;
}

/** Pessoa, criatura ou transporte. Só dados: tudo aqui sobrevive a JSON. */
export interface Entity {
  id: string;
  kind: 'pessoa' | 'criatura' | 'transporte';
  type: RoleId | SpeciesId | VehicleId;
  name: string;
  x: number;
  y: number;
  layer: Layer;
  /** Nó atual (ou de partida) na camada, nós que faltam e distância já andada no trecho. */
  node: number;
  route: number[];
  along: number;
  /** Destino livre, só para quem voa. */
  fly: MapPoint | null;
  home: number;
  work: number;
  goal: Goal;
  phase: 'parado' | 'indo' | 'fazendo';
  /** Tick em que a atividade atual termina. */
  until: number;
  inside: boolean;
  hunger: number;
  fatigue: number;
  fear: number;
  health: number;
  sociability: number;
  memory: Memory[];
  /** Entidade perseguida ou caçada. */
  target: string | null;
  /** Acontecimento que está atendendo. */
  eventId: string | null;
  /** Acontecimento que deu origem a esta entidade. */
  causeId: string | null;
  trip: TrainTrip | null;
  aboard: string | null;
  /** 0 desconhecida, 1 silhueta, 2 identificada. Pessoas comuns nascem em 2. */
  known: 0 | 1 | 2;
  cooldown: number;
  activity: string;
  activityTick: number;
  notes: string;
  /** Nome humano de quem se disfarça. Nunca mistura com as anotações do Mestre. */
  alias: string;
  /** Linha e próxima parada, para trens. */
  line: string | null;
  stop: number;
  dir: 1 | -1;
}

export interface WorldEvent {
  id: string;
  template: string;
  title: string;
  text: string;
  secret: string;
  gravity: Gravity;
  x: number;
  y: number;
  districtId: DistrictId | null;
  placeId: string | null;
  start: number;
  startClock: number;
  deadline: number;
  progress: number;
  need: number;
  status: 'ativo' | 'resolvido' | 'evoluiu' | 'expirado';
  public: boolean;
  causeId: string | null;
  subjectId: string | null;
  outcome: string;
}

export interface LogEntry {
  id: number;
  clock: number;
  title: string;
  text: string;
  gravity: Gravity;
  districtId: DistrictId | null;
  where: string;
  x: number;
  y: number;
  public: boolean;
  eventId: string | null;
}

export interface Rumor {
  id: number;
  clock: number;
  districtId: DistrictId;
  text: string;
  /** Só o Mestre vê se procede. */
  truth: string;
}

export interface Suspect {
  id: string;
  name: string;
  traits: string[];
  entityId: string | null;
  discarded: boolean;
}

export interface Clue {
  trait: number;
  text: string;
  source: string;
  found: boolean;
}

export interface Case {
  id: string;
  title: string;
  districtId: DistrictId;
  eventId: string | null;
  x: number;
  y: number;
  opened: number;
  deadline: number;
  suspects: Suspect[];
  culprit: string;
  clues: Clue[];
  investigatorId: string | null;
  searchLeft: number;
  status: 'aberto' | 'solucionado' | 'erro' | 'arquivado';
  outcome: string;
}

export interface Mission {
  id: string;
  title: string;
  text: string;
  districtId: DistrictId;
  visible: boolean;
  status: 'aberta' | 'cumprida' | 'fracassada';
}

export interface DistrictState {
  population: number;
  fear: number;
  prosperity: number;
  /** Ajuste de perigo feito pelo Mestre, de -2 a 2. */
  dangerShift: number;
}

export interface FactionState {
  resources: number;
  reputation: number;
  reputationCause: string;
  stance: Stance;
  influence: Record<DistrictId, number>;
  relations: Record<FactionId, number>;
  operation: string;
}

export interface Edition {
  day: string;
  headline: string;
  items: string[];
}

export interface WorldState {
  tick: number;
  /** Minutos desde 1º de janeiro de 1859, 0h. O Mestre pode alterar; os ticks nunca voltam. */
  clock: number;
  rng: number;
  nextId: number;
  moonShift: number;
  weather: {
    kind: WeatherKind;
    fog: number;
    rain: number;
    wind: number;
    temperature: number;
    until: number;
    locked: number;
  };
  districts: Record<DistrictId, DistrictState>;
  entities: Record<string, Entity>;
  events: Record<string, WorldEvent>;
  log: LogEntry[];
  rumors: Rumor[];
  cases: Case[];
  missions: Mission[];
  factions: Record<FactionId, FactionState>;
  editions: Edition[];
  /** Ids de locais cujo segredo os jogadores já descobriram. */
  revealed: string[];
  explorations: Record<string, number>;
  exploreAfter: Record<string, number>;
  blocked: string[];
  missing: { name: string; clock: number; eventId: string | null; entity: Entity }[];
  captured: { name: string; type: string; clock: number }[];
  tension: number;
  lastByTemplate: Record<string, number>;
}
