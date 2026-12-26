import type { MapPoint } from '../types/world';

/**
 * Os dados usam pixels da imagem original: origem no canto superior esquerdo, y para baixo.
 * O CRS.Simple do Leaflet cresce para cima, por isso lat = -y.
 */
export type LatLngPair = [lat: number, lng: number];

export const toLatLng = ({ x, y }: MapPoint): LatLngPair => [0 - y, x];

export const fromLatLng = ({ lat, lng }: { lat: number; lng: number }): MapPoint => ({
  x: lng,
  y: 0 - lat,
});

export const imageBounds = (width: number, height: number): [LatLngPair, LatLngPair] => [
  [-height, 0],
  [0, width],
];
