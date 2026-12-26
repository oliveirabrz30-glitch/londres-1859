import type { DistrictId, FactionId } from '../types/world';

export interface Faction {
  name: string;
  motto: string;
  text: string;
  secret: boolean;
  resources: number;
  influence: Partial<Record<DistrictId, number>>;
  relations: Partial<Record<FactionId, number>>;
  operations: string[];
  /** Acontecimentos que pode provocar. */
  provokes: string[];
}

/** A O.G.R.M. é do criador. As demais reúnem os grupos citados nos textos, com nomes descritivos. */
export const FACTIONS: Record<FactionId, Faction> = {
  ogrm: {
    name: 'O.G.R.M.',
    motto: 'Organização Geral de Regulamentação do Místico',
    text: 'Investiga, cataloga e contém fenômenos sobrenaturais.',
    secret: false,
    resources: 60,
    influence: {
      'white-hollow': 0.45,
      altacoroa: 0.15,
      blackmoor: 0.12,
      ravenshade: 0.08,
      'altacoroa-sul': 0.1,
      'saint-harrow': 0.08,
      asterhall: 0.08,
      ashenveil: 0.05,
    },
    relations: { cultos: -80, policia: 25, coroa: 20, gangues: -20, contrabandistas: -35 },
    operations: ['Catalogando relíquias', 'Reforçando a contenção', 'Infiltrando um informante'],
    provokes: ['patrulha-ogrm'],
  },
  coroa: {
    name: 'A Coroa',
    motto: 'Corte, nobreza e Guarda Real',
    text: 'Protege a realeza e os segredos das grandes famílias.',
    secret: false,
    resources: 85,
    influence: { altacoroa: 0.55, asterhall: 0.25, 'altacoroa-sul': 0.25, 'white-hollow': 0.1 },
    relations: { policia: 45, ogrm: 10, gangues: -50, cultos: -40, contrabandistas: -20 },
    operations: ['Recebendo diplomatas', 'Queimando correspondências', 'Comprando silêncio'],
    provokes: ['baile'],
  },
  policia: {
    name: 'Polícia',
    motto: 'Lei e ordem nas ruas',
    text: 'Atende ocorrências em todos os bairros, com poucos homens e muitos mistérios.',
    secret: false,
    resources: 50,
    influence: {
      altacoroa: 0.2,
      'altacoroa-sul': 0.3,
      asterhall: 0.25,
      'white-hollow': 0.2,
      blackmoor: 0.25,
      'saint-harrow': 0.2,
      ravenshade: 0.1,
      ashenveil: 0.02,
    },
    relations: { coroa: 40, ogrm: 5, gangues: -75, cultos: -45, contrabandistas: -60 },
    operations: ['Dobrando as rondas', 'Interrogando suspeitos', 'Fechando tavernas'],
    provokes: [],
  },
  gangues: {
    name: 'Gangues de Ravenshade',
    motto: 'Quem paga, passa',
    text: 'Bandos rivais que controlam ruas, tavernas e pequenos roubos.',
    secret: false,
    resources: 35,
    influence: { ravenshade: 0.42, 'saint-harrow': 0.15, ashenveil: 0.2, blackmoor: 0.12 },
    relations: { policia: -75, coroa: -40, contrabandistas: 30, cultos: -10, ogrm: -15 },
    operations: ['Cobrando proteção', 'Recrutando órfãos', 'Marcando território'],
    provokes: ['guerra-gangues'],
  },
  cultos: {
    name: 'Cultos clandestinos',
    motto: 'O que dorme há de acordar',
    text: 'Grupos religiosos ocultos que buscam despertar antigas entidades.',
    secret: true,
    resources: 30,
    influence: { ravenshade: 0.25, ashenveil: 0.3, altacoroa: 0.05 },
    relations: { ogrm: -90, policia: -40, coroa: -30, gangues: 5, contrabandistas: 25 },
    operations: ['Preparando um rito', 'Convertendo desesperados', 'Procurando uma relíquia'],
    provokes: ['ritual-proibido'],
  },
  contrabandistas: {
    name: 'Contrabandistas das Docas',
    motto: 'Nada consta no manifesto',
    text: 'Trazem pelo Tâmisa mercadorias, relíquias e criaturas.',
    secret: true,
    resources: 45,
    influence: { 'saint-harrow': 0.4, 'white-hollow': 0.08, ravenshade: 0.08 },
    relations: { policia: -55, ogrm: -30, gangues: 30, cultos: 20, coroa: -10 },
    operations: ['Subornando fiscais', 'Escondendo uma carga', 'Negociando com um capitão'],
    provokes: ['contrabando'],
  },
};
export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];
