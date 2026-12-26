import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Look } from '../simulation/visibility';

/** Grupos da população. Começam ocultos, e cada um é ligado quando interessa. */
export const GROUPS = {
  policia: { name: 'Polícia e Guarda Real', looks: ['policial', 'guarda', 'investigador'] },
  agentes: { name: 'Agentes e caçadores', looks: ['agente', 'cacador'] },
  criminosos: { name: 'Criminosos e cultistas', looks: ['criminoso', 'cultista'] },
  nobres: { name: 'Aristocratas', looks: ['aristocrata'] },
  oficios: {
    name: 'Médicos e trabalhadores',
    looks: ['medico', 'comerciante', 'operario', 'marinheiro'],
  },
  civis: { name: 'Civis', looks: ['civil'] },
  criaturas: {
    name: 'Criaturas',
    looks: [
      'silhueta',
      'vampiro',
      'lobisomem',
      'espectro',
      'metamorfo',
      'automato',
      'devorador',
      'aquatica',
      'demonio',
      'fada',
      'corvo',
      'sombra',
      'homunculo',
    ],
  },
} as const satisfies Record<string, { name: string; looks: Look[] }>;
export type GroupId = keyof typeof GROUPS;
export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
const GROUP_BY_LOOK = new Map<Look, GroupId>(
  GROUP_IDS.flatMap((id) => GROUPS[id].looks.map((look) => [look, id] as const)),
);
/** O grupo segue a aparência: um disfarce conta como aquilo que finge ser. */
export const groupOf = (look: Look) => GROUP_BY_LOOK.get(look) ?? null;
const everyGroup = (on: boolean) =>
  Object.fromEntries(GROUP_IDS.map((id) => [id, on])) as Record<GroupId, boolean>;

export const FILTERS = {
  transportes: 'Trens, barcos e carruagens',
  acontecimentos: 'Acontecimentos',
  locais: 'Locais importantes',
  comercios: 'Lojas, tavernas e outros pontos',
  estacoes: 'Estações',
  trilhos: 'Linhas de trem',
  principais: 'Principais ruas',
  secundarias: 'Ruas secundárias',
  limites: 'Limites dos bairros',
  rotas: 'Rota de quem está selecionado',
  atmosfera: 'Noite, neblina e chuva',
  avisos: 'Aviso de notícias novas',
  falas: 'Balões de fala das testemunhas',
} as const;
export type FilterId = keyof typeof FILTERS;

export type Side = 'esquerda' | 'direita';
/** Tamanhos da janela: 0 deixa só o título; 2 é o de costume. */
export const SHEET_SIZES = ['recolhida', 'pequena', 'normal', 'grande', 'enorme'] as const;
interface SheetLook {
  size: number;
  opacity: number;
}

interface Preferences {
  sheets: Record<Side, SheetLook>;
  setSheet: (side: Side, patch: Partial<SheetLook>) => void;
  filters: Record<FilterId, boolean>;
  groups: Record<GroupId, boolean>;
  /** Mostra quem atende um caso, mesmo com o grupo oculto. */
  involved: boolean;
  reducedEffects: boolean;
  sound: boolean;
  volume: number;
  toggleFilter: (id: FilterId) => void;
  toggleGroup: (id: GroupId) => void;
  setGroups: (on: boolean) => void;
  set: (
    patch: Partial<Pick<Preferences, 'involved' | 'reducedEffects' | 'sound' | 'volume'>>,
  ) => void;
}

/** Preferências simples, em LocalStorage. O estado do mundo não entra aqui. */
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      filters: {
        transportes: true,
        acontecimentos: true,
        locais: true,
        comercios: true,
        estacoes: true,
        trilhos: false,
        limites: false,
        principais: false,
        secundarias: false,
        rotas: true,
        atmosfera: true,
        avisos: true,
        falas: true,
      },
      sheets: { esquerda: { size: 2, opacity: 1 }, direita: { size: 2, opacity: 1 } },
      setSheet: (side, patch) =>
        set((p) => ({ sheets: { ...p.sheets, [side]: { ...p.sheets[side], ...patch } } })),
      groups: everyGroup(false),
      involved: true,
      reducedEffects: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      sound: false,
      volume: 0.5,
      toggleFilter: (id) => set((p) => ({ filters: { ...p.filters, [id]: !p.filters[id] } })),
      toggleGroup: (id) => set((p) => ({ groups: { ...p.groups, [id]: !p.groups[id] } })),
      setGroups: (on) => set({ groups: everyGroup(on) }),
      set,
    }),
    {
      name: 'londres-1859:preferencias',
      // Filtro novo não pode nascer desligado para quem já tinha preferências salvas.
      merge: (saved, now) => {
        const old = (saved ?? {}) as Partial<Preferences>;
        return {
          ...now,
          ...old,
          filters: { ...now.filters, ...old.filters },
          groups: { ...now.groups, ...old.groups },
        };
      },
    },
  ),
);
