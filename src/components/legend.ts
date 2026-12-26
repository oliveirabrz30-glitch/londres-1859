import type L from 'leaflet';
import { FILTERS, usePreferences, type FilterId } from '../stores/preferences';
import { useGame, type Selection } from '../stores/game';
import type { MapPoint } from '../types/world';
import { toLatLng } from '../utils/coordinates';

type Row = { y: number; label: string } & (
  { go: { target: Selection; at: MapPoint }[] } | { toggle: FilterId } | { panel: 'cronicas' }
);
const district = (y: number, label: string, id: string, x: number, at: number): Row => ({
  y,
  label,
  go: [{ target: { type: 'bairro', id }, at: { x, y: at } }],
});
const place = (y: number, label: string, ...stops: [id: string, x: number, y: number][]): Row => ({
  y,
  label,
  go: stops.map(([id, x, at]) => ({ target: { type: 'local', id }, at: { x, y: at } })),
});

/** Linhas da legenda desenhada, em pixels da imagem. */
const ROWS: Row[] = [
  district(90, 'Altacoroa, Centro', 'altacoroa', 640, 430),
  district(125, 'White Hollow', 'white-hollow', 330, 600),
  district(159, 'Blackmoor', 'blackmoor', 580, 200),
  district(191, 'Altacoroa, Setor Sul', 'altacoroa', 660, 750),
  district(223, 'Ravenshade', 'ravenshade', 840, 230),
  district(257, 'Asterhall', 'asterhall', 340, 390),
  district(289, 'Ashenveil', 'ashenveil', 980, 780),
  district(317, 'Saint Harrow', 'saint-harrow', 1080, 380),
  place(398, 'Palácio de Buckingham', ['buckingham', 505, 478]),
  place(430, 'Parlamento', ['parlamento', 656, 590]),
  place(461, 'Catedral de St. Paul', ['st-paul', 655, 342]),
  place(495, 'Torre de Londres', ['torre', 1160, 600]),
  place(529, 'Porto', ['porto', 1200, 390]),
  place(
    559,
    'Estação de trem',
    ['victoria', 400, 898],
    ['est-arquivo', 451, 655],
    ['est-nevoa', 293, 510],
    ['est-lampioes', 407, 268],
    ['est-coroa', 557, 401],
    ['est-fornalha', 721, 118],
    ['est-corvos', 790, 296],
    ['est-relogio', 798, 484],
    ['est-cais', 1119, 324],
    ['est-cinzas', 924, 843],
  ),
  place(593, 'Fábrica', ['fabrica-armas', 420, 170], ['fabrica-abandonada', 962, 886]),
  place(625, 'Teatro', ['teatro', 452, 345]),
  place(658, 'Hospital', ['hospital', 608, 820]),
  { y: 728, label: 'Limite dos setores', toggle: 'limites' },
  { y: 752, label: 'Principais ruas', toggle: 'principais' },
  { y: 773, label: 'Ruas secundárias', toggle: 'secundarias' },
  { y: 795, label: 'Trilhas e caminhos: linhas de trem', toggle: 'trilhos' },
  place(817, 'Rio Tâmisa', ['tamisa', 910, 600]),
  { y: 912, label: 'Abrir as Crônicas de Londres', panel: 'cronicas' },
];

/** Torna clicáveis as linhas da legenda que já vêm desenhadas na imagem. */
export function mountLegend(map: L.Map, svg: SVGElement): () => void {
  const toggles: { box: SVGRectElement; id: FilterId }[] = [];
  const { set, select, toast } = useGame.getState();
  ROWS.forEach((row, i) => {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const next = ROWS[i + 1]?.y ?? row.y + 40;
    const quote = 'panel' in row;
    const height = quote ? 120 : Math.min(33, Math.max(20, next - row.y - 1));
    for (const [k, v] of Object.entries({
      x: 1294,
      y: row.y - height / 2,
      width: 206,
      height,
      rx: 4,
      role: 'button',
      tabindex: 0,
      class: 'legenda',
      'aria-label': `Legenda: ${row.label}`,
    }))
      box.setAttribute(k, String(v));
    if ('toggle' in row) toggles.push({ box, id: row.toggle });

    let turn = 0;
    const act = () => {
      if (useGame.getState().placing) return;
      if ('panel' in row) return set({ panel: row.panel, scope: null });
      if ('toggle' in row) {
        usePreferences.getState().toggleFilter(row.toggle);
        const on = usePreferences.getState().filters[row.toggle];
        return toast(`${FILTERS[row.toggle]}: ${on ? 'à mostra no mapa' : 'fora do mapa'}.`);
      }
      // Estações e fábricas são várias: cada clique leva à seguinte.
      const stop = row.go[turn++ % row.go.length]!;
      const seen = map.getBounds().contains(toLatLng(stop.at));
      select(stop.target, seen ? undefined : stop.at);
    };
    const point = (e: PointerEvent) => {
      if (!('go' in row) || e.pointerType === 'touch') return;
      const { x, y } = map.mouseEventToContainerPoint(e);
      const { target } = row.go[turn % row.go.length]!;
      set({ hover: { ...target, px: x, py: y } });
    };
    box.addEventListener('pointerenter', point);
    box.addEventListener('pointerleave', () => set({ hover: null }));
    box.addEventListener('click', (e) => {
      if (useGame.getState().placing) return;
      // Sem isto, o clique também chegaria ao mapa e fecharia a janela.
      e.stopPropagation();
      // `moved` existe no Leaflet, mas falta nos tipos.
      if (!(map.dragging as L.Handler & { moved: () => boolean }).moved()) act();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      act();
    });
    svg.append(box);
  });
  const paint = () => {
    const { filters } = usePreferences.getState();
    for (const { box, id } of toggles) box.setAttribute('aria-pressed', String(filters[id]));
  };
  paint();
  return usePreferences.subscribe(paint);
}
