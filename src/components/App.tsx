import {
  Archive,
  BookOpen,
  Crown,
  Eye,
  Filter,
  Newspaper,
  Pause,
  Play,
  Search,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect } from 'react';
import { formatDate, formatTime, moonName, moonPhase, periodOf } from '../engines/time';
import { WEATHER } from '../engines/weather';
import { iconUrl, WEATHER_ICON } from '../render/icons';
import { startAudio } from '../render/audio';
import { SPEEDS, startLoop, useGame, useWorld, type Panel } from '../stores/game';
import { usePreferences } from '../stores/preferences';
import { CityMap } from './CityMap';
import { Herald } from './Herald';
import { Balloon, Details } from './Details';
import { MasterPanel } from './MasterPanel';
import { InfoPanel, PANEL_TITLES } from './Panels';

function Moon({ phase }: { phase: number }) {
  // Parte iluminada: meia-lua fixa mais uma elipse que cresce ou encolhe.
  const waxing = phase < 0.5;
  const k = Math.cos(phase * 2 * Math.PI);
  const sweep = k > 0 === waxing ? 0 : 1;
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
      <circle cx="10" cy="10" r="8.500" fill="#2b1d12" />
      <path
        d={`M10 1.500A8.500 8.500 0 0 ${waxing ? 1 : 0} 10 18.500A${Math.abs(k) * 8.5} 8.500 0 0 ${sweep} 10 1.500z`}
        fill="#f3e3b0"
      />
      <circle cx="10" cy="10" r="8.500" fill="none" stroke="#5e4326" />
    </svg>
  );
}

function Clock() {
  const s = useWorld();
  const { running, speed, set } = useGame();
  return (
    <section className="relogio" aria-label="Relógio de Londres">
      <div className="hora">
        <time>{formatTime(s.clock)}</time>
        <span>
          {periodOf(s.clock)}, {formatDate(s.clock)}
        </span>
      </div>
      <p className="tempo">
        <Moon phase={moonPhase(s)} /> {moonName(s)}.{' '}
        <img className="clima" src={iconUrl(WEATHER_ICON[s.weather.kind])} alt="" />{' '}
        {WEATHER[s.weather.kind].name}, {Math.round(s.weather.temperature)} °C
      </p>
      <div className="ritmo" role="group" aria-label="Passagem do tempo">
        <button
          type="button"
          aria-label={running ? 'Pausar o tempo' : 'Continuar o tempo'}
          onClick={() => set({ running: !running })}
        >
          {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
        </button>
        {SPEEDS.map((v) => (
          <button
            key={v}
            type="button"
            aria-label={`Velocidade ${v} vezes`}
            aria-pressed={speed === v}
            onClick={() => set({ speed: v, running: true })}
          >
            {v}×
          </button>
        ))}
      </div>
    </section>
  );
}

const BUTTONS: { id: Panel; icon: typeof Search; label: string }[] = [
  { id: 'indice', icon: Search, label: 'Índice' },
  { id: 'cronicas', icon: Newspaper, label: 'Crônicas' },
  { id: 'casos', icon: BookOpen, label: 'Casos' },
  { id: 'faccoes', icon: Users, label: 'Organizações' },
  { id: 'filtros', icon: Filter, label: 'Filtros' },
  { id: 'arquivo', icon: Archive, label: 'Arquivo' },
];

function Dock() {
  const { panel, mode, news, set } = useGame();
  const { sound, set: prefer } = usePreferences();
  const toggle = (id: Panel) => set({ panel: panel === id ? null : id, scope: null });
  return (
    <nav className="barra" aria-label="Painéis">
      {BUTTONS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={panel === id}
          className={id === 'cronicas' && news ? 'com-noticia' : undefined}
          aria-label={PANEL_TITLES[id]}
          onClick={() => toggle(id)}
        >
          <Icon size={18} aria-hidden />
          <span>{label}</span>
        </button>
      ))}
      {mode === 'mestre' && (
        <button
          type="button"
          className="do-mestre"
          aria-pressed={panel === 'mestre'}
          aria-label="Mesa do Mestre"
          onClick={() => toggle('mestre')}
        >
          <Crown size={18} aria-hidden />
          <span>Mestre</span>
        </button>
      )}
      <button
        type="button"
        aria-pressed={sound}
        aria-label="Sons da cidade"
        onClick={() => prefer({ sound: !sound })}
      >
        {sound ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
        <span>Som</span>
      </button>
      <button
        type="button"
        className="modo"
        aria-label={mode === 'mestre' ? 'Mudar para o Modo Jogador' : 'Mudar para o Modo Mestre'}
        onClick={() =>
          set({
            mode: mode === 'mestre' ? 'jogador' : 'mestre',
            news: false,
            selected: null,
            hover: null,
            follow: null,
            placing: null,
            panel: panel === 'mestre' ? null : panel,
          })
        }
      >
        <Eye size={18} aria-hidden />
        <span>{mode === 'mestre' ? 'Modo Mestre' : 'Modo Jogador'}</span>
      </button>
    </nav>
  );
}

export function App() {
  const { ready, placing, toasts, set } = useGame();

  useEffect(() => {
    void useGame.getState().boot();
    const stopLoop = startLoop();
    const stopAudio = startAudio();
    // No celular as janelas dividem o mesmo lugar: o painel recém-aberto fica na frente.
    const stopStack = useGame.subscribe((now, before) => {
      if (now.panel && now.panel !== before.panel && now.selected && innerWidth <= 800)
        now.select(null);
    });
    const keys = (e: KeyboardEvent) => {
      const g = useGame.getState();
      const typing = (e.target as HTMLElement).closest(
        'input, select, textarea, button, [role=button]',
      );
      if (e.key === 'Escape') {
        if (g.placing) g.set({ placing: null });
        else if (g.selected) g.set({ selected: null, follow: null });
        else if (g.panel) g.set({ panel: null, scope: null });
      } else if (e.key === ' ' && !typing) {
        e.preventDefault();
        g.set({ running: !g.running });
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      stopLoop();
      stopStack();
      stopAudio();
      window.removeEventListener('keydown', keys);
    };
  }, []);

  return (
    <main className={`palco ${placing ? 'palco-mirando' : ''}`} data-pronto={ready}>
      <h1 className="sr-only">Londres 1859</h1>
      <CityMap />
      <Balloon />
      <Clock />
      <Herald />
      <InfoPanel>
        <MasterPanel />
      </InfoPanel>
      <Details />
      <Dock />
      {placing && (
        <div className="mira" role="status">
          {placing.label}. Clique no mapa.
          <button type="button" onClick={() => set({ placing: null })}>
            Cancelar
          </button>
        </div>
      )}
      <div className="avisos" role="status" aria-live="polite">
        {toasts.map((t) => (
          <p key={t.id} className={t.bad ? 'ruim' : ''}>
            {t.text}
          </p>
        ))}
      </div>
    </main>
  );
}
