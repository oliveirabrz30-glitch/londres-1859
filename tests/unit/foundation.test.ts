import { CRS, latLng } from 'leaflet';
import { describe, expect, it } from 'vitest';
import { fromLatLng, toLatLng } from '../../src/utils/coordinates';
import { createRng } from '../../src/utils/rng';

describe('rng', () => {
  it('repete a sequência com a mesma seed e continua a partir do estado salvo', () => {
    const a = createRng(1859);
    const b = createRng(1859);
    expect(Array.from({ length: 50 }, a.next)).toEqual(Array.from({ length: 50 }, b.next));
    const restored = createRng(a.getState());
    expect(restored.next()).toBe(a.next());
  });
  it('int respeita os extremos', () => {
    const rng = createRng(7);
    const seen = new Set(Array.from({ length: 500 }, () => rng.int(1, 6)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('coordenadas', () => {
  it('ida e volta preserva o ponto e y cresce para baixo na tela', () => {
    const p = { x: 123.5, y: 678 };
    expect(fromLatLng(latLng(toLatLng(p)))).toEqual(p);
    const screen = CRS.Simple.latLngToPoint(latLng(toLatLng(p)), 0);
    expect([screen.x, screen.y]).toEqual([p.x, p.y]);
  });
});
