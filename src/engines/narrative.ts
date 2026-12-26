import { DISTRICTS } from '../districts/data';
import { DISTRICT_IDS, districtAt, onRiver } from '../districts/geometry';
import { PLACE_BY_ID } from '../locations/data';
import type { DistrictId, LogEntry, MapPoint, WorldState } from '../types/world';
import type { Rng } from '../utils/rng';
import type { TickContext } from './contracts';

export const districtName = (id: DistrictId) =>
  id === 'altacoroa-sul' ? 'Altacoroa (Setor Sul)' : DISTRICTS[id].name;
export const whereIs = (p: MapPoint): string => {
  const d = districtAt(p);
  return d ? districtName(d) : onRiver(p) ? 'Rio Tâmisa' : 'Arredores de Londres';
};

export const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

type LogInput = Pick<LogEntry, 'title' | 'text' | 'gravity'> &
  MapPoint & { public?: boolean; eventId?: string | null; placeId?: string | null };
export function addLog(s: WorldState, entry: LogInput): void {
  const { x, y } = entry;
  s.log.push({
    id: s.nextId++,
    clock: s.clock,
    title: entry.title,
    text: entry.text,
    gravity: entry.gravity,
    districtId: districtAt(entry),
    where: (entry.placeId && PLACE_BY_ID.get(entry.placeId)?.name) || whereIs(entry),
    x,
    y,
    public: entry.public ?? true,
    eventId: entry.eventId ?? null,
  });
  if (s.log.length > 1500) s.log.splice(0, s.log.length - 1500);
}

const OPENINGS = [
  'Dizem que',
  'Um cocheiro jura que',
  'Na taverna, garantem que',
  'Uma lavadeira contou que',
  'Corre à boca pequena que',
];
const LOCAL: Record<DistrictId, string[]> = {
  altacoroa: [
    'há uma mansão onde os espelhos são cobertos antes de cada jantar',
    'figuras encapuzadas entram por uma cripta e saem por outra',
    'uma família paga o mesmo criado há cem anos',
  ],
  'white-hollow': [
    'apareceu uma porta nova em uma casa antiga, e ela só abre por dentro',
    'um livreiro compra diários de pessoas que ainda não morreram',
    'a neblina desta semana tem cheiro de mar',
  ],
  blackmoor: [
    'as máquinas trabalham sozinhas depois do último apito',
    'pagam em dobro a quem não fizer perguntas no subsolo',
    'um operário perdeu a mão e ela ainda bate ponto',
  ],
  ravenshade: [
    'uma figura sem rosto oferece moedas antigas em troca de informações sobre certas famílias',
    'os corvos sabem quem será o próximo',
    'há um beco que é mais comprido na volta',
  ],
  asterhall: [
    'um ator continua em cena mesmo depois de enterrado',
    'o camarote cinco está reservado desde antes do teatro existir',
    'quem decora a última fala não dorme mais',
  ],
  'saint-harrow': [
    'um navio chegou com a mesa posta e ninguém a bordo',
    'as redes voltam cheias de cabelos',
    'o rio canta quando a lua cresce',
  ],
  'altacoroa-sul': [
    'um paciente levantou do necrotério e pediu o jantar',
    'os sinos de uma capela fechada tocam às três',
    'há um médico que só atende depois da morte',
  ],
  ashenveil: [
    'os lampiões se apagam quando alguém diz o próprio nome',
    'a fábrica fechada comprou carvão este mês',
    'crianças ouvem engrenagens debaixo da cama',
  ],
};

/** O boato distorce: quem conta aumenta o número ou troca o lugar. */
export function addRumor(
  s: WorldState,
  rng: Rng,
  districtId: DistrictId,
  fact?: { text: string; truth: string },
): void {
  let text = fact?.text ?? rng.pick(LOCAL[districtId]);
  let truth = fact?.truth ?? 'Conversa de rua, sem confirmação.';
  if (fact && rng.next() < 0.35) {
    const wrong = rng.pick(DISTRICT_IDS.filter((d) => d !== districtId));
    text = text.replaceAll(districtName(districtId), districtName(wrong));
    truth += ` O boato pode ter trocado o lugar: foi em ${districtName(districtId)}.`;
  }
  const line = `${rng.pick(OPENINGS)} ${text}.`;
  if (s.rumors.some((r) => r.districtId === districtId && r.text.endsWith(`${text}.`))) return;
  s.rumors.push({ id: s.nextId++, clock: s.clock, districtId, text: line, truth });
  if (s.rumors.length > 80) s.rumors.shift();
}

export function tickNarrative({ s, rng, newHour }: TickContext): void {
  if (newHour && rng.next() < 0.45) addRumor(s, rng, rng.pick(DISTRICT_IDS));
}
