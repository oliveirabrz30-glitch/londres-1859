import { FACTION_IDS } from '../factions/data';
import type { FactionId, WorldState } from '../types/world';
import type { TickContext } from './contracts';

export function changeReputation(s: WorldState, id: FactionId, delta: number, cause: string): void {
  const f = s.factions[id];
  f.reputation = Math.max(-100, Math.min(100, f.reputation + delta));
  f.reputationCause = cause;
}

/** A cidade esquece aos poucos. */
export function tickReputation({ s, newDay }: TickContext): void {
  if (newDay) for (const id of FACTION_IDS) s.factions[id].reputation *= 0.93;
}
