import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Menu,
  X,
  Trophy,
  BarChart3,
  Calendar,
  CheckCircle2,
  Users,
  Newspaper,
  LogIn,
} from 'lucide-react';
import { TournamentData } from '../types';
import { TeamCrest } from './TeamCrest';

interface LayoutProps {
  data: TournamentData;
  isAdmin: boolean;
  adminUsername: string | null;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Главная', icon: Newspaper, end: true },
  { to: '/matches', label: 'Матчи', icon: Calendar },
  { to: '/results', label: 'Результаты', icon: CheckCircle2 },
  { to: '/tournament', label: 'PMT Bounty', icon: Trophy },
  { to: '/stats', label: 'Статистика', icon: BarChart3 },
  { to: '/teams', label: 'Команды', icon: Users },
];

export const Layout: React.FC<LayoutProps> = ({ data, isAdmin, adminUsername, children }) => {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { players: [], teams: [] };
    const teams = data.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.tag.toLowerCase().includes(q) ||
        t.classLabel.toLowerCase().includes(q)
    );
    const players = data.players.filter(
      (p) =>
        p.nickname.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.grade.toLowerCase().includes(q)
    );
    return { teams: teams.slice(0, 4), players: players.slice(0, 6) };
  }, [query, data.teams, data.players]);

  const teamById = useMemo(
    () => new Map(data.teams.map((t) => [t.id, t])),
    [data.teams]
  );

  const liveMatch = useMemo(
    () => data.matches.find((m) => m.status === 'live'),
    [data.matches]
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[#1b1f23] text-[#e4e8ec]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#4a88c7] focus:text-white focus:rounded"
      >
        Перейти к основному содержимому
      </a>

      {/* HLTV Signature Top Header */}
      <header className="sticky top-0 z-40 bg-[#2d3844] border-b border-[#14181c] shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
        <div className="max-w-[1180px] mx-auto px-3 sm:px-4 h-[50px] flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2 shrink-0 group"
              aria-label="BIL .hltv — На главную"
            >
              <img
                src={`${import.meta.env.BASE_URL}images/bil-logo.png`}
                alt="BIL .hltv"
                width={36}
                height={36}
                className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-white/15 shadow-sm bg-white"
              />
              <div className="leading-none">
                <div className="font-display text-[19px] font-bold tracking-tight text-white flex items-center gap-1">
                  <span>BIL</span>
                  <span className="text-[#5c9ce6]">.hltv</span>
                </div>
                <div className="text-[10px] font-semibold tracking-wider uppercase text-[#9aa5b1]">
                  {data.settings.shortName}
                </div>
              </div>
            </Link>

            {/* Desktop Primary Navigation */}
            <nav aria-label="Основная навигация" className="hidden lg:flex items-center h-[50px]">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative h-[50px] px-3 flex items-center gap-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-white bg-[#242e38]'
                        : 'text-[#cfd6de] hover:text-white hover:bg-[#354250]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#5c9ce6]"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Search & Admin Action */}
          <div className="flex items-center gap-2.5">
            {liveMatch && (
              <Link
                to={`/matches/${liveMatch.id}`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#d94f4f]/15 border border-[#d94f4f]/50 text-[#f28b8b] text-[11px] font-bold uppercase tracking-wide hover:bg-[#d94f4f]/25 transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-[#e04646] animate-pulse" aria-hidden="true" />
                <span>LIVE</span>
              </Link>
            )}

            <div ref={searchRef} className="relative hidden sm:block">
              <label htmlFor="global-search" className="sr-only">
                Поиск игроков и команд
              </label>
              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-[#9aa5b1] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="global-search"
                  type="search"
                  value={query}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Поиск игрока / команды..."
                  className="w-[180px] xl:w-[220px] pl-8 pr-2.5 py-1.5 bg-[#1e262f] border border-[#3e4b59] rounded-[3px] text-base sm:text-[12px] text-[#e4e8ec] placeholder:text-[#7e8b99] focus:border-[#5c9ce6]"
                />
              </div>

              {searchOpen && query.trim().length > 0 && (
                <div
                  role="region"
                  aria-label="Результаты поиска"
                  className="absolute right-0 mt-1.5 w-[290px] bg-[#262b30] border border-[#454e58] rounded-[3px] shadow-xl overflow-hidden z-50"
                >
                  {searchResults.teams.length === 0 && searchResults.players.length === 0 ? (
                    <div className="p-3 text-xs text-[#9aa5b1]">
                      Ничего не найдено по запросу «{query}»
                    </div>
                  ) : (
                    <div className="divide-y divide-[#363d45]">
                      {searchResults.teams.length > 0 && (
                        <div className="p-1.5">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9aa5b1]">
                            Команды
                          </div>
                          {searchResults.teams.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setQuery('');
                                navigate(`/teams/${t.id}`);
                              }}
                              className="w-full flex items-center justify-between px-2 py-1.5 text-left text-xs rounded hover:bg-[#333c46] text-[#e4e8ec]"
                            >
                              <span className="flex items-center gap-2 font-semibold">
                                <TeamCrest team={t} size={18} />
                                {t.name}
                              </span>
                              <span className="text-[11px] text-[#9aa5b1]">{t.classLabel}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.players.length > 0 && (
                        <div className="p-1.5">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9aa5b1]">
                            Игроки
                          </div>
                          {searchResults.players.map((p) => {
                            const tm = teamById.get(p.teamId);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setQuery('');
                                  navigate(`/players/${p.id}`);
                                }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-left text-xs rounded hover:bg-[#333c46] text-[#e4e8ec]"
                              >
                                <span className="flex items-center gap-2">
                                  <TeamCrest team={tm} size={16} />
                                  <span className="font-bold">{p.nickname}</span>
                                  <span className="text-[#9aa5b1]">{p.fullName}</span>
                                </span>
                                <span className="text-[11px] text-[#5c9ce6]">{p.grade}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              to="/admin"
              className={`btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-[12px] font-bold border transition-colors whitespace-nowrap ${
                isAdmin
                  ? 'bg-[#4ba83b]/20 border-[#4ba83b]/60 text-[#86e375] hover:bg-[#4ba83b]/30'
                  : 'bg-[#4a88c7] border-[#5c9ce6] text-white hover:bg-[#5c9ce6]'
              }`}
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Админ: {adminUsername}</span>
                  <span className="sm:hidden">Админ</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Админ вход</span>
                </>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 rounded-[3px] text-[#cfd6de] hover:text-white hover:bg-[#354250]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Sub-bar Event Ticker (classic HLTV secondary bar) */}
        <div className="bg-[#212932] border-t border-[#394654] text-[11px] text-[#9aa5b1]">
          <div className="max-w-[1180px] mx-auto px-3 sm:px-4 py-1.5 flex items-center justify-between gap-4 overflow-x-auto whitespace-nowrap">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-[#d4af37] font-bold uppercase tracking-wider">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                {data.settings.name}
              </span>
              <span aria-hidden="true" className="text-[#4c5763]">|</span>
              <span>{data.settings.formatLabel}</span>
            </div>
            <div className="flex items-center gap-3 tabular-nums">
              <span className="text-[#e4e8ec] font-semibold">{data.settings.currentMatchday}</span>
              <span aria-hidden="true" className="text-[#4c5763]">|</span>
              <span>{data.settings.dates}</span>
            </div>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Мобильная навигация"
            className="lg:hidden bg-[#222b34] border-t border-[#363d45] px-3 py-2 space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-[3px] text-sm font-semibold ${
                      isActive
                        ? 'bg-[#4a88c7]/20 text-[#87b9f0]'
                        : 'text-[#cfd6de] hover:bg-[#2d3844]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <div className="flex-1 w-full max-w-[1540px] mx-auto px-2 sm:px-3 py-4 flex items-start justify-center gap-3 2xl:gap-4">
        {/* Left Sticky Skyscraper Ad */}
        <aside
          aria-label="Реклама слева"
          className="hidden xl:block shrink-0 w-[120px] min-[1400px]:w-[140px] 2xl:w-[160px] sticky top-[88px]"
        >
          <div className="rounded-[3px] overflow-hidden border border-[#2d353e] bg-[#161a1e] shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
            <img
              src={`${import.meta.env.BASE_URL}images/side-ad.jpg`}
              alt="Жәрмеңке — Жәрмеңкеде тост сатып алыңдар"
              className="w-full h-auto block"
            />
          </div>
        </aside>

        {/* Main Content Container */}
        <main id="main-content" className="min-w-0 flex-1 max-w-[1180px]">
          {children}
        </main>

        {/* Right Sticky Skyscraper Ad */}
        <aside
          aria-label="Реклама справа"
          className="hidden xl:block shrink-0 w-[120px] min-[1400px]:w-[140px] 2xl:w-[160px] sticky top-[88px]"
        >
          <div className="rounded-[3px] overflow-hidden border border-[#2d353e] bg-[#161a1e] shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
            <img
              src={`${import.meta.env.BASE_URL}images/side-ad.jpg`}
              alt="Жәрмеңке — Жәрмеңкеде тост сатып алыңдар"
              className="w-full h-auto block"
            />
          </div>
        </aside>
      </div>

      {/* HLTV Compact Footer */}
      <footer className="bg-[#161a1e] border-t border-[#2d353e] mt-8 py-5 text-xs text-[#7d8a97]">
        <div className="max-w-[1180px] mx-auto px-3 sm:px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span className="font-bold text-[#cfd6de]">BIL .hltv</span> — {data.settings.name} ({data.settings.location}). Contacts:{' '}
            <a
              href={`tel:${(data.settings.contacts || '+77711566873').replace(/\s+/g, '')}`}
              className="text-[#5c9ce6] hover:underline tabular-nums"
            >
              {data.settings.contacts || '+77711566873'}
            </a>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/tournament" className="hover:text-[#e4e8ec]">
              Сетка Playoffs
            </Link>
            <Link to="/stats" className="hover:text-[#e4e8ec]">
              Рейтинг игроков 2.1
            </Link>
            <Link to="/admin" className="text-[#5c9ce6] hover:underline">
              Админ-панель
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
