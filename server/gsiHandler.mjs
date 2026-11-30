import { computeRating21 } from './seedData.mjs';

export const GSI_AUTH_TOKEN = 'pmt-bounty-gsi-2027';

function normalizeMapName(raw = '') {
  const clean = raw.replace(/^de_/, '').trim().toLowerCase();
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

function parseWinReason(code = '') {
  const c = String(code).toLowerCase();
  if (c.includes('bomb')) return 'bomb_exploded';
  if (c.includes('defuse')) return 'bomb_defused';
  if (c.includes('time')) return 'time';
  return 'elimination';
}

export function buildGsiConfigText(hostOrigin = 'http://127.0.0.1:3000') {
  return `"PMT Bounty HLTV Live Stats"
{
    "uri" "${hostOrigin}/api/gsi"
    "timeout" "5.0"
    "buffer" "0.1"
    "throttle" "0.5"
    "heartbeat" "15.0"
    "auth"
    {
        "token" "${GSI_AUTH_TOKEN}"
    }
    "data"
    {
        "provider"                  "1"
        "map"                       "1"
        "round"                     "1"
        "map_round_wins"            "1"
        "player_id"                 "1"
        "player_state"              "1"
        "player_match_stats"        "1"
        "allplayers_id"             "1"
        "allplayers_state"          "1"
        "allplayers_match_stats"    "1"
        "phase_countdowns"          "1"
    }
}
`;
}

export function registerGsiRoutes(app, { readTournament, writeTournament, requireAdmin }) {
  const gsiState = {
    activeMatchId: null,
    ctTeamId: null, // optional override: which teamId is currently on CT
    lastSeenAt: null,
    lastMapRaw: null,
    lastMapName: null,
    lastPhase: null,
    lastRoundPhase: null,
    currentRound: 0,
    scoreCT: 0,
    scoreT: 0,
    packetsReceived: 0,
    roundsRecorded: 0,
    detectedPlayers: [], // { steamId, name, teamSide, kills, deaths, assists, health, matchedPlayerId }
    prevRoundStats: new Map(), // steamId -> { kills, deaths, assists }
    recordedRoundKeys: new Set(), // `${matchId}:${mapName}:${roundNumber}`
  };

  function matchPlayerFromPayload(data, match, steamId, gsiPlayer) {
    const matchPlayers = data.players.filter(
      (p) => p.teamId === match.team1Id || p.teamId === match.team2Id
    );
    const bySteam =
      matchPlayers.find((p) => p.steamId && p.steamId === steamId) ||
      data.players.find((p) => p.steamId && p.steamId === steamId);
    if (bySteam) return bySteam;

    const gsiNick = (gsiPlayer?.name || '').trim().toLowerCase();
    if (!gsiNick) return null;

    return (
      matchPlayers.find((p) => p.nickname.trim().toLowerCase() === gsiNick) ||
      data.players.find((p) => p.nickname.trim().toLowerCase() === gsiNick) ||
      null
    );
  }

  function resolveSides(match, detectedList) {
    if (gsiState.ctTeamId === match.team1Id) return { ctTeamId: match.team1Id, tTeamId: match.team2Id };
    if (gsiState.ctTeamId === match.team2Id) return { ctTeamId: match.team2Id, tTeamId: match.team1Id };

    let t1CtVotes = 0;
    let t2CtVotes = 0;
    for (const dp of detectedList) {
      if (!dp.matchedTeamId) continue;
      if (dp.teamSide === 'CT') {
        if (dp.matchedTeamId === match.team1Id) t1CtVotes++;
        if (dp.matchedTeamId === match.team2Id) t2CtVotes++;
      } else if (dp.teamSide === 'T') {
        if (dp.matchedTeamId === match.team1Id) t2CtVotes++;
        if (dp.matchedTeamId === match.team2Id) t1CtVotes++;
      }
    }

    if (t2CtVotes > t1CtVotes) {
      return { ctTeamId: match.team2Id, tTeamId: match.team1Id };
    }
    return { ctTeamId: match.team1Id, tTeamId: match.team2Id };
  }

  // Core CS2 GSI receiver endpoint
  app.post('/api/gsi', (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: 'Invalid GSI payload' });
    }

    const token = payload.auth?.token;
    const isLocal =
      req.ip === '127.0.0.1' ||
      req.ip === '::1' ||
      req.ip === '::ffff:127.0.0.1';

    if (!isLocal && token !== GSI_AUTH_TOKEN) {
      return res.status(401).json({ error: 'Unauthorized GSI token' });
    }

    gsiState.lastSeenAt = new Date().toISOString();
    gsiState.packetsReceived += 1;

    const mapInfo = payload.map;
    const roundInfo = payload.round;
    const allPlayers = payload.allplayers || {};

    if (!mapInfo) {
      return res.json({ ok: true, status: 'heartbeat' });
    }

    const mapName = normalizeMapName(mapInfo.name);
    const scoreCT = Number(mapInfo.team_ct?.score ?? 0);
    const scoreT = Number(mapInfo.team_t?.score ?? 0);
    const currentRound = Number(mapInfo.round ?? scoreCT + scoreT);
    const roundPhase = roundInfo?.phase || '';
    const mapPhase = mapInfo.phase || '';

    // Reset snapshot if map changed
    if (gsiState.lastMapRaw && gsiState.lastMapRaw !== mapInfo.name) {
      gsiState.prevRoundStats.clear();
      gsiState.ctTeamId = null;
    }

    gsiState.lastMapRaw = mapInfo.name || null;
    gsiState.lastMapName = mapName;
    gsiState.lastPhase = mapPhase;
    gsiState.lastRoundPhase = roundPhase;
    gsiState.currentRound = currentRound;
    gsiState.scoreCT = scoreCT;
    gsiState.scoreT = scoreT;

    const data = readTournament();
    const activeMatch =
      data.matches.find((m) => m.id === gsiState.activeMatchId) ||
      data.matches.find((m) => m.status === 'live');

    // Always update detected players preview
    const detected = [];
    for (const [steamId, gp] of Object.entries(allPlayers)) {
      if (!gp || (gp.team !== 'CT' && gp.team !== 'T')) continue;
      const matched = activeMatch ? matchPlayerFromPayload(data, activeMatch, steamId, gp) : null;
      detected.push({
        steamId,
        name: gp.name || steamId,
        teamSide: gp.team,
        kills: Number(gp.match_stats?.kills ?? 0),
        deaths: Number(gp.match_stats?.deaths ?? 0),
        assists: Number(gp.match_stats?.assists ?? 0),
        mvps: Number(gp.match_stats?.mvps ?? 0),
        health: Number(gp.state?.health ?? 100),
        matchedPlayerId: matched?.id || null,
        matchedNickname: matched?.nickname || null,
        matchedTeamId: matched?.teamId || null,
      });
    }
    gsiState.detectedPlayers = detected;

    if (!activeMatch) {
      return res.json({ ok: true, status: 'no_active_match' });
    }

    if (gsiState.activeMatchId !== activeMatch.id) {
      gsiState.activeMatchId = activeMatch.id;
    }

    const { ctTeamId, tTeamId } = resolveSides(activeMatch, detected);
    const ctIsTeam1 = ctTeamId === activeMatch.team1Id;

    // Ensure map entry exists on match
    let mapEntry = activeMatch.maps.find((m) => m.mapName.toLowerCase() === mapName.toLowerCase());
    if (!mapEntry) {
      mapEntry = {
        id: `map-gsi-${Date.now()}`,
        mapName,
        team1Score: 0,
        team2Score: 0,
        team1FirstHalfSide: ctIsTeam1 ? 'CT' : 'T',
        rounds: [],
        playerStats: [],
      };
      activeMatch.maps.push(mapEntry);
    }

    mapEntry.team1Score = ctIsTeam1 ? scoreCT : scoreT;
    mapEntry.team2Score = ctIsTeam1 ? scoreT : scoreCT;

    if (activeMatch.status === 'upcoming') {
      activeMatch.status = 'live';
    }

    // Initialize prevRoundStats on first packet if empty
    if (gsiState.prevRoundStats.size === 0 && detected.length > 0) {
      for (const dp of detected) {
        gsiState.prevRoundStats.set(dp.steamId, {
          kills: dp.kills,
          deaths: dp.deaths,
          assists: dp.assists,
        });
      }
    }

    // Update live aggregate playerStats from match_stats
    const totalRounds = Math.max(scoreCT + scoreT, mapEntry.rounds.length, 1);
    const existingStatsMap = new Map(mapEntry.playerStats.map((ps) => [ps.playerId, ps]));

    for (const dp of detected) {
      if (!dp.matchedPlayerId) continue;
      const prev = existingStatsMap.get(dp.matchedPlayerId);
      const lostRounds = prev?.lostRounds ? [...prev.lostRounds] : [];
      const adr = prev?.adr || Math.round((dp.kills * 88 + dp.assists * 22) / totalRounds + 15);
      const kast = prev?.kast || 72;
      const hsPercent = prev?.hsPercent ?? 45;
      const firstKills = prev?.firstKills || 0;
      const firstDeaths = prev?.firstDeaths || 0;
      const clutchesWon = prev?.clutchesWon || 0;

      const updatedStat = {
        playerId: dp.matchedPlayerId,
        teamId: dp.matchedTeamId,
        kills: dp.kills,
        deaths: dp.deaths,
        assists: dp.assists,
        adr,
        kast,
        hsPercent,
        firstKills,
        firstDeaths,
        clutchesWon,
        lostRounds,
        rating: computeRating21({
          kills: dp.kills,
          deaths: dp.deaths,
          assists: dp.assists,
          rounds: totalRounds,
          adr,
          kast,
          firstKills,
        }),
      };
      existingStatsMap.set(dp.matchedPlayerId, updatedStat);
    }
    mapEntry.playerStats = Array.from(existingStatsMap.values());

    // Detect finished round!
    const roundWinsObj = mapInfo.round_wins || {};
    const finishedRoundNumber = scoreCT + scoreT;
    const roundKey = `${activeMatch.id}:${mapName}:${finishedRoundNumber}`;
    const isRoundOver =
      finishedRoundNumber > 0 &&
      (roundPhase === 'over' || Boolean(roundWinsObj[String(finishedRoundNumber)])) &&
      !gsiState.recordedRoundKeys.has(roundKey);

    if (isRoundOver) {
      const winCode = roundWinsObj[String(finishedRoundNumber)] || '';
      let winnerSide = 'CT';
      if (winCode.toLowerCase().startsWith('t_') || roundInfo?.win_team === 'T') {
        winnerSide = 'T';
      } else if (winCode.toLowerCase().startsWith('ct_') || roundInfo?.win_team === 'CT') {
        winnerSide = 'CT';
      }

      const winnerTeamId = winnerSide === 'CT' ? ctTeamId : tTeamId;
      const reason = parseWinReason(winCode);

      const playerEvents = [];
      let mvpPlayerId = undefined;
      let maxRoundKills = -1;

      for (const dp of detected) {
        if (!dp.matchedPlayerId) continue;
        const prevSnap = gsiState.prevRoundStats.get(dp.steamId) || {
          kills: dp.kills,
          deaths: dp.deaths,
          assists: dp.assists,
        };
        const rKills = Math.max(0, dp.kills - prevSnap.kills);
        const rAssists = Math.max(0, dp.assists - prevSnap.assists);
        const rDied = dp.deaths > prevSnap.deaths || dp.health === 0;

        if (dp.matchedTeamId === winnerTeamId && rKills > maxRoundKills) {
          maxRoundKills = rKills;
          mvpPlayerId = dp.matchedPlayerId;
        }

        playerEvents.push({
          playerId: dp.matchedPlayerId,
          kills: rKills,
          died: rDied,
          assists: rAssists,
        });

        // Append exact lostRound if player died this round
        if (rDied) {
          const ps = mapEntry.playerStats.find((x) => x.playerId === dp.matchedPlayerId);
          if (ps && !ps.lostRounds.includes(finishedRoundNumber)) {
            ps.lostRounds.push(finishedRoundNumber);
            ps.lostRounds.sort((a, b) => a - b);
          }
        }
      }

      // Compute KAST from recorded rounds + update snapshot
      const roundLog = {
        roundNumber: finishedRoundNumber,
        winnerTeamId,
        winnerSide,
        reason,
        team1ScoreAfter: mapEntry.team1Score,
        team2ScoreAfter: mapEntry.team2Score,
        mvpPlayerId,
        playerEvents,
      };

      const existingRoundIdx = mapEntry.rounds.findIndex(
        (r) => r.roundNumber === finishedRoundNumber
      );
      if (existingRoundIdx >= 0) {
        mapEntry.rounds[existingRoundIdx] = roundLog;
      } else {
        mapEntry.rounds.push(roundLog);
        mapEntry.rounds.sort((a, b) => a.roundNumber - b.roundNumber);
      }

      // Recompute KAST% & Rating 2.1 from rounds
      for (const ps of mapEntry.playerStats) {
        let kastCount = 0;
        for (const r of mapEntry.rounds) {
          const ev = r.playerEvents.find((e) => e.playerId === ps.playerId);
          if (ev && (ev.kills > 0 || ev.assists > 0 || !ev.died)) {
            kastCount++;
          }
        }
        if (mapEntry.rounds.length > 0) {
          ps.kast = Math.round((kastCount / mapEntry.rounds.length) * 100);
          ps.rating = computeRating21({
            kills: ps.kills,
            deaths: ps.deaths,
            assists: ps.assists,
            rounds: mapEntry.rounds.length,
            adr: ps.adr,
            kast: ps.kast,
            firstKills: ps.firstKills,
          });
        }
      }

      // Snapshot stats for the next round
      for (const dp of detected) {
        gsiState.prevRoundStats.set(dp.steamId, {
          kills: dp.kills,
          deaths: dp.deaths,
          assists: dp.assists,
        });
      }

      gsiState.recordedRoundKeys.add(roundKey);
      gsiState.roundsRecorded += 1;
    }

    // Check gameover
    if (mapPhase === 'gameover') {
      let m1Won = 0;
      let m2Won = 0;
      for (const mp of activeMatch.maps) {
        if (mp.team1Score > mp.team2Score) m1Won++;
        else if (mp.team2Score > mp.team1Score) m2Won++;
      }
      activeMatch.team1MapsWon = m1Won;
      activeMatch.team2MapsWon = m2Won;
      const needed = activeMatch.format === 'BO5' ? 3 : activeMatch.format === 'BO3' ? 2 : 1;
      if (m1Won >= needed || m2Won >= needed) {
        activeMatch.status = 'finished';
      }
    }

    writeTournament(data);
    return res.json({
      ok: true,
      matchId: activeMatch.id,
      map: mapName,
      score: `${mapEntry.team1Score}:${mapEntry.team2Score}`,
      roundRecorded: isRoundOver ? finishedRoundNumber : null,
    });
  });

  // Admin: GSI Status
  app.get('/api/gsi/status', requireAdmin, (_req, res) => {
    res.json({
      activeMatchId: gsiState.activeMatchId,
      ctTeamId: gsiState.ctTeamId,
      lastSeenAt: gsiState.lastSeenAt,
      lastMapName: gsiState.lastMapName,
      lastPhase: gsiState.lastPhase,
      lastRoundPhase: gsiState.lastRoundPhase,
      currentRound: gsiState.currentRound,
      scoreCT: gsiState.scoreCT,
      scoreT: gsiState.scoreT,
      packetsReceived: gsiState.packetsReceived,
      roundsRecorded: gsiState.roundsRecorded,
      detectedPlayers: gsiState.detectedPlayers,
      token: GSI_AUTH_TOKEN,
    });
  });

  // Admin: Select active match for GSI + optional side swap
  app.post('/api/gsi/select-match', requireAdmin, (req, res) => {
    const { matchId, ctTeamId, resetSession } = req.body || {};
    if (matchId !== undefined) {
      gsiState.activeMatchId = matchId || null;
      gsiState.prevRoundStats.clear();
    }
    if (ctTeamId !== undefined) {
      gsiState.ctTeamId = ctTeamId || null;
    }
    if (resetSession) {
      gsiState.prevRoundStats.clear();
      gsiState.recordedRoundKeys.clear();
      gsiState.roundsRecorded = 0;
    }
    res.json({ ok: true, activeMatchId: gsiState.activeMatchId, ctTeamId: gsiState.ctTeamId });
  });

  // Admin: Bind a SteamID64 to a tournament player
  app.post('/api/gsi/bind-player', requireAdmin, (req, res) => {
    const { playerId, steamId } = req.body || {};
    if (!playerId || !steamId) {
      return res.status(400).json({ error: 'playerId и steamId обязательны' });
    }
    const data = readTournament();
    const player = data.players.find((p) => p.id === playerId);
    if (!player) {
      return res.status(404).json({ error: 'Игрок не найден' });
    }
    // Unbind steamId from any other player
    for (const p of data.players) {
      if (p.steamId === steamId) delete p.steamId;
    }
    player.steamId = String(steamId).trim();
    writeTournament(data);
    res.json({ ok: true, player });
  });

  // Admin: Download ready gamestate_integration_pmt.cfg
  app.get('/api/gsi/config', requireAdmin, (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const cfg = buildGsiConfigText(origin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="gamestate_integration_pmt.cfg"'
    );
    res.send(cfg);
  });
}
