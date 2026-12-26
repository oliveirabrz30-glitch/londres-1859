import { ROLES, personName } from '../characters/roles';
import type { Case, Entity, WorldEvent, WorldState } from '../types/world';
import type { Rng } from '../utils/rng';
import { FOREVER } from '../entities/factory';
import type { TickContext } from './contracts';
import { addLog, addRumor, districtName } from './narrative';
import { gap, goTo } from './navigation';
import { changeReputation } from './reputation';

/** Quatro características. Inocentes diferem do culpado em pelo menos duas: perder uma pista não impede a solução. */
export const TRAITS = [
  {
    name: 'Pegada',
    values: ['botas de sola gasta', 'sapatos finos', 'pés descalços', 'tamancos de madeira'],
  },
  { name: 'Cheiro', values: ['enxofre', 'água do rio', 'óleo de máquina', 'incenso'] },
  { name: 'Mão', values: ['canhoto', 'destro', 'mão ferida', 'luvas pretas'] },
  {
    name: 'Hora',
    values: ['antes da meia-noite', 'à meia-noite', 'perto das três', 'ao amanhecer'],
  },
] as const;
const SOURCES = [
  'Marcas no local',
  'Um lampionista',
  'Uma vizinha insone',
  'Um cocheiro',
  'O médico-legista',
  'Uma criança',
];
const CLUE_TEXT = [
  'As marcas no chão são de {v}.',
  'Ficou no ar um cheiro de {v}.',
  'Pelo golpe, quem fez isto: {v}.',
  'Tudo aconteceu {v}.',
];

export function openCase(
  ctx: { s: WorldState; rng: Rng },
  ev: Pick<WorldEvent, 'id' | 'title' | 'x' | 'y' | 'districtId'>,
  creature: Entity | null,
  linked = true,
): Case | null {
  const { s, rng } = ctx;
  if (!ev.districtId || s.cases.filter((c) => c.status === 'aberto').length >= 5) return null;
  const truth = TRAITS.map((t) => rng.pick(t.values) as string);
  const people = Object.values(s.entities).filter(
    (e) => e.kind === 'pessoa' && !ROLES[e.type as keyof typeof ROLES].trained,
  );
  const guilty = creature
    ? null
    : (people
        .filter((e) => e.type === 'criminoso' || e.type === 'cultista')
        .sort((a, b) => gap(a, ev) - gap(b, ev))[0] ?? null);
  const used = new Set<string>(guilty ? [guilty.name] : []);
  const freshName = () => {
    let name = personName(rng.int);
    while (used.has(name)) name = personName(rng.int);
    used.add(name);
    return name;
  };
  const innocent = (name: string) => {
    const traits = [...truth];
    const order = [0, 1, 2, 3].sort(() => rng.next() - 0.5);
    for (const i of order.slice(0, rng.int(2, 3)))
      traits[i] = rng.pick(TRAITS[i as 0].values.filter((v) => v !== truth[i]));
    return { id: `s${s.nextId++}`, name, traits, entityId: null, discarded: false };
  };
  const culprit = {
    id: `s${s.nextId++}`,
    name: creature ? 'Presença não identificada' : (guilty?.name ?? freshName()),
    traits: truth,
    entityId: creature?.id ?? guilty?.id ?? null,
    discarded: false,
  };
  const suspects = [
    culprit,
    innocent(freshName()),
    innocent(freshName()),
    innocent(creature ? freshName() : 'Presença não identificada'),
  ];
  suspects.sort((a, b) => a.name.localeCompare(b.name));
  const sources = [...SOURCES].sort(() => rng.next() - 0.5);
  const c: Case = {
    id: `caso${s.nextId++}`,
    title: `${ev.title} em ${districtName(ev.districtId)}`,
    districtId: ev.districtId,
    eventId: linked ? ev.id : null,
    x: ev.x,
    y: ev.y,
    opened: s.clock,
    deadline: s.tick + 4320,
    suspects,
    culprit: culprit.id,
    clues: [0, 1, 2, 3]
      .sort(() => rng.next() - 0.5)
      .map((trait, i) => ({
        trait,
        text: (CLUE_TEXT[trait] as string).replace('{v}', truth[trait] as string),
        source: sources[i] as string,
        found: false,
      })),
    investigatorId: null,
    searchLeft: 0,
    status: 'aberto',
    outcome: '',
  };
  s.cases.push(c);
  if (s.cases.length > 40)
    s.cases.splice(
      s.cases.findIndex((x) => x.status !== 'aberto'),
      1,
    );
  return c;
}

export function searchClue(
  { s }: { s: WorldState },
  caseId: string,
): { ok: boolean; message: string } {
  const c = s.cases.find((x) => x.id === caseId);
  if (!c || c.status !== 'aberto') return { ok: false, message: 'Este caso já foi encerrado.' };
  if (c.investigatorId) return { ok: false, message: 'Já há um investigador neste caso.' };
  if (c.clues.every((k) => k.found))
    return { ok: false, message: 'Não restam pistas. É hora de acusar.' };
  const free = Object.values(s.entities)
    .filter(
      (e) =>
        (e.type === 'investigador' || e.type === 'policial') &&
        !e.eventId &&
        !e.aboard &&
        e.goal !== 'ordem',
    )
    .sort((a, b) => gap(a, c) - gap(b, c))
    .find((e) => goTo(s, e, c));
  if (!free) return { ok: false, message: 'Todos os investigadores estão ocupados.' };
  Object.assign(free, {
    goal: 'ordem',
    until: FOREVER,
    inside: false,
    trip: null,
    activity: `A caminho do caso: ${c.title}`,
    activityTick: s.tick,
  });
  c.investigatorId = free.id;
  c.searchLeft = 25;
  return { ok: true, message: `${free.name} está a caminho.` };
}

function release(e: Entity | undefined) {
  if (e)
    Object.assign(e, {
      goal: 'ocioso',
      phase: 'parado',
      until: 0,
      route: e.along > 0 ? e.route.slice(0, 1) : [],
    });
}

/** Devolve a criatura a ser perseguida, se o culpado não for humano. */
export function accuse(
  ctx: { s: WorldState; rng: Rng },
  caseId: string,
  suspectId: string,
): { ok: boolean; message: string; hunt: Entity | null } {
  const { s } = ctx;
  const c = s.cases.find((x) => x.id === caseId);
  const suspect = c?.suspects.find((x) => x.id === suspectId);
  if (!c || !suspect || c.status !== 'aberto')
    return { ok: false, message: 'Este caso já foi encerrado.', hunt: null };
  release(c.investigatorId ? s.entities[c.investigatorId] : undefined);
  c.investigatorId = null;
  const d = s.districts[c.districtId];
  if (suspect.id !== c.culprit) {
    c.status = 'erro';
    c.outcome = `${suspect.name} era inocente. O verdadeiro culpado continua livre.`;
    d.fear = Math.min(1, d.fear + 0.15);
    changeReputation(s, 'policia', -10, `Acusação errada: ${c.title}`);
    addLog(s, { title: 'Acusação injusta', text: c.outcome, gravity: 1, x: c.x, y: c.y });
    return { ok: true, message: c.outcome, hunt: null };
  }
  c.status = 'solucionado';
  d.fear = Math.max(0, d.fear - 0.2);
  changeReputation(s, 'policia', 8, `Caso solucionado: ${c.title}`);
  const e = suspect.entityId ? s.entities[suspect.entityId] : undefined;
  if (e?.kind === 'criatura') {
    e.known = 2;
    c.outcome = `O culpado não é humano: ${e.name}. A O.G.R.M. iniciou a perseguição.`;
  } else {
    c.outcome = `${suspect.name} confessou e está atrás das grades.`;
    if (e) {
      delete s.entities[e.id];
      s.captured.push({ name: e.name, type: 'Prisioneiro', clock: s.clock });
    }
  }
  addLog(s, {
    title: 'Caso solucionado',
    text: `${c.title}. ${c.outcome}`,
    gravity: 1,
    x: c.x,
    y: c.y,
  });
  return { ok: true, message: c.outcome, hunt: e?.kind === 'criatura' ? e : null };
}

export function tickInvestigation({ s, rng }: TickContext): void {
  for (const c of s.cases) {
    if (c.status !== 'aberto') continue;
    const who = c.investigatorId ? s.entities[c.investigatorId] : undefined;
    if (c.investigatorId && !who) c.investigatorId = null;
    if (who && who.phase !== 'indo') {
      who.activity = `Examinando o caso: ${c.title}`;
      if (--c.searchLeft <= 0) {
        const clue = c.clues.find((k) => !k.found);
        if (clue) {
          clue.found = true;
          addLog(s, {
            title: 'Nova pista',
            text: `${c.title}. ${clue.source}: ${clue.text}`,
            gravity: 0,
            x: c.x,
            y: c.y,
          });
        }
        c.investigatorId = null;
        release(who);
      }
    }
    if (s.tick >= c.deadline) {
      release(who);
      Object.assign(c, {
        status: 'arquivado',
        investigatorId: null,
        outcome: 'O caso foi arquivado por falta de respostas.',
      });
      s.districts[c.districtId].fear = Math.min(1, s.districts[c.districtId].fear + 0.08);
      addRumor(s, rng, c.districtId, {
        text: `a polícia desistiu de um caso em ${districtName(c.districtId)} porque alguém pagou`,
        truth: 'O caso foi arquivado por falta de provas.',
      });
      addLog(s, { title: 'Caso arquivado', text: c.title, gravity: 1, x: c.x, y: c.y });
    }
  }
}
