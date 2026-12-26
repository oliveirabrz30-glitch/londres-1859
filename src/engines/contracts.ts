import type { WorldState } from '../types/world';
import type { Rng } from '../utils/rng';

/** Avisos de um tick para som e efeitos. Não fazem parte do estado salvo. */
export type Signal = 'sino' | 'badalada-13' | 'trovao' | 'alerta' | 'captura' | 'trem';

export interface TickContext {
  s: WorldState;
  rng: Rng;
  signals: Signal[];
  /** Verdadeiro no tick em que a hora ou o dia viram. */
  newHour: boolean;
  newDay: boolean;
}

/** Módulo da simulação: uma função sobre o estado compartilhado, sem memória própria. */
export type TickFn = (ctx: TickContext) => void;

export type EngineId =
  | 'time'
  | 'weather'
  | 'navigation'
  | 'economy'
  | 'npc'
  | 'creature'
  | 'combat'
  | 'faction'
  | 'event'
  | 'reputation'
  | 'investigation'
  | 'narrative'
  | 'newspaper'
  | 'gameMaster'
  | 'world'
  | 'save'
  | 'map'
  | 'particle'
  | 'lighting'
  | 'audio';
