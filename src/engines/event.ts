import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DISTRICT_IDS, districtAt } from '../districts/geometry';
import { addCreature, addEntity, addPerson, VEHICLE_NAMES } from '../entities/factory';
import { TEMPLATES, type EventTemplate } from '../events/templates';
import { PLACE_BY_ID } from '../locations/data';
import { DISTRICT_NODES, PLACE_NODE, STATION_NODE, nearestNode, nodeAt } from '../navigation/graph';
import type {
  DistrictId,
  Entity,
  Gravity,
  MapPoint,
  RoleId,
  WorldEvent,
  WorldState,
} from '../types/world';
import type { TickContext } from './contracts';
import { openCase } from './investigation';
import { addLog, addRumor, districtName, fill, whereIs } from './narrative';
import { gap, goTo } from './navigation';
import { changeReputation } from './reputation';
import { hourOf, inHours, isNight } from './time';
import { setWeather } from './weather';

type Ctx = Pick<TickContext, 's' | 'rng' | 'signals'>;
export interface EventOptions {
  at?: MapPoint | undefined;
  placeId?: string | undefined;
  districtId?: DistrictId | undefined;
  causeId?: string | null | undefined;
  /** Criatura ou fugitivo por trás do acontecimento. */
  subject?: Entity | null | undefined;
  victim?: Entity | undefined;
  title?: string | undefined;
  text?: string | undefined;
  gravity?: Gravity | undefined;
}

export const activeEvents = (s: WorldState) =>
  Object.values(s.events).filter((e) => e.status === 'ativo');
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const isRole = (e: Entity, role: string) => e.kind === 'pessoa' && e.type === role;

/** Nome que o público usa: o que não foi identificado continua sem nome. */
export const publicName = (e: Entity) =>
  e.kind !== 'criatura' || e.known === 2
    ? e.name
    : e.known === 1
      ? 'uma presença desconhecida'
      : 'algo que ninguém soube descrever';

export function removeEntity(s: WorldState, id: string): void {
  delete s.entities[id];
  for (const e of Object.values(s.entities)) {
    if (e.target === id) e.target = null;
    if (e.aboard === id) e.aboard = null;
  }
}

/** Envia quem falta para atender o acontecimento. */
export function dispatch(
  s: WorldState,
  ev: WorldEvent,
  extra: Partial<Record<RoleId, number>> = {},
): number {
  const wanted = Object.keys(extra).length
    ? extra
    : (TEMPLATES[ev.template]?.responders ?? { policial: 1 });
  let sent = 0;
  const people = Object.values(s.entities).filter((e) => e.kind === 'pessoa');
  for (const [role, count] of Object.entries(wanted)) {
    const already = Object.keys(extra).length
      ? 0
      : people.filter((e) => e.eventId === ev.id && isRole(e, role)).length;
    const free = people
      .filter(
        (e) =>
          isRole(e, role) &&
          !e.eventId &&
          !e.aboard &&
          e.goal !== 'ordem' &&
          e.health > 0.5 &&
          e.fatigue < 0.9 &&
          (ev.gravity > 0 || !e.inside),
      )
      .sort((a, b) => gap(a, ev) - gap(b, ev));
    for (const e of free.slice(0, Math.max(0, count - already))) {
      e.eventId = ev.id;
      sent++;
    }
  }
  return sent;
}

function choosePosition(
  ctx: Ctx,
  t: EventTemplate,
  o: EventOptions,
): { at: MapPoint; placeId: string | null } {
  const { rng } = ctx;
  const placeId =
    o.placeId ?? (o.at || o.districtId || !t.places.length ? null : rng.pick(t.places));
  if (placeId) {
    const node = PLACE_NODE.get(placeId);
    const at = node === undefined ? PLACE_BY_ID.get(placeId)?.at : nodeAt('rua', node);
    if (at) return { at, placeId };
  }
  return {
    at:
      o.at ??
      nodeAt(
        'rua',
        rng.pick(
          DISTRICT_NODES[o.districtId ?? rng.pick(t.districts.length ? t.districts : DISTRICT_IDS)],
        ),
      ),
    placeId: null,
  };
}

export function startEvent(ctx: Ctx, templateId: string, o: EventOptions = {}): WorldEvent {
  const { s, rng } = ctx;
  const t = TEMPLATES[templateId] ?? TEMPLATES['criatura-avistada']!;
  const { at, placeId } = choosePosition(ctx, t, o);
  const districtId = districtAt(at);
  const id = `ev${s.nextId++}`;
  let subject = o.subject ?? null;
  let target = o.victim?.name ?? (subject ? publicName(subject) : '');

  switch (templateId) {
    case 'pessoa-desaparecida': {
      const candidates = Object.values(s.entities).filter(
        (e) =>
          e.kind === 'pessoa' &&
          !ROLES[e.type as RoleId].trained &&
          !e.eventId &&
          !e.aboard &&
          e.goal !== 'ordem',
      );
      const victim = o.victim ?? candidates.sort((a, b) => gap(a, at) - gap(b, at))[0];
      if (victim) {
        target = victim.name;
        removeEntity(s, victim.id);
        s.missing.push({ name: victim.name, clock: s.clock, eventId: id, entity: victim });
        if (s.missing.length > 60) s.missing.shift();
      } else target = 'Uma jovem costureira';
      break;
    }
    case 'experimento':
      subject = addCreature(s, rng, rng.next() < 0.5 ? 'homunculo' : 'automato', at);
      Object.assign(subject, {
        causeId: id,
        hunger: 1,
        notes: 'Protótipo fugitivo',
        activity: 'Fugindo do laboratório',
      });
      break;
    case 'emergindo':
      subject ??= addCreature(s, rng, 'aquatica', at);
      Object.assign(subject, { known: Math.max(1, subject.known), hunger: 1, causeId: id });
      break;
    case 'fuga-prisioneiro':
      subject = addPerson(s, rng, 'criminoso', PLACE_NODE.get('torre'));
      target = subject.name;
      Object.assign(subject, {
        causeId: id,
        known: 2,
        notes: 'Fugitivo da Torre de Londres',
        fear: 0.5,
        home: rng.pick(DISTRICT_NODES.ravenshade),
      });
      break;
    case 'trem-misterioso':
      subject = addEntity(
        s,
        'transporte',
        'trem-fantasma',
        VEHICLE_NAMES['trem-fantasma'],
        'ferrovia',
        STATION_NODE.get('victoria') as number,
      );
      Object.assign(subject, { line: 'coroa', until: s.tick + 25, causeId: id });
      break;
    case 'navio-fantasma':
      subject = addEntity(
        s,
        'transporte',
        'navio-fantasma',
        VEHICLE_NAMES['navio-fantasma'],
        'rio',
        18,
      );
      subject.causeId = id;
      break;
    case 'badalada':
      setWeather(s, 'neblina', 180);
      ctx.signals.push('badalada-13');
      addCreature(s, rng, 'espectro', at).causeId = id;
      break;
    case 'neblina-sobrenatural':
      setWeather(s, 'neblina', 300);
      break;
    case 'chuva-intensa':
      setWeather(s, rng.next() < 0.4 ? 'tempestade' : 'chuva', 240);
      break;
  }

  const gravity = o.gravity ?? t.gravity;
  const values = {
    bairro: whereIs(at),
    local: (placeId && PLACE_BY_ID.get(placeId)?.name) || whereIs(at),
    alvo: target,
  };
  const ev: WorldEvent = {
    id,
    template: templateId,
    title: o.title ?? t.title,
    text: o.text ?? fill(rng.pick(t.texts), values),
    secret: o.text ? '' : t.secret,
    gravity,
    x: at.x,
    y: at.y,
    districtId,
    placeId,
    start: s.tick,
    startClock: s.clock,
    deadline: s.tick + rng.int(...t.duration),
    progress: 0,
    need: Math.round(t.need * (gravity >= 2 ? 2.6 : 1.6)),
    status: 'ativo',
    public: !t.hidden,
    causeId: o.causeId ?? null,
    subjectId: subject?.id ?? null,
    outcome: '',
  };
  s.events[id] = ev;
  // Guarda o nome usado, para o desfecho falar da mesma pessoa.
  if (target) ev.outcome = target;
  s.lastByTemplate[templateId] = s.tick;
  // Crimes são rotina: pesam menos, para não abafar o resto da cidade.
  s.tension += gravity * (t.crime ? 0.12 : 0.3);
  addLog(s, {
    title: ev.title,
    text: ev.text,
    gravity,
    x: at.x,
    y: at.y,
    public: ev.public,
    eventId: id,
    placeId,
  });
  if (gravity >= 2) ctx.signals.push('alerta');

  if (districtId) s.districts[districtId].fear = clamp(s.districts[districtId].fear + t.fear * 0.5);
  for (const e of Object.values(s.entities)) {
    const near = gap(e, at) < 45;
    if (!near || e.inside || e.id === subject?.id) continue;
    if (e.kind === 'pessoa' && gravity >= 2 && !ROLES[e.type as RoleId].trained) {
      e.fear = clamp(e.fear + 0.35 * gravity);
      remember(s, e, `Presenciou: ${ev.title}`, 0.4 + gravity * 0.2);
    } else if (e.kind === 'criatura' && gravity >= 1) {
      // Umas se aproximam do tumulto; as outras se escondem.
      if (SPECIES[e.type as keyof typeof SPECIES].bold) goTo(s, e, at);
      else
        Object.assign(e, {
          goal: 'esconder',
          phase: 'fazendo',
          until: s.tick + 60,
          activity: 'Escondendo-se do tumulto',
          activityTick: s.tick,
        });
    }
  }
  if (t.mystery && !o.title) openCase(ctx, ev, subject?.kind === 'criatura' ? subject : null);
  if (ev.public) dispatch(s, ev);
  return ev;
}

export function remember(
  s: WorldState,
  e: Entity,
  text: string,
  intensity: number,
  certainty = 1,
): void {
  e.memory.push({ text, tick: s.tick, intensity, certainty });
  if (e.memory.length > 20) {
    const age = (m: { tick: number; intensity: number }) => m.intensity - (s.tick - m.tick) / 20000;
    e.memory.splice(
      e.memory.reduce((low, m, i, all) => (age(m) < age(all[low]!) ? i : low), 0),
      1,
    );
  }
}

/** Inicia a caçada a uma criatura já rastreada. */
export function startPursuit(
  ctx: Ctx,
  creature: Entity,
  causeId: string | null,
): WorldEvent | null {
  if (activeEvents(ctx.s).some((e) => e.template === 'perseguicao' && e.subjectId === creature.id))
    return null;
  creature.known = Math.max(1, creature.known) as 1 | 2;
  return startEvent(ctx, 'perseguicao', {
    at: { x: creature.x, y: creature.y },
    subject: creature,
    causeId,
  });
}

function close(ctx: Ctx, ev: WorldEvent, status: WorldEvent['status'], text: string): void {
  const { s } = ctx;
  ev.outcome = fill(text, {
    bairro: whereIs(ev),
    local: (ev.placeId && PLACE_BY_ID.get(ev.placeId)?.name) || whereIs(ev),
    alvo: ev.outcome,
  });
  ev.status = status;
  for (const e of Object.values(s.entities)) if (e.eventId === ev.id) e.eventId = null;
  addLog(s, {
    title: `Desfecho: ${ev.title}`,
    text: ev.outcome,
    gravity: status === 'evoluiu' ? ev.gravity : 0,
    x: ev.x,
    y: ev.y,
    public: ev.public,
    eventId: ev.id,
    placeId: ev.placeId,
  });
}

export function resolveEvent(ctx: Ctx, ev: WorldEvent): void {
  const { s } = ctx;
  const t = TEMPLATES[ev.template];
  close(ctx, ev, 'resolvido', t?.resolved || t?.ignored || 'A situação foi controlada.');
  if (ev.districtId)
    s.districts[ev.districtId].fear = clamp(
      s.districts[ev.districtId].fear - 0.03 - ev.gravity * 0.02,
    );
  if (ev.gravity > 0)
    changeReputation(
      s,
      t?.responders.agente ? 'ogrm' : 'policia',
      0.3 + ev.gravity * 0.3,
      ev.title,
    );
  if (t?.faction && t.faction !== 'ogrm' && t.faction !== 'policia')
    s.factions[t.faction].resources = Math.max(0, s.factions[t.faction].resources - 8);

  const found = s.missing.findIndex((m) => m.eventId === ev.id);
  if (found >= 0) {
    const { entity } = s.missing.splice(found, 1)[0]!;
    s.entities[entity.id] = {
      ...entity,
      eventId: null,
      target: null,
      trip: null,
      aboard: null,
      goal: 'ocioso',
      phase: 'parado',
      route: [],
      along: 0,
      fear: 0.5,
      health: 0.4,
    };
    Object.assign(s.entities[entity.id]!, nodeAt('rua', entity.node));
  }
  const subject = ev.subjectId ? s.entities[ev.subjectId] : undefined;
  if (!subject || ev.template === 'perseguicao') return;
  if (subject.kind === 'criatura') {
    // Nem toda pista leva a uma caçada: às vezes só se descobre o que é.
    if (ctx.rng.next() < (ev.gravity === 3 ? 1 : 0.4)) startPursuit(ctx, subject, ev.id);
    else subject.known = Math.max(1, subject.known) as 1 | 2;
  } else {
    if (subject.kind === 'pessoa')
      s.captured.push({ name: subject.name, type: 'Prisioneiro', clock: s.clock });
    removeEntity(s, subject.id);
  }
}

function expire(ctx: Ctx, ev: WorldEvent): void {
  const { s, rng } = ctx;
  const t = TEMPLATES[ev.template];
  const failed = ev.need > 0;
  const weight = t?.crime ? 0.35 : 1;
  close(ctx, ev, failed ? 'evoluiu' : 'expirado', t?.ignored ?? 'O assunto morreu sem resposta.');
  let subject = ev.subjectId ? (s.entities[ev.subjectId] ?? null) : null;
  if (failed) {
    if (ev.districtId) {
      const d = s.districts[ev.districtId];
      d.fear = clamp(d.fear + (0.05 + ev.gravity * 0.05) * weight);
      d.prosperity = clamp(d.prosperity - 0.02 * ev.gravity * weight);
    }
    changeReputation(
      s,
      t?.responders.agente ? 'ogrm' : 'policia',
      (-1 - ev.gravity * 1.4) * weight,
      ev.title,
    );
    if (t?.faction && ['gangues', 'cultos', 'contrabandistas'].includes(t.faction))
      s.factions[t.faction].resources = Math.min(100, s.factions[t.faction].resources + 8);
  }
  if (ev.template === 'ritual-proibido') {
    subject = addCreature(s, rng, 'demonio', ev);
    Object.assign(subject, { causeId: ev.id, hunger: 1 });
  }
  if (ev.template === 'contrabando' && rng.next() < 0.35) {
    addCreature(s, rng, rng.pick(['metamorfo', 'devorador', 'homunculo'] as const), ev).causeId =
      ev.id;
  }
  if (ev.template === 'trem-misterioso') {
    const victim = Object.values(s.entities).find(
      (e) =>
        e.kind === 'pessoa' && !e.aboard && !ROLES[e.type as RoleId].trained && gap(e, ev) < 90,
    );
    if (victim && rng.next() < 0.6)
      startEvent(ctx, 'pessoa-desaparecida', { at: ev, victim, causeId: ev.id });
  }
  if (subject?.kind === 'transporte') {
    removeEntity(s, subject.id);
    subject = null;
  }
  if (failed && t?.escalates && rng.next() < (t.escalates === ev.template ? 0.25 : 0.45))
    startEvent(ctx, t.escalates, {
      at: { x: ev.x, y: ev.y },
      causeId: ev.id,
      subject: subject?.kind === 'criatura' ? subject : null,
    });
}

/** Sorteia o próximo acontecimento conforme hora, novidade e tensão. */
function direct(ctx: Ctx): void {
  const { s, rng } = ctx;
  const active = activeEvents(s);
  const serious = active.filter((e) => e.gravity >= 2).length;
  if (
    active.filter((e) => TEMPLATES[e.template]?.crime === undefined).length >= 12 ||
    rng.next() > 0.24
  )
    return;
  const calm = s.tension > 1.4 || serious >= 4;
  const hour = hourOf(s.clock);
  const options = Object.entries(TEMPLATES).filter(
    ([id, t]) =>
      t.weight > 0 &&
      inHours(hour, t.hours) &&
      !(calm && t.gravity >= 2) &&
      s.tick - (s.lastByTemplate[id] ?? -1e6) >= t.cooldown &&
      !active.some((e) => e.template === id),
  );
  if (!options.length) return;
  const [id] = rng.weighted(options, ([key, t]) => {
    const rest = s.tick - (s.lastByTemplate[key] ?? -1e6);
    const novelty = Math.min(1, rest / (t.cooldown * 3 + 1));
    const cults = key === 'ritual-proibido' ? 0.5 + s.factions.cultos.resources / 60 : 1;
    return t.weight * novelty * cults * (t.gravity >= 2 && isNight(s.clock) ? 1.4 : 1);
  });
  startEvent(ctx, id);
}

/** Crimes têm sorteio próprio e acontecem onde há um criminoso de verdade. */
function directCrime(ctx: Ctx): void {
  const { s, rng } = ctx;
  const active = activeEvents(s).filter((e) => TEMPLATES[e.template]?.crime !== undefined);
  if (active.length >= 7 || rng.next() > 0.25) return;
  const grave = active.filter((e) => e.gravity >= 2).length;
  const hour = hourOf(s.clock);
  const options = Object.entries(TEMPLATES).filter(
    ([id, t]) =>
      t.crime &&
      inHours(hour, t.hours) &&
      !(t.gravity >= 2 && (grave >= 2 || s.tension > 1.4)) &&
      s.tick - (s.lastByTemplate[id] ?? -1e6) >= t.cooldown,
  );
  const culprits = Object.values(s.entities).filter(
    (e) => isRole(e, 'criminoso') && !e.inside && !e.aboard && districtAt(e),
  );
  if (!options.length || !culprits.length) return;
  const [id, t] = rng.weighted(options, ([, o]) => o.crime ?? 0);
  const culprit = rng.pick(culprits);
  const ev = startEvent(
    ctx,
    id,
    t.places.length ? {} : { at: nodeAt('rua', nearestNode('rua', culprit)) },
  );
  ev.secret = `${t.places.length ? 'Mandante' : 'Autor'}: ${culprit.name}. ${ev.secret}`.trim();
}

export function tickEvents(ctx: TickContext): void {
  const { s, rng } = ctx;
  s.tension *= 0.9965;
  const active = activeEvents(s);
  const progress = new Map<string, number>();
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'pessoa' || !e.eventId || e.phase === 'indo') continue;
    const ev = s.events[e.eventId];
    if (ev && gap(e, ev) < 20)
      progress.set(ev.id, (progress.get(ev.id) ?? 0) + ROLES[e.type as RoleId].skill);
  }
  for (const ev of active) {
    const subject = ev.subjectId ? s.entities[ev.subjectId] : undefined;
    if (ev.template === 'perseguicao') {
      if (!subject) {
        close(ctx, ev, 'expirado', 'O rastro de {alvo} terminou de repente.');
        continue;
      }
      ev.x = subject.x;
      ev.y = subject.y;
      ev.districtId = districtAt(subject);
    } else ev.progress += progress.get(ev.id) ?? 0;
    if (!ev.public && (s.tick - ev.start) % 20 === 0 && rng.next() < 0.18) {
      ev.public = true;
      addLog(s, {
        title: ev.title,
        text: `Descoberto: ${ev.text}`,
        gravity: ev.gravity,
        x: ev.x,
        y: ev.y,
        eventId: ev.id,
        placeId: ev.placeId,
      });
    }
    if (ev.need > 0 && ev.progress >= ev.need) resolveEvent(ctx, ev);
    else if (s.tick >= ev.deadline) expire(ctx, ev);
    else if (ev.public && (s.tick - ev.start) % 30 === 0) dispatch(s, ev);
  }
  if (s.tick % 15 === 0) direct(ctx);
  if (s.tick % 10 === 5) directCrime(ctx);
  if (ctx.newDay) {
    const old = Object.values(s.events).filter((e) => e.status !== 'ativo');
    for (const e of old.slice(0, Math.max(0, old.length - 250))) delete s.events[e.id];
  }
}

/** Uma testemunha vê a criatura: nasce um boato e, às vezes, uma ocorrência. */
export function sighting(ctx: Ctx, creature: Entity, chance: number): void {
  const { s, rng } = ctx;
  const d = districtAt(creature);
  const species = SPECIES[creature.type as keyof typeof SPECIES];
  if (creature.known === 0) creature.known = 1;
  if (!d) return;
  if (rng.next() < 0.5)
    addRumor(s, rng, d, {
      text: `viram em ${districtName(d)}: ${species.silhouette.toLowerCase()}`,
      truth: `Era real: ${species.name}.`,
    });
  if (rng.next() < chance && !activeEvents(s).some((e) => e.subjectId === creature.id)) {
    startEvent(ctx, 'criatura-avistada', {
      at: { x: creature.x, y: creature.y },
      subject: creature,
      causeId: creature.causeId,
    });
  }
}
