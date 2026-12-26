import { create } from 'zustand';
import { AUTOSAVE_ID, db } from '../database/db';
import { SAVE_SCHEMA_VERSION, parseSave, type SaveEnvelope } from '../database/schema';
import type { Signal } from '../engines/contracts';
import { PLAYER_COMMANDS, execute, type Command } from '../engines/gameMaster';
import { createWorld, tickWorld } from '../engines/world';
import type { DistrictId, MapPoint, ViewMode, WorldState } from '../types/world';

export type Selection = { type: 'bairro' | 'local' | 'entidade' | 'evento'; id: string };
export type Panel = 'indice' | 'filtros' | 'cronicas' | 'casos' | 'faccoes' | 'arquivo' | 'mestre';
export const SPEEDS = [1, 5, 20, 60] as const;

/**
 * O mundo fica fora do React: muda a cada tick, e a tela o relê quatro vezes por segundo.
 * O renderizador interpola entre a posição anterior e a atual.
 */
export const sim = {
  state: createWorld(1859),
  previous: new Map<string, MapPoint>(),
  alpha: 0,
  /** Centro e zoom do mapa: o som depende de onde se olha. */
  /** Quem está com um balão de fala: aparece no mapa mesmo com o grupo oculto. */
  speaking: new Set<string>(),
  view: { x: 768, y: 512, zoom: 0 },
  onSignal: new Set<(signal: Signal) => void>(),
};

const undoStack: string[] = [];

interface GameStore {
  rev: number;
  ready: boolean;
  running: boolean;
  speed: number;
  mode: ViewMode;
  campaign: string;
  selected: Selection | null;
  hover: (Selection & { px: number; py: number }) | null;
  panel: Panel | null;
  /** Recorte do índice e das crônicas por bairro. */
  scope: DistrictId | null;
  follow: string | null;
  placing: { label: string; run: (p: MapPoint) => void } | null;
  focus: (MapPoint & { key: number }) | null;
  /** Há notícia que ainda não foi vista nas Crônicas. */
  news: boolean;
  toasts: { id: number; text: string; bad: boolean }[];
  undoCount: number;
  set: (patch: Partial<GameStore>) => void;
  select: (s: Selection | null, focus?: MapPoint) => void;
  toast: (text: string, bad?: boolean) => void;
  command: (c: Command) => boolean;
  undo: () => void;
  start: (seed: number, name: string) => void;
  save: (id: string, name: string) => Promise<boolean>;
  load: (id: string) => Promise<void>;
  exportJson: () => string;
  importJson: (text: string) => Promise<void>;
  boot: () => Promise<void>;
}

let toastId = 0;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const useGame = create<GameStore>((set, get) => {
  const enter = (state: WorldState, name: string) => {
    sim.state = state;
    sim.previous.clear();
    undoStack.length = 0;
    set((g) => ({
      rev: g.rev + 1,
      campaign: name,
      selected: null,
      hover: null,
      follow: null,
      placing: null,
      undoCount: 0,
    }));
  };
  const envelope = (campaignId: string, name: string): SaveEnvelope => ({
    schemaVersion: SAVE_SCHEMA_VERSION,
    campaignId,
    name,
    savedAt: new Date().toISOString(),
    world: sim.state,
  });

  return {
    rev: 0,
    ready: false,
    running: true,
    speed: 1,
    mode: 'mestre',
    campaign: 'Nova campanha',
    selected: null,
    hover: null,
    panel: null,
    scope: null,
    follow: null,
    placing: null,
    focus: null,
    news: false,
    toasts: [],
    undoCount: 0,
    set,
    select: (selected, focus) =>
      set({ selected, hover: null, ...(focus ? { focus: { ...focus, key: Date.now() } } : {}) }),
    toast: (text, bad = false) => {
      const id = ++toastId;
      set((g) => ({ toasts: [...g.toasts.slice(-3), { id, text, bad }] }));
      setTimeout(() => set((g) => ({ toasts: g.toasts.filter((t) => t.id !== id) })), 5000);
    },
    command: (c) => {
      const undoable = !PLAYER_COMMANDS.includes(c.type);
      const before = undoable ? JSON.stringify(sim.state) : '';
      const result = execute(sim.state, c, get().mode === 'jogador');
      if (result.ok && undoable) {
        undoStack.push(before);
        if (undoStack.length > 10) undoStack.shift();
      }
      for (const signal of result.signals) for (const listener of sim.onSignal) listener(signal);
      get().toast(result.message, !result.ok);
      set((g) => ({ rev: g.rev + 1, undoCount: undoStack.length }));
      return result.ok;
    },
    undo: () => {
      const before = undoStack.pop();
      if (!before) return;
      sim.state = JSON.parse(before) as WorldState;
      sim.previous.clear();
      set((g) => ({ rev: g.rev + 1, undoCount: undoStack.length }));
      get().toast('A cidade voltou ao instante anterior à última ordem.');
    },
    start: (seed, name) => enter(createWorld(seed), name),
    save: async (id, name) => {
      try {
        await db.saveCampaign(envelope(id, name));
        return true;
      } catch (e) {
        get().toast(`Não foi possível salvar: ${message(e)}`, true);
        return false;
      }
    },
    load: async (id) => {
      try {
        const save = await db.loadCampaign(id);
        if (!save) throw new Error('Campanha não encontrada.');
        enter(save.world, save.name);
        get().toast(`Campanha aberta: ${save.name}`);
      } catch (e) {
        get().toast(`Não foi possível abrir: ${message(e)}`, true);
      }
    },
    exportJson: () => JSON.stringify(envelope('exportada', get().campaign)),
    importJson: async (text) => {
      try {
        const save = parseSave(JSON.parse(text));
        const id = `importada-${Date.now()}`;
        await db.saveCampaign({ ...save, campaignId: id, savedAt: new Date().toISOString() });
        enter(save.world, save.name);
        get().toast(`Campanha importada: ${save.name}`);
      } catch (e) {
        get().toast(
          e instanceof SyntaxError
            ? 'Este arquivo não é uma campanha válida.'
            : `Não foi possível importar: ${message(e)}`,
          true,
        );
      }
    },
    boot: async () => {
      try {
        const save = await db.loadCampaign(AUTOSAVE_ID);
        if (save) enter(save.world, save.name);
        else enter(createWorld(Date.now() % 2 ** 31), 'Nova campanha');
      } catch (e) {
        // Guarda o arquivo com defeito em vez de sobrescrevê-lo no próximo salvamento automático.
        const broken = await db.campaigns.get(AUTOSAVE_ID).catch(() => undefined);
        if (broken)
          await db.campaigns
            .put({ ...broken, campaignId: `defeito-${Date.now()}`, name: 'Salvamento com defeito' })
            .catch(() => undefined);
        get().toast(`O salvamento automático não pôde ser aberto: ${message(e)}`, true);
      }
      set({ ready: true });
    },
  };
});

/** Relê o mundo quando ele muda. */
export function useWorld(): WorldState {
  useGame((g) => g.rev);
  return sim.state;
}

/** Laço de tempo: 1× equivale a um minuto de jogo por segundo. */
export function startLoop(): () => void {
  let last = performance.now();
  let pending = 0;
  let shown = 0;
  let frame = 0;
  const step = (now: number) => {
    const { running, speed, ready } = useGame.getState();
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (running && ready) {
      pending += elapsed * speed;
      const deadline = performance.now() + 12;
      while (pending >= 1) {
        for (const e of Object.values(sim.state.entities)) {
          const p = sim.previous.get(e.id);
          if (p) [p.x, p.y] = [e.x, e.y];
          else sim.previous.set(e.id, { x: e.x, y: e.y });
        }
        for (const signal of tickWorld(sim.state))
          for (const listener of sim.onSignal) listener(signal);
        pending--;
        // Computador lento: o relógio atrasa, mas a tela não trava.
        if (performance.now() > deadline) pending = Math.min(pending, 1);
      }
      sim.alpha = Math.min(1, pending);
      if (now - shown > 250) {
        shown = now;
        if (sim.previous.size > 1000) sim.previous.clear();
        useGame.setState((g) => ({ rev: g.rev + 1 }));
      }
    }
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);

  const autosave = () => {
    const g = useGame.getState();
    if (g.ready) void g.save(AUTOSAVE_ID, g.campaign);
  };
  const timer = setInterval(autosave, 60_000);
  const hide = () => document.visibilityState === 'hidden' && autosave();
  document.addEventListener('visibilitychange', hide);
  return () => {
    cancelAnimationFrame(frame);
    clearInterval(timer);
    document.removeEventListener('visibilitychange', hide);
  };
}

/** Posição na tela, suavizada entre dois ticks. */
export function smoothPosition(e: MapPoint & { id: string }): MapPoint {
  const p = sim.previous.get(e.id);
  // Desembarques e desfazer mudam de lugar de uma vez.
  if (!p || Math.abs(p.x - e.x) + Math.abs(p.y - e.y) > 60) return { x: e.x, y: e.y };
  return { x: p.x + (e.x - p.x) * sim.alpha, y: p.y + (e.y - p.y) * sim.alpha };
}
