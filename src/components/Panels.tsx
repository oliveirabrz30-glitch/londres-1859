import { useEffect, useRef, useState } from 'react';
import { DISTRICTS } from '../districts/data';
import { DISTRICT_IDS, districtAt } from '../districts/geometry';
import { AUTOSAVE_ID, db } from '../database/db';
import type { SaveEnvelope } from '../database/schema';
import { TRAITS } from '../engines/investigation';
import { districtName } from '../engines/narrative';
import { formatDate, formatTime } from '../engines/time';
import { FACTIONS, FACTION_IDS } from '../factions/data';
import { PLACES } from '../locations/data';
import { lookOf, publicLog, viewEntity } from '../simulation/visibility';
import { previewSound } from '../render/audio';
import { SOUNDS, type SoundId } from '../render/synth';
import { FACTION_ICON, iconUrl } from '../render/icons';
import { useGame, useWorld } from '../stores/game';
import {
  FILTERS,
  GROUPS,
  GROUP_IDS,
  groupOf,
  usePreferences,
  type FilterId,
  type GroupId,
} from '../stores/preferences';
import type { DistrictId, FactionId, Stance } from '../types/world';
import { GRAVITY, Facts, Field, GravityMark, Section, Secret, Sheet } from './ui';

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function ScopeSelect() {
  const { scope, set } = useGame();
  return (
    <Field label="Bairro">
      <select
        value={scope ?? ''}
        onChange={(e) => set({ scope: (e.target.value || null) as DistrictId | null })}
      >
        <option value="">Toda a cidade</option>
        {DISTRICT_IDS.map((d) => (
          <option key={d} value={d}>
            {districtName(d)}
          </option>
        ))}
      </select>
    </Field>
  );
}

function IndexPanel() {
  const s = useWorld();
  const { mode, scope, select } = useGame();
  const [query, setQuery] = useState('');
  const q = normal(query);
  const match = (t: string) => normal(t).includes(q);
  const everyone = Object.values(s.entities).flatMap((e) => {
    if (scope && districtAt(e) !== scope) return [];
    const v = viewEntity(e, mode);
    return v && v.look !== 'corvo' && (match(v.name) || match(v.type)) ? [{ e, v }] : [];
  });
  const group = (kind: string) =>
    everyone
      .filter(({ v }) => v.kind === kind)
      .sort((a, b) => a.v.type.localeCompare(b.v.type) || a.v.name.localeCompare(b.v.name));
  const list = (items: ReturnType<typeof group>, limit: number) => (
    <ul className="lista curta">
      {items.slice(0, limit).map(({ e, v }) => (
        <li key={v.id}>
          <button
            type="button"
            className="linha"
            onClick={() => select({ type: 'entidade', id: v.id }, e)}
          >
            <span>{v.name}</span>
            <small>{v.type}</small>
          </button>
        </li>
      ))}
      {items.length > limit && <li>E mais {items.length - limit}. Refine a busca.</li>}
      {!items.length && <li>Ninguém encontrado.</li>}
    </ul>
  );
  return (
    <>
      <Field label="Procurar por nome, ofício ou espécie">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <ScopeSelect />
      {!scope && (
        <>
          <Section title="Bairros">
            <ul className="lista curta">
              {DISTRICT_IDS.filter((d) => match(districtName(d))).map((d) => (
                <li key={d}>
                  <button
                    type="button"
                    className="linha"
                    onClick={() => select({ type: 'bairro', id: d }, DISTRICTS[d].label)}
                  >
                    <span>{districtName(d)}</span>
                    <small>{DISTRICTS[d].sector}</small>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Locais e estações">
            <ul className="lista curta">
              {PLACES.filter((p) => match(p.name)).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="linha"
                    onClick={() => select({ type: 'local', id: p.id }, p.at)}
                  >
                    <span>{p.name}</span>
                    <small>{p.subtitle}</small>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
      <Section title={`Criaturas (${group('criatura').length})`}>
        {list(group('criatura'), 60)}
      </Section>
      <Section title={`Pessoas (${group('pessoa').length})`}>{list(group('pessoa'), 60)}</Section>
      {!scope && <Section title="Transportes">{list(group('transporte'), 30)}</Section>}
    </>
  );
}

function PopulationSection() {
  const s = useWorld();
  const mode = useGame((g) => g.mode);
  const { groups, involved, toggleGroup, setGroups, set } = usePreferences();
  const count = new Map<GroupId, number>();
  for (const e of Object.values(s.entities)) {
    const look = e.inside || e.aboard ? null : lookOf(e, mode);
    const group = look && groupOf(look);
    if (group) count.set(group, (count.get(group) ?? 0) + 1);
  }
  return (
    <Section title="População">
      <p>
        A cidade continua viva mesmo oculta. Clique em um setor para ver quem está nele, ou ligue um
        grupo na cidade toda.
      </p>
      <div className="populacao">
        {GROUP_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={groups[id]}
            aria-label={GROUPS[id].name}
            onClick={() => toggleGroup(id)}
          >
            <img src={iconUrl(id === 'criaturas' ? 'vampiro' : GROUPS[id].looks[0])} alt="" />
            <span>{GROUPS[id].name}</span>
            <small>{count.get(id) ?? 0} na rua</small>
          </button>
        ))}
      </div>
      <div className="acoes">
        <button type="button" onClick={() => setGroups(true)}>
          Mostrar todos
        </button>
        <button type="button" onClick={() => setGroups(false)}>
          Ocultar todos
        </button>
      </div>
      <label>
        <input
          type="checkbox"
          checked={involved}
          onChange={(e) => set({ involved: e.target.checked })}
        />{' '}
        Mostrar sempre quem está em um caso
      </label>
    </Section>
  );
}

function FiltersPanel() {
  const { filters, toggleFilter, reducedEffects, sound, volume, set } = usePreferences();
  return (
    <>
      <PopulationSection />
      <fieldset className="opcoes">
        <legend>Mostrar no mapa</legend>
        {(Object.keys(FILTERS) as FilterId[]).map((id) => (
          <label key={id}>
            <input type="checkbox" checked={filters[id]} onChange={() => toggleFilter(id)} />{' '}
            {FILTERS[id]}
          </label>
        ))}
      </fieldset>
      <fieldset className="opcoes">
        <legend>Conforto</legend>
        <label>
          <input
            type="checkbox"
            checked={reducedEffects}
            onChange={(e) => set({ reducedEffects: e.target.checked })}
          />{' '}
          Efeitos reduzidos
        </label>
        <label>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => set({ sound: e.target.checked })}
          />{' '}
          Sons da cidade
        </label>
        <Field label="Volume">
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            disabled={!sound}
            onChange={(e) => set({ volume: Number(e.target.value) })}
          />
        </Field>
      </fieldset>
      <Section title="Ouvir cada som">
        <div className="acoes">
          {(Object.keys(SOUNDS) as SoundId[]).map((id) => (
            <button key={id} type="button" onClick={() => previewSound(id)}>
              {SOUNDS[id].name}
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}

function ChroniclePanel() {
  const s = useWorld();
  const { mode, scope, select } = useGame();
  const [tab, setTab] = useState<'noticias' | 'edicao' | 'boatos'>('noticias');
  const [gravity, setGravity] = useState(0);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(40);
  const q = normal(query);
  const entries = publicLog(s, mode)
    .filter(
      (l) =>
        (!scope || l.districtId === scope) &&
        l.gravity >= gravity &&
        (!q || normal(`${l.title} ${l.text} ${l.where}`).includes(q)),
    )
    .reverse();
  const edition = s.editions.at(-1);
  return (
    <>
      <div className="abas" role="group" aria-label="Seções do jornal">
        {(
          [
            ['noticias', 'Notícias'],
            ['edicao', 'Edição do dia'],
            ['boatos', 'Boatos'],
          ] as const
        ).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 'edicao' &&
        (edition ? (
          <article className="edicao">
            <p>{edition.day}</p>
            <h3>{edition.headline}</h3>
            {edition.items.map((i) => (
              <p key={i}>{i}</p>
            ))}
          </article>
        ) : (
          <p>A primeira edição sai às 6h da manhã.</p>
        ))}
      {tab === 'boatos' && (
        <>
          <ScopeSelect />
          <ul className="rumores">
            {s.rumors
              .filter((r) => !scope || r.districtId === scope)
              .slice()
              .reverse()
              .map((r) => (
                <li key={r.id}>
                  {r.text}{' '}
                  <small>
                    {districtName(r.districtId)}, {formatTime(r.clock)}
                  </small>
                  {mode === 'mestre' && <Secret>{r.truth}</Secret>}
                </li>
              ))}
          </ul>
        </>
      )}
      {tab === 'noticias' && (
        <>
          <div className="dupla">
            <ScopeSelect />
            <Field label="Gravidade mínima">
              <select value={gravity} onChange={(e) => setGravity(Number(e.target.value))}>
                {GRAVITY.map((g, i) => (
                  <option key={g} value={i}>
                    {g}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Procurar nas notícias">
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </Field>
          <ol className="noticias">
            {entries.slice(0, limit).map((l) => (
              <li key={l.id}>
                <p className="data">
                  {formatTime(l.clock)}, {formatDate(l.clock)} <GravityMark level={l.gravity} />
                </p>
                <button
                  type="button"
                  className="ligacao"
                  onClick={() =>
                    select(
                      l.eventId && s.events[l.eventId]
                        ? { type: 'evento', id: l.eventId }
                        : l.districtId
                          ? { type: 'bairro', id: l.districtId }
                          : null,
                      l,
                    )
                  }
                >
                  {l.title}
                </button>
                {!l.public && <em> (só o Mestre sabe)</em>}
                <p>
                  {l.text} <small>{l.where}</small>
                </p>
              </li>
            ))}
            {!entries.length && <li>Nada publicado com esses critérios.</li>}
          </ol>
          {entries.length > limit && (
            <button type="button" className="botao" onClick={() => setLimit(limit + 60)}>
              Ver notícias mais antigas
            </button>
          )}
        </>
      )}
    </>
  );
}

const CASE_STATUS = {
  aberto: 'Em aberto',
  solucionado: 'Solucionado',
  erro: 'Acusação errada',
  arquivado: 'Arquivado',
};

function CasesPanel() {
  const s = useWorld();
  const { mode, command, select } = useGame();
  const missions = s.missions.filter((m) => mode === 'mestre' || m.visible);
  const cases = [...s.cases]
    .sort(
      (a, b) =>
        Number(b.status === 'aberto') - Number(a.status === 'aberto') || b.opened - a.opened,
    )
    .slice(0, 12);
  return (
    <>
      <p>
        Mande investigadores buscar pistas e compare-as com os suspeitos. Um inocente sempre difere
        do culpado em pelo menos duas características.
      </p>
      {missions.length > 0 && (
        <Section title="Missões">
          <ul className="lista">
            {missions.map((m) => (
              <li key={m.id}>
                <strong>{m.title}</strong>{' '}
                <small>
                  {districtName(m.districtId)}, {m.status}
                </small>
                <p>{m.text}</p>
                {mode === 'mestre' && (
                  <div className="acoes">
                    <button
                      type="button"
                      onClick={() =>
                        command({
                          type: 'missao',
                          missionId: m.id,
                          visible: !m.visible,
                          status: m.status,
                        })
                      }
                    >
                      {m.visible ? 'Esconder dos jogadores' : 'Mostrar aos jogadores'}
                    </button>
                    {m.status === 'aberta' && (
                      <button
                        type="button"
                        onClick={() =>
                          command({
                            type: 'missao',
                            missionId: m.id,
                            visible: m.visible,
                            status: 'cumprida',
                          })
                        }
                      >
                        Cumprida
                      </button>
                    )}
                    {m.status === 'aberta' && (
                      <button
                        type="button"
                        onClick={() =>
                          command({
                            type: 'missao',
                            missionId: m.id,
                            visible: m.visible,
                            status: 'fracassada',
                          })
                        }
                      >
                        Fracassada
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {!cases.length && (
        <p>Nenhum caso aberto. Desaparecimentos e assassinatos abrem investigações.</p>
      )}
      {cases.map((c) => {
        const found = c.clues.filter((k) => k.found);
        const who = c.investigatorId ? s.entities[c.investigatorId] : undefined;
        return (
          <article key={c.id} className="caso">
            <h3>
              <button
                type="button"
                className="ligacao"
                onClick={() =>
                  select(
                    c.eventId && s.events[c.eventId]
                      ? { type: 'evento', id: c.eventId }
                      : { type: 'bairro', id: c.districtId },
                    c,
                  )
                }
              >
                {c.title}
              </button>
            </h3>
            <p>
              <small>
                {CASE_STATUS[c.status]}, aberto às {formatTime(c.opened)}
                {c.status === 'aberto'
                  ? `, esfria em ${Math.ceil((c.deadline - s.tick) / 60)} h`
                  : ''}
              </small>
            </p>
            {c.status !== 'aberto' ? (
              <p>{c.outcome}</p>
            ) : (
              <>
                <h4>
                  Pistas ({found.length} de {c.clues.length})
                </h4>
                <ul className="rumores">
                  {found.map((k) => (
                    <li key={k.trait}>
                      <strong>{k.source}:</strong> {k.text}
                    </li>
                  ))}
                  {!found.length && <li>Nenhuma pista ainda.</li>}
                </ul>
                <button
                  type="button"
                  className="botao"
                  disabled={Boolean(who) || found.length === c.clues.length}
                  onClick={() => command({ type: 'buscar-pista', caseId: c.id })}
                >
                  {who ? `${who.name} está no caso` : 'Buscar pista'}
                </button>
                <h4>Suspeitos</h4>
                <ul className="suspeitos">
                  {c.suspects.map((x) => (
                    <li key={x.id} className={x.discarded ? 'riscado' : ''}>
                      <strong>{x.name}</strong>
                      {mode === 'mestre' && x.id === c.culprit && <em> (culpado)</em>}
                      <Facts items={TRAITS.map((t, i) => [t.name, x.traits[i]] as const)} />
                      <div className="acoes">
                        <button
                          type="button"
                          onClick={() =>
                            command({ type: 'descartar-suspeito', caseId: c.id, suspectId: x.id })
                          }
                        >
                          {x.discarded ? 'Reconsiderar' : 'Descartar'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.confirm(`Acusar ${x.name}? O caso será encerrado.`) &&
                            command({ type: 'acusar', caseId: c.id, suspectId: x.id })
                          }
                        >
                          Acusar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </article>
        );
      })}
    </>
  );
}

const relation = (n: number) =>
  n > 50 ? 'aliada' : n > 15 ? 'cordial' : n > -15 ? 'neutra' : n > -50 ? 'tensa' : 'inimiga';

function FactionMaster({ id }: { id: FactionId }) {
  const s = useWorld();
  const { command } = useGame.getState();
  const f = s.factions[id];
  const [district, setDistrict] = useState<DistrictId>('altacoroa');
  const change = (patch: { resources?: number; reputation?: number; stance?: Stance }) =>
    command({
      type: 'faccao',
      factionId: id,
      resources: Math.round(f.resources),
      reputation: Math.round(f.reputation),
      stance: f.stance,
      ...patch,
    });
  return (
    <div className="mestre">
      <Field label="Postura">
        <select value={f.stance} onChange={(e) => change({ stance: e.target.value as Stance })}>
          <option value="normal">Normal</option>
          <option value="agressiva">Agressiva</option>
          <option value="recolhida">Recolhida</option>
        </select>
      </Field>
      <div className="acoes">
        <button
          type="button"
          onClick={() => change({ resources: Math.min(100, Math.round(f.resources) + 15) })}
        >
          Dar recursos
        </button>
        <button
          type="button"
          onClick={() => change({ resources: Math.max(0, Math.round(f.resources) - 15) })}
        >
          Tirar recursos
        </button>
        <button type="button" onClick={() => command({ type: 'operacao', factionId: id })}>
          Ordenar operação
        </button>
      </div>
      <div className="dupla">
        <Field label="Influência em">
          <select value={district} onChange={(e) => setDistrict(e.target.value as DistrictId)}>
            {DISTRICT_IDS.map((d) => (
              <option key={d} value={d}>
                {districtName(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Parcela">
          <select
            value={Math.round(f.influence[district] * 10) / 10}
            onChange={(e) =>
              command({
                type: 'influencia',
                factionId: id,
                districtId: district,
                value: Number(e.target.value),
              })
            }
          >
            {[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((n) => (
              <option key={n} value={n}>
                {n * 100}%
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}

function FactionsPanel() {
  const s = useWorld();
  const mode = useGame((g) => g.mode);
  const shown = FACTION_IDS.filter((f) => mode === 'mestre' || !FACTIONS[f].secret);
  return shown.map((id) => {
    const f = s.factions[id];
    const strong = DISTRICT_IDS.filter((d) => f.influence[d] >= 0.15).sort(
      (a, b) => f.influence[b] - f.influence[a],
    );
    return (
      <article key={id} className="caso">
        <img className="emblema" src={iconUrl(FACTION_ICON[id])} alt="" />
        <h3>{FACTIONS[id].name}</h3>
        <p>
          <em>{FACTIONS[id].motto}</em>
        </p>
        <p>{FACTIONS[id].text}</p>
        <Facts
          items={[
            [
              'Reputação',
              `${f.reputation > 15 ? 'Respeitada' : f.reputation < -15 ? 'Malvista' : 'Discutida'}${mode === 'mestre' ? ` (${Math.round(f.reputation)})` : ''}`,
            ],
            f.reputationCause ? ['Último motivo', f.reputationCause] : null,
            ['Domínio', strong.map(districtName).join(', ') || 'Nenhum bairro'],
            mode === 'mestre'
              ? [
                  'Recursos',
                  <meter key="r" min={0} max={100} value={f.resources} aria-label="Recursos" />,
                ]
              : null,
            mode === 'mestre' ? ['Operação', f.operation] : null,
            [
              'Relações',
              shown
                .filter((o) => o !== id)
                .map((o) => `${FACTIONS[o].name}: ${relation(f.relations[o])}`)
                .join('; '),
            ],
          ]}
        />
        {mode === 'mestre' && <FactionMaster id={id} />}
      </article>
    );
  });
}

function ArchivePanel() {
  const { campaign, save, load, start, exportJson, importJson, toast, set } = useGame();
  const [saves, setSaves] = useState<Pick<SaveEnvelope, 'campaignId' | 'name' | 'savedAt'>[]>([]);
  const [name, setName] = useState(campaign);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () =>
    void db
      .listCampaigns()
      .then(setSaves, () => toast('O armazenamento do navegador não está disponível.', true));
  useEffect(refresh, [toast]);
  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
    link.download = `londres-1859-${normal(campaign).replace(/[^a-z0-9]+/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <>
      <p>
        A cidade é salva sozinha a cada minuto, neste navegador. Exporte de vez em quando: limpar os
        dados do navegador apaga as campanhas.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const title = name.trim();
          if (!title) return;
          set({ campaign: title });
          if (await save(`campanha-${Date.now()}`, title)) toast(`Campanha salva: ${title}`);
          refresh();
        }}
      >
        <Field label="Nome da campanha">
          <input value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="acoes">
          <button type="submit">Salvar cópia</button>
          <button type="button" onClick={download}>
            Exportar arquivo
          </button>
          <button type="button" onClick={() => file.current?.click()}>
            Importar arquivo
          </button>
          <button
            type="button"
            onClick={() =>
              window.confirm(
                'Começar uma cidade nova? O salvamento automático será substituído. Salve uma cópia antes, se quiser guardar esta.',
              ) && start(Date.now() % 2 ** 31, 'Nova campanha')
            }
          >
            Começar cidade nova
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Arquivo de campanha"
          onChange={async (e) => {
            const chosen = e.target.files?.[0];
            e.target.value = '';
            if (chosen) await importJson(await chosen.text());
            refresh();
          }}
        />
      </form>
      <Section title="Campanhas guardadas">
        <ul className="lista">
          {saves.map((x) => (
            <li key={x.campaignId}>
              <strong>{x.campaignId === AUTOSAVE_ID ? `Automático: ${x.name}` : x.name}</strong>{' '}
              <small>{new Date(x.savedAt).toLocaleString('pt-BR')}</small>
              <div className="acoes">
                <button type="button" onClick={() => load(x.campaignId)}>
                  Abrir
                </button>
                {x.campaignId !== AUTOSAVE_ID && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm(`Apagar "${x.name}"? Não dá para desfazer.`)) {
                        await db.campaigns.delete(x.campaignId);
                        refresh();
                      }
                    }}
                  >
                    Apagar
                  </button>
                )}
              </div>
            </li>
          ))}
          {!saves.length && <li>Nenhuma ainda.</li>}
        </ul>
      </Section>
    </>
  );
}

export const PANEL_TITLES = {
  indice: 'Índice',
  filtros: 'Filtros e conforto',
  cronicas: 'Crônicas de Londres',
  casos: 'Investigações',
  faccoes: 'Organizações',
  arquivo: 'Arquivo',
  mestre: 'Mesa do Mestre',
} as const;

export function InfoPanel({ children }: { children: React.ReactNode }) {
  const panel = useGame((g) => g.panel);
  const set = useGame((g) => g.set);
  if (!panel) return null;
  return (
    <Sheet
      key={panel}
      title={PANEL_TITLES[panel]}
      subtitle={panel === 'cronicas' ? 'Uma cidade. Mil histórias. Inúmeros segredos.' : undefined}
      side="esquerda"
      focusKey={panel}
      onClose={() => set({ panel: null, scope: null })}
    >
      {panel === 'indice' && <IndexPanel />}
      {panel === 'filtros' && <FiltersPanel />}
      {panel === 'cronicas' && <ChroniclePanel />}
      {panel === 'casos' && <CasesPanel />}
      {panel === 'faccoes' && <FactionsPanel />}
      {panel === 'arquivo' && <ArchivePanel />}
      {panel === 'mestre' && children}
    </Sheet>
  );
}
