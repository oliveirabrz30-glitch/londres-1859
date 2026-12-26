import { useState } from 'react';
import { DISTRICTS } from '../districts/data';
import { districtAt } from '../districts/geometry';
import { districtName } from '../engines/narrative';
import { formatTime, inHours, hourOf, minuteOfDay } from '../engines/time';
import { WEATHER } from '../engines/weather';
import { LINE_STOPS, PLACE_NODE, nodeAt } from '../navigation/graph';
import { PLACE_BY_ID, RAIL_LINES, trainsRunning } from '../locations/data';
import {
  dangerLevel,
  isAnonymous,
  viewDistrict,
  viewEntity,
  visibleEvents,
} from '../simulation/visibility';
import { eventIcon } from '../render/icons';
import { useGame, useWorld } from '../stores/game';
import type { DistrictId, Entity, Gravity, MapPoint, WorldEvent, WorldState } from '../types/world';
import { Facts, Field, GRAVITY, GravityMark, Section, Secret, Sheet } from './ui';

function EventList({ events }: { events: WorldEvent[] }) {
  const select = useGame((g) => g.select);
  if (!events.length) return <p>Nada fora do comum, até onde se sabe.</p>;
  return (
    <ul className="lista">
      {events.map((e) => (
        <li key={e.id}>
          <button
            type="button"
            className="linha"
            onClick={() => select({ type: 'evento', id: e.id }, e)}
          >
            <span>{e.title}</span>
            <GravityMark level={e.gravity} />
          </button>
          <p>{e.text}</p>
        </li>
      ))}
    </ul>
  );
}

function DistrictDoc({ id }: { id: DistrictId }) {
  const s = useWorld();
  const { mode, command, select, set, toast } = useGame.getState();
  const d = DISTRICTS[id];
  const v = viewDistrict(
    s,
    id,
    useGame((g) => g.mode),
  );
  const events = visibleEvents(s, mode).filter((e) => e.districtId === id);
  const rumors = s.rumors
    .filter((r) => r.districtId === id)
    .slice(-3)
    .reverse();
  const openCase = s.cases.find((c) => c.districtId === id && c.status === 'aberto');
  const follow = () => {
    const found = Object.values(s.entities).find(
      (e) =>
        e.kind === 'criatura' &&
        !e.inside &&
        districtAt(e) === id &&
        (mode === 'mestre' || e.known > 0) &&
        viewEntity(e, mode)?.kind === 'criatura',
    );
    if (!found) return toast('Nenhuma criatura à vista neste bairro.', true);
    select({ type: 'entidade', id: found.id }, found);
    set({ follow: found.id });
  };
  return (
    <>
      <Facts
        items={[
          ['Horário', formatTime(s.clock)],
          ['Clima', WEATHER[s.weather.kind].name],
          [
            'Nível de perigo',
            <span key="p" className={`perigo perigo-${v.danger}`}>
              {v.dangerLabel}
            </span>,
          ],
          ['População presente', `${v.population} pessoas`],
          ['Criaturas detectadas', v.creatures],
          ['Atividade sobrenatural', v.supernatural],
          ['Presença policial', v.police],
          ['Ânimo', `${v.mood}, ${v.prosperity.toLowerCase()}`],
        ]}
      />
      <Section title="Acontecendo agora">
        <EventList events={events} />
      </Section>
      <Section title="Rumores">
        {rumors.length ? (
          <ul className="rumores">
            {rumors.map((r) => (
              <li key={r.id}>
                {r.text}
                {mode === 'mestre' && <Secret>{r.truth}</Secret>}
              </li>
            ))}
          </ul>
        ) : (
          <p>As ruas estão caladas.</p>
        )}
      </Section>
      <Section title="Ações disponíveis">
        <div className="acoes">
          <button type="button" onClick={() => command({ type: 'explorar', target: id })}>
            Explorar região
          </button>
          <button type="button" onClick={() => set({ panel: 'indice', scope: id })}>
            Visualizar personagens
          </button>
          <button
            type="button"
            onClick={() =>
              openCase
                ? set({ panel: 'casos' })
                : events[0]
                  ? select({ type: 'evento', id: events[0].id }, events[0])
                  : toast('Não há ocorrência para investigar.', true)
            }
          >
            Investigar ocorrência
          </button>
          <button type="button" onClick={() => set({ panel: 'cronicas', scope: id })}>
            Consultar histórico
          </button>
          <button type="button" onClick={follow}>
            Acompanhar criatura
          </button>
          <button
            type="button"
            onClick={() =>
              events[0]
                ? command({ type: 'enviar-agentes', eventId: events[0].id })
                : toast('Não há ocorrência que exija agentes.', true)
            }
          >
            Enviar agentes
          </button>
        </div>
      </Section>
      <Section title="Sobre o bairro">
        <p>
          <em>{d.profile}</em>
        </p>
        {d.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <Facts
          items={[
            ['Habitantes', d.people],
            ['Criaturas', d.creatures],
            ['Costuma acontecer', d.happenings],
            ['Fama', d.dangerText],
          ]}
        />
      </Section>
      <Section title="Quem manda aqui">
        <ul className="barras">
          {v.factions.map((f) => (
            <li key={f.name}>
              <span>{f.name}</span>
              <meter min={0} max={1} value={f.share} aria-label={`Influência de ${f.name}`} />
              <span>{Math.round(f.share * 100)}%</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function PeopleNear({ s, at, reach }: { s: WorldState; at: MapPoint; reach: number }) {
  const { mode, select } = useGame.getState();
  const here = Object.values(s.entities)
    .filter((e) => !e.aboard && Math.hypot(e.x - at.x, e.y - at.y) < reach)
    .flatMap((e) => {
      const v = viewEntity(e, mode);
      return v && v.kind !== 'transporte' ? [{ e, v }] : [];
    });
  if (!here.length) return <p>Ninguém por aqui neste momento.</p>;
  return (
    <ul className="lista curta">
      {here.slice(0, 10).map(({ e, v }) => (
        <li key={v.id}>
          <button
            type="button"
            className="linha"
            onClick={() => select({ type: 'entidade', id: v.id }, e)}
          >
            <span>{v.name}</span>
            <small>
              {v.type}
              {v.inside ? ', no interior' : ''}
            </small>
          </button>
        </li>
      ))}
      {here.length > 10 && <li>E mais {here.length - 10}.</li>}
    </ul>
  );
}

function PlaceDoc({ id }: { id: string }) {
  const s = useWorld();
  const mode = useGame((g) => g.mode);
  const { command, set } = useGame.getState();
  const p = PLACE_BY_ID.get(id);
  if (!p) return null;
  const node = PLACE_NODE.get(id);
  const at = p.kind === 'rio' || node === undefined ? p.at : nodeAt('rua', node);
  const events = visibleEvents(s, mode).filter(
    (e) => e.placeId === id || Math.hypot(e.x - at.x, e.y - at.y) < 30,
  );
  const d = districtAt(at);
  const known = s.revealed.includes(id);
  const lines = RAIL_LINES.filter((l) => LINE_STOPS[l.id]?.includes(id));
  const running = trainsRunning(minuteOfDay(s.clock));
  const hours = p.hours;
  const near = Object.values(s.entities).filter(
    (e) => e.type === 'trem' && !e.inside && e.line && lines.some((l) => l.id === e.line),
  );
  return (
    <>
      <p>{p.text}</p>
      {p.kind !== 'periferia' && (
        <Facts
          items={[
            ['Horário', formatTime(s.clock)],
            d
              ? [
                  'Nível de perigo',
                  <span key="p" className={`perigo perigo-${dangerLevel(s, d)}`}>
                    {viewDistrict(s, d, mode).dangerLabel}
                  </span>,
                ]
              : null,
            hours
              ? [
                  'Funcionamento',
                  `${hours[0]}h às ${hours[1] % 24}h, ${inHours(hourOf(s.clock), hours) ? 'aberto' : 'fechado'}`,
                ]
              : null,
            lines.length ? ['Linhas', lines.map((l) => l.name).join(', ')] : null,
            lines.length
              ? ['Trens', running ? 'Das 5h30 à 0h30, em circulação' : 'Recolhidos até as 5h30']
              : null,
          ]}
        />
      )}
      {lines.length > 0 && (
        <Section title="Trens a caminho">
          <ul className="lista curta">
            {near.map((e) => {
              const v = viewEntity(e, mode);
              const riders = Object.values(s.entities).filter((x) => x.aboard === e.id).length;
              return (
                v && (
                  <li key={e.id}>
                    <button
                      type="button"
                      className="linha"
                      onClick={() => useGame.getState().select({ type: 'entidade', id: e.id }, e)}
                    >
                      <span>{v.name}</span>
                      <small>
                        {v.state}, {riders} a bordo
                      </small>
                    </button>
                  </li>
                )
              );
            })}
            {!near.length && <li>Nenhum trem em circulação.</li>}
          </ul>
        </Section>
      )}
      {p.kind !== 'periferia' && (
        <>
          <Section title="Acontecendo agora">
            <EventList events={events} />
          </Section>
          <Section title="Personagens presentes">
            <PeopleNear s={s} at={at} reach={p.kind === 'rio' ? 70 : 16} />
          </Section>
        </>
      )}
      <Section title="Costuma acontecer">
        <p>{p.happenings}</p>
      </Section>
      {p.secret && mode === 'mestre' && (
        <Secret>
          {p.secret} {known ? 'Os jogadores já sabem.' : 'Os jogadores ainda não sabem.'}
        </Secret>
      )}
      {p.secret && mode === 'jogador' && known && (
        <Section title="Segredo descoberto">
          <p>{p.secret}</p>
        </Section>
      )}
      <div className="acoes">
        <button type="button" onClick={() => command({ type: 'explorar', target: id })}>
          Investigar o local
        </button>
        {d && (
          <button
            type="button"
            onClick={() => useGame.getState().select({ type: 'bairro', id: d })}
          >
            Ver {districtName(d)}
          </button>
        )}
        {lines.length > 0 && (
          <button type="button" onClick={() => set({ panel: 'filtros' })}>
            Mostrar linhas de trem
          </button>
        )}
        {p.secret && mode === 'mestre' && (
          <button
            type="button"
            onClick={() => command({ type: 'revelar-local', placeId: id, revealed: !known })}
          >
            {known ? 'Esconder segredo' : 'Revelar segredo aos jogadores'}
          </button>
        )}
      </div>
    </>
  );
}

function EntityMaster({ e }: { e: Entity }) {
  const { command, set } = useGame.getState();
  const [name, setName] = useState(e.name);
  const [notes, setNotes] = useState(e.notes);
  return (
    <Section title="Mesa do Mestre">
      <div className="acoes">
        <button
          type="button"
          disabled={e.layer === 'ferrovia'}
          onClick={() =>
            set({
              placing: {
                label: `Escolha o destino de ${e.name}`,
                run: (at) => command({ type: 'mover', entityId: e.id, at }),
              },
            })
          }
        >
          Mover para…
        </button>
        {e.goal === 'ordem' && (
          <button type="button" onClick={() => command({ type: 'liberar', entityId: e.id })}>
            Liberar da ordem
          </button>
        )}
        {e.kind === 'criatura' && (
          <button type="button" onClick={() => command({ type: 'perseguir', entityId: e.id })}>
            Mandar perseguir
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            window.confirm(`Remover ${e.name} da cidade? Você pode desfazer.`) &&
            command({ type: 'remover', entityId: e.id })
          }
        >
          Remover da cidade
        </button>
      </div>
      {e.kind !== 'transporte' && (
        <Field label="O que os jogadores sabem">
          <select
            value={e.known}
            onChange={(x) =>
              command({
                type: 'conhecimento',
                entityId: e.id,
                known: Number(x.target.value) as 0 | 1 | 2,
              })
            }
          >
            <option value={0}>Nada{e.kind === 'pessoa' ? ' (parece um civil)' : ''}</option>
            <option value={1}>{e.kind === 'pessoa' ? 'O ofício' : 'Só a silhueta'}</option>
            <option value={2}>Tudo</option>
          </select>
        </Field>
      )}
      <form
        onSubmit={(x) => {
          x.preventDefault();
          command({ type: 'editar', entityId: e.id, name, notes });
        }}
      >
        <Field label="Nome">
          <input value={name} maxLength={60} required onChange={(x) => setName(x.target.value)} />
        </Field>
        <Field label="Anotações">
          <textarea
            value={notes}
            maxLength={400}
            rows={2}
            onChange={(x) => setNotes(x.target.value)}
          />
        </Field>
        <button type="submit" className="botao">
          Gravar
        </button>
      </form>
    </Section>
  );
}

function EntityDoc({ id }: { id: string }) {
  const s = useWorld();
  const { mode, follow } = useGame();
  const { set } = useGame.getState();
  const e = s.entities[id];
  const v = e && viewEntity(e, mode);
  if (!e || !v) return <p>O rastro termina aqui. Já não se sabe onde está.</p>;
  const anonymous = isAnonymous(e, mode);
  const ev =
    !anonymous && e.eventId ? visibleEvents(s, mode).find((x) => x.id === e.eventId) : undefined;
  return (
    <>
      <Facts
        items={[
          [v.kind === 'criatura' ? 'Espécie' : 'Ofício', v.type],
          ['Estado atual', v.state],
          ['Localização', v.where],
          ['Destino', v.destination],
          v.threat ? ['Nível de ameaça', v.threat] : null,
          v.behavior ? ['Comportamento', v.behavior] : null,
          !anonymous && (mode === 'mestre' || v.known === 2)
            ? ['Última atividade', `Há ${Math.max(0, s.tick - e.activityTick)} min`]
            : null,
          v.inside ? ['Paradeiro', 'No interior de um edifício'] : null,
        ]}
      />
      {ev && (
        <Section title="Atendendo">
          <EventList events={[ev]} />
        </Section>
      )}
      {v.memory.length > 0 && (
        <Section title="Lembra-se de">
          <ul className="rumores">
            {v.memory.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </Section>
      )}
      {v.notes && <Secret>{v.notes}</Secret>}
      <div className="acoes">
        <button
          type="button"
          aria-pressed={follow === id}
          onClick={() => set({ follow: follow === id ? null : id })}
        >
          {follow === id ? 'Parar de acompanhar' : 'Acompanhar no mapa'}
        </button>
      </div>
      {mode === 'mestre' && <EntityMaster key={id} e={e} />}
    </>
  );
}

const STATUS = {
  ativo: 'Em andamento',
  resolvido: 'Resolvido',
  evoluiu: 'Saiu do controle',
  expirado: 'Encerrado',
};

function EventDoc({ id }: { id: string }) {
  const s = useWorld();
  const mode = useGame((g) => g.mode);
  const { command, select, set } = useGame.getState();
  const ev = s.events[id];
  if (!ev || (mode === 'jogador' && !ev.public)) return <p>Não há registro deste acontecimento.</p>;
  const attending = Object.values(s.entities).filter((e) => e.eventId === id);
  const c = s.cases.find((x) => x.eventId === id);
  // Cadeia de causas, até a origem.
  const chain: WorldEvent[] = [];
  for (
    let e = ev.causeId ? s.events[ev.causeId] : undefined;
    e && chain.length < 8;
    e = e.causeId ? s.events[e.causeId] : undefined
  )
    chain.push(e);
  const effects = Object.values(s.events).filter(
    (e) => e.causeId === id && (mode === 'mestre' || e.public),
  );
  const subject = mode === 'mestre' && ev.subjectId ? s.entities[ev.subjectId] : undefined;
  return (
    <>
      <p>{ev.text}</p>
      <Facts
        items={[
          ['Gravidade', <GravityMark key="g" level={ev.gravity} />],
          ['Situação', STATUS[ev.status]],
          ['Início', formatTime(ev.startClock)],
          [
            'Local',
            (ev.placeId && PLACE_BY_ID.get(ev.placeId)?.name) ||
              (ev.districtId ? districtName(ev.districtId) : 'Rio Tâmisa'),
          ],
          ev.status === 'ativo' && ev.need > 0 && ev.template !== 'perseguicao'
            ? [
                'Apuração',
                <meter
                  key="m"
                  min={0}
                  max={ev.need}
                  value={ev.progress}
                  aria-label="Andamento da apuração"
                />,
              ]
            : null,
          ev.status === 'ativo' && mode === 'mestre'
            ? ['Prazo', `${Math.max(0, ev.deadline - s.tick)} min`]
            : null,
        ]}
      />
      {ev.status !== 'ativo' && (
        <Section title="Desfecho">
          <p>{ev.outcome}</p>
        </Section>
      )}
      {attending.length > 0 && (
        <Section title="Atendendo">
          <ul className="lista curta">
            {attending.map((e) => {
              const v = viewEntity(e, mode);
              return (
                v && (
                  <li key={e.id}>
                    <button
                      type="button"
                      className="linha"
                      onClick={() => select({ type: 'entidade', id: e.id }, e)}
                    >
                      <span>{v.name}</span>
                      <small>
                        {v.type}, {e.phase === 'indo' ? 'a caminho' : 'no local'}
                      </small>
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        </Section>
      )}
      {mode === 'mestre' && ev.secret && <Secret>{ev.secret}</Secret>}
      {mode === 'mestre' && chain.length > 0 && (
        <Section title="O que levou a isto">
          <ol className="cadeia">
            {[...chain].reverse().map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="ligacao"
                  onClick={() => select({ type: 'evento', id: e.id })}
                >
                  {e.title}
                </button>
              </li>
            ))}
            <li>{ev.title}</li>
          </ol>
        </Section>
      )}
      {effects.length > 0 && (
        <Section title="Consequências">
          <ul className="lista curta">
            {effects.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="ligacao"
                  onClick={() => select({ type: 'evento', id: e.id })}
                >
                  {e.title}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {mode === 'mestre' && ev.status === 'ativo' && (
        <Field label="Nível de gravidade">
          <select
            value={ev.gravity}
            onChange={(x) =>
              command({
                type: 'gravidade-evento',
                eventId: id,
                gravity: Number(x.target.value) as Gravity,
              })
            }
          >
            {GRAVITY.map((g, i) => (
              <option key={g} value={i}>
                {g}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="acoes">
        {ev.status === 'ativo' && (
          <button type="button" onClick={() => command({ type: 'enviar-agentes', eventId: id })}>
            Enviar agentes
          </button>
        )}
        {c && (
          <button type="button" onClick={() => set({ panel: 'casos' })}>
            Abrir investigação
          </button>
        )}
        {subject && (
          <button
            type="button"
            onClick={() => select({ type: 'entidade', id: subject.id }, subject)}
          >
            Ver quem está por trás
          </button>
        )}
        {mode === 'mestre' && (
          <button
            type="button"
            onClick={() => command({ type: 'revelar-evento', eventId: id, public: !ev.public })}
          >
            {ev.public ? 'Esconder dos jogadores' : 'Revelar aos jogadores'}
          </button>
        )}
        {mode === 'mestre' && ev.status === 'ativo' && (
          <button type="button" onClick={() => command({ type: 'encerrar-evento', eventId: id })}>
            Resolver agora
          </button>
        )}
      </div>
    </>
  );
}

export function Details() {
  const { selected, mode } = useGame();
  const s = useWorld();
  const { select, set } = useGame.getState();
  if (!selected) return null;
  const { type, id } = selected;
  const entity = type === 'entidade' ? s.entities[id] : undefined;
  const view = entity && viewEntity(entity, mode);
  const event =
    type === 'evento' && (mode === 'mestre' || s.events[id]?.public) ? s.events[id] : undefined;
  const place = PLACE_BY_ID.get(id);
  if (type === 'local' && !place) return null;
  const [title, subtitle] =
    type === 'bairro'
      ? [DISTRICTS[id as DistrictId].name, `${DISTRICTS[id as DistrictId].sector} — Londres, 1859`]
      : type === 'local'
        ? [place?.name ?? '', place?.subtitle ?? '']
        : type === 'evento'
          ? [event?.title ?? 'Sem registro', 'Ocorrência']
          : [
              view?.name ?? 'Rastro perdido',
              view && view.type === view.name ? 'Criatura' : (view?.type ?? ''),
            ];
  return (
    <Sheet
      key={`${type}-${id}`}
      title={title}
      subtitle={subtitle}
      icon={
        type === 'entidade'
          ? view?.look
          : type === 'evento'
            ? event && eventIcon(event)
            : type === 'local'
              ? place?.kind === 'periferia'
                ? 'pino-informacao'
                : place?.icon
              : 'ponto-bairro'
      }
      side="direita"
      focusKey={id}
      onClose={() => {
        select(null);
        set({ follow: null });
      }}
    >
      {type === 'bairro' && <DistrictDoc id={id as DistrictId} />}
      {type === 'local' && <PlaceDoc id={id} />}
      {type === 'entidade' && <EntityDoc id={id} />}
      {type === 'evento' && <EventDoc id={id} />}
    </Sheet>
  );
}

export function Balloon() {
  const { hover, selected, mode } = useGame();
  const s = useWorld();
  if (!hover || (selected?.id === hover.id && hover.type !== 'entidade')) return null;
  let title: string;
  let lines: string[];
  if (hover.type === 'bairro') {
    const d = DISTRICTS[hover.id as DistrictId];
    const v = viewDistrict(s, d.id, mode);
    title = d.name;
    lines = [
      d.sector,
      `Perigo: ${v.dangerLabel.toLowerCase()}`,
      `${v.population} pessoas nas ruas`,
    ];
  } else if (hover.type === 'local') {
    const p = PLACE_BY_ID.get(hover.id);
    if (!p) return null;
    title = p.name;
    lines = [p.subtitle, `${p.text.split('. ')[0]}.`.replace('..', '.')];
  } else if (hover.type === 'evento') {
    const e = s.events[hover.id];
    if (!e) return null;
    title = e.title;
    lines = [e.text];
  } else {
    const e = s.entities[hover.id];
    const v = e && viewEntity(e, mode);
    if (!v) return null;
    title = v.name;
    lines = [v.type, v.state];
  }
  const flip = hover.px > window.innerWidth - 300;
  const below = hover.py < 170;
  return (
    <div
      className="balao"
      role="tooltip"
      style={{
        left: hover.px + (flip ? -16 : 16),
        top: hover.py + (below ? 18 : -12),
        transform: `translate(${flip ? '-100%' : '0'}, ${below ? '0' : '-100%'})`,
      }}
    >
      <strong>{title}</strong>
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </div>
  );
}
