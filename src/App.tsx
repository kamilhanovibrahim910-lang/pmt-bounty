import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, HashRouter, Route, Routes, useLocation } from 'react-router-dom';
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

interface AppShellProps {
  data: TournamentData;
  isAdmin: boolean;
  adminUsername: string | null;
  onRefresh: () => Promise<void>;
  onAuthChange: (auth: { authenticated: boolean; username: string | null }) => void;
}

const AppShell: React.FC<AppShellProps> = ({
  data,
  isAdmin,
  adminUsername,
  onRefresh,
  onAuthChange,
}) => {
  const location = useLocation();

  useEffect(() => {
    if (IS_STATIC_MODE || location.pathname.startsWith('/admin')) return;
    const timer = setInterval(() => {
      onRefresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [location.pathname, onRefresh]);

  return (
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
              onRefresh={onRefresh}
              onAuthChange={onAuthChange}
            />
          }
        />
      </Routes>
    </Layout>
  );
};

export function App() {
  const [data, setData] = useState<TournamentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const lastTournamentJsonRef = useRef<string>('');

  const loadAll = useCallback(async () => {
    try {
      const [tournament, auth] = await Promise.all([api.getTournament(), api.getAuthMe()]);
      const serialized = JSON.stringify(tournament);
      if (serialized !== lastTournamentJsonRef.current) {
        lastTournamentJsonRef.current = serialized;
        setData(tournament);
      }
      setIsAdmin(auth.authenticated);
      setAdminUsername(auth.username);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить данные турнира');
    }
  }, []);

  useEffect(() => {
    loadAll();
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
        <AppShell
          data={data}
          isAdmin={isAdmin}
          adminUsername={adminUsername}
          onRefresh={loadAll}
          onAuthChange={(auth) => {
            setIsAdmin(auth.authenticated);
            setAdminUsername(auth.username);
          }}
        />
      </Router>
    </ErrorBoundary>
  );
}

export default App;
