import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DISTRICTS } from '../districts/data';
import { DISTRICT_IDS } from '../districts/geometry';
import { addCreature, addPerson } from '../entities/factory';
import { PLACE_NODE, STATION_NODE } from '../navigation/graph';
import type { RoleId, SpeciesId } from '../types/world';
import type { TickContext } from './contracts';

export function tickEconomy({ s, rng, newHour, newDay }: TickContext): void {
  if (newHour) for (const id of DISTRICT_IDS) s.districts[id].fear *= 0.985;
  if (!newDay) return;
  for (const id of DISTRICT_IDS) {
    const d = s.districts[id];
    d.prosperity = Math.max(
      0.05,
      Math.min(1, d.prosperity + (0.35 - d.fear) * 0.04 + (0.5 - d.prosperity) * 0.02),
    );
    // Quem tem medo vai embora; a cidade volta a atrair gente.
    d.population = Math.round(
      d.population + (DISTRICTS[id].population * (1.05 - d.fear * 0.4) - d.population) * 0.08,
    );
  }
  // Recém-chegados desembarcam nas estações e ocupam o lugar de quem se foi.
  const count = (type: string) => Object.values(s.entities).filter((e) => e.type === type).length;
  for (const type of Object.keys(ROLES) as RoleId[])
    for (let missing = Math.min(4, ROLES[type].count - count(type)); missing > 0; missing--)
      addPerson(s, rng, type, PLACE_NODE.get(rng.pick([...STATION_NODE.keys()])));
  for (const type of Object.keys(SPECIES) as SpeciesId[])
    if (count(type) < SPECIES[type].count && rng.next() < 0.6) addCreature(s, rng, type);
}
