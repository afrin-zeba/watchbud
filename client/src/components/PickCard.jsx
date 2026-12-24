import { useState } from 'react';

export const runtimeLabel = (p) => {
  if (p.media_type === 'tv') return p.seasons ? `${p.seasons} season${p.seasons > 1 ? 's' : ''}` : 'Series';
  if (!p.runtime) return 'Movie';
  const h = Math.floor(p.runtime / 60);
  const m = p.runtime % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};

function Row({ label, children, className = '' }) {
  return (
    <div className={`flex justify-between gap-6 border-t border-line py-1.5 ${className}`}>
      <dt className="shrink-0 uppercase text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/** The front disc's credits, or its plot once flipped: top left on laptops, under the disc on phones. */
export function SpecSheet({ pick, flipped }) {
  const people = [pick.director, ...pick.cast].filter(Boolean).join(', ');
  return (
    <div className="z-20 mt-4 w-full lg:absolute lg:left-10 lg:top-4 lg:mt-0 lg:w-60">
      <h2 className="mb-2 line-clamp-2 font-serif text-3xl leading-none lg:line-clamp-4 lg:text-4xl">{pick.title}</h2>
      {flipped ? (
        <div className="credits text-xs leading-relaxed">
          <p className="border-t border-line py-2">{pick.plot}</p>
          <p className="border-t border-line py-2 text-muted">
            {[...pick.genres.slice(0, 3), runtimeLabel(pick)].join(' / ')}
            {people && <span className="block lg:hidden">{people}</span>}
          </p>
        </div>
      ) : (
        <dl className="credits text-xs">
          {pick.director && (
            <Row label={pick.media_type === 'tv' ? 'Created by' : 'Directed by'} className="max-lg:hidden">
              {pick.director}
            </Row>
          )}
          {pick.year && <Row label="Year">{pick.year}</Row>}
          {pick.cast.length > 0 && (
            <Row label="Starring" className="max-lg:hidden">
              {pick.cast.map((name) => (
                <span key={name} className="block">{name}</span>
              ))}
            </Row>
          )}
          {pick.rating && (
            <Row label={pick.rating.source}>
              <span className="text-accent" aria-hidden>★</span> {pick.rating.value.toFixed(1)}
            </Row>
          )}
          {pick.platforms.length > 0 && (
            <Row label="Watch on">{pick.platforms.slice(0, 3).map((p) => p.name).join(', ')}</Row>
          )}
        </dl>
      )}
    </div>
  );
}

const action = 'min-h-11 border-b border-line px-1 uppercase transition-colors hover:border-paper sm:px-3';

/** Why it was picked, and what the viewer can do about it. */
export function Actions({ pick, counter, flipped, onFlip, saved, onFeedback }) {
  const [askLiked, setAskLiked] = useState(false);
  return (
    <div className="z-20 mx-auto w-full max-w-2xl pt-4 text-center text-xs lg:pt-6">
      {pick.why && (
        <p className="mb-2 font-serif text-xl leading-tight sm:text-2xl">
          <span className="mb-1 block font-sans text-xs uppercase text-accent">Why you</span>
          {pick.why}
        </p>
      )}
      <div className="flex min-h-11 items-center justify-between gap-2 sm:justify-center sm:gap-4">
        {askLiked ? (
          <>
            <span className="text-muted">Did you like it?</span>
            <button type="button" onClick={() => onFeedback(pick, 'seen', true)} className={action}>Yes</button>
            <button type="button" onClick={() => onFeedback(pick, 'seen', false)} className={action}>No</button>
            <button type="button" onClick={() => setAskLiked(false)} className={action}>Cancel</button>
          </>
        ) : (
          <>
            {/* Lights up to show the wheel has keyboard focus. */}
            <span className="hidden whitespace-nowrap text-muted group-focus-visible:text-accent sm:inline">◀ {counter} ▶</span>
            <button type="button" aria-pressed={flipped} onClick={onFlip} className={action}>Flip</button>
            <button
              type="button"
              disabled={saved}
              onClick={() => onFeedback(pick, 'save')}
              className={`${action} ${saved ? 'text-accent' : ''}`}
            >
              {saved ? 'Saved' : 'Save'}
            </button>
            <button type="button" onClick={() => setAskLiked(true)} className={action}>Seen it</button>
            <button type="button" onClick={() => onFeedback(pick, 'not_for_me')} className={action}>Not for me</button>
          </>
        )}
      </div>
    </div>
  );
}
