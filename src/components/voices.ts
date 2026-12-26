import { whereIs } from '../engines/narrative';
import { testimony } from '../events/testimony';
import type { CityRenderer } from '../render/renderer';
import { sim, useGame } from '../stores/game';
import { usePreferences } from '../stores/preferences';
import type { Entity, WorldEvent } from '../types/world';

/** Até onde alguém ainda viu ou ouviu, em pixels do mapa. */
const EARSHOT = 160;
const STAY = 9000;
/** Fora da tela o balão espera um pouco, para dar tempo de ir até lá. */
const LIMIT = 40_000;
const PATIENCE = 15_000;
const AT_ONCE = 3;
const WIDTH = 230;

interface Voice {
  event: WorldEvent;
  who: string;
  box: HTMLButtonElement;
  born: number;
  /** Tempo em que esteve de fato à vista. */
  seen: number;
}

/** Quem conta: a pessoa mais próxima na rua, desde que não seja suspeita. */
function witness(ev: WorldEvent, busy: Set<string>): Entity | null {
  let best: Entity | null = null;
  let nearest = EARSHOT;
  for (const e of Object.values(sim.state.entities)) {
    if (e.kind !== 'pessoa' || e.inside || e.aboard || busy.has(e.id)) continue;
    if (e.type === 'criminoso' || e.type === 'cultista' || e.id === ev.subjectId) continue;
    const d = Math.hypot(e.x - ev.x, e.y - ev.y);
    if (d < nearest) [best, nearest] = [e, d];
  }
  return best;
}

/** Balões de fala sobre os personagens quando algo importante começa ou termina. */
export function mountVoices(renderer: CityRenderer, host: HTMLElement): () => void {
  const layer = document.createElement('div');
  layer.className = 'falas';
  host.append(layer);
  const voices: Voice[] = [];
  let queue: { event: WorldEvent; since: number }[] = [];
  let state = sim.state;
  let status = new Map<string, string>();
  const remember = () => {
    status = new Map(Object.values(state.events).map((e) => [e.id, e.status]));
  };
  remember();

  const drop = (v: Voice) => {
    v.box.remove();
    sim.speaking.delete(v.who);
    voices.splice(voices.indexOf(v), 1);
  };
  const reset = () => {
    [...voices].forEach(drop);
    queue = [];
  };

  const speak = (event: WorldEvent, who: Entity, now: number) => {
    const box = document.createElement('button');
    box.type = 'button';
    box.className = `fala fala-${event.gravity}`;
    box.style.width = `${WIDTH}px`;
    box.hidden = true;
    box.textContent = testimony(event, whereIs(event));
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      useGame.getState().select({ type: 'evento', id: event.id });
    });
    layer.append(box);
    sim.speaking.add(who.id);
    voices.push({ event, who: who.id, box, born: now, seen: 0 });
  };

  /** Novidades desde a última olhada: o que começou e o que teve desfecho. */
  const listen = () => {
    const now = performance.now();
    const { mode } = useGame.getState();
    const allowed = (e: WorldEvent) => mode === 'mestre' || e.public;
    for (const e of Object.values(state.events)) {
      const before = status.get(e.id);
      if (before === e.status) continue;
      status.set(e.id, e.status);
      // Coisa pequena não vira conversa, e o que terminou em paz também não.
      if (e.gravity < 1 || e.status === 'expirado') continue;
      queue = queue.filter((q) => q.event.id !== e.id);
      queue.push({ event: e, since: now });
    }
    if (status.size > 600) remember();
    if (!usePreferences.getState().filters.falas) return reset();
    for (const v of [...voices]) if (!allowed(v.event)) drop(v);
    queue = queue
      .filter((q) => now - q.since < PATIENCE && allowed(q.event))
      .sort((a, b) => b.event.gravity - a.event.gravity || b.since - a.since);
    for (const q of [...queue]) {
      // Quem acabou de começar ainda não foi desenhado, mas já ocupa a vez.
      const showing = voices.filter((v) => !v.box.hidden || now - v.born < 600).length;
      if (showing >= AT_ONCE || voices.length >= 8) break;
      // O desfecho substitui o relato anterior do mesmo caso.
      const old = voices.find((v) => v.event.id === q.event.id);
      if (old) drop(old);
      const who = witness(q.event, sim.speaking);
      if (!who) continue;
      const near = voices.some((v) => {
        const other = state.entities[v.who];
        const scale = renderer.scale();
        return (
          other &&
          Math.abs(other.x - who.x) * scale < WIDTH &&
          Math.abs(other.y - who.y) * scale < 110
        );
      });
      if (near) continue;
      queue.splice(queue.indexOf(q), 1);
      speak(q.event, who, now);
    }
  };

  // Outra campanha ou ordem desfeita: troca na hora, para não perder o que vier logo depois.
  const adopt = () => {
    if (sim.state === state) return;
    state = sim.state;
    reset();
    remember();
  };
  const stopAdopting = useGame.subscribe(adopt);
  let frame = 0;
  let last = performance.now();
  const follow = (now: number) => {
    const elapsed = now - last;
    last = now;
    for (const v of [...voices]) {
      const p = renderer.screenPosition(v.who);
      // O personagem leva um instante para ser desenhado; depois disso, sumir encerra a fala.
      if (!p && now - v.born > 600) {
        drop(v);
        continue;
      }
      const inside =
        p && p.x > 0 && p.y > 40 && p.x < host.clientWidth && p.y < host.clientHeight - 40;
      v.box.hidden = !inside;
      if (inside) {
        v.seen += elapsed;
        const x = Math.max(8, Math.min(host.clientWidth - WIDTH - 8, p.x - WIDTH / 2));
        v.box.style.transform = `translate(${x}px, ${p.y - p.height * 0.4 - 12}px) translateY(-100%)`;
        v.box.style.setProperty('--bico', `${Math.max(14, Math.min(WIDTH - 14, p.x - x))}px`);
      }
      if (v.seen > STAY || now - v.born > LIMIT) drop(v);
    }
    frame = requestAnimationFrame(follow);
  };
  frame = requestAnimationFrame(follow);
  const timer = setInterval(listen, 400);
  return () => {
    stopAdopting();
    clearInterval(timer);
    cancelAnimationFrame(frame);
    reset();
    layer.remove();
  };
}
