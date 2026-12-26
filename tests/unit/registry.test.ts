import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ENGINE_REGISTRY, resolveOrder } from '../../src/engines/registry';

it('tem 20 módulos, cada um depois de suas dependências', () => {
  const order = resolveOrder();
  expect(order).toHaveLength(20);
  for (const [id, spec] of Object.entries(ENGINE_REGISTRY))
    for (const dep of spec.dependsOn) expect(order.indexOf(dep)).toBeLessThan(order.indexOf(id));
});

it('a simulação não depende da apresentação', () => {
  for (const spec of Object.values(ENGINE_REGISTRY))
    if (spec.kind !== 'apresentacao')
      for (const dep of spec.dependsOn) expect(ENGINE_REGISTRY[dep].kind).not.toBe('apresentacao');
});

it('recusa ciclos e módulos inexistentes', () => {
  expect(() => resolveOrder({ a: { dependsOn: ['b'] }, b: { dependsOn: ['a'] } } as never)).toThrow(
    /Ciclo/,
  );
  expect(() => resolveOrder({ a: { dependsOn: ['x'] } } as never)).toThrow(/inexistente/);
});

it('todo módulo declarado existe no disco', () => {
  for (const spec of Object.values(ENGINE_REGISTRY))
    expect(existsSync(`src/${spec.file}`), spec.file).toBe(true);
});
