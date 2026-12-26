import { useState } from 'react';
import { ROLES } from '../characters/roles';
import { SPECIES } from '../creatures/species';
import { DANGER_LABELS } from '../districts/data';
import { BRIDGES, DISTRICT_IDS, FERRY } from '../districts/geometry';
import { districtName } from '../engines/narrative';
import { MOON_NAMES, dateOf, moonPhase } from '../engines/time';
import { WEATHER } from '../engines/weather';
import { TEMPLATES } from '../events/templates';
import { PLACES } from '../locations/data';
import { dangerLevel } from '../simulation/visibility';
import { useGame, useWorld } from '../stores/game';
import type { DistrictId, Gravity, WeatherKind } from '../types/world';
import { LivePanel } from './LivePanel';
import { Field, GRAVITY, Section } from './ui';

const TABS = {
  vivo: 'Ao vivo',
  tempo: 'Tempo',
  criar: 'Criar',
  eventos: 'Acontecimentos',
  bairros: 'Bairros',
  segredos: 'Segredos',
} as const;
const two = (n: number) => String(n).padStart(2, '0');

function TimeTab() {
  const s = useWorld();
  const { command } = useGame.getState();
  const now = dateOf(s.clock);
  // Enquanto não são editados, os campos acompanham o relógio.
  const [newDate, setDate] = useState<string | null>(null);
  const [newTime, setTime] = useState<string | null>(null);
  const date = newDate ?? `${now.year}-${two(now.month)}-${two(now.day)}`;
  const time = newTime ?? `${two(now.hour)}:${two(now.minute)}`;
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const [year, month, day] = date.split('-').map(Number) as [number, number, number];
          const [hour, minute] = time.split(':').map(Number) as [number, number];
          if (command({ type: 'data-hora', year, month, day, hour, minute })) {
            setDate(null);
            setTime(null);
          }
        }}
      >
        <div className="dupla">
          <Field label="Data">
            <input
              type="date"
              min="1800-01-01"
              max="1900-12-31"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Hora">
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <button type="submit" className="botao">
          Acertar o relógio
        </button>
      </form>
      <Field label="Clima">
        <select
          value={s.weather.kind}
          onChange={(e) => command({ type: 'clima', kind: e.target.value as WeatherKind })}
        >
          {Object.entries(WEATHER).map(([k, w]) => (
            <option key={k} value={k}>
              {w.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Fase da lua">
        <select
          value={Math.round(moonPhase(s) * 8) % 8}
          onChange={(e) => command({ type: 'lua', phase: Number(e.target.value) / 8 })}
        >
          {MOON_NAMES.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      <Section title="Travessias">
        <fieldset className="opcoes">
          <legend>Marque para interditar</legend>
          {[...BRIDGES, FERRY].map((b) => (
            <label key={b.id}>
              <input
                type="checkbox"
                checked={s.blocked.includes(b.id)}
                onChange={(e) =>
                  command({ type: 'ponte', bridgeId: b.id, blocked: e.target.checked })
                }
              />{' '}
              {b.name}
            </label>
          ))}
        </fieldset>
      </Section>
    </>
  );
}

function CreateTab() {
  const { command, set } = useGame.getState();
  const [role, setRole] = useState('civil');
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [species, setSpecies] = useState('vampiro');
  const [creatureNotes, setCreatureNotes] = useState('');
  const [mission, setMission] = useState({
    title: '',
    text: '',
    districtId: 'altacoroa' as DistrictId,
    visible: true,
  });
  const [caseTitle, setCaseTitle] = useState('');
  const [caseDistrict, setCaseDistrict] = useState<DistrictId>('white-hollow');
  return (
    <>
      <Section title="Personagem">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            set({
              placing: {
                label: `Escolha onde ${name} começa`,
                run: (at) => {
                  if (command({ type: 'criar-pessoa', role, name, notes, at })) {
                    setName('');
                    setNotes('');
                  }
                },
              },
            });
          }}
        >
          <Field label="Nome">
            <input value={name} required maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Ofício">
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              {Object.entries(ROLES).map(([k, r]) => (
                <option key={k} value={k}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Anotações secretas">
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <button type="submit" className="botao">
            Posicionar no mapa
          </button>
        </form>
      </Section>
      <Section title="Criatura">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            set({
              placing: {
                label: 'Escolha onde a criatura surge',
                run: (at) =>
                  void command({ type: 'criar-criatura', species, notes: creatureNotes, at }),
              },
            });
          }}
        >
          <Field label="Espécie">
            <select value={species} onChange={(e) => setSpecies(e.target.value)}>
              {Object.entries(SPECIES).map(([k, x]) => (
                <option key={k} value={k}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Anotações secretas">
            <input
              maxLength={400}
              value={creatureNotes}
              onChange={(e) => setCreatureNotes(e.target.value)}
            />
          </Field>
          <button type="submit" className="botao">
            Soltar no mapa
          </button>
        </form>
      </Section>
      <Section title="Missão">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (command({ type: 'criar-missao', ...mission }))
              setMission({ ...mission, title: '', text: '' });
          }}
        >
          <Field label="Título">
            <input
              required
              maxLength={80}
              value={mission.title}
              onChange={(e) => setMission({ ...mission, title: e.target.value })}
            />
          </Field>
          <Field label="Descrição">
            <textarea
              required
              rows={3}
              maxLength={600}
              value={mission.text}
              onChange={(e) => setMission({ ...mission, text: e.target.value })}
            />
          </Field>
          <Field label="Bairro">
            <DistrictSelect
              value={mission.districtId}
              onChange={(districtId) => setMission({ ...mission, districtId })}
            />
          </Field>
          <label className="marca">
            <input
              type="checkbox"
              checked={mission.visible}
              onChange={(e) => setMission({ ...mission, visible: e.target.checked })}
            />{' '}
            Visível aos jogadores
          </label>
          <button type="submit" className="botao">
            Criar missão
          </button>
        </form>
      </Section>
      <Section title="Investigação">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (command({ type: 'criar-caso', districtId: caseDistrict, title: caseTitle }))
              setCaseTitle('');
          }}
        >
          <Field label="Título do caso">
            <input
              required
              maxLength={80}
              value={caseTitle}
              onChange={(e) => setCaseTitle(e.target.value)}
            />
          </Field>
          <Field label="Bairro">
            <DistrictSelect value={caseDistrict} onChange={setCaseDistrict} />
          </Field>
          <button type="submit" className="botao">
            Gerar suspeitos e pistas
          </button>
        </form>
      </Section>
    </>
  );
}

function DistrictSelect({
  value,
  onChange,
}: {
  value: DistrictId;
  onChange: (d: DistrictId) => void;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as DistrictId)}>
      {DISTRICT_IDS.map((d) => (
        <option key={d} value={d}>
          {districtName(d)}
        </option>
      ))}
    </select>
  );
}

function EventsTab() {
  const { command, set } = useGame.getState();
  const [template, setTemplate] = useState('ritual-proibido');
  const [own, setOwn] = useState({ title: '', text: '', gravity: 1 as Gravity, secret: false });
  const [rumor, setRumor] = useState('');
  const [district, setDistrict] = useState<DistrictId>('ravenshade');
  return (
    <>
      <Section title="Provocar um acontecimento">
        <Field label="Acontecimento">
          <select value={template} onChange={(e) => setTemplate(e.target.value)}>
            {Object.entries(TEMPLATES)
              .filter(([k]) => k !== 'perseguicao')
              .map(([k, t]) => (
                <option key={k} value={k}>
                  {t.title} ({GRAVITY[t.gravity].toLowerCase()})
                </option>
              ))}
          </select>
        </Field>
        <div className="acoes">
          <button
            type="button"
            onClick={() => command({ type: 'iniciar-evento', template, at: null })}
          >
            No lugar de costume
          </button>
          <button
            type="button"
            onClick={() =>
              set({
                placing: {
                  label: `Escolha onde acontece: ${TEMPLATES[template]?.title}`,
                  run: (at) => void command({ type: 'iniciar-evento', template, at }),
                },
              })
            }
          >
            Escolher no mapa
          </button>
        </div>
      </Section>
      <Section title="Escrever o seu">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            set({
              placing: {
                label: `Escolha onde acontece: ${own.title}`,
                run: (at) => {
                  if (command({ type: 'evento-proprio', ...own, at }))
                    setOwn({ ...own, title: '', text: '' });
                },
              },
            });
          }}
        >
          <Field label="Título">
            <input
              required
              maxLength={80}
              value={own.title}
              onChange={(e) => setOwn({ ...own, title: e.target.value })}
            />
          </Field>
          <Field label="O que está acontecendo">
            <textarea
              required
              rows={3}
              maxLength={600}
              value={own.text}
              onChange={(e) => setOwn({ ...own, text: e.target.value })}
            />
          </Field>
          <Field label="Gravidade">
            <select
              value={own.gravity}
              onChange={(e) => setOwn({ ...own, gravity: Number(e.target.value) as Gravity })}
            >
              {GRAVITY.map((g, i) => (
                <option key={g} value={i}>
                  {g}
                </option>
              ))}
            </select>
          </Field>
          <label className="marca">
            <input
              type="checkbox"
              checked={own.secret}
              onChange={(e) => setOwn({ ...own, secret: e.target.checked })}
            />{' '}
            Escondido dos jogadores
          </label>
          <button type="submit" className="botao">
            Escolher no mapa
          </button>
        </form>
      </Section>
      <Section title="Plantar um boato">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (command({ type: 'boato', districtId: district, text: rumor })) setRumor('');
          }}
        >
          <Field label="O que se comenta">
            <input
              required
              maxLength={240}
              value={rumor}
              onChange={(e) => setRumor(e.target.value)}
            />
          </Field>
          <Field label="Bairro">
            <DistrictSelect value={district} onChange={setDistrict} />
          </Field>
          <button type="submit" className="botao">
            Espalhar
          </button>
        </form>
      </Section>
    </>
  );
}

function DistrictsTab() {
  const s = useWorld();
  const { command, select } = useGame.getState();
  return (
    <ul className="lista">
      {DISTRICT_IDS.map((d) => {
        const level = dangerLevel(s, d);
        const { dangerShift } = s.districts[d];
        return (
          <li key={d}>
            <button
              type="button"
              className="ligacao"
              onClick={() => select({ type: 'bairro', id: d })}
            >
              {districtName(d)}
            </button>{' '}
            <span className={`perigo perigo-${level}`}>{DANGER_LABELS[level]}</span>
            <div className="acoes">
              <button
                type="button"
                disabled={dangerShift <= -4}
                aria-label={`Diminuir perigo de ${districtName(d)}`}
                onClick={() => command({ type: 'perigo', districtId: d, shift: dangerShift - 1 })}
              >
                Diminuir
              </button>
              <button
                type="button"
                disabled={dangerShift >= 4}
                aria-label={`Aumentar perigo de ${districtName(d)}`}
                onClick={() => command({ type: 'perigo', districtId: d, shift: dangerShift + 1 })}
              >
                Aumentar
              </button>
              {dangerShift !== 0 && (
                <button
                  type="button"
                  onClick={() => command({ type: 'perigo', districtId: d, shift: 0 })}
                >
                  Voltar ao natural ({dangerShift > 0 ? '+' : ''}
                  {dangerShift})
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SecretsTab() {
  const s = useWorld();
  const { command } = useGame.getState();
  return (
    <>
      <fieldset className="opcoes">
        <legend>Marque o que os jogadores já descobriram</legend>
        {PLACES.filter((p) => p.secret).map((p) => (
          <label key={p.id}>
            <input
              type="checkbox"
              checked={s.revealed.includes(p.id)}
              onChange={(e) =>
                command({ type: 'revelar-local', placeId: p.id, revealed: e.target.checked })
              }
            />{' '}
            <span>
              <strong>{p.name}.</strong> {p.secret}
            </span>
          </label>
        ))}
      </fieldset>
      <Section title="Desaparecidos">
        <ul className="lista curta">
          {s.missing
            .slice(-15)
            .reverse()
            .map((m) => (
              <li key={m.entity.id}>{m.name}</li>
            ))}
          {!s.missing.length && <li>Ninguém, por enquanto.</li>}
        </ul>
      </Section>
      <Section title="Presos e contidos">
        <ul className="lista curta">
          {s.captured
            .slice(-15)
            .reverse()
            .map((c, i) => (
              <li key={i}>
                {c.name} <small>{c.type}</small>
              </li>
            ))}
          {!s.captured.length && <li>As celas estão vazias.</li>}
        </ul>
      </Section>
    </>
  );
}

export function MasterPanel() {
  const [tab, setTab] = useState<keyof typeof TABS>('vivo');
  const { undo, undoCount } = useGame();
  return (
    <>
      <button type="button" className="botao" disabled={!undoCount} onClick={undo}>
        Desfazer última ordem{undoCount ? ` (${undoCount})` : ''}
      </button>
      <div className="abas" role="group" aria-label="Ferramentas do Mestre">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((id) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {TABS[id]}
          </button>
        ))}
      </div>
      {tab === 'vivo' && <LivePanel />}
      {tab === 'tempo' && <TimeTab />}
      {tab === 'criar' && <CreateTab />}
      {tab === 'eventos' && <EventsTab />}
      {tab === 'bairros' && <DistrictsTab />}
      {tab === 'segredos' && <SecretsTab />}
    </>
  );
}
