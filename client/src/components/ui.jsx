import { motion } from 'framer-motion';

export function Card({ children, wide = false, className = '' }) {
  return (
    <div
      className={`mx-auto w-full ${wide ? 'max-w-6xl' : 'max-w-xl'} rounded-3xl border border-line bg-surface/90 p-5 shadow-2xl shadow-black/40 backdrop-blur sm:p-8 ${className}`}
    >
      {children}
    </div>
  );
}

export function Title({ kicker, children, sub }) {
  return (
    <div className="mb-5">
      {kicker && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-accent">{kicker}</p>}
      <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{children}</h1>
      {sub && <p className="mt-2 text-sm text-muted sm:text-base">{sub}</p>}
    </div>
  );
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'accent-gradient text-ink font-semibold shadow-lg shadow-accent/20 disabled:opacity-40',
    ghost: 'border border-line bg-raised text-white hover:border-muted disabled:opacity-40',
    quiet: 'text-muted hover:text-white',
  };
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base transition-colors ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function Chip({ selected, children, onClick, className = '' }) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      whileTap={{ scale: 0.92 }}
      animate={{ scale: selected ? 1.04 : 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={`min-h-10 rounded-full border px-3.5 text-sm font-medium capitalize transition-colors ${
        selected ? 'accent-gradient border-transparent text-ink' : 'border-line bg-raised text-white hover:border-muted'
      } ${className}`}
    >
      {children}
    </motion.button>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-4 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {children}
    </p>
  );
}

export function BackLink({ onClick, children = 'Back' }) {
  return (
    <button type="button" onClick={onClick} className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm text-muted hover:text-white">
      <span aria-hidden>←</span> {children}
    </button>
  );
}
