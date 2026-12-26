import { z } from 'zod';
import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DISTRICT_IDS } from '../districts/geometry';
import { DISTRICTS } from '../districts/data';
import { FOREVER, addCreature, addPerson } from '../entities/factory';
import { TEMPLATES } from '../events/templates';
import { FACTIONS, FACTION_IDS } from '../factions/data';
import { PLACE_BY_ID } from '../locations/data';
import { BRIDGES, FERRY } from '../districts/geometry';
import { nearestNode, nodeAt } from '../navigation/graph';
import type { RoleId, SpeciesId, WorldState } from '../types/world';
import { createRng } from '../utils/rng';
import type { Signal } from './contracts';
import { dispatch, removeEntity, resolveEvent, startEvent, startPursuit } from './event';
import { runOperation, shiftInfluence } from './faction';
import { accuse, openCase, searchClue } from './investigation';
import { addLog, addRumor, districtName } from './narrative';
import { goTo } from './navigation';
import { formatDate, formatTime, toClock } from './time';
import { setWeather } from './weather';

const point = z.object({ x: z.number().min(0).max(1536), y: z.number().min(0).max(1024) });
const id = z.string().min(1);
const text = (max: number) => z.string().trim().min(1, 'Preencha todos os campos.').max(max);
const district = z
  .enum(DISTRICT_IDS as [string, ...string[]])
  .transform((d) => d as (typeof DISTRICT_IDS)[number]);
const faction = z
  .enum(FACTION_IDS as [string, ...string[]])
  .transform((f) => f as (typeof FACTION_IDS)[number]);
const cmd = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.object({ type: z.literal(type), ...shape });

export const commandSchema = z.discriminatedUnion('type', [
  // Jogador e Mestre
  cmd('explorar', { target: id }),
  cmd('enviar-agentes', { eventId: id }),
  cmd('buscar-pista', { caseId: id }),
  cmd('descartar-suspeito', { caseId: id, suspectId: id }),
  cmd('acusar', { caseId: id, suspectId: id }),
  // Só o Mestre
  cmd('data-hora', {
    year: z.number().int().min(1800).max(1900),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    hour: z.number().int().min(0).max(23),
    minute: z.number().int().min(0).max(59),
  }),
  cmd('clima', { kind: z.enum(['limpo', 'nublado', 'neblina', 'chuva', 'tempestade']) }),
  cmd('lua', { phase: z.number().min(0).max(1) }),
  cmd('criar-pessoa', {
    role: z.enum(Object.keys(ROLES) as [string, ...string[]]),
    name: text(60),
    notes: z.string().trim().max(400),
    at: point,
  }),
  cmd('criar-criatura', {
    species: z.enum(Object.keys(SPECIES) as [string, ...string[]]),
    notes: z.string().trim().max(400),
    at: point,
  }),
  cmd('mover', { entityId: id, at: point }),
  cmd('liberar', { entityId: id }),
  cmd('editar', { entityId: id, name: text(60), notes: z.string().trim().max(400) }),
  cmd('remover', { entityId: id }),
  cmd('conhecimento', { entityId: id, known: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  cmd('perseguir', { entityId: id }),
  cmd('iniciar-evento', {
    template: z.enum(Object.keys(TEMPLATES) as [string, ...string[]]),
    at: point.nullable(),
  }),
  cmd('evento-proprio', {
    title: text(80),
    text: text(600),
    gravity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    secret: z.boolean(),
    at: point,
  }),
  cmd('encerrar-evento', { eventId: id }),
  cmd('gravidade-evento', {
    eventId: id,
    gravity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
  cmd('revelar-evento', { eventId: id, public: z.boolean() }),
  cmd('revelar-local', { placeId: id, revealed: z.boolean() }),
  cmd('perigo', { districtId: district, shift: z.number().int().min(-4).max(4) }),
  cmd('criar-caso', { districtId: district, title: text(80) }),
  cmd('criar-missao', {
    districtId: district,
    title: text(80),
    text: text(600),
    visible: z.boolean(),
  }),
  cmd('missao', {
    missionId: id,
    visible: z.boolean(),
    status: z.enum(['aberta', 'cumprida', 'fracassada']),
  }),
  cmd('boato', { districtId: district, text: text(240) }),
  cmd('ponte', { bridgeId: id, blocked: z.boolean() }),
  cmd('faccao', {
    factionId: faction,
    resources: z.number().min(0).max(100),
    reputation: z.number().min(-100).max(100),
    stance: z.enum(['normal', 'agressiva', 'recolhida']),
  }),
  cmd('influencia', { factionId: faction, districtId: district, value: z.number().min(0).max(1) }),
  cmd('operacao', { factionId: faction }),
]);
export type Command = z.input<typeof commandSchema>;
export interface Result {
  ok: boolean;
  message: string;
  signals: Signal[];
}
export const PLAYER_COMMANDS: readonly Command['type'][] = [
  'explorar',
  'enviar-agentes',
  'buscar-pista',
  'descartar-suspeito',
  'acusar',
];

type Parsed = z.output<typeof commandSchema>;

/** Aplica um comando entre dois ticks. Comando inválido não altera nada. */
export function execute(s: WorldState, input: unknown, player: boolean): Result {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Comando inválido.',
      signals: [],
    };
  const c = parsed.data;
  if (player && !PLAYER_COMMANDS.includes(c.type))
    return { ok: false, message: 'Só o Mestre pode fazer isso.', signals: [] };
  const rng = createRng(s.rng);
  const signals: Signal[] = [];
  const [ok, message] = run({ s, rng, signals }, c);
  s.rng = rng.getState();
  return { ok, message, signals };
}

function run(
  ctx: { s: WorldState; rng: ReturnType<typeof createRng>; signals: Signal[] },
  c: Parsed,
): [boolean, string] {
  const { s, rng } = ctx;
  const gone: [boolean, string] = [false, 'Isso não existe mais na cidade.'];
  switch (c.type) {
    case 'explorar':
      return explore(ctx, c.target);
    case 'enviar-agentes': {
      const ev = s.events[c.eventId];
      if (ev?.status !== 'ativo') return [false, 'Este acontecimento já terminou.'];
      const sent = dispatch(s, ev, { agente: 2, policial: 1 });
      return sent
        ? [true, `${sent} a caminho de ${ev.title.toLowerCase()}.`]
        : [false, 'Não há agentes livres agora.'];
    }
    case 'buscar-pista': {
      const r = searchClue(ctx, c.caseId);
      return [r.ok, r.message];
    }
    case 'descartar-suspeito': {
      const suspect = s.cases
        .find((x) => x.id === c.caseId)
        ?.suspects.find((x) => x.id === c.suspectId);
      if (!suspect) return gone;
      suspect.discarded = !suspect.discarded;
      return [
        true,
        suspect.discarded ? `${suspect.name} saiu da lista.` : `${suspect.name} voltou à lista.`,
      ];
    }
    case 'acusar': {
      const r = accuse(ctx, c.caseId, c.suspectId);
      if (r.hunt)
        startPursuit(ctx, r.hunt, s.cases.find((x) => x.id === c.caseId)?.eventId ?? null);
      return [r.ok, r.message];
    }
    case 'data-hora': {
      const clock = toClock(c.year, c.month, c.day, c.hour, c.minute);
      s.clock = clock;
      return [true, `Agora são ${formatTime(clock)} de ${formatDate(clock)}.`];
    }
    case 'clima':
      setWeather(s, c.kind, 360, true);
      return [true, 'O tempo vai mudar nos próximos minutos.'];
    case 'lua': {
      const days =
        (Date.UTC(1859, 0, 1) + s.clock * 60000 - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
      s.moonShift = c.phase - days / 29.530588853;
      return [true, 'A lua mudou.'];
    }
    case 'criar-pessoa': {
      const node = nearestNode('rua', c.at);
      const e = addPerson(s, rng, c.role as RoleId, node, c.name);
      Object.assign(e, { notes: c.notes, home: node, known: 2 });
      return [true, `${e.name} chegou a Londres.`];
    }
    case 'criar-criatura': {
      const e = addCreature(s, rng, c.species as SpeciesId, c.at);
      if (c.notes) e.notes = c.notes;
      return [true, `${e.name} entrou na cidade.`];
    }
    case 'mover': {
      const e = s.entities[c.entityId];
      if (!e) return gone;
      if (e.layer === 'ferrovia') return [false, 'Trens só andam na própria linha.'];
      if (e.aboard) return [false, `${e.name} está dentro de um trem.`];
      if (!goTo(s, e, c.at)) return [false, 'Não há caminho até lá. Verifique as pontes.'];
      Object.assign(e, {
        goal: 'ordem',
        until: FOREVER,
        inside: false,
        trip: null,
        target: null,
        eventId: null,
        activity: 'Cumprindo uma ordem do Mestre',
        activityTick: s.tick,
      });
      return [true, `${e.name} está a caminho.`];
    }
    case 'liberar': {
      const e = s.entities[c.entityId];
      if (!e) return gone;
      for (const k of s.cases) if (k.investigatorId === e.id) k.investigatorId = null;
      // No meio de um trecho, termina o trecho antes de decidir.
      Object.assign(e, {
        goal: 'ocioso',
        phase: e.along > 0 ? 'indo' : 'parado',
        route: e.along > 0 ? e.route.slice(0, 1) : [],
        fly: null,
      });
      return [true, `${e.name} voltou à própria rotina.`];
    }
    case 'editar': {
      const e = s.entities[c.entityId];
      if (!e) return gone;
      e.name = c.name;
      e.notes = c.notes;
      return [true, 'Anotado.'];
    }
    case 'remover': {
      const e = s.entities[c.entityId];
      if (!e) return gone;
      if (e.type === 'trem') return [false, 'Os trens da cidade não podem ser removidos.'];
      removeEntity(s, e.id);
      return [true, `${e.name} saiu de Londres.`];
    }
    case 'conhecimento': {
      const e = s.entities[c.entityId];
      if (!e) return gone;
      e.known = c.known;
      return [
        true,
        [
          'Os jogadores não sabem de nada.',
          'Os jogadores conhecem só a silhueta.',
          'Os jogadores sabem quem é.',
        ][c.known] as string,
      ];
    }
    case 'perseguir': {
      const e = s.entities[c.entityId];
      if (e?.kind !== 'criatura') return gone;
      return startPursuit(ctx, e, e.causeId)
        ? [true, 'A O.G.R.M. foi acionada.']
        : [false, 'Já há uma perseguição em curso.'];
    }
    case 'iniciar-evento': {
      if (c.template === 'perseguicao')
        return [false, 'Escolha a criatura no mapa e use "Mandar perseguir".'];
      const ev = startEvent(
        ctx,
        c.template,
        c.at ? { at: nodeAt('rua', nearestNode('rua', c.at)) } : {},
      );
      return [true, `${ev.title}: começou.`];
    }
    case 'evento-proprio': {
      const ev = startEvent(ctx, 'criatura-avistada', {
        at: nodeAt('rua', nearestNode('rua', c.at)),
        title: c.title,
        text: c.text,
        gravity: c.gravity,
      });
      // Evento do Mestre termina só quando ele quiser ou quando alguém resolver.
      Object.assign(ev, {
        template: 'proprio',
        public: !c.secret,
        deadline: s.tick + 2880,
        need: c.gravity ? 60 + c.gravity * 60 : 0,
        outcome: '',
      });
      const entry = s.log.findLast((l) => l.eventId === ev.id);
      if (entry) entry.public = !c.secret;
      return [true, `${ev.title}: começou.`];
    }
    case 'encerrar-evento': {
      const ev = s.events[c.eventId];
      if (ev?.status !== 'ativo') return [false, 'Este acontecimento já terminou.'];
      resolveEvent(ctx, ev);
      return [true, `${ev.title}: encerrado.`];
    }
    case 'gravidade-evento': {
      const ev = s.events[c.eventId];
      if (ev?.status !== 'ativo') return [false, 'Este acontecimento já terminou.'];
      // O esforço que falta acompanha o novo nível; o que já foi feito continua valendo.
      const effort = (g: number) => (g >= 2 ? 2.6 : 1.6);
      ev.need = Math.round((ev.need / effort(ev.gravity)) * effort(c.gravity));
      ev.gravity = c.gravity;
      for (const l of s.log) if (l.eventId === ev.id) l.gravity = c.gravity;
      if (ev.public) dispatch(s, ev);
      return [true, `${ev.title}: nível alterado.`];
    }
    case 'revelar-evento': {
      const ev = s.events[c.eventId];
      if (!ev) return gone;
      ev.public = c.public;
      for (const l of s.log) if (l.eventId === ev.id) l.public = c.public;
      return [true, c.public ? 'Os jogadores agora sabem.' : 'Escondido dos jogadores.'];
    }
    case 'revelar-local':
      if (!PLACE_BY_ID.get(c.placeId)?.secret) return gone;
      s.revealed = s.revealed.filter((x) => x !== c.placeId);
      if (c.revealed) s.revealed.push(c.placeId);
      return [
        true,
        c.revealed ? 'O segredo foi revelado aos jogadores.' : 'O segredo voltou a ser segredo.',
      ];
    case 'perigo':
      s.districts[c.districtId].dangerShift = c.shift;
      return [true, `Perigo de ${districtName(c.districtId)} ajustado.`];
    case 'criar-caso': {
      const node = nodeAt('rua', nearestNode('rua', DISTRICTS[c.districtId].label));
      const made = openCase(
        ctx,
        { id: '', title: c.title, ...node, districtId: c.districtId },
        null,
        false,
      );
      if (!made) return [false, 'Já há cinco casos abertos. Encerre um antes.'];
      addLog(s, { title: 'Nova investigação', text: made.title, gravity: 1, ...node });
      return [true, 'Caso aberto, com suspeitos e pistas.'];
    }
    case 'criar-missao':
      s.missions.push({
        id: `m${s.nextId++}`,
        title: c.title,
        text: c.text,
        districtId: c.districtId,
        visible: c.visible,
        status: 'aberta',
      });
      return [true, 'Missão criada.'];
    case 'missao': {
      const m = s.missions.find((x) => x.id === c.missionId);
      if (!m) return gone;
      Object.assign(m, { visible: c.visible, status: c.status });
      return [true, 'Missão atualizada.'];
    }
    case 'boato':
      s.rumors.push({
        id: s.nextId++,
        clock: s.clock,
        districtId: c.districtId,
        text: c.text,
        truth: 'Plantado pelo Mestre.',
      });
      return [true, 'O boato já corre pelas ruas.'];
    case 'ponte': {
      const bridge = [...BRIDGES, FERRY].find((b) => b.id === c.bridgeId);
      if (!bridge) return gone;
      s.blocked = s.blocked.filter((b) => b !== bridge.id);
      if (c.blocked) s.blocked.push(bridge.id);
      addLog(s, {
        title: c.blocked ? 'Travessia interditada' : 'Travessia liberada',
        text: bridge.name,
        gravity: c.blocked ? 1 : 0,
        x: bridge.north[0],
        y: bridge.north[1],
      });
      return [true, `${bridge.name}: ${c.blocked ? 'interditada' : 'liberada'}.`];
    }
    case 'faccao':
      Object.assign(s.factions[c.factionId], {
        resources: c.resources,
        reputation: c.reputation,
        stance: c.stance,
      });
      return [true, `${FACTIONS[c.factionId].name}: atualizada.`];
    case 'influencia':
      shiftInfluence(
        s,
        c.factionId,
        c.districtId,
        c.value - s.factions[c.factionId].influence[c.districtId],
      );
      return [true, 'Influência ajustada.'];
    case 'operacao':
      runOperation(ctx, c.factionId);
      return [true, s.factions[c.factionId].operation];
  }
}

/** Explorar leva uma hora por lugar e pode render boato, silhueta ou, com insistência, o segredo de um local. */
function explore(
  ctx: { s: WorldState; rng: ReturnType<typeof createRng> },
  target: string,
): [boolean, string] {
  const { s, rng } = ctx;
  if (s.tick < (s.exploreAfter[target] ?? 0))
    return [
      false,
      `Você acabou de passar por aqui. Volte em ${(s.exploreAfter[target] ?? 0) - s.tick} minutos.`,
    ];
  const place = PLACE_BY_ID.get(target);
  const area = DISTRICT_IDS.find((d) => d === target);
  if (!place && !area) return [false, 'Esse lugar não existe.'];
  s.exploreAfter[target] = s.tick + 60;
  s.explorations[target] = (s.explorations[target] ?? 0) + 1;
  if (place) {
    if (
      place.secret &&
      !s.revealed.includes(place.id) &&
      rng.next() < (s.explorations[target] ?? 0) * 0.15
    ) {
      s.revealed.push(place.id);
      addLog(s, {
        title: `Segredo descoberto: ${place.name}`,
        text: place.secret,
        gravity: 1,
        ...place.at,
      });
      return [true, `Você descobriu um segredo de ${place.name}!`];
    }
    return [
      true,
      rng.pick([
        'Alguém fechou uma porta quando você se aproximou.',
        'Nada fora do lugar. Isso já é estranho.',
        'Um funcionário responde depressa demais.',
        'Há marcas recentes, mas levam a lugar nenhum.',
      ]),
    ];
  }
  const d = area as (typeof DISTRICT_IDS)[number];
  const hidden = Object.values(s.events).find(
    (e) => e.status === 'ativo' && !e.public && e.districtId === d,
  );
  if (hidden && rng.next() < 0.6) {
    hidden.public = true;
    addLog(s, {
      title: hidden.title,
      text: `Descoberto: ${hidden.text}`,
      gravity: hidden.gravity,
      x: hidden.x,
      y: hidden.y,
      eventId: hidden.id,
    });
    return [true, `Você descobriu algo: ${hidden.title.toLowerCase()}.`];
  }
  const creature = Object.values(s.entities).find(
    (e) =>
      e.kind === 'criatura' &&
      e.known < 2 &&
      !e.inside &&
      Math.hypot(e.x - DISTRICTS[d].label.x, e.y - DISTRICTS[d].label.y) < 160,
  );
  if (creature && rng.next() < 0.5) {
    creature.known = (creature.known + 1) as 1 | 2;
    return [
      true,
      creature.known === 2
        ? `Você identificou a criatura: ${creature.name}.`
        : 'Você viu uma silhueta se mover. Ela agora aparece no mapa.',
    ];
  }
  addRumor(s, rng, d);
  return [true, 'Você ouviu um boato novo.'];
}
