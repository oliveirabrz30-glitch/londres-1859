import { edgeBetween, findRoute, nearestNode, nodeAt, pointOnEdge } from '../navigation/graph';
import type { Entity, MapPoint, WorldState } from '../types/world';

/** Planeja o caminho. Falso se não houver como chegar. */
export function goTo(s: WorldState, e: Entity, target: number | MapPoint): boolean {
  if (e.layer === 'ar') {
    if (typeof target === 'number') target = nodeAt('rua', target);
    e.fly = { x: target.x, y: target.y };
    e.phase = 'indo';
    return true;
  }
  const to = typeof target === 'number' ? target : nearestNode(e.layer, target);
  // No meio de um trecho, continua até o próximo nó antes de mudar de rumo.
  const middle = e.along > 0 ? e.route[0] : undefined;
  const route = findRoute(e.layer, middle ?? e.node, to, s.blocked);
  if (!route) return false;
  e.route = middle === undefined ? route : [middle, ...route];
  e.phase = 'indo';
  return true;
}

/** Anda `distance` pixels. Verdadeiro quando chega ao destino. */
export function advance(s: WorldState, e: Entity, distance: number): boolean {
  if (e.layer === 'ar') {
    if (!e.fly) return true;
    const dx = e.fly.x - e.x;
    const dy = e.fly.y - e.y;
    const left = Math.hypot(dx, dy);
    if (left <= distance) {
      e.x = e.fly.x;
      e.y = e.fly.y;
      e.fly = null;
      return true;
    }
    e.x += (dx / left) * distance;
    e.y += (dy / left) * distance;
    return false;
  }
  while (e.route.length) {
    const next = e.route[0] as number;
    const edge = edgeBetween(e.layer, e.node, next);
    // Interdição à frente: procura outro caminho; sem saída, desiste.
    if (!edge || (e.along === 0 && edge.id && s.blocked.includes(edge.id))) {
      const route = findRoute(e.layer, e.node, e.route.at(-1) as number, s.blocked);
      e.route = route ?? [];
      if (!route) return true;
      continue;
    }
    if (e.along + distance < edge.length) {
      e.along += distance;
      Object.assign(e, pointOnEdge(edge, e.node, e.along));
      return false;
    }
    distance -= edge.length - e.along;
    e.along = 0;
    e.node = next;
    e.route.shift();
    Object.assign(e, nodeAt(e.layer, next));
  }
  return true;
}

export const gap = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.y - b.y);
