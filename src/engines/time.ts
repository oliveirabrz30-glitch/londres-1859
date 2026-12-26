import type { WorldState } from '../types/world';
import type { TickContext } from './contracts';

const EPOCH = Date.UTC(1859, 0, 1);
const SYNODIC = 29.530588853;
/** Lua nova de referência: 6 de janeiro de 2000, 18h14 UTC. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export const toClock = (year: number, month: number, day: number, hour: number, minute: number) =>
  Math.round((Date.UTC(year, month - 1, day, hour, minute) - EPOCH) / 60000);

export const minuteOfDay = (clock: number) => ((clock % 1440) + 1440) % 1440;
export const hourOf = (clock: number) => Math.floor(minuteOfDay(clock) / 60);

export function dateOf(clock: number) {
  const d = new Date(EPOCH + clock * 60000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}
const two = (n: number) => String(n).padStart(2, '0');
export const formatTime = (clock: number) =>
  `${two(hourOf(clock))}h${two(minuteOfDay(clock) % 60)}`;
export function formatDate(clock: number) {
  const { day, month, year } = dateOf(clock);
  return `${day} de ${MONTHS[month - 1]} de ${year}`;
}

/** Hora dentro de [início, fim), mesmo cruzando a meia-noite. */
export const inHours = (hour: number, [from, to]: readonly [number, number]) =>
  from <= to ? hour >= from && hour < to : hour >= from || hour < to;

export const isNight = (clock: number) => inHours(hourOf(clock), [18, 6]);
export const periodOf = (clock: number) =>
  ['Madrugada', 'Manhã', 'Tarde', 'Noite'][Math.floor(hourOf(clock) / 6)] as string;

/** 0 = lua nova, 0,5 = lua cheia. Calculada para a data real, mais o ajuste do Mestre. */
export function moonPhase(s: Pick<WorldState, 'clock' | 'moonShift'>): number {
  const days = (EPOCH + s.clock * 60000 - NEW_MOON) / 86400000;
  return (((days / SYNODIC + s.moonShift) % 1) + 1) % 1;
}
/** 0 na lua nova, 1 na cheia. */
export const moonLight = (s: Pick<WorldState, 'clock' | 'moonShift'>) =>
  (1 - Math.cos(moonPhase(s) * 2 * Math.PI)) / 2;
export const MOON_NAMES = [
  'Lua nova',
  'Lua crescente',
  'Quarto crescente',
  'Gibosa crescente',
  'Lua cheia',
  'Gibosa minguante',
  'Quarto minguante',
  'Lua minguante',
];
export const moonName = (s: Pick<WorldState, 'clock' | 'moonShift'>) =>
  MOON_NAMES[Math.round(moonPhase(s) * 8) % 8] as string;

/** Escuridão de 0 (dia) a 1 (noite), com crepúsculo. */
export function darkness(clock: number): number {
  const h = minuteOfDay(clock) / 60;
  const ramp = (a: number, b: number) => Math.min(1, Math.max(0, (h - a) / (b - a)));
  return Math.max(1 - ramp(5.5, 7.5), ramp(16.8, 19));
}

export function tickTime(ctx: TickContext): void {
  const { s } = ctx;
  s.tick++;
  s.clock++;
  ctx.newHour = minuteOfDay(s.clock) % 60 === 0;
  ctx.newDay = minuteOfDay(s.clock) === 0;
  if (ctx.newHour) ctx.signals.push('sino');
}
