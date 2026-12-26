import { Application, Assets, Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { MAP_HEIGHT, MAP_WIDTH, districtAt } from '../districts/geometry';
import type { Map as LeafletMap } from 'leaflet';
import { isAnonymous, isInvolved, lookOf, type Look } from '../simulation/visibility';
import { GRAPHS, mainStreets } from '../navigation/graph';
import { edgeBetween, pointOnEdge } from '../navigation/graph';
import { RAIL_LINES, PLACE_BY_ID } from '../locations/data';
import { sim, smoothPosition, useGame } from '../stores/game';
import { groupOf, usePreferences } from '../stores/preferences';
import type { Entity, MapPoint } from '../types/world';
import { toLatLng } from '../utils/coordinates';
import { Atmosphere } from './atmosphere';
import { isVehicle, loadLooks } from './icons';

const BIG: Partial<Record<Look, number>> = {
  trem: 1.7,
  'trem-fantasma': 1.8,
  'navio-fantasma': 2,
  barco: 1.5,
  carruagem: 1.45,
  omnibus: 1.4,
  corvo: 0.85,
  civil: 0.85,
  operario: 0.9,
  aquatica: 1.35,
  vampiro: 1.35,
  lobisomem: 1.25,
  demonio: 1.3,
};
const FLOATS = new Set<Look>([
  'espectro',
  'fada',
  'corvo',
  'sombra',
  'aquatica',
  'barco',
  'navio-fantasma',
]);

/** Desenha tudo que se move, alinhado ao Leaflet. Só lê o mundo. */
export class CityRenderer {
  private app = new Application();
  private world = new Container();
  private people = new Container();
  private route = new Graphics();
  readonly names = new Sprite();
  /** Setor aberto: a população dele aparece até a janela fechar. */
  private crowd: string | null = null;
  private rails = new Graphics();
  private streets: { main: Graphics; minor: Graphics } | null = null;
  private atmosphere: Atmosphere | null = null;
  private sprites = new Map<string, { sprite: Sprite; look: Look; phase: number }>();
  private disposed = false;
  private ready: Promise<void>;
  private textures = new Map<Look, Texture>();

  constructor(private map: LeafletMap) {
    const host = map.getContainer();
    this.ready = this.app
      .init({
        backgroundAlpha: 0,
        resizeTo: host,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(2, devicePixelRatio),
      })
      .then(async () => {
        this.textures = await loadLooks();
        const names = await Assets.load<Texture>('/maps/nomes-setores.webp');
        if (this.disposed) return;
        Object.assign(this.app.canvas.style, {
          position: 'absolute',
          inset: '0',
          zIndex: '450',
          pointerEvents: 'none',
        });
        host.appendChild(this.app.canvas);
        this.atmosphere = new Atmosphere();
        this.drawRails();
        this.world.addChild(
          this.atmosphere.under,
          this.rails,
          this.route,
          this.people,
          this.atmosphere.over,
          // Por último: os nomes dos setores ficam acima de ícones, gente e veículos.
          this.names,
        );
        this.names.texture = names;
        this.names.setSize(MAP_WIDTH, MAP_HEIGHT);
        this.app.stage.addChild(this.world, this.atmosphere.screen);
        this.app.ticker.add((t) => this.frame(t.deltaTime, t.lastTime));
        sim.onSignal.add(this.onSignal);
        host.dataset.graficos = 'prontos';
      });
  }

  private onSignal = (signal: string) => {
    if (signal === 'trovao') this.atmosphere?.lightning();
  };

  private drawRails(): void {
    for (const line of RAIL_LINES) {
      const points = line.path.map((p) =>
        typeof p === 'string' ? (PLACE_BY_ID.get(p)?.at as MapPoint) : { x: p[0], y: p[1] },
      );
      points.forEach((p, i) => (i ? this.rails.lineTo(p.x, p.y) : this.rails.moveTo(p.x, p.y)));
      this.rails.stroke({ width: 4, color: 0xf1e4c2, alpha: 0.75, join: 'round' });
      points.forEach((p, i) => (i ? this.rails.lineTo(p.x, p.y) : this.rails.moveTo(p.x, p.y)));
      this.rails.stroke({ width: 2, color: line.color, join: 'round' });
    }
  }

  /** Calculado na primeira vez em que alguém pede. */
  private drawStreets() {
    const main = new Graphics();
    const minor = new Graphics();
    const busy = mainStreets();
    for (const edge of GRAPHS.rua.edges) {
      const g = busy.has(edge) ? main : minor;
      edge.points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    }
    main.stroke({ width: 3, color: 0xffd36b, alpha: 0.9, join: 'round', cap: 'round' });
    minor.stroke({ width: 1.2, color: 0xfff1c9, alpha: 0.75, join: 'round', cap: 'round' });
    this.world.addChildAt(minor, 1);
    this.world.addChildAt(main, 2);
    return { main, minor };
  }

  private frame(delta: number, time: number): void {
    const s = sim.state;
    const { mode, selected, follow } = useGame.getState();
    const { filters, reducedEffects } = usePreferences.getState();
    const { map, app } = this;
    // Escolher alguém dentro do setor não faz os vizinhos sumirem.
    if (!selected) this.crowd = null;
    else if (selected.type === 'bairro') this.crowd = selected.id;

    const target = follow ? s.entities[follow] : undefined;
    if (target) {
      const p = smoothPosition(target);
      const now = map.latLngToContainerPoint(toLatLng(p));
      const size = map.getSize();
      if (Math.hypot(now.x - size.x / 2, now.y - size.y / 2) > 1.5)
        map.setView(toLatLng(p), map.getZoom(), { animate: false });
    }

    const origin = map.latLngToContainerPoint([0, 0]);
    const scale = map.getZoomScale(map.getZoom(), 0);
    this.world.position.set(origin.x, origin.y);
    this.world.scale.set(scale);
    this.rails.visible = filters.trilhos;
    if (filters.principais || filters.secundarias) this.streets ??= this.drawStreets();
    if (this.streets) {
      this.streets.main.visible = filters.principais;
      this.streets.minor.visible = filters.secundarias;
    }

    // Tamanho quase constante na tela, crescendo um pouco com o zoom.
    const base = (Math.min(58, Math.max(17, 23 * scale ** 0.75)) / 160) * (1 / scale) * 1.25;
    for (const e of Object.values(s.entities)) {
      const look = this.shown(
        e,
        mode,
        e.id === follow ||
          e.id === selected?.id ||
          sim.speaking.has(e.id) ||
          (this.crowd !== null && districtAt(e) === this.crowd),
      );
      let item = this.sprites.get(e.id);
      if (!look) {
        if (item) item.sprite.visible = false;
        continue;
      }
      if (!item) {
        const sprite = new Sprite({
          texture: this.textures.get(look)!,
          anchor: { x: 0.5, y: 0.8 },
        });
        item = { sprite, look, phase: (Number(e.id.slice(1)) * 1.7) % 6.28 };
        this.people.addChild(sprite);
        this.sprites.set(e.id, item);
      } else if (item.look !== look) {
        item.look = look;
        item.sprite.texture = this.textures.get(look)!;
      }
      const { sprite, phase } = item;
      const p = smoothPosition(e);
      const step = p.x - sprite.x;
      const moving = e.phase === 'indo';
      const size = base * (BIG[look] ?? 1) * (selected?.id === e.id ? 1.45 : 1);
      // Só veículos viram de lado; retratos e medalhões não. O trem foi desenhado olhando para a esquerda.
      if (!isVehicle(look)) sprite.scale.x = size;
      else if (Math.abs(step) > 0.02) sprite.scale.x = -Math.sign(step) * size;
      else sprite.scale.x = (Math.sign(sprite.scale.x) || 1) * size;
      sprite.scale.y = size;
      sprite.position.set(p.x, p.y);
      sprite.visible = true;
      sprite.alpha = 1;
      sprite.rotation = 0;
      if (!reducedEffects) {
        if (FLOATS.has(look)) {
          sprite.y += (Math.sin(time * 0.003 + phase) * 2) / scale;
          if (look === 'espectro' || look === 'sombra')
            sprite.alpha = 0.7 + Math.sin(time * 0.002 + phase) * 0.25;
          if (look === 'corvo' || look === 'fada')
            sprite.scale.y = size * (0.82 + Math.abs(Math.sin(time * 0.012 + phase)) * 0.3);
        } else if (moving) sprite.rotation = Math.sin(time * 0.012 + phase) * 0.09;
      }
    }
    for (const [id, { sprite }] of this.sprites) {
      if (s.entities[id]) continue;
      sprite.destroy();
      this.sprites.delete(id);
    }

    this.drawRoute(
      filters.rotas && selected?.type === 'entidade' ? s.entities[selected.id] : undefined,
      mode,
      scale,
    );
    if (this.atmosphere) {
      this.atmosphere.under.visible =
        this.atmosphere.over.visible =
        this.atmosphere.screen.visible =
          filters.atmosfera;
      this.atmosphere.update(
        s,
        Math.min(3, delta),
        time,
        app.screen.width,
        app.screen.height,
        reducedEffects,
      );
    }
  }

  private shown(e: Entity, mode: 'mestre' | 'jogador', chosen: boolean): Look | null {
    if (e.inside || e.aboard) return null;
    const look = lookOf(e, mode);
    if (!look) return null;
    const { filters, groups, involved } = usePreferences.getState();
    if (e.kind === 'transporte') return filters.transportes ? look : null;
    const group = groupOf(look);
    return chosen || (group && groups[group]) || (involved && isInvolved(sim.state, e, mode))
      ? look
      : null;
  }

  private drawRoute(e: Entity | undefined, mode: 'mestre' | 'jogador', scale: number): void {
    this.route.clear();
    // O Jogador só vê a rota de quem já identificou.
    if (!e || e.inside || e.aboard || isAnonymous(e, mode) || (mode === 'jogador' && e.known < 2))
      return;
    const { x, y } = smoothPosition(e);
    this.route.moveTo(x, y);
    let end: MapPoint | null = e.fly;
    if (e.fly) this.route.lineTo(e.fly.x, e.fly.y);
    else if (e.layer !== 'ar') {
      let from = e.node;
      let along = e.along;
      for (const to of e.route) {
        const edge = edgeBetween(e.layer, from, to);
        if (!edge) break;
        for (let d = along + 4; d < edge.length; d += 4) {
          const p = pointOnEdge(edge, from, d);
          this.route.lineTo(p.x, p.y);
        }
        end = GRAPHS[e.layer].nodes[to] as MapPoint;
        this.route.lineTo(end.x, end.y);
        from = to;
        along = 0;
      }
    }
    if (!end) return;
    this.route.stroke({ width: 2.6 / scale, color: 0x7a1f1f, alpha: 0.9, join: 'round' });
    this.route.circle(end.x, end.y, 5 / scale).stroke({ width: 2 / scale, color: 0x7a1f1f });
  }

  /** Quem está sob o ponteiro. Só devolve o que está desenhado. */
  pick(px: number, py: number, reach: number): string | null {
    const scale = this.world.scale.x;
    const x = (px - this.world.x) / scale;
    const y = (py - this.world.y) / scale;
    let best: string | null = null;
    let nearest = reach / scale;
    for (const [id, { sprite }] of this.sprites) {
      if (!sprite.visible) continue;
      const d = Math.hypot(sprite.x - x, sprite.y - sprite.height * 0.4 - y);
      if (d < nearest) [best, nearest] = [id, d];
    }
    return best;
  }

  scale(): number {
    return this.world.scale.x;
  }

  screenPosition(id: string): (MapPoint & { height: number }) | null {
    const item = this.sprites.get(id);
    if (!item?.sprite.visible) return null;
    return {
      x: this.world.x + item.sprite.x * this.world.scale.x,
      y: this.world.y + (item.sprite.y - item.sprite.height * 0.4) * this.world.scale.y,
      height: item.sprite.height * this.world.scale.y,
    };
  }

  visibleIds(): string[] {
    return [...this.sprites].filter(([, i]) => i.sprite.visible).map(([id]) => id);
  }

  destroy(): void {
    this.disposed = true;
    sim.onSignal.delete(this.onSignal);
    // O init é assíncrono: em StrictMode a limpeza pode chegar antes dele.
    void this.ready.then(() => {
      this.app.destroy(true, { children: true, texture: false });
    });
  }
}
