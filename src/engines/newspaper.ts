import type { TickContext } from './contracts';
import { formatDate, hourOf } from './time';

/** Às 6h sai a edição do dia, só com o que se tornou público. */
export function tickNewspaper({ s, newHour }: TickContext): void {
  if (!newHour || hourOf(s.clock) !== 6) return;
  const news = s.log
    .filter((l) => l.public && s.clock - l.clock <= 1440)
    .sort((a, b) => b.gravity - a.gravity || b.clock - a.clock);
  const [first, ...rest] = news;
  s.editions.push({
    day: formatDate(s.clock),
    headline: first ? `${first.title} — ${first.where}` : 'Noite sem ocorrências em Londres',
    items: first
      ? [first.text, ...rest.slice(0, 3).map((l) => `${l.title}: ${l.text}`)]
      : ['A redação estranha o silêncio.'],
  });
  if (s.editions.length > 30) s.editions.shift();
}
