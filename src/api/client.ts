import { Match, NewsItem, Player, Team, TournamentData, TournamentSettings } from '../types';
import { computeRating21 } from '../utils/stats';

export const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

const LS_DATA_KEY = 'pmt_bounty_tournament_v1';
const LS_AUTH_KEY = 'pmt_bounty_admin_auth_v1';
const LS_PASS_KEY = 'pmt_bounty_admin_pass_v1';

const EMPTY_TOURNAMENT: TournamentData = {
  settings: {
    name: 'PMT Bounty',
    shortName: 'PMT Bounty',
    season: 'IEM Turkish/Kazakh',
    location: 'Turkestan, Kazakhstan',
    prizePool: '20.000₸',
    dates: 'Jan 7th-Jan 7th, 2027',
    formatLabel: 'Single elimination Bo3 · Grand final Bo5',
    currentMatchday: 'Playoffs · Quarter-finals',
    totalTeams: 8,
    contacts: '+77711566873',
  },
  teams: [],
  players: [],
  matches: [],
  news: [],
};

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

async function readStaticData(): Promise<TournamentData> {
  const saved = localStorage.getItem(LS_DATA_KEY);
  if (saved) {
    try {
      return JSON.parse(saved) as TournamentData;
    } catch {
      // fall through to public/data/tournament.json
    }
  }
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/tournament.json`, {
      cache: 'no-cache',
    });
    if (res.ok) {
      const json = (await res.json()) as TournamentData;
      return json;
    }
  } catch {
    // ignore fetch error
  }
  return structuredClone(EMPTY_TOURNAMENT);
}

function writeStaticData(data: TournamentData) {
  localStorage.setItem(LS_DATA_KEY, JSON.stringify(data));
}

function requireStaticAdmin() {
  if (localStorage.getItem(LS_AUTH_KEY) !== 'admin') {
    throw new Error('Требуется вход в админ-аккаунт');
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data as T;
}

export const api = {
  getTournament: async (): Promise<TournamentData> => {
    if (IS_STATIC_MODE) return readStaticData();
    return request<TournamentData>('/api/tournament');
  },

  getAuthMe: async (): Promise<{ authenticated: boolean; username: string | null }> => {
    if (IS_STATIC_MODE) {
      const authed = localStorage.getItem(LS_AUTH_KEY) === 'admin';
      return { authenticated: authed, username: authed ? 'admin' : null };
    }
    return request<{ authenticated: boolean; username: string | null }>('/api/auth/me');
  },

  login: async (username: string, password: string) => {
    if (IS_STATIC_MODE) {
      const expectedPass = localStorage.getItem(LS_PASS_KEY) || 'school2026';
      if (username.trim() !== 'admin' || password !== expectedPass) {
        throw new Error('Неверный логин или пароль администратора');
      }
      localStorage.setItem(LS_AUTH_KEY, 'admin');
      return { authenticated: true, username: 'admin' };
    }
    return request<{ authenticated: boolean; username: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  logout: async () => {
    if (IS_STATIC_MODE) {
      localStorage.removeItem(LS_AUTH_KEY);
      return { ok: true };
    }
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const expectedPass = localStorage.getItem(LS_PASS_KEY) || 'school2026';
      if (currentPassword !== expectedPass) {
        throw new Error('Текущий пароль указан неверно');
      }
      if (newPassword.length < 4) {
        throw new Error('Новый пароль должен содержать минимум 4 символа');
      }
      localStorage.setItem(LS_PASS_KEY, newPassword);
      return { ok: true };
    }
    return request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  updateSettings: async (settings: Partial<TournamentSettings>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      d.settings = { ...d.settings, ...settings };
      writeStaticData(d);
      return d.settings;
    }
    return request<TournamentSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  createTeam: async (team: Omit<Team, 'id'>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const created: Team = { ...team, id: makeId('t'), tag: team.tag.trim().toUpperCase().slice(0, 5) };
      d.teams.push(created);
      writeStaticData(d);
      return created;
    }
    return request<Team>('/api/admin/teams', {
      method: 'POST',
      body: JSON.stringify(team),
    });
  },

  updateTeam: async (id: string, team: Partial<Team>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const idx = d.teams.findIndex((t) => t.id === id);
      if (idx === -1) throw new Error('Команда не найдена');
      d.teams[idx] = { ...d.teams[idx], ...team, id };
      writeStaticData(d);
      return d.teams[idx];
    }
    return request<Team>(`/api/admin/teams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(team),
    });
  },

  deleteTeam: async (id: string) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      d.teams = d.teams.filter((t) => t.id !== id);
      d.players = d.players.filter((p) => p.teamId !== id);
      writeStaticData(d);
      return { ok: true };
    }
    return request<{ ok: boolean }>(`/api/admin/teams/${id}`, { method: 'DELETE' });
  },

  createPlayer: async (player: Omit<Player, 'id'>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const created: Player = { ...player, id: makeId('p') };
      d.players.push(created);
      writeStaticData(d);
      return created;
    }
    return request<Player>('/api/admin/players', {
      method: 'POST',
      body: JSON.stringify(player),
    });
  },

  updatePlayer: async (id: string, player: Partial<Player>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const idx = d.players.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error('Игрок не найден');
      d.players[idx] = { ...d.players[idx], ...player, id };
      writeStaticData(d);
      return d.players[idx];
    }
    return request<Player>(`/api/admin/players/${id}`, {
      method: 'PUT',
      body: JSON.stringify(player),
    });
  },

  deletePlayer: async (id: string) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      d.players = d.players.filter((p) => p.id !== id);
      writeStaticData(d);
      return { ok: true };
    }
    return request<{ ok: boolean }>(`/api/admin/players/${id}`, { method: 'DELETE' });
  },

  createMatch: async (match: Omit<Match, 'id'>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const created: Match = { ...match, id: makeId('m') };
      d.matches.unshift(created);
      writeStaticData(d);
      return created;
    }
    return request<Match>('/api/admin/matches', {
      method: 'POST',
      body: JSON.stringify(match),
    });
  },

  updateMatch: async (id: string, match: Partial<Match>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const idx = d.matches.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error('Матч не найден');
      const maps = (match.maps ?? d.matches[idx].maps).map((mp) => {
        const rounds = Math.max(mp.team1Score + mp.team2Score, 1);
        return {
          ...mp,
          playerStats: mp.playerStats.map((ps) => ({
            ...ps,
            rating:
              ps.rating > 0
                ? Number(ps.rating.toFixed(2))
                : computeRating21({
                    kills: ps.kills,
                    deaths: ps.deaths,
                    assists: ps.assists,
                    rounds,
                    adr: ps.adr,
                    kast: ps.kast,
                    firstKills: ps.firstKills,
                  }),
          })),
        };
      });
      d.matches[idx] = { ...d.matches[idx], ...match, id, maps };
      writeStaticData(d);
      return d.matches[idx];
    }
    return request<Match>(`/api/admin/matches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(match),
    });
  },

  deleteMatch: async (id: string) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      d.matches = d.matches.filter((m) => m.id !== id);
      writeStaticData(d);
      return { ok: true };
    }
    return request<{ ok: boolean }>(`/api/admin/matches/${id}`, { method: 'DELETE' });
  },

  createNews: async (item: Omit<NewsItem, 'id'>) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      const created: NewsItem = { ...item, id: makeId('n') };
      d.news.unshift(created);
      writeStaticData(d);
      return created;
    }
    return request<NewsItem>('/api/admin/news', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  deleteNews: async (id: string) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      const d = await readStaticData();
      d.news = d.news.filter((n) => n.id !== id);
      writeStaticData(d);
      return { ok: true };
    }
    return request<{ ok: boolean }>(`/api/admin/news/${id}`, { method: 'DELETE' });
  },

  resetTournament: async (mode: 'demo' | 'blank' | 'empty') => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      if (mode === 'empty') {
        const fresh = structuredClone(EMPTY_TOURNAMENT);
        writeStaticData(fresh);
        return fresh;
      }
      if (mode === 'blank') {
        const teams: Team[] = Array.from({ length: 8 }, (_, idx) => ({
          id: `t-${idx + 1}`,
          name: `Команда ${idx + 1}`,
          tag: `TM${idx + 1}`,
          classLabel: `${9 + (idx % 3)}${['А', 'Б', 'В', 'Г'][idx % 4]}`,
          seed: idx + 1,
          color: ['#e08a2e', '#4a88c7', '#4ba83b', '#52a7cc', '#d94f4f', '#c7a44a', '#4da697', '#b86c44'][idx],
          secondaryColor: '#e4e8ec',
          crestShape: (['flame', 'shield', 'crown', 'wolf', 'bolt', 'eagle', 'hex', 'star'] as const)[idx],
          points: 500,
          rankDelta: 0,
        }));
        const fresh: TournamentData = { ...structuredClone(EMPTY_TOURNAMENT), teams };
        writeStaticData(fresh);
        return fresh;
      }
      localStorage.removeItem(LS_DATA_KEY);
      return readStaticData();
    }
    return request<TournamentData>('/api/admin/reset', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
  },

  importStaticTournament: async (data: TournamentData) => {
    if (IS_STATIC_MODE) {
      requireStaticAdmin();
      writeStaticData(data);
      return data;
    }
    // On Node server, restore settings + teams/players/matches via settings or reset not destructive:
    throw new Error('Импорт JSON файла доступен в статическом режиме GitHub Pages (или положите файл в data/tournament.json)');
  },

  getGsiStatus: () =>
    request<{
      activeMatchId: string | null;
      ctTeamId: string | null;
      lastSeenAt: string | null;
      lastMapName: string | null;
      lastPhase: string | null;
      lastRoundPhase: string | null;
      currentRound: number;
      scoreCT: number;
      scoreT: number;
      packetsReceived: number;
      roundsRecorded: number;
      detectedPlayers: {
        steamId: string;
        name: string;
        teamSide: 'CT' | 'T';
        kills: number;
        deaths: number;
        assists: number;
        mvps: number;
        health: number;
        matchedPlayerId: string | null;
        matchedNickname: string | null;
        matchedTeamId: string | null;
      }[];
      token: string;
    }>('/api/gsi/status'),

  selectGsiMatch: (payload: { matchId?: string | null; ctTeamId?: string | null; resetSession?: boolean }) =>
    request<{ ok: boolean; activeMatchId: string | null; ctTeamId: string | null }>(
      '/api/gsi/select-match',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  bindGsiPlayer: (playerId: string, steamId: string) =>
    request<{ ok: boolean }>('/api/gsi/bind-player', {
      method: 'POST',
      body: JSON.stringify({ playerId, steamId }),
    }),

  sendGsiPayload: (payload: unknown) =>
    request<{ ok: boolean; matchId?: string; map?: string; score?: string; roundRecorded?: number | null }>(
      '/api/gsi',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getFaceitConfig: () =>
    request<{
      hasApiKey: boolean;
      apiKeyMasked: string;
      webhookSecret: string;
      webhookUrl: string;
      competitionType: 'hub' | 'championship';
      competitionId: string;
      autoPollEnabled: boolean;
      lastSyncAt: string | null;
      lastError: string | null;
      syncedCount: number;
      recentEvents: { at: string; type: string; matchId?: string; message: string }[];
    }>('/api/faceit/config'),

  updateFaceitConfig: (payload: {
    apiKey?: string;
    clearApiKey?: boolean;
    competitionType?: 'hub' | 'championship';
    competitionId?: string;
    autoPollEnabled?: boolean;
    regenerateSecret?: boolean;
  }) =>
    request<{
      hasApiKey: boolean;
      apiKeyMasked: string;
      webhookSecret: string;
      webhookUrl: string;
      competitionType: 'hub' | 'championship';
      competitionId: string;
      autoPollEnabled: boolean;
      lastSyncAt: string | null;
      lastError: string | null;
      syncedCount: number;
      recentEvents: { at: string; type: string; matchId?: string; message: string }[];
    }>('/api/faceit/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  syncFaceitMatch: (payload: {
    matchUrlOrId: string;
    targetMatchId?: string;
    autoCreatePlayers?: boolean;
  }) =>
    request<{
      ok: boolean;
      match: Match;
      mapsCount: number;
      playersCount: number;
      pendingStats?: boolean;
    }>('/api/faceit/sync-match', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pollFaceitNow: () =>
    request<{ ok: boolean; importedCount: number; lastSyncAt?: string; skipped?: boolean }>(
      '/api/faceit/poll-now',
      { method: 'POST' }
    ),

  testFaceitSync: (targetMatchId?: string) =>
    request<{ ok: boolean; match: Match; mapsCount: number; playersCount: number }>(
      '/api/faceit/test-sync',
      {
        method: 'POST',
        body: JSON.stringify({ targetMatchId: targetMatchId || undefined }),
      }
    ),
};
