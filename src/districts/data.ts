import type { DistrictId, MapPoint, RoleId } from '../types/world';

export interface District {
  id: DistrictId;
  name: string;
  sector: string;
  color: string;
  label: MapPoint;
  profile: string;
  text: string[];
  people: string;
  creatures: string;
  happenings: string;
  dangerText: string;
  /** Perigo de 0 a 4 de dia e de noite. */
  danger: [day: number, night: number];
  population: number;
  chimneys: boolean;
}

/** Textos do criador. Não alterar sem autorização. */
export const DISTRICTS: Record<DistrictId, District> = {
  altacoroa: {
    id: 'altacoroa',
    name: 'Altacoroa',
    sector: 'Centro',
    color: '#e8dcc0',
    label: { x: 645, y: 455 },
    profile: 'Aristocracia, riqueza, poder político e influência religiosa.',
    text: [
      'O coração da sociedade londrina. Suas ruas são percorridas por nobres, diplomatas, religiosos e carruagens luxuosas. Grandes construções escondem sociedades secretas e famílias que preservam pactos sobrenaturais há gerações.',
      'Durante o dia, é um dos lugares mais protegidos da cidade. Durante a madrugada, figuras encapuzadas circulam entre mansões e passagens subterrâneas.',
    ],
    people: 'Nobres, políticos, guardas reais, sacerdotes e diplomatas.',
    creatures: 'Vampiros aristocratas, espectros e seres disfarçados de humanos.',
    happenings:
      'Bailes de máscaras, conspirações políticas, desaparecimento de nobres, reuniões secretas e procissões religiosas.',
    dangerText: 'Baixo durante o dia; alto em determinadas noites.',
    danger: [0, 2],
    population: 820,
    chimneys: false,
  },
  'white-hollow': {
    id: 'white-hollow',
    name: 'White Hollow',
    sector: 'West End',
    color: '#6d8fd0',
    label: { x: 325, y: 604 },
    profile: 'Mistério, investigação, comércio e conhecimento oculto.',
    text: [
      'Um bairro conhecido por suas livrarias antigas, residências elegantes, escritórios de investigadores e lojas de objetos incomuns. Muitos moradores demonstram interesse pelo ocultismo, embora poucos admitam publicamente.',
      'A neblina parece permanecer por mais tempo nessas ruas. Algumas casas possuem portas que ninguém se lembra de ter construído.',
    ],
    people: 'Investigadores, médicos, comerciantes, ocultistas e estudiosos.',
    creatures: 'Espectros, metamorfos, sombras conscientes e familiares mágicos.',
    happenings:
      'Investigações sobrenaturais, leilões de artefatos, desaparecimentos, perseguições e fenômenos inexplicáveis.',
    dangerText: 'Moderado.',
    danger: [1, 1],
    population: 640,
    chimneys: false,
  },
  blackmoor: {
    id: 'blackmoor',
    name: 'Blackmoor',
    sector: 'Setor Norte',
    color: '#6d9a63',
    label: { x: 580, y: 215 },
    profile: 'Indústria, trabalho pesado e experimentação científica.',
    text: [
      'Uma região dominada por fábricas, chaminés, oficinas mecânicas e residências operárias. O céu permanece coberto pela fumaça das máquinas.',
      'Experimentos envolvendo eletricidade, anatomia e materiais desconhecidos são realizados longe dos olhos das autoridades. Alguns trabalhadores afirmam ouvir máquinas funcionando mesmo quando ninguém está presente.',
    ],
    people: 'Operários, engenheiros, inventores, cientistas e vigilantes industriais.',
    creatures: 'Autômatos, criaturas modificadas, homúnculos e seres mecânicos.',
    happenings:
      'Greves, acidentes industriais, incêndios, fuga de experimentos e transporte de materiais misteriosos.',
    dangerText: 'Alto.',
    danger: [2, 2],
    population: 980,
    chimneys: true,
  },
  ravenshade: {
    id: 'ravenshade',
    name: 'Ravenshade',
    sector: 'Setor Leste',
    color: '#e09a3a',
    label: { x: 840, y: 238 },
    profile: 'Pobreza, criminalidade, ocultismo e sobrevivência.',
    text: [
      'Um labirinto de ruas estreitas, construções abandonadas e tavernas decadentes. É um território disputado por gangues, contrabandistas e grupos religiosos clandestinos.',
      'Corvos observam os habitantes do alto dos telhados. Existem relatos de pessoas que entraram em becos e desapareceram sem deixar rastros.',
    ],
    people: 'Criminosos, vendedores ambulantes, mendigos, mercenários e cultistas.',
    creatures: 'Lobisomens, devoradores de cadáveres, demônios menores e criaturas das sombras.',
    happenings:
      'Guerras entre gangues, rituais proibidos, perseguições, roubos e ataques sobrenaturais.',
    dangerText: 'Muito alto.',
    danger: [3, 3],
    population: 760,
    chimneys: false,
  },
  asterhall: {
    id: 'asterhall',
    name: 'Asterhall',
    sector: 'Setor Oeste',
    color: '#9a7ab0',
    label: { x: 335, y: 402 },
    profile: 'Arte, cultura, entretenimento e ilusões.',
    text: [
      'O bairro dos teatros, artistas, músicos, poetas e intelectuais. Durante a noite, suas ruas são iluminadas por lampiões e repletas de apresentações.',
      'Algumas peças teatrais parecem provocar acontecimentos reais. Certos artistas desaparecem após interpretar personagens específicos.',
    ],
    people: 'Atores, músicos, escritores, ilusionistas e aristocratas.',
    creatures: 'Súcubos, fadas sombrias, espíritos artísticos e criaturas ilusórias.',
    happenings:
      'Espetáculos, bailes, apresentações amaldiçoadas, desaparecimento de artistas e festivais noturnos.',
    dangerText: 'Moderado.',
    danger: [1, 1],
    population: 590,
    chimneys: false,
  },
  'saint-harrow': {
    id: 'saint-harrow',
    name: 'Saint Harrow',
    sector: 'Docas',
    color: '#c4584a',
    label: { x: 1095, y: 380 },
    profile: 'Comércio marítimo, contrabando e horrores aquáticos.',
    text: [
      'O principal território portuário de Londres. Navios de diferentes partes do mundo chegam diariamente trazendo mercadorias, passageiros e objetos desconhecidos.',
      'Marinheiros relatam avistar criaturas enormes sob as águas do Tâmisa. Algumas embarcações chegam ao porto completamente vazias.',
    ],
    people: 'Marinheiros, estivadores, comerciantes, contrabandistas e capitães.',
    creatures: 'Seres anfíbios, afogados reanimados, sereias monstruosas e parasitas marinhos.',
    happenings:
      'Chegada de navios, contrabando, tempestades, desaparecimentos de tripulações e ataques vindos do rio.',
    dangerText: 'Muito alto durante a noite.',
    danger: [1, 3],
    population: 870,
    chimneys: true,
  },
  'altacoroa-sul': {
    id: 'altacoroa-sul',
    name: 'Altacoroa',
    sector: 'Setor Sul',
    color: '#dcb84a',
    label: { x: 662, y: 738 },
    profile: 'Residências, religião, medicina e assistência social.',
    text: [
      'A segunda região identificada como Altacoroa no mapa. Possui hospitais, igrejas, residências tradicionais e instituições de assistência aos mais pobres.',
      'Por trás de suas construções respeitáveis existem clínicas clandestinas, pesquisadores da morte e religiosos que investigam possessões.',
    ],
    people: 'Médicos, enfermeiros, famílias, sacerdotes e estudantes.',
    creatures: 'Espíritos de pacientes, mortos reanimados e entidades parasitas.',
    happenings:
      'Epidemias misteriosas, procissões, desaparecimento de pacientes e experimentos médicos.',
    dangerText: 'Moderado a alto.',
    danger: [1, 2],
    population: 910,
    chimneys: false,
  },
  ashenveil: {
    id: 'ashenveil',
    name: 'Ashenveil',
    sector: 'Setor Sudeste',
    color: '#5a9080',
    label: { x: 987, y: 788 },
    profile: 'Ruínas, indústrias abandonadas e isolamento.',
    text: [
      'Uma região parcialmente esquecida pelas autoridades. Antigas fábricas e construções deterioradas abrigam comunidades isoladas, criaturas perseguidas e pesquisadores clandestinos.',
      'Existem ruas onde os lampiões nunca permanecem acesos por muito tempo.',
    ],
    people: 'Exilados, trabalhadores, andarilhos, cientistas clandestinos e refugiados.',
    creatures: 'Mutantes, espectros industriais, autômatos abandonados e criaturas subterrâneas.',
    happenings:
      'Explorações de ruínas, fuga de criaturas, fenômenos paranormais e surgimento de passagens desconhecidas.',
    dangerText: 'Extremo em áreas abandonadas.',
    danger: [3, 4],
    population: 310,
    chimneys: true,
  },
};

export const DANGER_LABELS = ['Baixo', 'Moderado', 'Alto', 'Muito alto', 'Extremo'] as const;

/** Onde cada papel mora, na ordem de preferência. */
export const ROLE_HOMES: Record<RoleId, DistrictId[]> = {
  guarda: ['altacoroa'],
  policial: [
    'altacoroa',
    'ravenshade',
    'saint-harrow',
    'altacoroa-sul',
    'blackmoor',
    'white-hollow',
    'asterhall',
  ],
  investigador: ['white-hollow', 'white-hollow', 'altacoroa'],
  operario: ['blackmoor', 'blackmoor', 'blackmoor', 'ashenveil', 'ravenshade'],
  aristocrata: ['altacoroa', 'altacoroa', 'asterhall'],
  medico: ['altacoroa-sul', 'altacoroa-sul', 'white-hollow'],
  marinheiro: ['saint-harrow'],
  cultista: ['ravenshade', 'ravenshade', 'altacoroa', 'ashenveil'],
  criminoso: ['ravenshade', 'ravenshade', 'saint-harrow', 'ashenveil'],
  agente: ['white-hollow'],
  comerciante: ['white-hollow', 'saint-harrow', 'altacoroa', 'ravenshade', 'asterhall'],
  cacador: ['white-hollow', 'ravenshade'],
  civil: [
    'altacoroa',
    'altacoroa-sul',
    'altacoroa-sul',
    'asterhall',
    'white-hollow',
    'blackmoor',
    'ravenshade',
    'saint-harrow',
    'ashenveil',
  ],
};
