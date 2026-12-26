/** Gerador pseudoaleatório (mulberry32). O estado é um inteiro, para poder ser salvo com o mundo. */
export interface Rng {
  /** Número em [0, 1). */
  next(): number;
  /** Inteiro em [min, max], extremos incluídos. */
  int(min: number, max: number): number;
  /** Item sorteado. Lança erro se a lista estiver vazia. */
  pick<T>(items: readonly T[]): T;
  weighted<T>(items: readonly T[], weight: (item: T) => number): T;
  getState(): number;
}

export function createRng(seedOrState: number): Rng {
  let state = seedOrState >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const at = <T>(items: readonly T[], index: number): T => {
    if (!items.length) throw new Error('Sorteio em lista vazia');
    return items[index] as T;
  };
  return {
    next,
    int,
    pick: (items) => at(items, int(0, items.length - 1)),
    weighted: (items, weight) => {
      let roll = next() * items.reduce((sum, item) => sum + weight(item), 0);
      return at(
        items,
        Math.max(
          0,
          items.findIndex((item) => (roll -= weight(item)) < 0),
        ),
      );
    },
    getState: () => state,
  };
}
