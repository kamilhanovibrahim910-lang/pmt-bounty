// Helper to compute HLTV-style Rating 2.1
export function computeRating21({ kills, deaths, assists, rounds, adr, kast, firstKills }) {
  const r = Math.max(rounds, 1);
  const kpr = kills / r;
  const dpr = deaths / r;
  const apr = assists / r;
  const impact = 2.13 * kpr + 0.42 * apr - 0.41 + (firstKills / r) * 0.35;
  const rating =
    0.0073 * kast +
    0.3591 * kpr -
    0.5329 * dpr +
    0.2372 * Math.max(impact, 0.1) +
    0.0032 * adr +
    0.1587;
  return Number(Math.max(0.25, Math.min(2.45, rating)).toFixed(2));
}

// Deterministic round generator for realistic HLTV match logs in demo seed
function buildRealisticMap({
  id,
  mapName,
  team1Id,
  team2Id,
  team1Roster,
  team2Roster,
  team1Score,
  team2Score,
  team1FirstHalfSide = 'CT',
  seedOffset = 1,
}) {
  const totalRounds = team1Score + team2Score;
  const rounds = [];

  // Distribute wins across totalRounds smoothly
  let t1WinsNeeded = team1Score;
  let t2WinsNeeded = team2Score;
  let s1 = 0;
  let s2 = 0;

  const reasons = ['elimination', 'bomb_exploded', 'bomb_defused', 'elimination', 'time'];

  // Initialize per-player accumulators
  const acc = new Map();
  for (const p of [...team1Roster, ...team2Roster]) {
    acc.set(p.id, {
      playerId: p.id,
      teamId: p.teamId,
      kills: 0,
      deaths: 0,
      assists: 0,
      adrSum: 0,
      kastRounds: 0,
      hsCount: 0,
      firstKills: 0,
      firstDeaths: 0,
      clutchesWon: 0,
      lostRounds: [],
    });
  }

  for (let r = 1; r <= totalRounds; r++) {
    // Determine winner deterministically
    const remaining = totalRounds - r + 1;
    const ratio = t1WinsNeeded / remaining;
    const pseudo = Math.abs(Math.sin((r + seedOffset * 13) * 12.9898)) % 1;
    const t1Wins =
      t2WinsNeeded === 0 ? true : t1WinsNeeded === 0 ? false : pseudo < ratio;

    if (t1Wins) {
      t1WinsNeeded--;
      s1++;
    } else {
      t2WinsNeeded--;
      s2++;
    }

    const winnerTeamId = t1Wins ? team1Id : team2Id;
    const t1Side =
      r <= 12
        ? team1FirstHalfSide
        : team1FirstHalfSide === 'CT'
          ? 'T'
          : 'CT';
    const winnerSide = t1Wins ? t1Side : t1Side === 'CT' ? 'T' : 'CT';

    let reason = reasons[(r + seedOffset) % reasons.length];
    if (reason === 'bomb_exploded' && winnerSide === 'CT') reason = 'bomb_defused';
    if (reason === 'bomb_defused' && winnerSide === 'T') reason = 'bomb_exploded';
    if (reason === 'time' && winnerSide === 'T') reason = 'elimination';

    const winRoster = t1Wins ? team1Roster : team2Roster;
    const loseRoster = t1Wins ? team2Roster : team1Roster;

    const playerEvents = [];

    // Pick first kill & first death
    const fkIdx = (r + seedOffset) % winRoster.length;
    const fdIdx = (r * 2 + seedOffset) % loseRoster.length;

    // Losing team: usually 4-5 players die
    const loseSurvivors = reason === 'time' ? 2 : (r + seedOffset) % 5 === 0 ? 1 : 0;
    const loseDeathsCount = loseRoster.length - loseSurvivors;
    const winDeathsCount = 1 + ((r * 3 + seedOffset) % 4); // 1 to 4 winners die

    const winKillBudget = loseDeathsCount;
    const loseKillBudget = winDeathsCount;

    // Assign kills to winners
    const winKills = new Array(winRoster.length).fill(0);
    for (let k = 0; k < winKillBudget; k++) {
      const killerIdx = (k * 2 + r + seedOffset) % winRoster.length;
      winKills[killerIdx]++;
    }

    // Assign kills to losers
    const loseKills = new Array(loseRoster.length).fill(0);
    for (let k = 0; k < loseKillBudget; k++) {
      const killerIdx = (k * 3 + r + seedOffset) % loseRoster.length;
      loseKills[killerIdx]++;
    }

    let mvpPlayerId = winRoster[fkIdx].id;
    let maxK = -1;

    winRoster.forEach((p, idx) => {
      const kills = winKills[idx];
      if (kills > maxK) {
        maxK = kills;
        mvpPlayerId = p.id;
      }
      const died = ((idx + r + seedOffset) % winRoster.length) < winDeathsCount;
      const assists = (idx + r) % 4 === 0 ? 1 : 0;
      const isFK = idx === fkIdx;
      const isClutch = winDeathsCount === 4 && !died && kills >= 2 ? '1v2' : undefined;

      playerEvents.push({
        playerId: p.id,
        kills,
        died,
        assists,
        firstKill: isFK,
        clutch: isClutch,
      });

      const a = acc.get(p.id);
      a.kills += kills;
      if (died) {
        a.deaths += 1;
        a.lostRounds.push(r);
      }
      a.assists += assists;
      if (isFK) a.firstKills += 1;
      if (isClutch) a.clutchesWon += 1;
      if (kills > 0 || assists > 0 || !died) a.kastRounds += 1;
      a.adrSum += kills * 92 + assists * 28 + (died ? 22 : 14);
      a.hsCount += Math.round(kills * (p.role === 'AWPer' ? 0.22 : 0.52));
    });

    loseRoster.forEach((p, idx) => {
      const kills = loseKills[idx];
      const died = ((idx + r * 2 + seedOffset) % loseRoster.length) < loseDeathsCount;
      const assists = (idx + r + 1) % 5 === 0 ? 1 : 0;
      const isFD = idx === fdIdx && died;

      playerEvents.push({
        playerId: p.id,
        kills,
        died,
        assists,
        firstDeath: isFD,
      });

      const a = acc.get(p.id);
      a.kills += kills;
      if (died) {
        a.deaths += 1;
        a.lostRounds.push(r);
      }
      a.assists += assists;
      if (isFD) a.firstDeaths += 1;
      if (kills > 0 || assists > 0 || !died) a.kastRounds += 1;
      a.adrSum += kills * 88 + assists * 24 + 18;
      a.hsCount += Math.round(kills * (p.role === 'AWPer' ? 0.2 : 0.48));
    });

    rounds.push({
      roundNumber: r,
      winnerTeamId,
      winnerSide,
      reason,
      team1ScoreAfter: s1,
      team2ScoreAfter: s2,
      mvpPlayerId,
      playerEvents,
    });
  }

  const playerStats = Array.from(acc.values()).map((a) => {
    const adr = Math.round(a.adrSum / Math.max(totalRounds, 1));
    const kast = Math.min(96, Math.round((a.kastRounds / Math.max(totalRounds, 1)) * 100));
    const hsPercent = a.kills > 0 ? Math.min(82, Math.round((a.hsCount / a.kills) * 100)) : 0;
    const rating = computeRating21({
      kills: a.kills,
      deaths: a.deaths,
      assists: a.assists,
      rounds: totalRounds,
      adr,
      kast,
      firstKills: a.firstKills,
    });
    return {
      playerId: a.playerId,
      teamId: a.teamId,
      kills: a.kills,
      deaths: a.deaths,
      assists: a.assists,
      adr,
      kast,
      hsPercent,
      firstKills: a.firstKills,
      firstDeaths: a.firstDeaths,
      clutchesWon: a.clutchesWon,
      lostRounds: a.lostRounds,
      rating,
    };
  });

  return {
    id,
    mapName,
    team1Score,
    team2Score,
    team1FirstHalfSide,
    rounds,
    playerStats,
  };
}

export function createDemoTournamentData() {
  const teams = [
    {
      id: 't-phoenix',
      name: 'Phoenix 11A',
      tag: 'PHX',
      classLabel: '11А Лицей',
      group: 'A',
      color: '#e08a2e',
      secondaryColor: '#f5b963',
      crestShape: 'flame',
      points: 985,
      rankDelta: 1,
    },
    {
      id: 't-vanguard',
      name: 'Vanguard 10B',
      tag: 'VNG',
      classLabel: '10Б Профи',
      group: 'A',
      color: '#4a88c7',
      secondaryColor: '#8ec2f7',
      crestShape: 'shield',
      points: 912,
      rankDelta: 2,
    },
    {
      id: 't-apex',
      name: 'Apex 11B',
      tag: 'APX',
      classLabel: '11Б Физмат',
      group: 'B',
      color: '#4ba83b',
      secondaryColor: '#8ae07b',
      crestShape: 'crown',
      points: 954,
      rankDelta: -1,
    },
    {
      id: 't-nordic',
      name: 'Nordic 10A',
      tag: 'NRD',
      classLabel: '10А Инфо',
      group: 'B',
      color: '#52a7cc',
      secondaryColor: '#98dbf7',
      crestShape: 'wolf',
      points: 874,
      rankDelta: 0,
    },
    {
      id: 't-titan',
      name: 'Titan 9A',
      tag: 'TTN',
      classLabel: '9А Академия',
      group: 'A',
      color: '#d94f4f',
      secondaryColor: '#f08b8b',
      crestShape: 'bolt',
      points: 790,
      rankDelta: -1,
    },
    {
      id: 't-spectre',
      name: 'Spectre 11V',
      tag: 'SPC',
      classLabel: '11В Юниор',
      group: 'B',
      color: '#c7a44a',
      secondaryColor: '#ebd48f',
      crestShape: 'eagle',
      points: 765,
      rankDelta: 1,
    },
    {
      id: 't-pulse',
      name: 'Pulse 9B',
      tag: 'PLS',
      classLabel: '9Б Старт',
      group: 'A',
      color: '#4da697',
      secondaryColor: '#8adbd0',
      crestShape: 'hex',
      points: 688,
      rankDelta: -2,
    },
    {
      id: 't-kestrel',
      name: 'Kestrel 10G',
      tag: 'KST',
      classLabel: '10Г Стрим',
      group: 'B',
      color: '#b86c44',
      secondaryColor: '#e5a380',
      crestShape: 'star',
      points: 642,
      rankDelta: 0,
    },
  ];

  const rosterSpecs = {
    't-phoenix': [
      ['s1lent', 'Артём Волков', '11А', 'AWPer', 17, 7],
      ['kRaZe', 'Даниил Орлов', '11А', 'Entry', 17, 11],
      ['m1rage', 'Тимур Сафин', '11А', 'IGL', 17, 1],
      ['vortex', 'Егор Лебедев', '11А', 'Rifler', 16, 23],
      ['nexo', 'Максим Кравцов', '11А', 'Lurker', 17, 99],
    ],
    't-vanguard': [
      ['fenix', 'Илья Соколов', '10Б', 'AWPer', 16, 10],
      ['z0ne', 'Никита Морозов', '10Б', 'Entry', 16, 14],
      ['dread', 'Кирилл Петров', '10Б', 'IGL', 16, 4],
      ['sh1ft', 'Амир Хасанов', '10Б', 'Rifler', 16, 19],
      ['reign', 'Роман Зайцев', '10Б', 'Lurker', 15, 33],
    ],
    't-apex': [
      ['cypher', 'Марк Громов', '11Б', 'AWPer', 17, 9],
      ['blaze', 'Иван Новиков', '11Б', 'Entry', 17, 21],
      ['tactix', 'Павел Смирнов', '11Б', 'IGL', 17, 5],
      ['kuro', 'Денис Фёдоров', '11Б', 'Rifler', 16, 17],
      ['wisp', 'Олег Белов', '11Б', 'Lurker', 17, 88],
    ],
    't-nordic': [
      ['frost', 'Ярослав Козлов', '10А', 'AWPer', 16, 12],
      ['raptor', 'Руслан Алиев', '10А', 'Entry', 16, 27],
      ['echo', 'Стас Васильев', '10А', 'IGL', 16, 2],
      ['lynx', 'Антон Титов', '10А', 'Rifler', 16, 44],
      ['sable', 'Виктор Попов', '10А', 'Lurker', 15, 77],
    ],
    't-titan': [
      ['nyx', 'Глеб Егоров', '9А', 'AWPer', 15, 13],
      ['jolt', 'Богдан Крылов', '9А', 'Entry', 15, 18],
      ['core', 'Савелий Никитин', '9А', 'IGL', 15, 3],
      ['hex', 'Лев Романов', '9А', 'Rifler', 15, 29],
      ['ryze', 'Матвей Гусев', '9А', 'Lurker', 15, 55],
    ],
    't-spectre': [
      ['ghost', 'Дмитрий Власов', '11В', 'AWPer', 17, 6],
      ['spark', 'Арсений Давыдов', '11В', 'Entry', 17, 15],
      ['atlas', 'Юрий Кузнецов', '11В', 'IGL', 17, 8],
      ['kobra', 'Николай Макаров', '11В', 'Rifler', 16, 24],
      ['shade', 'Захар Ильин', '11В', 'Lurker', 17, 42],
    ],
    't-pulse': [
      ['volt', 'Артём Борисов', '9Б', 'AWPer', 15, 16],
      ['dash', 'Константин Жуков', '9Б', 'Entry', 15, 20],
      ['mind', 'Тимофей Павлов', '9Б', 'IGL', 15, 30],
      ['flux', 'Вадим Соловьёв', '9Б', 'Rifler', 14, 37],
      ['drift', 'Алексей Тарасов', '9Б', 'Lurker', 15, 64],
    ],
    't-kestrel': [
      ['hawk', 'Евгений Киселёв', '10Г', 'AWPer', 16, 17],
      ['skye', 'Фёдор Андреев', '10Г', 'Entry', 16, 22],
      ['prime', 'Георгий Мельников', '10Г', 'IGL', 16, 31],
      ['ace', 'Игорь Щербаков', '10Г', 'Rifler', 16, 48],
      ['zen', 'Вячеслав Ковалёв', '10Г', 'Lurker', 15, 91],
    ],
  };

  const players = [];
  for (const [teamId, list] of Object.entries(rosterSpecs)) {
    list.forEach(([nickname, fullName, grade, role, age, jerseyNumber], idx) => {
      players.push({
        id: `p-${teamId.slice(2)}-${idx + 1}`,
        nickname,
        fullName,
        grade,
        role,
        teamId,
        age,
        jerseyNumber,
      });
    });
  }

  const byTeam = (tid) => players.filter((p) => p.teamId === tid);

  const matches = [
    // Group A finished matches
    {
      id: 'm-ga-1',
      team1Id: 't-phoenix',
      team2Id: 't-titan',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-24T15:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'Phoenix 11A уверенно стартовали в Группе A против Titan 9A',
      maps: [
        buildRealisticMap({
          id: 'map-ga-1',
          mapName: 'Mirage',
          team1Id: 't-phoenix',
          team2Id: 't-titan',
          team1Roster: byTeam('t-phoenix'),
          team2Roster: byTeam('t-titan'),
          team1Score: 13,
          team2Score: 6,
          team1FirstHalfSide: 'CT',
          seedOffset: 2,
        }),
      ],
    },
    {
      id: 'm-ga-2',
      team1Id: 't-vanguard',
      team2Id: 't-pulse',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-24T17:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'Vanguard 10B дожали Pulse 9B за счёт сильной стороны атаки',
      maps: [
        buildRealisticMap({
          id: 'map-ga-2',
          mapName: 'Inferno',
          team1Id: 't-vanguard',
          team2Id: 't-pulse',
          team1Roster: byTeam('t-vanguard'),
          team2Roster: byTeam('t-pulse'),
          team1Score: 13,
          team2Score: 9,
          team1FirstHalfSide: 'T',
          seedOffset: 5,
        }),
      ],
    },
    {
      id: 'm-ga-3',
      team1Id: 't-phoenix',
      team2Id: 't-vanguard',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-26T16:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'Дерби лидеров Группы A: s1lent оформил 24 фрага на Ancient',
      maps: [
        buildRealisticMap({
          id: 'map-ga-3',
          mapName: 'Ancient',
          team1Id: 't-phoenix',
          team2Id: 't-vanguard',
          team1Roster: byTeam('t-phoenix'),
          team2Roster: byTeam('t-vanguard'),
          team1Score: 13,
          team2Score: 10,
          team1FirstHalfSide: 'CT',
          seedOffset: 9,
        }),
      ],
    },
    {
      id: 'm-ga-4',
      team1Id: 't-titan',
      team2Id: 't-pulse',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-26T17:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-ga-4',
          mapName: 'Dust2',
          team1Id: 't-titan',
          team2Id: 't-pulse',
          team1Roster: byTeam('t-titan'),
          team2Roster: byTeam('t-pulse'),
          team1Score: 13,
          team2Score: 8,
          team1FirstHalfSide: 'T',
          seedOffset: 11,
        }),
      ],
    },
    {
      id: 'm-ga-5',
      team1Id: 't-vanguard',
      team2Id: 't-titan',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-28T15:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'Vanguard 10B гарантировали выход в полуфинал со 2-го места Группы A',
      maps: [
        buildRealisticMap({
          id: 'map-ga-5',
          mapName: 'Nuke',
          team1Id: 't-vanguard',
          team2Id: 't-titan',
          team1Roster: byTeam('t-vanguard'),
          team2Roster: byTeam('t-titan'),
          team1Score: 13,
          team2Score: 7,
          team1FirstHalfSide: 'CT',
          seedOffset: 14,
        }),
      ],
    },
    {
      id: 'm-ga-6',
      team1Id: 't-phoenix',
      team2Id: 't-pulse',
      stage: 'Group A',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-28T17:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-ga-6',
          mapName: 'Anubis',
          team1Id: 't-phoenix',
          team2Id: 't-pulse',
          team1Roster: byTeam('t-phoenix'),
          team2Roster: byTeam('t-pulse'),
          team1Score: 13,
          team2Score: 5,
          team1FirstHalfSide: 'T',
          seedOffset: 17,
        }),
      ],
    },

    // Group B finished matches
    {
      id: 'm-gb-1',
      team1Id: 't-apex',
      team2Id: 't-kestrel',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-25T15:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-gb-1',
          mapName: 'Mirage',
          team1Id: 't-apex',
          team2Id: 't-kestrel',
          team1Roster: byTeam('t-apex'),
          team2Roster: byTeam('t-kestrel'),
          team1Score: 13,
          team2Score: 4,
          team1FirstHalfSide: 'CT',
          seedOffset: 21,
        }),
      ],
    },
    {
      id: 'm-gb-2',
      team1Id: 't-nordic',
      team2Id: 't-spectre',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-25T17:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-gb-2',
          mapName: 'Ancient',
          team1Id: 't-nordic',
          team2Id: 't-spectre',
          team1Roster: byTeam('t-nordic'),
          team2Roster: byTeam('t-spectre'),
          team1Score: 13,
          team2Score: 11,
          team1FirstHalfSide: 'T',
          seedOffset: 25,
        }),
      ],
    },
    {
      id: 'm-gb-3',
      team1Id: 't-apex',
      team2Id: 't-nordic',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-27T16:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'Apex 11B переиграли Nordic 10A в ожесточённом матче на Inferno',
      maps: [
        buildRealisticMap({
          id: 'map-gb-3',
          mapName: 'Inferno',
          team1Id: 't-apex',
          team2Id: 't-nordic',
          team1Roster: byTeam('t-apex'),
          team2Roster: byTeam('t-nordic'),
          team1Score: 13,
          team2Score: 9,
          team1FirstHalfSide: 'CT',
          seedOffset: 29,
        }),
      ],
    },
    {
      id: 'm-gb-4',
      team1Id: 't-spectre',
      team2Id: 't-kestrel',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-27T17:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-gb-4',
          mapName: 'Dust2',
          team1Id: 't-spectre',
          team2Id: 't-kestrel',
          team1Roster: byTeam('t-spectre'),
          team2Roster: byTeam('t-kestrel'),
          team1Score: 13,
          team2Score: 7,
          team1FirstHalfSide: 'T',
          seedOffset: 33,
        }),
      ],
    },
    {
      id: 'm-gb-5',
      team1Id: 't-nordic',
      team2Id: 't-kestrel',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-28T18:30:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-gb-5',
          mapName: 'Nuke',
          team1Id: 't-nordic',
          team2Id: 't-kestrel',
          team1Roster: byTeam('t-nordic'),
          team2Roster: byTeam('t-kestrel'),
          team1Score: 13,
          team2Score: 6,
          team1FirstHalfSide: 'CT',
          seedOffset: 37,
        }),
      ],
    },
    {
      id: 'm-gb-6',
      team1Id: 't-apex',
      team2Id: 't-spectre',
      stage: 'Group B',
      format: 'BO1',
      status: 'finished',
      scheduledAt: '2026-11-28T19:45:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      maps: [
        buildRealisticMap({
          id: 'map-gb-6',
          mapName: 'Train',
          team1Id: 't-apex',
          team2Id: 't-spectre',
          team1Roster: byTeam('t-apex'),
          team2Roster: byTeam('t-spectre'),
          team1Score: 13,
          team2Score: 10,
          team1FirstHalfSide: 'CT',
          seedOffset: 41,
        }),
      ],
    },

    // Live Semifinal 1 (BO3)
    {
      id: 'm-sf-1',
      team1Id: 't-phoenix',
      team2Id: 't-nordic',
      stage: 'Semifinal',
      format: 'BO3',
      status: 'live',
      scheduledAt: '2026-11-29T23:00:00+05:00',
      team1MapsWon: 1,
      team2MapsWon: 0,
      headline: 'LIVE Полуфинал #1: Phoenix 11A ведут 1:0 против Nordic 10A — идёт 2-я карта',
      maps: [
        buildRealisticMap({
          id: 'map-sf-1-1',
          mapName: 'Mirage',
          team1Id: 't-phoenix',
          team2Id: 't-nordic',
          team1Roster: byTeam('t-phoenix'),
          team2Roster: byTeam('t-nordic'),
          team1Score: 13,
          team2Score: 8,
          team1FirstHalfSide: 'CT',
          seedOffset: 45,
        }),
        buildRealisticMap({
          id: 'map-sf-1-2',
          mapName: 'Inferno',
          team1Id: 't-phoenix',
          team2Id: 't-nordic',
          team1Roster: byTeam('t-phoenix'),
          team2Roster: byTeam('t-nordic'),
          team1Score: 9,
          team2Score: 10,
          team1FirstHalfSide: 'T',
          seedOffset: 49,
        }),
      ],
    },

    // Upcoming Semifinal 2 & Grand Final
    {
      id: 'm-sf-2',
      team1Id: 't-apex',
      team2Id: 't-vanguard',
      stage: 'Semifinal',
      format: 'BO3',
      status: 'upcoming',
      scheduledAt: '2026-11-30T16:30:00+05:00',
      team1MapsWon: 0,
      team2MapsWon: 0,
      headline: 'Полуфинал #2: Apex 11B сразятся с Vanguard 10B за путёвку в Гранд-финал',
      maps: [],
    },
    {
      id: 'm-gf-1',
      team1Id: 't-phoenix',
      team2Id: 't-apex',
      stage: 'GrandFinal',
      format: 'BO3',
      status: 'upcoming',
      scheduledAt: '2026-12-02T17:00:00+05:00',
      team1MapsWon: 0,
      team2MapsWon: 0,
      headline: 'Гранд-финал Школьной Лиги Чемпионов 2026 (предварительная сетка)',
      maps: [],
    },
  ];

  const news = [
    {
      id: 'n-1',
      title: 'Плей-офф Школьной Лиги Чемпионов: стартовал полуфинал Phoenix 11A vs Nordic 10A',
      summary: 'Победитель Группы A Phoenix 11A забрал первую карту Mirage (13:8), но Nordic 10A навязали борьбу на Inferno.',
      date: '29 ноя, 23:05',
      tag: 'Результат',
      matchId: 'm-sf-1',
    },
    {
      id: 'n-2',
      title: 'Итоги группового этапа: Phoenix 11A и Apex 11B прошли группу без поражений',
      summary: 'Оба фаворита набрали по 9 очков (3 победы в 3 матчах) и возглавили турнирные таблицы групп A и B.',
      date: '28 ноя, 20:30',
      tag: 'Анонс',
      matchId: 'm-ga-3',
    },
    {
      id: 'n-3',
      title: 's1lent и cypher лидируют в гонке за звание MVP Школьной Лиги Чемпионов',
      summary: 'Снайперы старших классов держат рейтинг выше 1.30 перед решающими сериями формата BO3.',
      date: '28 ноя, 18:10',
      tag: 'MVP',
      playerId: 'p-phoenix-1',
    },
    {
      id: 'n-4',
      title: 'Регламент плей-офф: формат BO3 и учёт статистики по каждому раунду',
      summary: 'Каждый раунд фиксируется судьями в админ-панели с указанием убийств, смертей и раунда выбывания игрока.',
      date: '24 ноя, 14:00',
      tag: 'Регламент',
    },
  ];

  return {
    settings: {
      name: 'Школьная Лига Чемпионов CS2 · 2027',
      shortName: 'ШЛЧ 2027',
      season: 'Playoffs · Single elimination',
      location: 'Turkestan, Kazakhstan',
      prizePool: '20.000₸',
      dates: 'Jan 7th-Jan 7th, 2027',
      formatLabel: 'Single elimination bracket · 8 teams',
      currentMatchday: 'Playoffs · Quarter-finals',
      totalTeams: 8,
    },
    teams,
    players,
    matches,
    news,
  };
}

export function createEmptyTournamentData() {
  return {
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
}

export function createBlankTournamentData() {
  const teams = Array.from({ length: 8 }, (_, idx) => ({
    id: `t-${idx + 1}`,
    name: `Команда ${idx + 1}`,
    tag: `TM${idx + 1}`,
    classLabel: `${9 + (idx % 3)}${['А', 'Б', 'В', 'Г'][idx % 4]}`,
    seed: idx + 1,
    color: ['#e08a2e', '#4a88c7', '#4ba83b', '#52a7cc', '#d94f4f', '#c7a44a', '#4da697', '#b86c44'][idx],
    secondaryColor: '#e4e8ec',
    crestShape: ['flame', 'shield', 'crown', 'wolf', 'bolt', 'eagle', 'hex', 'star'][idx],
    points: 500,
    rankDelta: 0,
  }));

  return {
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
    teams,
    players: [],
    matches: [],
    news: [],
  };
}
