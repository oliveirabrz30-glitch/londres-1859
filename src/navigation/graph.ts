import streets from '../../data/streets.json';
import { districtAt } from '../districts/geometry';
import { PLACES, PLACE_BY_ID, RAIL_LINES } from '../locations/data';
import type { DistrictId, Layer, MapPoint } from '../types/world';

export interface Edge {
  a: number;
  b: number;
  points: MapPoint[];
  length: number;
  /** Só pontes e balsa têm id: podem ser interditadas. */
  id: string | null;
}
export interface Graph {
  nodes: MapPoint[];
  edges: Edge[];
  adjacency: number[][];
  between: Map<number, number>;
}

const KEY = 100000;
const distance = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.y - b.y);

function build(
  nodes: MapPoint[],
  raw: { a: number; b: number; points: MapPoint[]; id: string | null }[],
): Graph {
  const adjacency: number[][] = nodes.map(() => []);
  const between = new Map<number, number>();
  const edges = raw.map((e, i) => {
    adjacency[e.a]?.push(i);
    adjacency[e.b]?.push(i);
    between.set(e.a * KEY + e.b, i);
    between.set(e.b * KEY + e.a, i);
    const length = e.points
      .slice(1)
      .reduce((sum, p, k) => sum + distance(e.points[k] as MapPoint, p), 0);
    return { ...e, length };
  });
  return { nodes, edges, adjacency, between };
}

const pairs = (flat: number[]) =>
  Array.from({ length: flat.length / 2 }, (_, i) => ({
    x: flat[i * 2] as number,
    y: flat[i * 2 + 1] as number,
  }));

const street = build(
  streets.nodes.map(([x, y]) => ({ x: x as number, y: y as number })),
  streets.edges.map((e) => ({
    a: e.a,
    b: e.b,
    points: pairs(e.pts),
    id: 'id' in e && e.id ? e.id : null,
  })),
);

const chain = (points: [number, number][], links: [number, number][]) => {
  const nodes = points.map(([x, y]) => ({ x, y }));
  return build(
    nodes,
    links.map(([a, b]) => ({
      a,
      b,
      points: [nodes[a] as MapPoint, nodes[b] as MapPoint],
      id: null,
    })),
  );
};

/** Canal navegável do Tâmisa, com desvios para as docas. */
const river = chain(
  [
    [300, 825],
    [370, 792],
    [432, 764],
    [500, 730],
    [545, 690],
    [562, 640],
    [575, 590],
    [600, 550],
    [645, 535],
    [700, 540],
    [765, 545],
    [830, 575],
    [900, 595],
    [965, 605],
    [1030, 620],
    [1070, 640],
    [1130, 655],
    [1185, 630],
    [1215, 580],
    [900, 545],
    [985, 560],
    [1060, 580],
    [1170, 560],
  ],
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    [12, 13],
    [13, 14],
    [14, 15],
    [15, 16],
    [16, 17],
    [17, 18],
    [11, 19],
    [19, 20],
    [20, 21],
    [21, 14],
    [18, 22],
    [12, 19],
  ],
);

/** Trilhos: cada estação é um nó; as curvas ficam nos pontos do trecho. */
const stations = PLACES.filter((p) => p.kind === 'estacao');
export const STATION_NODE = new Map(stations.map((p, i) => [p.id, i]));
export const LINE_STOPS: Record<string, string[]> = {};
const railEdges: { a: number; b: number; points: MapPoint[]; id: null }[] = [];
for (const line of RAIL_LINES) {
  const stops: string[] = [];
  let points: MapPoint[] = [];
  for (const step of line.path) {
    if (typeof step !== 'string') {
      points.push({ x: step[0], y: step[1] });
      continue;
    }
    const at = PLACE_BY_ID.get(step)?.at;
    if (!at) throw new Error(`Estação inexistente: ${step}`);
    points.push(at);
    const previous = stops.at(-1);
    if (previous)
      railEdges.push({
        a: STATION_NODE.get(previous) as number,
        b: STATION_NODE.get(step) as number,
        points,
        id: null,
      });
    stops.push(step);
    points = [at];
  }
  LINE_STOPS[line.id] = stops;
}
const rail = build(
  stations.map((p) => p.at),
  railEdges,
);

export const GRAPHS: Record<Exclude<Layer, 'ar'>, Graph> = {
  rua: street,
  rio: river,
  ferrovia: rail,
};

export function nearestNode(layer: Exclude<Layer, 'ar'>, p: MapPoint): number {
  let best = 0;
  let bestDistance = Infinity;
  GRAPHS[layer].nodes.forEach((n, i) => {
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bestDistance) [best, bestDistance] = [i, d];
  });
  return best;
}

export const nodeAt = (layer: Exclude<Layer, 'ar'>, i: number): MapPoint =>
  GRAPHS[layer].nodes[i] as MapPoint;

/** Nós de rua por bairro. */
export const DISTRICT_NODES = {} as Record<DistrictId, number[]>;
export const NODE_DISTRICT: (DistrictId | null)[] = street.nodes.map((n, i) => {
  const id = districtAt(n);
  if (id) (DISTRICT_NODES[id] ??= []).push(i);
  return id;
});
/** Nó de rua na porta de cada local. */
export const PLACE_NODE = new Map(
  PLACES.flatMap((p) => (p.door ? [[p.id, nearestNode('rua', p.door)] as const] : [])),
);

/** A*. Devolve os nós depois de `from`, ou null se não houver caminho. */
export function findRoute(
  layer: Exclude<Layer, 'ar'>,
  from: number,
  to: number,
  blocked: readonly string[] = [],
): number[] | null {
  if (from === to) return [];
  const { nodes, edges, adjacency } = GRAPHS[layer];
  const goal = nodes[to] as MapPoint;
  const cost = new Map([[from, 0]]);
  const previous = new Map<number, number>();
  const closed = new Set<number>();
  const heap: [number, number][] = [[0, from]];
  const before = (p: [number, number], q: [number, number]) =>
    p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]);
  const push = (item: [number, number]) => {
    let i = heap.push(item) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(item, heap[parent] as [number, number])) break;
      heap[i] = heap[parent] as [number, number];
      i = parent;
    }
    heap[i] = item;
  };
  const pop = (): number => {
    const top = heap[0] as [number, number];
    const last = heap.pop() as [number, number];
    if (heap.length) {
      let i = 0;
      for (;;) {
        let child = i * 2 + 1;
        if (child >= heap.length) break;
        if (
          child + 1 < heap.length &&
          before(heap[child + 1] as [number, number], heap[child] as [number, number])
        )
          child++;
        if (!before(heap[child] as [number, number], last)) break;
        heap[i] = heap[child] as [number, number];
        i = child;
      }
      heap[i] = last;
    }
    return top[1];
  };
  while (heap.length) {
    const current = pop();
    if (current === to) {
      const route: number[] = [];
      for (let n = to; n !== from; n = previous.get(n) as number) route.push(n);
      return route.reverse();
    }
    if (closed.has(current)) continue;
    closed.add(current);
    for (const index of adjacency[current] as number[]) {
      const edge = edges[index] as Edge;
      if (edge.id && blocked.includes(edge.id)) continue;
      const next = edge.a === current ? edge.b : edge.a;
      const total = (cost.get(current) as number) + edge.length;
      if (total < (cost.get(next) ?? Infinity)) {
        cost.set(next, total);
        previous.set(next, current);
        push([total + distance(nodes[next] as MapPoint, goal), next]);
      }
    }
  }
  return null;
}

export const edgeBetween = (layer: Exclude<Layer, 'ar'>, a: number, b: number): Edge | null => {
  const index = GRAPHS[layer].between.get(a * KEY + b);
  return index === undefined ? null : (GRAPHS[layer].edges[index] as Edge);
};

/** Ponto a `along` pixels do nó `from`, sobre o traçado do trecho. */
export function pointOnEdge(edge: Edge, from: number, along: number): MapPoint {
  let left = edge.a === from ? along : edge.length - along;
  for (let i = 1; i < edge.points.length; i++) {
    const p = edge.points[i - 1] as MapPoint;
    const q = edge.points[i] as MapPoint;
    const d = distance(p, q);
    if (left <= d && d > 0)
      return { x: p.x + ((q.x - p.x) * left) / d, y: p.y + ((q.y - p.y) * left) / d };
    left -= d;
  }
  return edge.points.at(-1) as MapPoint;
}

/** Principais: os trechos mais usados nos caminhos entre os pontos conhecidos da cidade. */
export function mainStreets(): Set<Edge> {
  const uses = new Map<Edge, number>();
  const stops = [...new Set(PLACE_NODE.values())];
  stops.forEach((from, i) => {
    for (const to of stops.slice(i + 1)) {
      let at = from;
      for (const next of findRoute('rua', from, to) ?? []) {
        const edge = edgeBetween('rua', at, next);
        if (edge) uses.set(edge, (uses.get(edge) ?? 0) + 1);
        at = next;
      }
    }
  });
  return new Set([...uses].filter(([, n]) => n >= 6).map(([edge]) => edge));
}
