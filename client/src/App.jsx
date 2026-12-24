import { AnimatePresence } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import LoginCard from './cards/LoginCard.jsx';
import ModeCard from './cards/ModeCard.jsx';
import PlatformsCard from './cards/PlatformsCard.jsx';
import QuizCard from './cards/QuizCard.jsx';
import ResultsCard from './cards/ResultsCard.jsx';
import TagsCard from './cards/TagsCard.jsx';
import ProfileDrawer from './components/ProfileDrawer.jsx';
import TvScreen from './components/TvScreen.jsx';
import { requestLabels } from './labels.js';

const CHANNELS = {
  boot: { number: 1, label: '' },
  login: { number: 1, label: 'Sign in' },
  platforms: { number: 2, label: 'Platforms' },
  mode: { number: 3, label: 'Tonight' },
  tags: { number: 4, label: 'Tags' },
  quiz: { number: 5, label: 'Quiz' },
  results: { number: 6, label: 'Your discs' },
};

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
  const [question, setQuestion] = useState(0);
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
  else if (step === 'quiz' && catalog) view = <QuizCard quiz={catalog.quiz} onQuestion={setQuestion} onSubmit={getPicks} onBack={restart} />;
  else if (step === 'results')
    view = (
      <ResultsCard
        loading={loading}
        result={result}
        demo={status.demo}
        asked={requestLabels(request, catalog)}
        error={error}
        onFeedback={feedback}
        onReshuffle={() => getPicks(request, true)}
        onRestart={restart}
        onOpenProfile={() => setDrawer(true)}
      />
    );

  const asked = requestLabels(request, catalog);

  return (
    <TvScreen
      channel={{ id: step, ...CHANNELS[step] }}
      countdown={step === 'quiz' && catalog ? catalog.quiz.length - question : null}
      label={step === 'results' && asked.length ? asked.join(' · ') : CHANNELS[step].label}
      onHome={user ? restart : undefined}
      onProfile={user ? () => setDrawer(true) : undefined}
      overlay={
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
      }
    >
      {step === 'results' ? (
        view
      ) : (
        <div className="flex min-h-full flex-col justify-center px-5 py-6 sm:px-10">
          {user && status.demo && (
            <p className="mb-6 text-center text-xs text-muted">
              Sample data: these titles are made-up placeholders. Add a TMDB API key to see the real catalog.
            </p>
          )}
          {view}
        </div>
      )}
    </TvScreen>
  );
}
