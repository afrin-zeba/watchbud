import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import LoginCard from './cards/LoginCard.jsx';
import ModeCard from './cards/ModeCard.jsx';
import PlatformsCard from './cards/PlatformsCard.jsx';
import QuizCard from './cards/QuizCard.jsx';
import ResultsCard from './cards/ResultsCard.jsx';
import TagsCard from './cards/TagsCard.jsx';
import ProfileDrawer from './components/ProfileDrawer.jsx';

// Steps: boot → login → platforms → mode → tags | quiz → results
export default function App() {
  const [step, setStep] = useState('boot');
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState({ demo: false, personalised: true });
  const [catalog, setCatalog] = useState(null); // { quiz, tags }
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [editingPlatforms, setEditingPlatforms] = useState(false);

  const enter = useCallback((data) => {
    setUser(data.user);
    setStatus({ demo: data.demo, personalised: data.personalised });
    setStep(data.user.platforms.length ? 'mode' : 'platforms');
    api.quiz().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    api
      .me()
      .then(enter)
      .catch(() => setStep('login'));
  }, [enter]);

  async function getPicks(req, reshuffle = false) {
    setRequest(req);
    setStep('results');
    setLoading(true);
    setError('');
    try {
      setResult(await api.recommend({ ...req, reshuffle }));
    } catch (e) {
      setResult(null);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function pickMode(mode) {
    if (mode === 'surprise') getPicks({ mode: 'surprise' });
    else setStep(mode);
  }

  function feedback(pick, action, liked) {
    api
      .feedback({ action, liked, tmdb_id: pick.tmdb_id, media_type: pick.media_type, title: pick.title, year: pick.year })
      .catch((e) => setError(e.message));
    // Saved picks stay on screen; seen / rejected ones leave.
    if (action !== 'save') {
      setResult((r) => r && { ...r, picks: r.picks.filter((p) => !(p.tmdb_id === pick.tmdb_id && p.media_type === pick.media_type)) });
    }
  }

  async function logout() {
    await api.logout().catch(() => {});
    setDrawer(false);
    setUser(null);
    setResult(null);
    setStep('login');
  }

  const restart = () => {
    setResult(null);
    setError('');
    setStep('mode');
  };

  let view = null;
  if (step === 'login') view = <LoginCard onLogin={enter} />;
  else if (step === 'platforms')
    view = (
      <PlatformsCard
        user={user}
        onBack={editingPlatforms ? () => { setEditingPlatforms(false); setStep('mode'); } : null}
        onSaved={(u) => {
          setUser(u);
          setEditingPlatforms(false);
          setStep('mode');
        }}
      />
    );
  else if (step === 'mode') view = <ModeCard user={user} onPick={pickMode} onOpenProfile={() => setDrawer(true)} />;
  else if (step === 'tags' && catalog) view = <TagsCard tags={catalog.tags} onSubmit={getPicks} onBack={restart} />;
  else if (step === 'quiz' && catalog) view = <QuizCard quiz={catalog.quiz} onSubmit={getPicks} onBack={restart} />;
  else if (step === 'results')
    view = (
      <ResultsCard
        loading={loading}
        result={result}
        error={error}
        onFeedback={feedback}
        onReshuffle={() => getPicks(request, true)}
        onRestart={restart}
        onOpenProfile={() => setDrawer(true)}
      />
    );

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <button type="button" onClick={user ? restart : undefined} className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span aria-hidden>🍿</span>
          <span>
            watch<span className="accent-text">bud</span>
          </span>
        </button>
        {user && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setDrawer(true)}
            aria-label="Open profile"
            className="accent-gradient flex h-11 w-11 items-center justify-center rounded-full text-lg font-bold uppercase text-ink"
          >
            {user.name[0]}
          </motion.button>
        )}
      </header>

      {user && status.demo && (
        <p className="mx-4 mb-2 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-2 text-center text-xs text-gold sm:mx-auto sm:max-w-xl">
          Sample data: these titles are made-up placeholders. Add a TMDB API key to see the real catalog.
        </p>
      )}

      <main className={`flex flex-1 flex-col justify-center pb-10 ${step === 'results' ? 'sm:px-8' : 'px-4 sm:px-8'}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {view}
          </motion.div>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {drawer && user && (
          <ProfileDrawer
            user={user}
            onClose={() => setDrawer(false)}
            onUserChange={setUser}
            onLogout={logout}
            onEditPlatforms={() => {
              setDrawer(false);
              setEditingPlatforms(true);
              setStep('platforms');
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
