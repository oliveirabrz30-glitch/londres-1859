import type { EngineId } from './contracts';

export interface EngineSpec {
  kind: 'nucleo' | 'simulacao' | 'comando' | 'apresentacao' | 'persistencia';
  dependsOn: readonly EngineId[];
  file: string;
}

/** Fonte única da ordem do tick: cada módulo roda depois daqueles de que depende. */
export const ENGINE_REGISTRY: Readonly<Record<EngineId, EngineSpec>> = {
  time: { kind: 'simulacao', dependsOn: [], file: 'engines/time.ts' },
  weather: { kind: 'simulacao', dependsOn: ['time'], file: 'engines/weather.ts' },
  economy: { kind: 'simulacao', dependsOn: ['time', 'weather'], file: 'engines/economy.ts' },
  navigation: { kind: 'simulacao', dependsOn: ['weather'], file: 'engines/navigation.ts' },
  npc: {
    kind: 'simulacao',
    dependsOn: ['time', 'weather', 'navigation', 'economy'],
    file: 'engines/npc.ts',
  },
  creature: { kind: 'simulacao', dependsOn: ['npc', 'navigation'], file: 'engines/creature.ts' },
  combat: { kind: 'simulacao', dependsOn: ['npc', 'creature'], file: 'engines/combat.ts' },
  faction: { kind: 'simulacao', dependsOn: ['economy', 'npc'], file: 'engines/faction.ts' },
  event: {
    kind: 'simulacao',
    dependsOn: ['npc', 'creature', 'combat', 'faction'],
    file: 'engines/event.ts',
  },
  reputation: { kind: 'simulacao', dependsOn: ['faction', 'event'], file: 'engines/reputation.ts' },
  investigation: {
    kind: 'simulacao',
    dependsOn: ['event', 'npc'],
    file: 'engines/investigation.ts',
  },
  narrative: {
    kind: 'simulacao',
    dependsOn: ['event', 'investigation'],
    file: 'engines/narrative.ts',
  },
  newspaper: { kind: 'simulacao', dependsOn: ['narrative', 'time'], file: 'engines/newspaper.ts' },
  world: { kind: 'nucleo', dependsOn: ['newspaper', 'reputation'], file: 'engines/world.ts' },
  gameMaster: { kind: 'comando', dependsOn: ['world'], file: 'engines/gameMaster.ts' },
  save: { kind: 'persistencia', dependsOn: ['world'], file: 'database/db.ts' },
  map: { kind: 'apresentacao', dependsOn: ['world'], file: 'components/CityMap.tsx' },
  particle: { kind: 'apresentacao', dependsOn: ['map', 'weather'], file: 'render/atmosphere.ts' },
  lighting: { kind: 'apresentacao', dependsOn: ['map', 'time'], file: 'render/atmosphere.ts' },
  audio: { kind: 'apresentacao', dependsOn: ['world'], file: 'render/audio.ts' },
};

/** Ordem em que cada módulo vem depois de todos os que ele usa. Lança erro se houver ciclo. */
export function resolveOrder(
  registry: Readonly<Record<string, Pick<EngineSpec, 'dependsOn'>>> = ENGINE_REGISTRY,
): string[] {
  const order: string[] = [];
  const done = new Set<string>();
  const visit = (id: string, path: string[]) => {
    if (done.has(id)) return;
    if (path.includes(id)) throw new Error(`Ciclo entre módulos: ${[...path, id].join(' → ')}`);
    const spec = registry[id];
    if (!spec) throw new Error(`Módulo inexistente: ${id}`);
    for (const dependency of spec.dependsOn) visit(dependency, [...path, id]);
    done.add(id);
    order.push(id);
  };
  for (const id of Object.keys(registry)) visit(id, []);
  return order;
}
