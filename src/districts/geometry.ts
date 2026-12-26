import type { MapPoint } from '../types/world';

/** Medidas feitas sobre a imagem original (1536 × 1024), em pixels. Trechos vizinhos compartilham vértices. */
export const MAP_WIDTH = 1536;
export const MAP_HEIGHT = 1024;

export type DistrictId =
  | 'altacoroa'
  | 'white-hollow'
  | 'blackmoor'
  | 'ravenshade'
  | 'asterhall'
  | 'saint-harrow'
  | 'altacoroa-sul'
  | 'ashenveil';

type P = [number, number];
const rev = (points: P[]): P[] => [...points].reverse();

// Divisas entre bairros
const norteOeste: P[] = [
  [372, 220],
  [405, 232],
  [435, 250],
  [455, 280],
  [505, 293],
  [520, 318],
  [535, 328],
];
const norteCentro: P[] = [
  [535, 328],
  [590, 308],
  [640, 290],
  [690, 268],
  [722, 270],
];
const norteLeste: P[] = [
  [722, 270],
  [726, 245],
  [722, 165],
  [730, 140],
  [742, 93],
];
const lesteCentro: P[] = [
  [722, 270],
  [742, 303],
  [808, 330],
  [848, 388],
  [848, 405],
  [890, 415],
];
const lesteDocas: P[] = [
  [890, 415],
  [893, 385],
  [925, 378],
  [948, 362],
  [945, 335],
  [1010, 295],
  [1072, 262],
];
const centroDocas: P[] = [
  [890, 415],
  [870, 450],
  [858, 482],
];
const oesteCentro: P[] = [
  [535, 328],
  [525, 370],
  [510, 395],
  [495, 400],
  [490, 420],
  [470, 445],
  [440, 465],
  [425, 485],
  [408, 492],
];
const oesteWest: P[] = [
  [158, 455],
  [200, 442],
  [270, 443],
  [330, 460],
  [408, 492],
];
const westCentro: P[] = [
  [408, 492],
  [425, 525],
  [430, 550],
  [450, 600],
  [460, 603],
  [480, 622],
  [535, 652],
];
const sulAshen: P[] = [
  [850, 625],
  [830, 675],
  [835, 700],
  [828, 740],
  [830, 790],
  [855, 830],
  [862, 850],
  [858, 870],
  [838, 885],
];

// Margens do Tâmisa, de oeste para leste
const margemWest: P[] = [
  [318, 783],
  [345, 770],
  [400, 757],
  [440, 740],
  [480, 722],
  [510, 695],
  [530, 665],
  [535, 652],
];
const margemCentro: P[] = [
  [535, 652],
  [543, 640],
  [552, 605],
  [560, 560],
  [575, 535],
  [600, 518],
  [625, 513],
  [735, 513],
  [800, 512],
  [850, 525],
  [858, 482],
];
const margemDocas: P[] = [
  [858, 482],
  [890, 480],
  [905, 498],
  [940, 505],
  [985, 520],
  [1020, 530],
  [1080, 546],
  [1140, 552],
  [1150, 535],
  [1185, 522],
  [1235, 540],
];
const margemSul: P[] = [
  [340, 825],
  [400, 800],
  [440, 785],
  [475, 765],
  [510, 745],
  [545, 725],
  [565, 700],
  [578, 665],
  [588, 620],
  [598, 585],
  [615, 565],
  [640, 555],
  [670, 555],
  [700, 565],
  [735, 575],
  [765, 580],
  [800, 600],
  [850, 625],
];
const margemAshen: P[] = [
  [850, 625],
  [900, 645],
  [960, 662],
  [1010, 675],
  [1060, 685],
  [1110, 688],
  [1150, 680],
  [1190, 665],
];

export const DISTRICT_POLYGONS: Record<DistrictId, P[]> = {
  blackmoor: [
    ...norteOeste,
    ...norteCentro,
    ...norteLeste,
    [765, 68],
    [715, 55],
    [690, 60],
    [655, 48],
    [605, 52],
    [600, 65],
    [560, 78],
    [515, 85],
    [475, 115],
    [418, 138],
    [410, 155],
    [390, 185],
  ],
  ravenshade: [
    ...rev(norteLeste),
    ...lesteCentro,
    ...lesteDocas,
    [1080, 210],
    [1005, 215],
    [1000, 200],
    [970, 170],
    [940, 145],
    [898, 115],
    [880, 98],
    [815, 80],
    [800, 60],
    [765, 68],
  ],
  asterhall: [
    ...norteOeste,
    ...oesteCentro,
    ...rev(oesteWest),
    [160, 440],
    [180, 405],
    [210, 375],
    [235, 330],
    [265, 310],
    [310, 275],
    [350, 250],
  ],
  altacoroa: [
    ...norteCentro,
    ...lesteCentro,
    ...centroDocas,
    ...rev(margemCentro),
    ...rev(westCentro),
    ...rev(oesteCentro),
  ],
  'saint-harrow': [
    ...rev(lesteDocas),
    ...centroDocas,
    ...margemDocas,
    [1228, 510],
    [1235, 470],
    [1240, 420],
    [1228, 390],
    [1230, 340],
    [1228, 290],
    [1215, 245],
    [1200, 232],
    [1150, 235],
    [1110, 235],
  ],
  'white-hollow': [
    ...oesteWest,
    ...westCentro,
    ...rev(margemWest),
    [290, 775],
    [240, 757],
    [205, 750],
    [250, 715],
    [240, 695],
    [200, 680],
    [165, 690],
    [145, 668],
    [120, 635],
    [105, 600],
    [60, 600],
    [130, 560],
    [165, 552],
    [155, 520],
    [140, 495],
    [150, 480],
  ],
  'altacoroa-sul': [
    ...margemSul,
    ...sulAshen,
    [820, 900],
    [805, 930],
    [795, 940],
    [750, 935],
    [700, 920],
    [680, 910],
    [645, 912],
    [625, 940],
    [600, 955],
    [585, 945],
    [560, 930],
    [520, 945],
    [470, 935],
    [385, 915],
    [380, 885],
    [420, 865],
    [375, 840],
  ],
  ashenveil: [
    ...rev(sulAshen),
    ...margemAshen,
    [1205, 690],
    [1195, 720],
    [1165, 750],
    [1130, 790],
    [1095, 825],
    [1085, 850],
    [1060, 890],
    [1040, 915],
    [1010, 945],
    [975, 955],
    [950, 940],
    [920, 942],
    [890, 915],
    [855, 905],
  ],
};

export const RIVER_POLYGON: P[] = [
  [275, 838],
  [318, 783],
  ...margemWest.slice(1),
  ...margemCentro.slice(1),
  ...margemDocas.slice(1),
  [1243, 560],
  [1235, 600],
  [1215, 640],
  ...rev(margemAshen),
  ...rev(margemSul).slice(1),
  [290, 848],
];

/** Pontes desenhadas no mapa. O píer em (818, 525) não alcança a outra margem e não conta. */
export const BRIDGES: { id: string; name: string; north: P; south: P }[] = [
  { id: 'ponte-mares', name: 'Ponte das Marés', north: [303, 780], south: [342, 829] },
  { id: 'ponte-nevoa', name: 'Ponte da Névoa', north: [424, 744], south: [441, 787] },
  { id: 'ponte-arquivo', name: 'Ponte do Arquivo', north: [491, 711], south: [514, 747] },
  { id: 'ponte-palacio', name: 'Ponte do Palácio', north: [532, 646], south: [582, 664] },
  { id: 'ponte-bispo', name: 'Ponte do Bispo', north: [546, 604], south: [595, 612] },
  { id: 'ponte-parlamento', name: 'Ponte do Parlamento', north: [611, 511], south: [625, 566] },
  { id: 'ponte-vermelha', name: 'Ponte Vermelha', north: [663, 509], south: [663, 559] },
  { id: 'ponte-coroa', name: 'Ponte da Coroa', north: [737, 509], south: [737, 580] },
];

/** A Torre de Londres está desenhada sobre a água: só se chega de balsa. */
export const FERRY: { id: string; name: string; north: P; south: P } = {
  id: 'balsa-torre',
  name: 'Balsa da Torre',
  north: [1146, 540],
  south: [1130, 622],
};

export function insidePolygon(x: number, y: number, polygon: readonly P[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i] as P;
    const [xj, yj] = polygon[j] as P;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const DISTRICT_IDS = Object.keys(DISTRICT_POLYGONS) as DistrictId[];

export const districtAt = ({ x, y }: MapPoint): DistrictId | null =>
  DISTRICT_IDS.find((id) => insidePolygon(x, y, DISTRICT_POLYGONS[id])) ?? null;

export const onRiver = ({ x, y }: MapPoint): boolean => insidePolygon(x, y, RIVER_POLYGON);
