import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  createDemoTournamentData,
  createBlankTournamentData,
  createEmptyTournamentData,
  computeRating21,
} from './seedData.mjs';
import { registerGsiRoutes } from './gsiHandler.mjs';
import { registerFaceitRoutes } from './faceitHandler.mjs';
import { createStorage } from './storage.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

if (typeof process.loadEnvFile === 'function') {
  for (const envName of ['.env.local', '.env']) {
    const envPath = path.join(ROOT_DIR, envName);
    if (fs.existsSync(envPath)) {
      try {
        process.loadEnvFile(envPath);
      } catch {
        // Ignore unreadable/empty env files
      }
    }
  }
}

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 3000);

fs.mkdirSync(DATA_DIR, { recursive: true });
const storage = createStorage({ dataDir: DATA_DIR });

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, stored) {
  const { hash } = hashPassword(password, stored.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(stored.hash, 'hex'));
}

function readAuth() {
  return storage.readJson('auth', () => {
    const defaultCreds = hashPassword(process.env.ADMIN_PASSWORD || 'school2026');
    return {
      username: process.env.ADMIN_USER || 'admin',
      ...defaultCreds,
    };
  });
}

function writeAuth(authData) {
  storage.writeJson('auth', authData);
}

function readTournament() {
  return storage.readJson('tournament', () => createEmptyTournamentData());
}

function writeTournament(data) {
  storage.writeJson('tournament', data);
}

// In-memory session tokens (survives reloads on localhost; recreated cleanly)
const sessions = new Map();

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

function getSessionUser(req) {
  const cookies = parseCookies(req);
  const authHeader = req.headers.authorization;
  const token =
    cookies.hltv_admin_token ||
    (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return { username: session.username, token };
}

function requireAdmin(req, res, next) {
  const user = getSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Требуется вход в админ-аккаунт' });
  }
  req.adminUser = user;
  next();
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Auth routes
app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  res.json({ authenticated: Boolean(user), username: user?.username || null });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const stored = readAuth();
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username.trim() !== stored.username ||
    !verifyPassword(password, stored)
  ) {
    return res.status(401).json({ error: 'Неверный логин или пароль администратора' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, {
    username: stored.username,
    expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  res.setHeader(
    'Set-Cookie',
    `hltv_admin_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`
  );
  res.json({ authenticated: true, username: stored.username });
});

app.post('/api/auth/logout', (req, res) => {
  const user = getSessionUser(req);
  if (user) sessions.delete(user.token);
  res.setHeader('Set-Cookie', 'hltv_admin_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAdmin, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const stored = readAuth();
  if (!currentPassword || !verifyPassword(currentPassword, stored)) {
    return res.status(400).json({ error: 'Текущий пароль указан неверно' });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 4) {
    return res.status(400).json({ error: 'Новый пароль должен содержать минимум 4 символа' });
  }
  const updated = { username: stored.username, ...hashPassword(newPassword) };
  writeAuth(updated);
  res.json({ ok: true });
});

// Health Check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    storage: storage.getMode(),
    uptime: Math.round(process.uptime()),
  });
});

// Public Tournament Read
app.get('/api/tournament', (_req, res) => {
  res.json(readTournament());
});

// Admin: Settings
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const data = readTournament();
  data.settings = { ...data.settings, ...(req.body || {}) };
  writeTournament(data);
  res.json(data.settings);
});

// Admin: Teams CRUD (capped or flexible up to 8+)
app.post('/api/admin/teams', requireAdmin, (req, res) => {
  const data = readTournament();
  const payload = req.body || {};
  if (!payload.name?.trim() || !payload.tag?.trim()) {
    return res.status(400).json({ error: 'Название и тег команды обязательны' });
  }
  const team = {
    id: payload.id || `t-${crypto.randomUUID().slice(0, 8)}`,
    name: payload.name.trim(),
    tag: payload.tag.trim().toUpperCase().slice(0, 5),
    classLabel: (payload.classLabel || 'Школьная сборная').trim(),
    group: payload.group === 'B' ? 'B' : 'A',
    color: payload.color || '#4a88c7',
    secondaryColor: payload.secondaryColor || '#e4e8ec',
    crestShape: payload.crestShape || 'shield',
    points: Number(payload.points ?? 500),
    rankDelta: Number(payload.rankDelta ?? 0),
  };
  data.teams.push(team);
  writeTournament(data);
  res.status(201).json(team);
});

app.put('/api/admin/teams/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  const idx = data.teams.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Команда не найдена' });
  const prev = data.teams[idx];
  const body = req.body || {};
  data.teams[idx] = {
    ...prev,
    ...body,
    id: prev.id,
    tag: body.tag ? body.tag.trim().toUpperCase().slice(0, 5) : prev.tag,
    points: body.points !== undefined ? Number(body.points) : prev.points,
    rankDelta: body.rankDelta !== undefined ? Number(body.rankDelta) : prev.rankDelta,
  };
  writeTournament(data);
  res.json(data.teams[idx]);
});

app.delete('/api/admin/teams/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  const prevLen = data.teams.length;
  data.teams = data.teams.filter((t) => t.id !== req.params.id);
  if (data.teams.length === prevLen) {
    return res.status(404).json({ error: 'Команда не найдена' });
  }
  data.players = data.players.filter((p) => p.teamId !== req.params.id);
  writeTournament(data);
  res.json({ ok: true });
});

// Admin: Players CRUD
app.post('/api/admin/players', requireAdmin, (req, res) => {
  const data = readTournament();
  const body = req.body || {};
  if (!body.nickname?.trim() || !body.teamId) {
    return res.status(400).json({ error: 'Никнейм и команда обязательны' });
  }
  const player = {
    id: body.id || `p-${crypto.randomUUID().slice(0, 8)}`,
    nickname: body.nickname.trim(),
    fullName: (body.fullName || body.nickname).trim(),
    grade: (body.grade || '10А').trim(),
    role: body.role || 'Rifler',
    teamId: body.teamId,
    age: Number(body.age || 16),
    jerseyNumber: Number(body.jerseyNumber || 10),
  };
  data.players.push(player);
  writeTournament(data);
  res.status(201).json(player);
});

app.put('/api/admin/players/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  const idx = data.players.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Игрок не найден' });
  data.players[idx] = {
    ...data.players[idx],
    ...(req.body || {}),
    id: data.players[idx].id,
  };
  writeTournament(data);
  res.json(data.players[idx]);
});

app.delete('/api/admin/players/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  data.players = data.players.filter((p) => p.id !== req.params.id);
  writeTournament(data);
  res.json({ ok: true });
});

// Admin: Matches CRUD + Map/Round/PlayerStats saving
app.post('/api/admin/matches', requireAdmin, (req, res) => {
  const data = readTournament();
  const body = req.body || {};
  const t1 = body.team1Id || 'TBD';
  const t2 = body.team2Id || 'TBD';
  if (t1 !== 'TBD' && t2 !== 'TBD' && t1 === t2) {
    return res.status(400).json({ error: 'Выберите две разные команды' });
  }
  const match = {
    id: body.id || `m-${crypto.randomUUID().slice(0, 8)}`,
    team1Id: t1,
    team2Id: t2,
    stage: body.stage || 'Quarterfinal',
    bracketSlot: body.bracketSlot || undefined,
    format: body.format || 'BO3',
    status: body.status || 'upcoming',
    scheduledAt: body.scheduledAt || new Date().toISOString(),
    team1MapsWon: Number(body.team1MapsWon || 0),
    team2MapsWon: Number(body.team2MapsWon || 0),
    maps: Array.isArray(body.maps) ? body.maps : [],
    headline: body.headline || '',
  };
  data.matches.unshift(match);
  writeTournament(data);
  res.status(201).json(match);
});

app.put('/api/admin/matches/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  const idx = data.matches.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Матч не найден' });
  const prev = data.matches[idx];
  const body = req.body || {};

  // Normalize playerStats ratings if needed
  const maps = Array.isArray(body.maps)
    ? body.maps.map((m) => {
        const totalRounds = Math.max(Number(m.team1Score || 0) + Number(m.team2Score || 0), 1);
        return {
          ...m,
          team1Score: Number(m.team1Score || 0),
          team2Score: Number(m.team2Score || 0),
          rounds: Array.isArray(m.rounds) ? m.rounds : [],
          playerStats: Array.isArray(m.playerStats)
            ? m.playerStats.map((ps) => {
                const kills = Number(ps.kills || 0);
                const deaths = Number(ps.deaths || 0);
                const assists = Number(ps.assists || 0);
                const adr = Number(ps.adr ?? 75);
                const kast = Number(ps.kast ?? 70);
                const hsPercent = Number(ps.hsPercent ?? 45);
                const firstKills = Number(ps.firstKills || 0);
                const firstDeaths = Number(ps.firstDeaths || 0);
                const clutchesWon = Number(ps.clutchesWon || 0);
                const lostRounds = Array.isArray(ps.lostRounds)
                  ? ps.lostRounds.map(Number).filter((n) => !Number.isNaN(n))
                  : [];
                const rating =
                  ps.rating && Number(ps.rating) > 0
                    ? Number(Number(ps.rating).toFixed(2))
                    : computeRating21({
                        kills,
                        deaths,
                        assists,
                        rounds: totalRounds,
                        adr,
                        kast,
                        firstKills,
                      });
                return {
                  playerId: ps.playerId,
                  teamId: ps.teamId,
                  kills,
                  deaths,
                  assists,
                  adr,
                  kast,
                  hsPercent,
                  firstKills,
                  firstDeaths,
                  clutchesWon,
                  lostRounds,
                  rating,
                };
              })
            : [],
        };
      })
    : prev.maps;

  data.matches[idx] = {
    ...prev,
    ...body,
    id: prev.id,
    team1MapsWon:
      body.team1MapsWon !== undefined ? Number(body.team1MapsWon) : prev.team1MapsWon,
    team2MapsWon:
      body.team2MapsWon !== undefined ? Number(body.team2MapsWon) : prev.team2MapsWon,
    maps,
  };

  writeTournament(data);
  res.json(data.matches[idx]);
});

app.delete('/api/admin/matches/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  data.matches = data.matches.filter((m) => m.id !== req.params.id);
  writeTournament(data);
  res.json({ ok: true });
});

// Admin: News
app.post('/api/admin/news', requireAdmin, (req, res) => {
  const data = readTournament();
  const body = req.body || {};
  if (!body.title?.trim()) {
    return res.status(400).json({ error: 'Заголовок новости обязателен' });
  }
  const item = {
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    title: body.title.trim(),
    summary: (body.summary || '').trim(),
    date: body.date || 'Сегодня',
    tag: body.tag || 'Анонс',
    matchId: body.matchId || undefined,
    playerId: body.playerId || undefined,
  };
  data.news.unshift(item);
  writeTournament(data);
  res.status(201).json(item);
});

app.delete('/api/admin/news/:id', requireAdmin, (req, res) => {
  const data = readTournament();
  data.news = data.news.filter((n) => n.id !== req.params.id);
  writeTournament(data);
  res.json({ ok: true });
});

// Admin: Reset dataset (demo, blank 8-team slate, or completely empty)
app.post('/api/admin/reset', requireAdmin, (req, res) => {
  const mode = req.body?.mode;
  const fresh =
    mode === 'empty'
      ? createEmptyTournamentData()
      : mode === 'blank'
        ? createBlankTournamentData()
        : createDemoTournamentData();
  writeTournament(fresh);
  res.json(fresh);
});

async function start() {
  await storage.init();

  // Prime auth and tournament keys in storage
  readAuth();
  readTournament();

  registerGsiRoutes(app, { readTournament, writeTournament, requireAdmin });
  registerFaceitRoutes(app, { DATA_DIR, storage, readTournament, writeTournament, requireAdmin });

  // Serve built frontend if dist/ exists
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    const mode = storage.getMode();
    console.log(
      `School HLTV server running on http://localhost:${PORT} (storage: ${mode.driver})`
    );
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
