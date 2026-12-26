import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import type { RoleId, SpeciesId } from '../types/world';
import type { TickContext } from './contracts';
import { flee } from './creature';
import { activeEvents, publicName, removeEntity, resolveEvent } from './event';
import { addLog } from './narrative';
import { gap } from './navigation';

/** Chance de captura em um confronto. Função pura. */
export const captureChance = (strength: number, threat: number) =>
  (strength / (strength + threat * 0.3)) * 0.1;

export function tickCombat(ctx: TickContext): void {
  const { s, rng, signals } = ctx;
  if (s.tick % 3 !== 0) return;
  for (const ev of activeEvents(s)) {
    const prey =
      ev.template === 'perseguicao' && ev.subjectId ? s.entities[ev.subjectId] : undefined;
    if (!prey) continue;
    const reach = prey.layer === 'rua' ? 16 : 45;
    const hunters = Object.values(s.entities).filter(
      (e) => e.eventId === ev.id && gap(e, prey) < reach,
    );
    if (!hunters.length) continue;
    const threat = SPECIES[prey.type as SpeciesId]?.threat ?? 2;
    const strength = hunters.reduce(
      (sum, h) => sum + ROLES[h.type as RoleId].strength * h.health,
      0,
    );
    if (rng.next() < captureChance(strength, threat)) {
      prey.known = 2;
      ev.outcome = `${prey.name}`;
      s.captured.push({ name: prey.name, type: 'Criatura contida', clock: s.clock });
      if (s.captured.length > 100) s.captured.shift();
      removeEntity(s, prey.id);
      resolveEvent(ctx, ev);
      signals.push('captura');
      continue;
    }
    const hurt = hunters[0];
    if (hurt && rng.next() < threat * 0.07) {
      hurt.health -= 0.4;
      if (hurt.health <= 0) {
        addLog(s, {
          title: 'Baixa em serviço',
          text: `${hurt.name} (${ROLES[hurt.type as RoleId].name}) morreu ao enfrentar ${publicName(prey)}.`,
          gravity: 2,
          x: prey.x,
          y: prey.y,
        });
        removeEntity(s, hurt.id);
      } else
        addLog(s, {
          title: 'Confronto nas ruas',
          text: `${hurt.name} sofreu ferimentos no encontro com ${publicName(prey)}, que voltou a fugir.`,
          gravity: 1,
          x: prey.x,
          y: prey.y,
        });
    }
    if (prey.goal !== 'fugir' && prey.goal !== 'partir') flee(ctx, prey);
  }
}
