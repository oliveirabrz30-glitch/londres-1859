import { useState } from 'react';
import { SPECIES } from '../creatures/species';
import { whereIs } from '../engines/narrative';
import { formatTime } from '../engines/time';
import { TEMPLATES } from '../events/templates';
import { eventIcon, iconUrl } from '../render/icons';
import { viewEntity, visibleEvents } from '../simulation/visibility';
import { useGame, useWorld } from '../stores/game';
import type { Entity, Gravity, SpeciesId, WorldEvent } from '../types/world';
import { GRAVITY, GravityMark, Section } from './ui';

type Kind = 'tudo' | 'crimes' | 'outros' | 'acoes';
const KINDS: Record<Kind, string> = {
  tudo: 'Tudo',
  crimes: 'Crimes',
  outros: 'Outros casos',
  acoes: 'Ações',
};
const LEVELS: Gravity[] = [3, 2, 1, 0];
const span = (minutes: number) =>
  minutes < 60
    ? `${Math.max(0, minutes)} min`
    : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;

/** Quem está agindo agora fora da lei ou à caça, e o quanto isso preocupa. */
function actionLevel(e: Entity): Gravity | null {
  if (e.phase === 'parado') return null;
  if (e.kind === 'pessoa') return e.goal === 'crime' ? 1 : e.goal === 'ritual' ? 2 : null;
  if (e.kind !== 'criatura' || e.goal !== 'cacar') return null;
  return Math.max(0, Math.min(3, SPECIES[e.type as SpeciesId].threat - 2)) as Gravity;
}

function EventRow({ ev, crew }: { ev: WorldEvent; crew: number }) {
  const s = useWorld();
  const { selected, select } = useGame();
  const open = selected?.type === 'evento' && selected.id === ev.id;
  const left = ev.deadline - s.tick;
  return (
    <li className={`ao-vivo ao-vivo-${ev.gravity}`}>
      <button
        type="button"
        className="linha"
        aria-pressed={open}
        onClick={() => select({ type: 'evento', id: ev.id }, ev)}
      >
        <img src={iconUrl(eventIcon(ev))} alt="" />
        <span>
          <strong>{ev.title}</strong>
          <small>
            {whereIs(ev)}, desde {formatTime(ev.startClock)}
          </small>
          <small>
            Termina em {span(left)}.{' '}
            {crew ? `${crew} atendendo ou a caminho` : ev.need ? 'Ninguém atendendo' : 'Em paz'}
            {ev.public ? '' : '. Escondido dos jogadores'}
          </small>
        </span>
      </button>
    </li>
  );
}

/** Mesa do Mestre: tudo o que acontece neste minuto, do mais grave ao mais leve. */
export function LivePanel() {
  const s = useWorld();
  const { select, command, running } = useGame();
  const [kind, setKind] = useState<Kind>('tudo');
  const [level, setLevel] = useState<Gravity | null>(null);

  const events = visibleEvents(s, 'mestre').filter((ev) => {
    const crime = TEMPLATES[ev.template]?.crime !== undefined;
    return kind === 'tudo' || (kind === 'crimes' && crime) || (kind === 'outros' && !crime);
  });
  const actions =
    kind === 'tudo' || kind === 'acoes'
      ? Object.values(s.entities).flatMap((e) => {
          const gravity = actionLevel(e);
          const view = gravity === null ? null : viewEntity(e, 'mestre');
          return gravity !== null && view ? [{ e, view, gravity }] : [];
        })
      : [];
  const crews = new Map<string, number>();
  for (const e of Object.values(s.entities))
    if (e.eventId) crews.set(e.eventId, (crews.get(e.eventId) ?? 0) + 1);
  const count = (g: Gravity) =>
    events.filter((e) => e.gravity === g).length + actions.filter((a) => a.gravity === g).length;

  const provoke = (gravity: Gravity) => {
    // O que não acontece há mais tempo: cliques seguidos trazem crimes diferentes.
    const last = (id: string) => s.lastByTemplate[id] ?? -1;
    const choice = Object.entries(TEMPLATES)
      .filter(([, t]) => t.crime && t.gravity === gravity)
      .sort(([a], [b]) => last(a) - last(b))[0];
    if (choice) command({ type: 'iniciar-evento', template: choice[0], at: null });
  };

  return (
    <>
      <p>
        {running
          ? 'A lista muda sozinha enquanto o tempo corre. Toque em um caso para ir até lá e agir.'
          : 'O tempo está parado: nada novo acontece até você retomar.'}
      </p>
      <div className="abas" role="group" aria-label="O que mostrar">
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
            {KINDS[k]}
          </button>
        ))}
      </div>
      <div className="acoes niveis" role="group" aria-label="Filtrar por nível">
        {LEVELS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={level === g}
            onClick={() => setLevel(level === g ? null : g)}
          >
            <GravityMark level={g} /> {count(g)}
          </button>
        ))}
      </div>
      {LEVELS.filter((g) => (level === null || level === g) && count(g)).map((g) => (
        <Section key={g} title={`Gravidade ${GRAVITY[g].toLowerCase()}`}>
          <ul className="lista">
            {events
              .filter((ev) => ev.gravity === g)
              .map((ev) => (
                <EventRow key={ev.id} ev={ev} crew={crews.get(ev.id) ?? 0} />
              ))}
            {actions
              .filter((a) => a.gravity === g)
              .map(({ e, view }) => (
                <li key={e.id} className={`ao-vivo ao-vivo-${g}`}>
                  <button
                    type="button"
                    className="linha"
                    onClick={() => select({ type: 'entidade', id: e.id }, e)}
                  >
                    <img src={iconUrl(view.look)} alt="" />
                    <span>
                      <strong>{view.name}</strong>
                      <small>
                        {view.type}, {view.where}
                      </small>
                      <small>{view.state}</small>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </Section>
      ))}
      {!LEVELS.some((g) => (level === null || level === g) && count(g)) && (
        <p>Nada neste recorte agora.</p>
      )}
      <Section title="Provocar um crime">
        <div className="acoes">
          {([0, 1, 2, 3] as Gravity[]).map((g) => (
            <button key={g} type="button" onClick={() => provoke(g)}>
              Crime de gravidade {GRAVITY[g].toLowerCase()}
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}
