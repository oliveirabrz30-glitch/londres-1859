import { Minus, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { iconUrl } from '../render/icons';
import { SHEET_SIZES, usePreferences, type Side } from '../stores/preferences';
import type { Gravity } from '../types/world';

export const GRAVITY = ['Baixa', 'Moderada', 'Alta', 'Extrema'] as const;

export function GravityMark({ level }: { level: Gravity }) {
  return <span className={`gravidade gravidade-${level}`}>{GRAVITY[level]}</span>;
}

export function Sheet({
  title,
  subtitle,
  icon,
  side,
  onClose,
  children,
  focusKey,
}: {
  title: string;
  subtitle?: string | undefined;
  icon?: string | undefined;
  side: Side;
  onClose: () => void;
  children: ReactNode;
  focusKey: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const still = usePreferences((p) => p.reducedEffects);
  const { size, opacity } = usePreferences((p) => p.sheets[side]);
  const setSheet = usePreferences((p) => p.setSheet);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [focusKey]);
  return (
    <motion.section
      initial={still ? false : { opacity: 0, x: side === 'esquerda' ? -28 : 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={`folha folha-${side}`}
      data-transparente={opacity < 1}
      data-tamanho={SHEET_SIZES[size]}
      aria-label={title}
    >
      {/* Só o papel fica transparente; a escrita continua firme. */}
      <div className="folha-papel" style={{ opacity }} aria-hidden />
      <header className="folha-topo">
        {icon && <img className="retrato" src={iconUrl(icon)} alt="" />}
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {subtitle && <p>{subtitle}</p>}
        <button type="button" className="fechar" onClick={onClose} aria-label={`Fechar ${title}`}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className="folha-ajustes">
        <button
          type="button"
          aria-label="Diminuir janela"
          disabled={size === 0}
          onClick={() => setSheet(side, { size: size - 1 })}
        >
          <Minus size={16} aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Aumentar janela"
          disabled={size === SHEET_SIZES.length - 1}
          onClick={() => setSheet(side, { size: size + 1 })}
        >
          <Plus size={16} aria-hidden />
        </button>
        <label>
          Opacidade
          <input
            type="range"
            aria-label="Opacidade da janela"
            min={0.3}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setSheet(side, { opacity: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="folha-corpo">{children}</div>
    </motion.section>
  );
}

export function Facts({ items }: { items: (readonly [string, ReactNode] | null)[] }) {
  return (
    <dl className="fatos">
      {items.map(
        (item) =>
          item && (
            <div key={item[0]}>
              <dt>{item[0]}</dt>
              <dd>{item[1]}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="trecho">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function Secret({ children }: { children: ReactNode }) {
  return (
    <p className="segredo">
      <strong>Segredo do Mestre. </strong>
      {children}
    </p>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{label}</span>
      {children}
    </label>
  );
}
