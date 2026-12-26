import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { DISTRICTS } from '../districts/data';
import {
  DISTRICT_IDS,
  DISTRICT_POLYGONS,
  MAP_HEIGHT,
  MAP_WIDTH,
  districtAt,
} from '../districts/geometry';
import { PLACES, type Place } from '../locations/data';
import { eventIcon, iconUrl } from '../render/icons';
import { mountLegend } from './legend';
import { mountVoices } from './voices';
import { CityRenderer } from '../render/renderer';
import { visibleEvents } from '../simulation/visibility';
import { sim, useGame, type Selection } from '../stores/game';
import { usePreferences } from '../stores/preferences';
import type { DistrictId } from '../types/world';
import { fromLatLng, imageBounds, toLatLng } from '../utils/coordinates';

const BOUNDS = imageBounds(MAP_WIDTH, MAP_HEIGHT);
/** Só a cidade, sem título nem legenda. */
const CITY: [[number, number], [number, number]] = [
  [-960, 50],
  [-45, 1250],
];

/** Nomes criados para os dois espaços em branco do mapa, e para o quadro da legenda. */
const BLANKS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}">
  <text x="1421" y="297" text-anchor="middle" class="nome-gotico" font-size="23">Ashenveil</text>
  <text x="1027" y="889" text-anchor="middle" class="nome-local" font-size="12">Fábrica Abandonada</text>
</svg>`;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const placeIcon = (p: Place) =>
  L.divIcon({
    className: `marco marco-${p.kind}`,
    html: `${p.kind === 'periferia' || p.kind === 'rio' ? '' : `<img src="${iconUrl(p.icon)}" alt="" draggable="false">`}<span class="sr-only">${escape(p.name)}</span>`,
    iconSize: p.kind === 'periferia' ? [96, 34] : [38, 38],
  });

export function CityMap() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const { set, select } = useGame.getState();
    const map = L.map(element, {
      crs: L.CRS.Simple,
      zoomAnimation: false,
      attributionControl: false,
      zoomControl: false,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 110,
      maxZoom: 3,
      maxBoundsViscosity: 0.8,
    });
    L.control
      .zoom({ position: 'topright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' })
      .addTo(map);
    const fit = () => {
      map.setMinZoom(-5);
      map.setMinZoom(map.getBoundsZoom(BOUNDS) - 0.25);
      map.setMaxBounds(L.latLngBounds(BOUNDS).pad(0.15));
    };
    fit();
    // Os marcadores crescem com o mapa, dentro de limites legíveis.
    const resize = () =>
      element.style.setProperty(
        '--escala',
        String(Math.max(0.62, Math.min(2, map.getZoomScale(map.getZoom(), 0) ** 0.8))),
      );
    map.on('zoom zoomend', resize);
    const look = () => {
      sim.view = { ...fromLatLng(map.getCenter()), zoom: map.getZoom() };
    };
    map.on('moveend zoomend', look);
    // Em telas estreitas, começa na cidade; nas largas, mostra a folha inteira.
    map.fitBounds(element.clientWidth < 800 ? CITY : BOUNDS);
    if (element.clientWidth < 800) map.setZoom(map.getBoundsZoom(CITY, true));
    map.on('resize', fit);

    L.imageOverlay('/maps/londres-1859.webp', BOUNDS, { alt: 'Mapa de Londres em 1859' }).addTo(
      map,
    );
    const svg = new DOMParser().parseFromString(BLANKS, 'image/svg+xml')
      .documentElement as unknown as SVGElement;
    const drawing = document.importNode(svg, true);
    L.svgOverlay(drawing, BOUNDS).addTo(map);
    const stopLegend = mountLegend(map, drawing);

    const areas = new Map<DistrictId, L.Polygon>();
    for (const id of DISTRICT_IDS) {
      const polygon = L.polygon(
        DISTRICT_POLYGONS[id].map(([x, y]) => toLatLng({ x, y })),
        {
          interactive: false,
          color: '#f6e3a8',
          weight: 0,
          fillColor: DISTRICTS[id].color,
          fillOpacity: 0,
        },
      );
      areas.set(id, polygon.addTo(map));
    }

    const renderer = new CityRenderer(map);
    const stopVoices = mountVoices(renderer, element);

    const hover = (h: Selection | null, p?: L.Point) => {
      const now = useGame.getState().hover;
      if (!h || !p) {
        if (now) set({ hover: null });
      } else if (now?.id !== h.id || Math.abs(now.px - p.x) + Math.abs(now.py - p.y) > 6)
        set({ hover: { ...h, px: p.x, py: p.y } });
    };
    const place = (e: L.LeafletMouseEvent) => {
      const { placing } = useGame.getState();
      if (!placing) return false;
      const p = fromLatLng(e.latlng);
      set({ placing: null });
      placing.run({
        x: Math.max(0, Math.min(MAP_WIDTH, p.x)),
        y: Math.max(0, Math.min(MAP_HEIGHT, p.y)),
      });
      return true;
    };

    const markers = new Map<string, { place: Place; marker: L.Marker }>();
    for (const p of PLACES) {
      const marker = L.marker(toLatLng(p.at), {
        icon: placeIcon(p),
        keyboard: true,
        title: '',
        riseOnHover: true,
      });
      marker.on('mouseover', () =>
        hover({ type: 'local', id: p.id }, map.latLngToContainerPoint(toLatLng(p.at))),
      );
      marker.on('mouseout', () => hover(null));
      marker.on('click', (e) => {
        // Alguém parado sobre o marcador tem prioridade.
        if (place(e)) return;
        // O Leaflet informa o centro do marcador; aqui importa onde o ponteiro está.
        const mouse = e.originalEvent instanceof MouseEvent && e.originalEvent.detail > 0;
        const at = mouse ? map.mouseEventToContainerPoint(e.originalEvent) : null;
        const over = at && renderer.pick(at.x, at.y, 12);
        select(over ? { type: 'entidade', id: over } : { type: 'local', id: p.id });
      });
      markers.set(p.id, { place: p, marker });
    }

    const seals = new Map<string, L.Marker>();
    const refresh = () => {
      const { mode, selected } = useGame.getState();
      const { filters } = usePreferences.getState();
      for (const { place: p, marker } of markers.values()) {
        const show =
          p.kind === 'estacao'
            ? filters.estacoes
            : p.kind === 'comercio'
              ? filters.comercios
              : filters.locais;
        if (show !== map.hasLayer(marker)) {
          if (show) marker.addTo(map);
          else marker.remove();
        }
      }
      const pointed = useGame.getState().hover;
      for (const { place: p, marker } of markers.values())
        marker
          .getElement()
          ?.classList.toggle('marco-apontado', pointed?.type === 'local' && pointed.id === p.id);
      const events = filters.acontecimentos ? visibleEvents(sim.state, mode) : [];
      const live = new Set(events.map((e) => e.id));
      for (const [id, seal] of seals) {
        if (live.has(id)) continue;
        seal.remove();
        seals.delete(id);
      }
      for (const ev of events) {
        const at = toLatLng({ x: ev.x, y: ev.y - 14 });
        const known = seals.get(ev.id);
        if (known) {
          known.setLatLng(at);
          const classes = known.getElement()?.classList;
          classes?.toggle('selo-oculto', !ev.public);
          for (const g of [0, 1, 2, 3]) classes?.toggle(`selo-${g}`, g === ev.gravity);
          continue;
        }
        const seal = L.marker(at, {
          keyboard: true,
          title: '',
          zIndexOffset: 500,
          icon: L.divIcon({
            className: `selo selo-${ev.gravity}${ev.public ? '' : ' selo-oculto'}`,
            html: `<img src="${iconUrl(eventIcon(ev))}" alt="" draggable="false"><span class="sr-only">${escape(ev.title)}</span>`,
            iconSize: [34, 34],
          }),
        });
        seal.on('mouseover', () =>
          hover({ type: 'evento', id: ev.id }, map.latLngToContainerPoint(seal.getLatLng())),
        );
        seal.on('mouseout', () => hover(null));
        seal.on('click', (e) => void (place(e) || select({ type: 'evento', id: ev.id })));
        seals.set(ev.id, seal.addTo(map));
      }
      const over = useGame.getState().hover;
      for (const [id, polygon] of areas) {
        const active =
          (selected?.type === 'bairro' && selected.id === id) ||
          (over?.type === 'bairro' && over.id === id);
        polygon.setStyle({
          weight: active ? 2.5 : filters.limites ? 1.5 : 0,
          fillOpacity: active ? 0.22 : filters.limites ? 0.14 : 0,
        });
      }
    };
    refresh();

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (
        (e.originalEvent.target as HTMLElement).closest(
          '.leaflet-marker-icon, .leaflet-control, .legenda',
        )
      )
        return;
      const { x, y } = e.containerPoint;
      const entity = renderer.pick(x, y, 14);
      if (entity) return hover({ type: 'entidade', id: entity }, e.containerPoint);
      const d = districtAt(fromLatLng(e.latlng));
      hover(d ? { type: 'bairro', id: d } : null, e.containerPoint);
    });
    map.on('mouseout movestart', () => hover(null));
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (place(e)) return;
      const entity = renderer.pick(e.containerPoint.x, e.containerPoint.y, 16);
      if (entity) return select({ type: 'entidade', id: entity });
      const d = districtAt(fromLatLng(e.latlng));
      select(d ? { type: 'bairro', id: d } : null);
    });
    map.on('dragstart', () => set({ follow: null }));

    const stopGame = useGame.subscribe((now, before) => {
      if (now.focus && now.focus !== before.focus)
        map.setView(toLatLng(now.focus), Math.max(map.getZoom(), 0.75), { animate: false });
      if (
        now.rev !== before.rev ||
        now.selected !== before.selected ||
        now.hover?.id !== before.hover?.id ||
        now.mode !== before.mode
      )
        refresh();
    });
    const stopPreferences = usePreferences.subscribe(refresh);
    // Ponto de apoio para os testes de navegador.
    Object.assign(window, { londres: { map, renderer, sim, useGame } });

    return () => {
      stopVoices();
      stopLegend();
      stopGame();
      stopPreferences();
      renderer.destroy();
      map.remove();
    };
  }, []);

  const placing = useGame((g) => g.placing);
  return (
    <div
      ref={host}
      className={`mapa ${placing ? 'mapa-mirando' : ''}`}
      role="application"
      aria-label="Mapa interativo de Londres. Use o Índice para navegar pelo teclado."
    />
  );
}
