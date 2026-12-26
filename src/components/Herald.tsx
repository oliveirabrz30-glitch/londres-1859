import { useEffect, useState } from 'react';
import { formatTime } from '../engines/time';
import { publicLog } from '../simulation/visibility';
import { sim, useGame } from '../stores/game';
import { usePreferences } from '../stores/preferences';
import type { LogEntry } from '../types/world';
import { GRAVITY } from './ui';

/** Tempo em cena, e o intervalo mínimo entre dois avisos quando a cidade corre depressa. */
const STAY = 7000;
const GAP = 3500;

/** Pregão: uma linha discreta sob o relógio quando sai notícia. */
export function Herald() {
  const [item, setItem] = useState<LogEntry | null>(null);
  const on = usePreferences((p) => p.filters.avisos);
  const { mode, select, set } = useGame();

  useEffect(() => {
    let state = sim.state;
    let seen = state.log.at(-1)?.id ?? 0;
    let since = -GAP;
    let waiting: LogEntry | null = null;
    let current = 0;
    const check = () => {
      const now = performance.now();
      const { mode, panel, news } = useGame.getState();
      if (sim.state !== state) {
        // Outra campanha, ou ordem desfeita: o que já estava escrito não é novidade.
        state = sim.state;
        seen = state.log.at(-1)?.id ?? 0;
        waiting = null;
        current = 0;
        setItem(null);
      }
      const last = state.log.at(-1)?.id ?? 0;
      if (last > seen) {
        const fresh = publicLog(state, mode).filter((l) => l.id > seen);
        seen = last;
        // Várias de uma vez: fica a mais grave e, no empate, a mais nova.
        for (const l of fresh) if (!waiting || l.gravity >= waiting.gravity) waiting = l;
        if (fresh.length && !news && panel !== 'cronicas') useGame.setState({ news: true });
      }
      if (panel === 'cronicas' && news) useGame.setState({ news: false });
      if (waiting && now - since > GAP) {
        current = waiting.id;
        since = now;
        setItem(waiting);
        waiting = null;
      } else if (current && now - since > STAY) {
        current = 0;
        setItem(null);
      }
    };
    const stop = useGame.subscribe(check);
    // Com o tempo parado o jogo não avisa mudanças, mas a linha precisa sair de cena.
    const timer = setInterval(check, 1000);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);

  // A segunda condição vale para quem troca de modo com um segredo em cena.
  if (!on || !item || (mode === 'jogador' && !item.public)) return null;
  const open = () => {
    setItem(null);
    const event = item.eventId ? sim.state.events[item.eventId] : undefined;
    if (event && (mode === 'mestre' || event.public))
      select({ type: 'evento', id: event.id }, { x: item.x, y: item.y });
    else set({ panel: 'cronicas', scope: null });
  };
  return (
    <button key={item.id} type="button" className="pregao" onClick={open}>
      <span className={`gravidade gravidade-${item.gravity}`}>
        <span className="sr-only">
          Notícia de gravidade {GRAVITY[item.gravity].toLowerCase()}:{' '}
        </span>
      </span>
      <span className="pregao-texto">
        {formatTime(item.clock)} — {item.title}, {item.where}
      </span>
    </button>
  );
}
