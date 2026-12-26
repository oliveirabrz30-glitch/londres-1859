import type { WeatherKind, WorldState } from '../types/world';
import type { TickContext } from './contracts';
import { dateOf, hourOf } from './time';

export const WEATHER: Record<
  WeatherKind,
  { name: string; fog: number; rain: number; wind: number }
> = {
  limpo: { name: 'Céu limpo', fog: 0.05, rain: 0, wind: 0.2 },
  nublado: { name: 'Nublado', fog: 0.2, rain: 0, wind: 0.35 },
  neblina: { name: 'Neblina intensa', fog: 0.85, rain: 0, wind: 0.1 },
  chuva: { name: 'Chuva', fog: 0.3, rain: 0.6, wind: 0.5 },
  tempestade: { name: 'Tempestade', fog: 0.35, rain: 1, wind: 1 },
};

const NEXT: Record<WeatherKind, [WeatherKind, number][]> = {
  limpo: [
    ['limpo', 3],
    ['nublado', 4],
    ['neblina', 2],
  ],
  nublado: [
    ['limpo', 2],
    ['nublado', 2],
    ['neblina', 3],
    ['chuva', 3],
  ],
  neblina: [
    ['neblina', 2],
    ['nublado', 4],
    ['limpo', 1],
  ],
  chuva: [
    ['chuva', 2],
    ['nublado', 4],
    ['tempestade', 1.5],
    ['neblina', 1],
  ],
  tempestade: [
    ['chuva', 4],
    ['nublado', 2],
  ],
};
const MONTH_TEMP = [4, 4, 6, 9, 12, 16, 18, 17, 14, 11, 7, 5];

/** Clima ordenado pelo Mestre não é trocado por acontecimentos até o prazo acabar. */
export function setWeather(
  s: WorldState,
  kind: WeatherKind,
  minutes: number,
  ordered = false,
): void {
  if (!ordered && s.tick < s.weather.locked) return;
  if (ordered) s.weather.locked = s.tick + minutes;
  s.weather.kind = kind;
  s.weather.until = s.tick + minutes;
}

export function tickWeather({ s, rng, signals }: TickContext): void {
  const w = s.weather;
  if (s.tick >= w.until) {
    // De madrugada a neblina é bem mais provável.
    const late = hourOf(s.clock) < 7 || hourOf(s.clock) >= 22;
    setWeather(
      s,
      rng.weighted(NEXT[w.kind], ([k, p]) => (k === 'neblina' && late ? p * 3 : p))[0],
      rng.int(150, 420),
    );
  }
  const goal = WEATHER[w.kind];
  w.fog += (goal.fog - w.fog) * 0.03;
  w.rain += (goal.rain - w.rain) * 0.05;
  w.wind += (goal.wind - w.wind) * 0.05;
  const hour = (s.clock % 1440) / 60;
  const base =
    (MONTH_TEMP[dateOf(s.clock).month - 1] ?? 10) +
    4 * Math.cos(((hour - 15) / 24) * 2 * Math.PI) -
    w.rain * 3;
  w.temperature += (base - w.temperature) * 0.02;
  if (w.kind === 'tempestade' && rng.next() < 0.03) signals.push('trovao');
}
