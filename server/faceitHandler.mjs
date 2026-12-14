import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { computeRating21 } from './seedData.mjs';

const FACEIT_API_BASE = 'https://open.faceit.com/data/v4';

function normalizeMapName(raw = '') {
  const clean = String(raw).replace(/^de_/i, '').trim().toLowerCase();
  const known = {
    mirage: 'Mirage',
    inferno: 'Inferno',
    ancient: 'Ancient',
    dust2: 'Dust2',
    nuke: 'Nuke',
    anubis: 'Anubis',
    train: 'Train',
    vertigo: 'Vertigo',
    overpass: 'Overpass',
  };
  if (known[clean]) return known[clean];
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Mirage';
}

export function extractFaceitMatchId(input = '') {
  const str = String(input).trim();
  if (!str) return '';
  const match = str.match(/1-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (match) return match[0];
  const cleaned = str.split('?')[0].replace(/\/+$/, '');
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || str;
}

function parseScoreString(scoreStr = '') {
  const m = String(scoreStr).match(/(\d+)\s*[:/\-]\s*(\d+)/);
  if (!m) return [0, 0];
  return [Number(m[1]), Number(m[2])];
}

function maskKey(key = '') {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

async function faceitFetch(urlPath, apiKey) {
  let res;
  try {
    res = await fetch(`${FACEIT_API_BASE}${urlPath}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
  } catch (err) {
    throw new Error(`Сетевая ошибка при обращении к FACEIT API: ${err.message}`);
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error('Неверный FACEIT API Key или недостаточно прав (401/403)');
  }
  if (res.status === 404) {
    const e = new Error('Объект не найден на FACEIT (404)');
    e.status = 404;
    throw e;
  }
  if (res.status === 429) {
    throw new Error('Превышен лимит запросов к FACEIT API (429), повторите через минуту');
  }
  if (!res.ok) {
    throw new Error(`Ошибка FACEIT API (${res.status})`);
  }
  return res.json();
}

export function registerFaceitRoutes(app, { DATA_DIR, storage, readTournament, writeTournament, requireAdmin }) {
  const FACEIT_FILE = path.join(DATA_DIR, 'faceit.json');
  let isPolling = false;

  function defaultConfig() {
    return {
      apiKey: process.env.FACEIT_API_KEY || '',
      webhookSecret: crypto.randomBytes(16).toString('hex'),
      competitionType: 'hub',
      competitionId: '',
      autoPollEnabled: false,
      lastSyncAt: null,
      lastError: null,
      syncedFaceitMatchIds: [],
      recentEvents: [],
    };
  }

  function ensureConfig() {
    let parsed;
    if (storage) {
      parsed = storage.readJson('faceit', defaultConfig);
    } else if (!fs.existsSync(FACEIT_FILE)) {
      const initial = defaultConfig();
      writeConfig(initial);
      return initial;
    } else {
      parsed = JSON.parse(fs.readFileSync(FACEIT_FILE, 'utf-8'));
    }

    let changed = false;
    if (!parsed.webhookSecret) {
      parsed.webhookSecret = crypto.randomBytes(16).toString('hex');
      changed = true;
    }
    if (!parsed.apiKey && process.env.FACEIT_API_KEY) {
      parsed.apiKey = process.env.FACEIT_API_KEY;
      changed = true;
    }
    const normalized = {
      apiKey: '',
      competitionType: 'hub',
      competitionId: '',
      autoPollEnabled: false,
      lastSyncAt: null,
      lastError: null,
      syncedFaceitMatchIds: [],
      recentEvents: [],
      ...parsed,
    };
    if (changed) {
      writeConfig(normalized);
    }
    return normalized;
  }

  function writeConfig(cfg) {
    if (storage) {
      storage.writeJson('faceit', cfg);
      return;
    }
    const tmp = `${FACEIT_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
    fs.renameSync(tmp, FACEIT_FILE);
  }

  function appendEvent(cfg, eventObj) {
    const list = Array.isArray(cfg.recentEvents) ? cfg.recentEvents : [];
    list.unshift({
      at: new Date().toISOString(),
      ...eventObj,
    });
    cfg.recentEvents = list.slice(0, 20);
  }

  function buildSafeConfigView(cfg, req) {
    const origin = req ? `${req.protocol}://${req.get('host')}` : 'http://localhost:3000';
    return {
      hasApiKey: Boolean(cfg.apiKey),
      apiKeyMasked: maskKey(cfg.apiKey),
      webhookSecret: cfg.webhookSecret,
      webhookUrl: `${origin}/api/faceit/webhook?secret=${encodeURIComponent(cfg.webhookSecret)}`,
      competitionType: cfg.competitionType === 'championship' ? 'championship' : 'hub',
      competitionId: cfg.competitionId || '',
      autoPollEnabled: Boolean(cfg.autoPollEnabled),
      lastSyncAt: cfg.lastSyncAt || null,
      lastError: cfg.lastError || null,
      syncedCount: Array.isArray(cfg.syncedFaceitMatchIds) ? cfg.syncedFaceitMatchIds.length : 0,
      recentEvents: Array.isArray(cfg.recentEvents) ? cfg.recentEvents : [],
    };
  }

  function matchFactionToTournamentTeam(data, faction, excludeTeamId = null) {
    if (!faction) return null;
    const fName = String(faction.team_stats?.Team || faction.name || '').trim().toLowerCase();
    const candidates = data.teams.filter((t) => t.id !== excludeTeamId);

    // 1. Match by team name or tag
    if (fName) {
      const byName = candidates.find(
        (t) =>
          t.name.trim().toLowerCase() === fName ||
          t.tag.trim().toLowerCase() === fName ||
          fName.includes(t.name.trim().toLowerCase()) ||
          t.name.trim().toLowerCase().includes(fName)
      );
      if (byName) return byName;
    }

    // 2. Match by player nicknames / faceitNickname in this faction
    const playersList = Array.isArray(faction.players)
      ? faction.players
      : Array.isArray(faction.roster)
        ? faction.roster
        : [];
    const votes = new Map();
    for (const fp of playersList) {
      const nick = String(fp.nickname || fp.game_player_name || '').trim().toLowerCase();
      if (!nick) continue;
      const foundPlayer = data.players.find(
        (p) =>
          (p.faceitNickname && p.faceitNickname.trim().toLowerCase() === nick) ||
          p.nickname.trim().toLowerCase() === nick
      );
      if (foundPlayer && foundPlayer.teamId !== excludeTeamId) {
        votes.set(foundPlayer.teamId, (votes.get(foundPlayer.teamId) || 0) + 1);
      }
    }

    let bestTeamId = null;
    let bestCount = 0;
    for (const [tid, cnt] of votes.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestTeamId = tid;
      }
    }
    return bestTeamId ? candidates.find((t) => t.id === bestTeamId) || null : null;
  }

  async function applyFaceitMatchData({
    cfg,
    cleanId,
    matchInfo,
    statsData,
    targetMatchId = null,
    autoCreatePlayers = true,
  }) {
    const data = readTournament();
    const roundsArr = Array.isArray(statsData?.rounds) ? statsData.rounds : [];

    // Locate or create target tournament match
    let targetMatch = targetMatchId
      ? data.matches.find((m) => m.id === targetMatchId) || null
      : null;

    if (!targetMatch) {
      targetMatch = data.matches.find((m) => m.faceitMatchId === cleanId) || null;
    }

    // Try matching teams from matchInfo or statsData
    const faction1Info = matchInfo?.teams?.faction1 || roundsArr[0]?.teams?.[0];
    const faction2Info = matchInfo?.teams?.faction2 || roundsArr[0]?.teams?.[1];
    const matchedT1 = matchFactionToTournamentTeam(data, faction1Info);
    const matchedT2 = matchFactionToTournamentTeam(data, faction2Info, matchedT1?.id || null);

    if (!targetMatch && matchedT1 && matchedT2) {
      targetMatch =
        data.matches.find(
          (m) =>
            m.status !== 'finished' &&
            ((m.team1Id === matchedT1.id && m.team2Id === matchedT2.id) ||
              (m.team1Id === matchedT2.id && m.team2Id === matchedT1.id))
        ) || null;
    }

    if (!targetMatch) {
      const team1Id = matchedT1?.id || data.teams[0]?.id || 'TBD';
      const team2Id =
        matchedT2?.id ||
        data.teams.find((t) => t.id !== team1Id)?.id ||
        'TBD';
      targetMatch = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        team1Id,
        team2Id,
        stage: 'Quarterfinal',
        format: roundsArr.length >= 4 ? 'BO5' : roundsArr.length >= 2 ? 'BO3' : 'BO1',
        status: matchInfo?.status === 'FINISHED' || roundsArr.length > 0 ? 'finished' : 'live',
        scheduledAt: matchInfo?.started_at
          ? new Date(Number(matchInfo.started_at) * 1000).toISOString()
          : new Date().toISOString(),
        team1MapsWon: 0,
        team2MapsWon: 0,
        maps: [],
        headline: matchInfo?.competition_name
          ? `FACEIT: ${matchInfo.competition_name}`
          : 'Импортировано из FACEIT API',
        faceitMatchId: cleanId,
      };
      data.matches.unshift(targetMatch);
    }

    targetMatch.faceitMatchId = cleanId;

    // If stats aren't ready yet (match still ongoing / not finished on FACEIT)
    if (roundsArr.length === 0) {
      if (matchInfo?.status && matchInfo.status !== 'FINISHED') {
        targetMatch.status = 'live';
      }
      writeTournament(data);
      cfg.lastSyncAt = new Date().toISOString();
      cfg.lastError = null;
      appendEvent(cfg, {
        type: 'match_pending',
        matchId: targetMatch.id,
        message: `Матч ${cleanId} привязан (статус FACEIT: ${matchInfo?.status || 'LIVE'}), статистика появится после завершения карты`,
      });
      writeConfig(cfg);
      return {
        match: targetMatch,
        mapsCount: targetMatch.maps.length,
        playersCount: 0,
        pendingStats: true,
      };
    }

    const parsedMaps = [];
    let syncedPlayersCount = 0;

    roundsArr.forEach((roundItem, idx) => {
      const mapName = normalizeMapName(roundItem.round_stats?.Map || `Map ${idx + 1}`);
      const teamsInMap = Array.isArray(roundItem.teams) ? roundItem.teams : [];
      const fA = teamsInMap[0];
      const fB = teamsInMap[1];

      // Determine which FACEIT faction corresponds to targetMatch.team1Id vs team2Id
      const tA = matchFactionToTournamentTeam(data, fA);
      const tB = matchFactionToTournamentTeam(data, fB, tA?.id || null);

      let factionForTeam1 = fA;
      let factionForTeam2 = fB;
      if (
        (tA && tA.id === targetMatch.team2Id) ||
        (tB && tB.id === targetMatch.team1Id)
      ) {
        factionForTeam1 = fB;
        factionForTeam2 = fA;
      }

      const [fallbackS1, fallbackS2] = parseScoreString(roundItem.round_stats?.Score);
      const score1 = Number(
        factionForTeam1?.team_stats?.['Final Score'] ??
          (factionForTeam1 === fA ? fallbackS1 : fallbackS2) ??
          0
      );
      const score2 = Number(
        factionForTeam2?.team_stats?.['Final Score'] ??
          (factionForTeam2 === fB ? fallbackS2 : fallbackS1) ??
          0
      );
      const totalRounds = Math.max(score1 + score2, 1);

      const playerStats = [];
      const sides = [
        { faction: factionForTeam1, teamId: targetMatch.team1Id },
        { faction: factionForTeam2, teamId: targetMatch.team2Id },
      ];

      for (const { faction, teamId } of sides) {
        const fpList = Array.isArray(faction?.players) ? faction.players : [];
        for (const fp of fpList) {
          const nick = String(fp.nickname || 'Player').trim();
          const lowerNick = nick.toLowerCase();

          let localPlayer =
            data.players.find(
              (p) =>
                (p.faceitNickname && p.faceitNickname.trim().toLowerCase() === lowerNick) ||
                p.nickname.trim().toLowerCase() === lowerNick
            ) || null;

          if (!localPlayer && autoCreatePlayers && teamId && teamId !== 'TBD') {
            localPlayer = {
              id: `p-${crypto.randomUUID().slice(0, 8)}`,
              nickname: nick,
              fullName: nick,
              grade: 'FACEIT',
              role: 'Rifler',
              teamId,
              age: 16,
              jerseyNumber: 10,
              faceitNickname: nick,
            };
            data.players.push(localPlayer);
          }

          if (!localPlayer) continue;
          if (!localPlayer.faceitNickname) {
            localPlayer.faceitNickname = nick;
          }

          const ps = fp.player_stats || {};
          const kills = Number(ps.Kills || 0);
          const deaths = Number(ps.Deaths || 0);
          const assists = Number(ps.Assists || 0);
          const hsPercent = Math.round(Number(ps['Headshots %'] || 0));
          const damageRaw = Number(ps.Damage || 0);
          const adrRaw = Number(ps.ADR || 0);
          const adr =
            adrRaw > 0
              ? Math.round(adrRaw)
              : damageRaw > 0
                ? Math.round(damageRaw / totalRounds)
                : Math.round((kills * 88 + assists * 22) / totalRounds + 16);
          const firstKills = Number(ps['First Kills'] ?? ps['Entry Wins'] ?? 0);
          const firstDeaths = Number(ps['First Deaths'] ?? 0);
          const clutchesWon = Number(ps['1v1Wins'] || 0) + Number(ps['1v2Wins'] || 0);
          const kast = Math.min(
            95,
            Math.max(45, Math.round(55 + ((kills + assists - deaths * 0.5) / totalRounds) * 35))
          );

          const rating = computeRating21({
            kills,
            deaths,
            assists,
            rounds: totalRounds,
            adr,
            kast,
            firstKills,
          });

          playerStats.push({
            playerId: localPlayer.id,
            teamId: localPlayer.teamId,
            kills,
            deaths,
            assists,
            adr,
            kast,
            hsPercent,
            firstKills,
            firstDeaths,
            clutchesWon,
            lostRounds: [],
            rating,
          });
          syncedPlayersCount++;
        }
      }

      parsedMaps.push({
        id: `map-faceit-${idx + 1}-${Date.now()}`,
        mapName,
        team1Score: score1,
        team2Score: score2,
        team1FirstHalfSide: 'CT',
        rounds: [],
        playerStats,
      });
    });

    targetMatch.maps = parsedMaps;
    let m1Won = 0;
    let m2Won = 0;
    for (const mp of parsedMaps) {
      if (mp.team1Score > mp.team2Score) m1Won++;
      else if (mp.team2Score > mp.team1Score) m2Won++;
    }
    targetMatch.team1MapsWon = m1Won;
    targetMatch.team2MapsWon = m2Won;
    if (matchInfo?.status === 'FINISHED' || parsedMaps.length > 0) {
      targetMatch.status = 'finished';
    }

    writeTournament(data);

    if (!Array.isArray(cfg.syncedFaceitMatchIds)) cfg.syncedFaceitMatchIds = [];
    if (!cfg.syncedFaceitMatchIds.includes(cleanId)) {
      cfg.syncedFaceitMatchIds.push(cleanId);
    }
    cfg.lastSyncAt = new Date().toISOString();
    cfg.lastError = null;
    appendEvent(cfg, {
      type: 'match_synced',
      matchId: targetMatch.id,
      message: `Синхронизирован матч ${cleanId}: ${parsedMaps.length} карт(ы), ${syncedPlayersCount} записей игроков`,
    });
    writeConfig(cfg);

    return {
      match: targetMatch,
      mapsCount: parsedMaps.length,
      playersCount: syncedPlayersCount,
      pendingStats: false,
    };
  }

  async function syncFaceitMatch({ faceitMatchId, targetMatchId = null, autoCreatePlayers = true }) {
    const cfg = ensureConfig();
    if (!cfg.apiKey) {
      throw new Error('Сначала сохраните FACEIT Server-Side API Key в настройках FACEIT API');
    }
    const cleanId = extractFaceitMatchId(faceitMatchId);
    if (!cleanId) {
      throw new Error('Укажите корректный ID или ссылку на комнату матча FACEIT');
    }

    let matchInfo = null;
    try {
      matchInfo = await faceitFetch(`/matches/${encodeURIComponent(cleanId)}`, cfg.apiKey);
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    let statsData = null;
    try {
      statsData = await faceitFetch(`/matches/${encodeURIComponent(cleanId)}/stats`, cfg.apiKey);
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    return applyFaceitMatchData({
      cfg,
      cleanId,
      matchInfo,
      statsData,
      targetMatchId,
      autoCreatePlayers,
    });
  }

  async function pollCompetition() {
    if (isPolling) return { importedCount: 0, skipped: true };
    const cfg = ensureConfig();
    if (!cfg.apiKey || !cfg.competitionId) {
      return { importedCount: 0, skipped: true };
    }

    isPolling = true;
    let importedCount = 0;
    try {
      const resource = cfg.competitionType === 'championship' ? 'championships' : 'hubs';
      const listRes = await faceitFetch(
        `/${resource}/${encodeURIComponent(cfg.competitionId)}/matches?type=past&limit=10`,
        cfg.apiKey
      );
      const items = Array.isArray(listRes?.items) ? listRes.items : [];
      const syncedSet = new Set(cfg.syncedFaceitMatchIds || []);

      for (const item of items) {
        const fId = item.match_id || item.id;
        if (!fId || item.status !== 'FINISHED' || syncedSet.has(fId)) continue;
        await syncFaceitMatch({ faceitMatchId: fId, autoCreatePlayers: true });
        importedCount++;
      }

      const freshCfg = ensureConfig();
      freshCfg.lastSyncAt = new Date().toISOString();
      freshCfg.lastError = null;
      writeConfig(freshCfg);
      return { importedCount, lastSyncAt: freshCfg.lastSyncAt };
    } catch (err) {
      const freshCfg = ensureConfig();
      freshCfg.lastError = err.message;
      appendEvent(freshCfg, {
        type: 'poll_error',
        message: `Ошибка опроса FACEIT: ${err.message}`,
      });
      writeConfig(freshCfg);
      throw err;
    } finally {
      isPolling = false;
    }
  }

  // Background 60-second auto-poller when enabled
  setInterval(() => {
    const cfg = ensureConfig();
    if (cfg.autoPollEnabled && cfg.apiKey && cfg.competitionId) {
      pollCompetition().catch(() => {
        // Error recorded in faceit.json lastError & recentEvents
      });
    }
  }, 60_000);

  // Admin: Read config
  app.get('/api/faceit/config', requireAdmin, (req, res) => {
    const cfg = ensureConfig();
    res.json(buildSafeConfigView(cfg, req));
  });

  // Admin: Update config
  app.put('/api/faceit/config', requireAdmin, (req, res) => {
    const cfg = ensureConfig();
    const body = req.body || {};

    if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      cfg.apiKey = body.apiKey.trim();
    }
    if (body.clearApiKey === true) {
      cfg.apiKey = '';
    }
    if (body.competitionType === 'hub' || body.competitionType === 'championship') {
      cfg.competitionType = body.competitionType;
    }
    if (typeof body.competitionId === 'string') {
      cfg.competitionId = body.competitionId.trim();
    }
    if (typeof body.autoPollEnabled === 'boolean') {
      cfg.autoPollEnabled = body.autoPollEnabled;
    }
    if (body.regenerateSecret === true) {
      cfg.webhookSecret = crypto.randomBytes(16).toString('hex');
    }
    cfg.lastError = null;
    writeConfig(cfg);
    res.json(buildSafeConfigView(cfg, req));
  });

  // Admin: Manual single match import/sync by FACEIT URL or ID
  app.post('/api/faceit/sync-match', requireAdmin, async (req, res) => {
    try {
      const { matchUrlOrId, targetMatchId, autoCreatePlayers = true } = req.body || {};
      const result = await syncFaceitMatch({
        faceitMatchId: matchUrlOrId,
        targetMatchId: targetMatchId || null,
        autoCreatePlayers: Boolean(autoCreatePlayers),
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Ошибка синхронизации с FACEIT' });
    }
  });

  // Admin: Trigger competition poll immediately
  app.post('/api/faceit/poll-now', requireAdmin, async (_req, res) => {
    try {
      const result = await pollCompetition();
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Ошибка опроса FACEIT' });
    }
  });

  // Admin: Simulate a finished FACEIT match payload to test parser + Rating 2.1 without a live API key
  app.post('/api/faceit/test-sync', requireAdmin, async (req, res) => {
    try {
      const cfg = ensureConfig();
      const data = readTournament();
      const targetMatchId = req.body?.targetMatchId || null;
      const targetMatch = targetMatchId
        ? data.matches.find((m) => m.id === targetMatchId) || null
        : null;

      const t1 = targetMatch
        ? data.teams.find((t) => t.id === targetMatch.team1Id)
        : data.teams[0];
      const t2 = targetMatch
        ? data.teams.find((t) => t.id === targetMatch.team2Id)
        : data.teams[1] || data.teams.find((t) => t.id !== t1?.id);

      const t1Roster = t1 ? data.players.filter((p) => p.teamId === t1.id).slice(0, 5) : [];
      const t2Roster = t2 ? data.players.filter((p) => p.teamId === t2.id).slice(0, 5) : [];

      const buildSidePlayers = (roster, prefix, isWinner) => {
        const list = [];
        for (let i = 0; i < 5; i++) {
          const p = roster[i];
          const nick = p ? p.faceitNickname || p.nickname : `${prefix}_Player${i + 1}`;
          const kills = isWinner ? 24 - i * 2 : 17 - i * 2;
          const deaths = isWinner ? 12 + i : 17 + i;
          const assists = 3 + (i % 4);
          const hsPct = 42 + ((i * 7) % 25);
          const adr = isWinner ? 96 - i * 7 : 74 - i * 5;
          list.push({
            player_id: `faceit-${prefix}-${i + 1}`,
            nickname: nick,
            player_stats: {
              Kills: String(kills),
              Deaths: String(deaths),
              Assists: String(assists),
              'Headshots %': String(hsPct),
              ADR: String(adr),
              'First Kills': String(i < 2 ? 3 : 1),
              '1v1Wins': String(isWinner && i === 0 ? 1 : 0),
              Result: isWinner ? '1' : '0',
            },
          });
        }
        return list;
      };

      const cleanId = `1-test-${Date.now()}`;
      const matchInfo = {
        match_id: cleanId,
        status: 'FINISHED',
        competition_name: 'PMT Bounty FACEIT Test',
        started_at: Math.floor(Date.now() / 1000) - 2400,
        teams: {
          faction1: { name: t1?.name || 'Team Alpha' },
          faction2: { name: t2?.name || 'Team Bravo' },
        },
      };
      const statsData = {
        rounds: [
          {
            round_stats: { Map: 'de_mirage', Score: '13 / 9' },
            teams: [
              {
                team_id: 'f1',
                team_stats: { Team: t1?.name || 'Team Alpha', 'Final Score': '13', 'Team Win': '1' },
                players: buildSidePlayers(t1Roster, t1?.tag || 'T1', true),
              },
              {
                team_id: 'f2',
                team_stats: { Team: t2?.name || 'Team Bravo', 'Final Score': '9', 'Team Win': '0' },
                players: buildSidePlayers(t2Roster, t2?.tag || 'T2', false),
              },
            ],
          },
        ],
      };

      const result = await applyFaceitMatchData({
        cfg,
        cleanId,
        matchInfo,
        statsData,
        targetMatchId: targetMatch?.id || null,
        autoCreatePlayers: true,
      });

      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Ошибка тестовой синхронизации FACEIT' });
    }
  });

  // Public Webhook receiver from FACEIT App Studio
  app.post('/api/faceit/webhook', async (req, res) => {
    const cfg = ensureConfig();
    const secret = req.query.secret || req.headers['x-faceit-secret'];
    if (!secret || secret !== cfg.webhookSecret) {
      return res.status(401).json({ error: 'Invalid FACEIT webhook secret' });
    }

    const body = req.body || {};
    const eventName = body.event || '';
    const faceitMatchId = body.payload?.id;

    if (eventName === 'match_status_finished' && faceitMatchId) {
      try {
        const result = await syncFaceitMatch({
          faceitMatchId,
          autoCreatePlayers: true,
        });
        return res.json({ ok: true, event: eventName, synced: result.mapsCount });
      } catch (err) {
        const freshCfg = ensureConfig();
        freshCfg.lastError = err.message;
        appendEvent(freshCfg, {
          type: 'webhook_error',
          matchId: faceitMatchId,
          message: `Webhook ${eventName}: ${err.message}`,
        });
        writeConfig(freshCfg);
        return res.status(500).json({ error: err.message });
      }
    }

    if (
      (eventName === 'match_status_ready' || eventName === 'match_status_configuring') &&
      faceitMatchId
    ) {
      const data = readTournament();
      const linked = data.matches.find((m) => m.faceitMatchId === faceitMatchId);
      if (linked && linked.status === 'upcoming') {
        linked.status = 'live';
        writeTournament(data);
      }
      appendEvent(cfg, {
        type: eventName,
        matchId: faceitMatchId,
        message: `Webhook ${eventName} для матча ${faceitMatchId}`,
      });
      writeConfig(cfg);
      return res.json({ ok: true, event: eventName });
    }

    appendEvent(cfg, {
      type: eventName || 'unknown',
      matchId: faceitMatchId,
      message: `Получен webhook ${eventName || 'event'}`,
    });
    writeConfig(cfg);
    return res.json({ ok: true, event: eventName });
  });
}
