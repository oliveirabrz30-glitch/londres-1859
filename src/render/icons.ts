import { Assets, type Texture } from 'pixi.js';
import type { FactionId, WeatherKind, WorldEvent } from '../types/world';
import type { Look } from '../simulation/visibility';

/** Ícones recortados da folha do criador por scripts/build-icons.mjs. */
export const iconUrl = (id: string) => `/icons/${id}.webp`;

const LOOKS: Look[] = [
  'guarda',
  'policial',
  'investigador',
  'operario',
  'aristocrata',
  'medico',
  'marinheiro',
  'cultista',
  'criminoso',
  'agente',
  'comerciante',
  'cacador',
  'civil',
  'vampiro',
  'lobisomem',
  'espectro',
  'metamorfo',
  'automato',
  'devorador',
  'aquatica',
  'demonio',
  'fada',
  'corvo',
  'sombra',
  'homunculo',
  'silhueta',
  'trem',
  'barco',
  'carruagem',
  'omnibus',
  'trem-fantasma',
  'navio-fantasma',
];
const VEHICLES = new Set<Look>([
  'trem',
  'barco',
  'carruagem',
  'omnibus',
  'trem-fantasma',
  'navio-fantasma',
]);
export const isVehicle = (look: Look) => VEHICLES.has(look);

export async function loadLooks(): Promise<Map<Look, Texture>> {
  const textures = await Promise.all(LOOKS.map((look) => Assets.load<Texture>(iconUrl(look))));
  return new Map(LOOKS.map((look, i) => [look, textures[i] as Texture]));
}

export const FACTION_ICON: Record<FactionId, string> = {
  ogrm: 'emblema-ogrm',
  coroa: 'coroa',
  policia: 'seguranca',
  gangues: 'corvo',
  cultos: 'ordem',
  contrabandistas: 'balsa',
};
export const WEATHER_ICON: Record<WeatherKind, string> = {
  limpo: 'dia',
  nublado: 'nublado',
  neblina: 'neblina',
  chuva: 'chuva',
  tempestade: 'tempestade',
};

const EVENT_ICON: Record<string, string> = {
  'pessoa-desaparecida': 'desaparecimento',
  assassinato: 'desaparecimento',
  'criatura-avistada': 'pino-perigo',
  emergindo: 'pino-perigo',
  perseguicao: 'investigacao',
  'patrulha-ogrm': 'emblema-ogrm',
  experimento: 'experimento',
  'ritual-proibido': 'ritual',
  possessao: 'ritual',
  badalada: 'pino-sobrenatural',
  'navio-fantasma': 'pino-sobrenatural',
  'trem-misterioso': 'pino-sobrenatural',
  'aparicao-ruinas': 'pino-sobrenatural',
  'neblina-sobrenatural': 'neblina',
  'chuva-intensa': 'chuva',
  'guerra-gangues': 'conflito',
  'crime-comum': 'hostil',
  'batedor-carteira': 'hostil',
  vandalismo: 'hostil',
  'briga-rua': 'conflito',
  arrombamento: 'hostil',
  extorsao: 'comercio',
  'assalto-armado': 'conflito',
  sequestro: 'pino-perigo',
  envenenamento: 'saude',
  atentado: 'incendio',
  massacre: 'pino-perigo',
  'fuga-prisioneiro': 'hostil',
  incendio: 'incendio',
  surto: 'saude',
  leilao: 'comercio',
  contrabando: 'comercio',
  greve: 'industria',
  protesto: 'populacao',
  procissao: 'igreja',
  votacao: 'influencia',
  baile: 'coroa',
  espetaculo: 'noticia',
  'chegada-navio': 'navio',
};
export const eventIcon = (e: Pick<WorldEvent, 'template'>) =>
  EVENT_ICON[e.template] ?? 'pino-evento';
