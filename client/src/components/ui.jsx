export function Card({ children }) {
  return <div className="mx-auto w-full max-w-xl">{children}</div>;
}

export function Title({ kicker, children, sub }) {
  return (
    <div className="mb-6">
      {kicker && <p className="mb-2 text-xs uppercase text-accent">{kicker}</p>}
      <h1 className="font-serif text-4xl leading-none sm:text-6xl">{children}</h1>
      {sub && <p className="mt-4 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-paper text-ink hover:bg-white',
    ghost: 'border border-line text-paper hover:border-paper',
  };
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 px-5 text-sm uppercase transition-colors active:translate-y-px disabled:opacity-40 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Chip({ selected, children, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-10 border px-3 text-xs uppercase transition-colors ${
        selected ? 'border-paper bg-paper text-ink' : 'border-line text-paper hover:border-paper'
      }`}
    >
      {children}
    </button>
  );
}

/** One line of an on-screen TV menu. */
export function MenuRow({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`group relative flex min-h-13 w-full items-center gap-4 border-b border-line py-2 text-left transition-colors hover:border-paper aria-pressed:border-accent aria-pressed:text-accent ${className}`}
      {...props}
    >
      <span
        aria-hidden
        className="absolute -left-4 text-xs text-accent opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-pressed:opacity-100"
      >
        ▶
      </span>
      {children}
    </button>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-4 border border-accent px-4 py-3 text-sm">
      {children}
    </p>
  );
}

export function BackLink({ onClick, children = 'Back' }) {
  return (
    <button type="button" onClick={onClick} className="mb-4 inline-flex min-h-10 items-center gap-2 text-xs uppercase text-muted hover:text-paper">
      <span aria-hidden>◀</span> {children}
    </button>
  );
}
