import { Howl, Howler } from 'howler';
import type { Signal } from '../engines/contracts';
import { hourOf, inHours } from '../engines/time';
import { PLACE_BY_ID, PLACES } from '../locations/data';
import { visibleEvents } from '../simulation/visibility';
import { sim, useGame } from '../stores/game';
import { usePreferences } from '../stores/preferences';
import { SOUNDS, renderSound, toWav, type SoundId } from './synth';

const kit = new Map<SoundId, Promise<Howl>>();

/** Cada som é desenhado na primeira vez em que é preciso. */
function get(id: SoundId): Promise<Howl> {
  const known = kit.get(id);
  if (known) return known;
  const made = renderSound(id).then((samples) => {
    const url = URL.createObjectURL(toWav(samples));
    return new Howl({
      src: [url],
      format: ['wav'],
      loop: SOUNDS[id].loop,
      volume: SOUNDS[id].loop ? 0 : 1,
      onload: () => URL.revokeObjectURL(url),
    });
  });
  kit.set(id, made);
  return made;
}
async function play(id: SoundId, volume: number): Promise<void> {
  const howl = await get(id);
  if (!usePreferences.getState().sound) return;
  const one = howl.play();
  howl.volume(volume, one);
  // Pequena variação para o mesmo som não se repetir idêntico.
  if (id !== 'sino' && id !== 'sinoGrave') howl.rate(0.94 + Math.random() * 0.12, one);
}

const LEVEL = {
  sino: 0.55,
  sinoGrave: 0.75,
  trovao: 0.85,
  trem: 0.4,
  carruagem: 0.3,
  passos: 0.6,
  alerta: 0.5,
  captura: 0.55,
} as const;
const BEDS = ['chuva', 'vento', 'cidade', 'rua', 'taverna', 'multidao'] as const;

const GATHERINGS = [
  'protesto',
  'greve',
  'procissao',
  'baile',
  'espetaculo',
  'leilao',
  'votacao',
  'chegada-navio',
];

/** Quanto se ouve de gente, conforme o que está à vista: aproximar o mapa é chegar mais perto. */
function voicesNearby(hour: number) {
  const { x, y, zoom } = sim.view;
  const { selected, mode } = useGame.getState();
  const reach = 420 / 2 ** zoom;
  const close = Math.max(0, Math.min(1, (zoom + 0.6) / 1.8));
  let people = 0;
  for (const e of Object.values(sim.state.entities))
    if (e.kind === 'pessoa' && !e.inside && !e.aboard && Math.hypot(e.x - x, e.y - y) < reach)
      people++;
  const chosen = selected?.type === 'local' ? PLACE_BY_ID.get(selected.id) : undefined;
  const open = (p: { icon: string; hours: [number, number] | null }) =>
    p.icon === 'ponto-taverna' && (!p.hours || inHours(hour, p.hours));
  const tavern =
    chosen && open(chosen)
      ? 0.6
      : close > 0.7 &&
          PLACES.some((p) => open(p) && Math.hypot(p.at.x - x, p.at.y - y) < reach * 0.3)
        ? 0.3
        : 0;
  const crowd = visibleEvents(sim.state, mode).some(
    (e) =>
      GATHERINGS.includes(e.template) &&
      ((selected?.type === 'evento' && selected.id === e.id) ||
        (close > 0.5 && Math.hypot(e.x - x, e.y - y) < reach * 0.6)),
  )
    ? 0.55
    : 0;
  const asleep = hour >= 23 || hour < 6 ? 0.25 : 1;
  return {
    rua: Math.min(1, people / 30) * (0.12 + close * 0.35) * asleep * (tavern > 0.5 ? 0.3 : 1),
    taverna: tavern,
    multidao: crowd,
    close,
  };
}

/** Para ouvir um som isolado, no painel de conforto. Os contínuos tocam por dez segundos. */
let preview: { id: SoundId; until: number } | null = null;
export function previewSound(id: SoundId): void {
  usePreferences.getState().set({ sound: true });
  Howler.mute(false);
  preview = { id, until: performance.now() + 10_000 };
  if (!SOUNDS[id].loop) void play(id, 0.9);
}

export function startAudio(): () => void {
  let stopped = false;
  let bells: ReturnType<typeof setTimeout>[] = [];
  const strike = (times: number) => {
    bells.forEach(clearTimeout);
    bells = Array.from({ length: times }, (_, i) =>
      setTimeout(
        () => void play(times === 13 && i === 12 ? 'sinoGrave' : 'sino', LEVEL.sino),
        i * 2300,
      ),
    );
  };
  const last = new Map<Signal, number>();
  const onSignal = (signal: Signal) => {
    if (!usePreferences.getState().sound) return;
    const now = performance.now();
    const { speed } = useGame.getState();
    if (signal === 'badalada-13') return strike(13);
    // Em velocidade alta os avisos se atropelariam: cada um tem seu intervalo mínimo.
    if (now - (last.get(signal) ?? -1e9) < (signal === 'trem' ? 25_000 : 7000)) return;
    last.set(signal, now);
    if (signal === 'sino') return strike(speed === 1 ? hourOf(sim.state.clock) % 12 || 12 : 1);
    void play(signal, LEVEL[signal]);
  };
  sim.onSignal.add(onSignal);

  let nextCarriage = performance.now() + 8000;
  let nextSteps = performance.now() + 5000;
  const update = async () => {
    const { sound: on, volume } = usePreferences.getState();
    Howler.volume(volume);
    Howler.mute(!on);
    if (!on) return bells.forEach(clearTimeout);
    if (preview && performance.now() > preview.until) preview = null;
    const { rain, wind, fog } = sim.state.weather;
    const quiet = useGame.getState().running ? 1 : 0.35;
    const hour = hourOf(sim.state.clock);
    const awake = hour >= 6 && hour < 23;
    const near = voicesNearby(hour);
    const goal = {
      rua: near.rua * quiet,
      taverna: near.taverna * quiet,
      multidao: near.multidao * quiet,
      chuva: rain * 0.55 * quiet,
      vento: (0.06 + wind * 0.4 + fog * 0.06) * quiet,
      cidade: (awake ? 0.4 : 0.2) * quiet,
    };
    if (performance.now() > nextCarriage && useGame.getState().running) {
      nextCarriage = performance.now() + (awake ? 14_000 : 45_000) + Math.random() * 25_000;
      void play('carruagem', LEVEL.carruagem);
    }
    if (performance.now() > nextSteps && useGame.getState().running) {
      nextSteps = performance.now() + 9000 + Math.random() * 16_000;
      if (near.close > 0.4) void play('passos', LEVEL.passos);
    }
    for (const id of BEDS) {
      const target = preview ? (preview.id === id ? 0.8 : 0) : goal[id];
      if (target < 0.01 && !kit.has(id)) continue;
      const howl = await get(id);
      if (stopped) return;
      if (!howl.playing()) howl.play();
      const current = howl.volume();
      if (Math.abs(current - target) > 0.01) howl.fade(current, target, 700);
    }
  };
  // Uma volta por vez: a primeira espera os sons serem desenhados.
  let busy = false;
  const tick = () => {
    if (busy) return;
    busy = true;
    void update().finally(() => (busy = false));
  };
  const timer = setInterval(tick, 800);
  const unsubscribe = usePreferences.subscribe(tick);
  return () => {
    stopped = true;
    clearInterval(timer);
    bells.forEach(clearTimeout);
    unsubscribe();
    sim.onSignal.delete(onSignal);
    for (const howl of kit.values()) void howl.then((h) => h.unload());
    kit.clear();
  };
}
