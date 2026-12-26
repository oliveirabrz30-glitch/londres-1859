/**
 * O que uma testemunha conta na rua, por modelo de acontecimento. {bairro} é preenchido na hora.
 * Ninguém aqui sabe a verdade: as falas nunca citam o segredo do Mestre.
 */
export const TESTIMONY: Record<string, string[]> = {
  'pessoa-desaparecida': [
    'Eu a vi ontem mesmo! Hoje, só o lampião aceso na porta.',
    'Saiu e não voltou. Ouvi passos, mas não havia ninguém.',
  ],
  'criatura-avistada': [
    'Eu vi! Aquilo não era gente, eu juro!',
    'Os olhos brilhavam no escuro. Não volto lá nem pago.',
  ],
  experimento: [
    'O chão tremeu e saiu uma luz verde pela janela!',
    'Estão mexendo com o que não devem ali dentro.',
  ],
  'navio-fantasma': ['Um navio sem ninguém a bordo! E as velas estavam cheias, sem vento!'],
  'ritual-proibido': [
    'Cantavam numa língua que não conheço. Apaguei minha vela e corri.',
    'Vi gente encapuzada em círculo. Não me pergunte mais nada.',
  ],
  possessao: ['Ele falava com três vozes ao mesmo tempo! Chamem um padre!'],
  'trem-misterioso': ['Esse trem não está na tabela. E não vi maquinista nenhum.'],
  'fuga-prisioneiro': ['Pulou o muro na minha frente! Ainda arrastava a corrente!'],
  assassinato: [
    'Há um corpo ali… Meu Deus, os olhos ainda estavam abertos.',
    'Ouvi um grito e depois nada. Nada mesmo.',
  ],
  badalada: ['Treze! Eu contei! O relógio bateu treze vezes!'],
  'neblina-sobrenatural': ['Essa neblina sussurra. Ela disse o meu nome.'],
  emergindo: ['Algo enorme mexeu na água! Os barcos quase viraram!'],
  'patrulha-ogrm': ['Homens de casaco preto, de novo. Se eles vieram, coisa boa não é.'],
  'chuva-intensa': ['A água já entra pelas portas! Vou subir para o sótão.'],
  'guerra-gangues': [
    'Estão se matando na rua! Fechem as portas!',
    'Vi facas, correntes e até uma pistola. Eram uns vinte!',
  ],
  surto: ['Minha vizinha amanheceu com febre. Já são cinco casas.'],
  greve: ['As máquinas pararam. Ninguém entra até nos ouvirem!'],
  incendio: ['Fogo! Tragam baldes! Ainda tem gente lá dentro!', 'As chamas já chegam ao telhado!'],
  contrabando: ['Descarregaram caixas sem lanterna nenhuma. Uma delas se mexeu.'],
  protesto: ['Pão e trabalho! É só isso que pedimos!'],
  'aparicao-ruinas': ['Tinha alguém na janela. Mas aquele andar nem existe mais!'],
  perseguicao: ['Passaram correndo por aqui! Quase me derrubaram!'],
  'crime-comum': ['Pega ladrão! Foi por aquele beco!', 'Levaram a bolsa dela num piscar de olhos.'],
  'batedor-carteira': ['Meu relógio! Estava no bolso agora mesmo!'],
  vandalismo: ['Quebraram tudo e riscaram um sinal estranho na parede.'],
  'briga-rua': [
    'Puxaram as facas! Alguém chame um guarda!',
    'Começou por dívida de jogo, sempre começa.',
  ],
  arrombamento: [
    'A porta estava aberta e a casa, revirada.',
    'Vi dois homens saindo pelo telhado com um saco.',
  ],
  extorsao: ['Cobram toda semana. Quem não paga perde a vitrine… ou os dedos.'],
  'assalto-armado': [
    'Dois tiros! Eles cercaram a carruagem!',
    'Estavam armados até os dentes. Fiquei deitado no chão.',
  ],
  sequestro: ['Arrastaram alguém para uma carruagem sem placa! Eu vi tudo!'],
  envenenamento: ['Beberam e caíram, um atrás do outro. Não toquem naquela garrafa!'],
  atentado: ['É uma bomba! Eu ouvi o tique-taque! Saiam daqui!'],
  massacre: ['Todos… todos mortos. Até a rua está vermelha.'],
};

const OVER = ['Acabou.', 'Já podemos respirar.', 'Eu estava aqui e vi o fim.'];
const WORSE = ['Eu avisei!', 'Ninguém fez nada!', 'E agora?'];

/** O relato, sempre o mesmo para o mesmo acontecimento. */
export function testimony(
  ev: {
    id: string;
    template: string;
    title: string;
    text: string;
    status: string;
    outcome: string;
  },
  where: string,
): string {
  const n = Number(ev.id.replace(/\D/g, '')) || 0;
  const pick = (list: string[]) => list[n % list.length] as string;
  if (ev.status !== 'ativo')
    return `${pick(ev.status === 'resolvido' ? OVER : WORSE)} ${ev.outcome}`;
  const lines = TESTIMONY[ev.template];
  // Acontecimento escrito pelo Mestre: a testemunha repete as palavras dele.
  if (!lines) return ev.text.length > 150 ? `${ev.text.slice(0, 147).trimEnd()}…` : ev.text;
  return pick(lines).replaceAll('{bairro}', where);
}
