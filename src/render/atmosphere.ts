import { Container, Sprite, Texture } from 'pixi.js';
import { DISTRICT_POLYGONS, RIVER_POLYGON, districtAt } from '../districts/geometry';
import { darkness, moonLight } from '../engines/time';
import { GRAPHS, NODE_DISTRICT } from '../navigation/graph';
import type { WorldState } from '../types/world';
import { createRng } from '../utils/rng';

function draw(
  width: number,
  height: number,
  paint: (g: CanvasRenderingContext2D) => void,
): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Canvas 2D indisponível');
  paint(g);
  return Texture.from(canvas);
}
const glow = (size: number, stops: [number, string][]) =>
  draw(size, size, (g) => {
    const r = size / 2;
    const fill = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    g.fillStyle = fill;
    g.fillRect(0, 0, size, size);
  });

/** Chaminés desenhadas no mapa. */
const CHIMNEYS = [
  [428, 158],
  [414, 160],
  [612, 92],
  [488, 238],
  [636, 262],
  [968, 872],
  [978, 874],
  [1178, 425],
  [958, 440],
  [932, 730],
] as const;

/** Luz, neblina, chuva e fumaça. Usa um sorteio próprio: não interfere na simulação. */
export class Atmosphere {
  /** Preso ao mapa, abaixo dos personagens. */
  readonly under = new Container();
  /** Preso ao mapa, acima dos personagens. */
  readonly over = new Container();
  /** Preso à tela. */
  readonly screen = new Container();
  private rng = createRng(7);
  private night: Sprite;
  private lamps: { sprite: Sprite; phase: number; weak: boolean }[] = [];
  private fog: { sprite: Sprite; speed: number; density: number }[] = [];
  private smoke: { sprite: Sprite; life: number; speed: number }[] = [];
  private rain: Sprite[] = [];
  private flash = 0;

  constructor() {
    const { rng } = this;
    // Só a cidade escurece; moldura e legenda continuam legíveis.
    this.night = new Sprite(
      draw(768, 512, (g) => {
        g.filter = 'blur(9px)';
        g.fillStyle = '#fff';
        for (const polygon of [...Object.values(DISTRICT_POLYGONS), RIVER_POLYGON]) {
          g.beginPath();
          for (const [x, y] of polygon) g.lineTo(x / 2, y / 2);
          g.fill();
        }
      }),
    );
    this.night.scale.set(2);
    this.under.addChild(this.night);

    const lamp = glow(64, [
      [0, 'rgba(255,236,170,.95)'],
      [0.12, 'rgba(255,196,92,.6)'],
      [0.45, 'rgba(255,160,50,.16)'],
      [1, 'rgba(255,140,30,0)'],
    ]);
    GRAPHS.rua.nodes.forEach((p, i) => {
      const district = NODE_DISTRICT[i];
      if (
        i %
        (district === 'ashenveil'
          ? 11
          : district === 'asterhall' || district === 'altacoroa'
            ? 3
            : 5)
      )
        return;
      const sprite = new Sprite({
        texture: lamp,
        anchor: 0.5,
        x: p.x,
        y: p.y,
        blendMode: 'add',
        scale: 0.42 + rng.next() * 0.28,
      });
      this.lamps.push({ sprite, phase: rng.next() * 100, weak: district === 'ashenveil' });
      this.under.addChild(sprite);
    });

    const puff = glow(256, [
      [0, 'rgba(226,222,208,.5)'],
      [0.5, 'rgba(214,210,196,.24)'],
      [1, 'rgba(200,196,184,0)'],
    ]);
    for (let i = 0; i < 44; i++) {
      const sprite = new Sprite({
        texture: puff,
        anchor: 0.5,
        x: rng.int(60, 1240),
        y: rng.int(60, 950),
        alpha: 0,
      });
      sprite.scale.set(0.7 + rng.next() * 0.9, 0.35 + rng.next() * 0.4);
      this.fog.push({ sprite, speed: 0.06 + rng.next() * 0.16, density: 1 });
      this.over.addChild(sprite);
    }

    const soot = glow(48, [
      [0, 'rgba(58,50,44,.55)'],
      [0.6, 'rgba(70,62,54,.2)'],
      [1, 'rgba(70,62,54,0)'],
    ]);
    CHIMNEYS.forEach(([x, y]) => {
      for (let k = 0; k < 7; k++) {
        const sprite = new Sprite({ texture: soot, anchor: 0.5, x, y });
        this.smoke.push({ sprite, life: k / 7, speed: 0.0022 + rng.next() * 0.0012 });
        this.under.addChild(sprite);
      }
    });

    const drop = draw(4, 32, (g) => {
      g.fillStyle = 'rgba(196,214,226,.8)';
      g.fillRect(1, 0, 1.4, 32);
    });
    for (let i = 0; i < 200; i++) {
      const sprite = new Sprite({
        texture: drop,
        rotation: 0.16,
        x: rng.next() * 2000,
        y: rng.next() * 1200,
      });
      this.rain.push(sprite);
      this.screen.addChild(sprite);
    }
  }

  lightning(): void {
    this.flash = 1;
  }

  update(
    s: WorldState,
    frames: number,
    time: number,
    width: number,
    height: number,
    reduced: boolean,
  ): void {
    const dark = darkness(s.clock);
    const { fog, rain, wind } = s.weather;
    // Clarão único e suave, nunca intermitente.
    this.flash = Math.max(0, this.flash - 0.02 * frames);
    const lit = reduced ? 0 : this.flash * 0.25;
    this.night.tint = 0x0b1128;
    this.night.alpha = Math.max(0, dark * (0.62 - moonLight(s) * 0.12) + rain * 0.12 - lit);

    for (const { sprite, phase, weak } of this.lamps) {
      const flicker = reduced
        ? 1
        : weak
          ? Math.sin(time * 0.0011 + phase) > 0.2
            ? 0.7
            : 0
          : 0.88 + Math.sin(time * 0.006 + phase) * 0.12;
      sprite.alpha = Math.max(0, dark - 0.15) * flicker;
      sprite.visible = sprite.alpha > 0.02;
    }

    for (const f of this.fog) {
      if (!reduced) f.sprite.x += f.speed * (0.4 + wind) * frames;
      if (f.sprite.x > 1300) {
        f.sprite.x = 0;
        f.sprite.y = this.rng.int(60, 950);
      }
      const here = districtAt(f.sprite);
      const goal = here === 'white-hollow' ? 1.5 : here === 'ashenveil' ? 1.1 : 0.75;
      f.density += (goal - f.density) * 0.01;
      const edge = Math.min(1, Math.min(f.sprite.x, 1300 - f.sprite.x) / 120);
      f.sprite.alpha = Math.max(0, Math.min(0.75, (fog - 0.08) * f.density * 0.8)) * edge;
      f.sprite.visible = f.sprite.alpha > 0.01;
    }

    this.smoke.forEach((p, i) => {
      if (!reduced) p.life = (p.life + p.speed * frames) % 1;
      const [x, y] = CHIMNEYS[Math.floor(i / 7)] as readonly [number, number];
      p.sprite.position.set(x + p.life * (14 + wind * 40), y - p.life * 38);
      p.sprite.scale.set(0.2 + p.life * 0.8);
      p.sprite.alpha = Math.sin(p.life * Math.PI) * 0.7;
    });

    const drops = reduced ? 0 : Math.round(rain * this.rain.length);
    this.rain.forEach((drop, i) => {
      drop.visible = i < drops;
      if (!drop.visible) return;
      drop.y += (13 + (i % 5)) * frames;
      drop.x -= 2.4 * frames;
      if (drop.y > height) drop.position.set(this.rng.next() * (width + 200), -40);
      drop.alpha = 0.6;
    });
  }
}
