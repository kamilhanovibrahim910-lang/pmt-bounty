import React, { Component, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import { api, IS_STATIC_MODE } from './api/client';
import { TournamentData } from './types';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { MatchPage } from './pages/MatchPage';
import { PlayerPage } from './pages/PlayerPage';
import { MatchesPage } from './pages/MatchesPage';
import { TournamentPage } from './pages/TournamentPage';
import { StatsPage } from './pages/StatsPage';
import { TeamsPage, TeamDetailPage } from './pages/TeamsPage';
import { AdminPage } from './pages/AdminPage';

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-dvh bg-[#1b1f23] text-[#e4e8ec] flex items-center justify-center p-4">
          <div className="hltv-box p-6 max-w-lg w-full space-y-3">
            <h1 className="text-base font-bold text-[#f28b8b]">Ошибка отображения страницы</h1>
            <p className="text-xs text-[#9aa5b1] break-words">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-4 py-2 rounded bg-[#4a88c7] text-white text-xs font-bold"
            >
              Перезагрузить главную
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [data, setData] = useState<TournamentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [tournament, auth] = await Promise.all([api.getTournament(), api.getAuthMe()]);
      setData(tournament);
      setIsAdmin(auth.authenticated);
      setAdminUsername(auth.username);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить данные турнира');
    }
  }, []);

  useEffect(() => {
    loadAll();
    if (IS_STATIC_MODE) return;
    const timer = setInterval(() => {
      loadAll();
    }, 5000);
    return () => clearInterval(timer);
  }, [loadAll]);

  if (error) {
    return (
      <div className="min-h-dvh bg-[#1b1f23] text-[#e4e8ec] flex items-center justify-center p-4">
        <div className="hltv-box p-6 max-w-md w-full text-center space-y-3">
          <h1 className="text-base font-bold text-[#f28b8b]">Ошибка подключения к серверу</h1>
          <p className="text-xs text-[#9aa5b1]">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="px-4 py-2 rounded bg-[#4a88c7] text-white text-xs font-bold"
          >
            Повторить попытку
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-dvh bg-[#1b1f23] text-[#9aa5b1] flex items-center justify-center text-xs">
        Загрузка статистики SCHOOL.HLTV...
      </div>
    );
  }

  const Router = IS_STATIC_MODE ? HashRouter : BrowserRouter;

  return (
    <ErrorBoundary>
      <Router>
        <Layout data={data} isAdmin={isAdmin} adminUsername={adminUsername}>
          <Routes>
            <Route path="/" element={<HomePage data={data} />} />
            <Route path="/matches" element={<MatchesPage data={data} mode="matches" />} />
            <Route path="/results" element={<MatchesPage data={data} mode="results" />} />
            <Route path="/matches/:id" element={<MatchPage data={data} />} />
            <Route path="/tournament" element={<TournamentPage data={data} />} />
            <Route path="/stats" element={<StatsPage data={data} />} />
            <Route path="/players/:id" element={<PlayerPage data={data} />} />
            <Route path="/teams" element={<TeamsPage data={data} />} />
            <Route path="/teams/:id" element={<TeamDetailPage data={data} />} />
            <Route
              path="/admin"
              element={
                <AdminPage
                  data={data}
                  isAdmin={isAdmin}
                  adminUsername={adminUsername}
                  onRefresh={loadAll}
                  onAuthChange={(auth) => {
                    setIsAdmin(auth.authenticated);
                    setAdminUsername(auth.username);
                  }}
                />
              }
            />
          </Routes>
        </Layout>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
