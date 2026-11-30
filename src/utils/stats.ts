import {
  GroupId,
  Match,
  MatchMap,
  Player,
  PlayerMapStat,
  Team,
  TournamentData,
} from '../types';

export interface GroupStandingRow {
  team: Team;
  played: number;
  wins: number;
  losses: number;
  roundsWon: number;
  roundsLost: number;
  roundDiff: number;
  points: number; // 3 per match win (Champions League style)
  form: ('W' | 'L')[];
}

export interface AggregatedPlayerStat {
  player: Player;
  team: Team | undefined;
  mapsPlayed: number;
  roundsPlayed: number;
  kills: number;
  deaths: number;
  assists: number;
  kdDiff: number;
  kdRatio: number;
  adr: number;
  kast: number;
  hsPercent: number;
  firstKills: number;
  firstDeaths: number;
  clutchesWon: number;
  rating: number;
  matchHistory: {
    match: Match;
    map: MatchMap;
    stat: PlayerMapStat;
    opponent: Team | undefined;
    wonMap: boolean;
  }[];
}

export interface RankedTeam {
  rank: number;
  team: Team;
  wins: number;
  losses: number;
  avgRating: number;
}

export function computeRating21({
  kills,
  deaths,
  assists,
  rounds,
  adr,
  kast,
  firstKills,
}: {
  kills: number;
  deaths: number;
  assists: number;
  rounds: number;
  adr: number;
  kast: number;
  firstKills: number;
}): number {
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

export function computeGroupStandings(_data: TournamentData, _group: GroupId): GroupStandingRow[] {
  return [];
}

export function aggregateAllPlayers(data: TournamentData): AggregatedPlayerStat[] {
  const teamMap = new Map(data.teams.map((t) => [t.id, t]));
  const result: AggregatedPlayerStat[] = [];

  for (const player of data.players) {
    let mapsPlayed = 0;
    let roundsPlayed = 0;
    let kills = 0;
    let deaths = 0;
    let assists = 0;
    let adrWeighted = 0;
    let kastWeighted = 0;
    let hsWeighted = 0;
    let firstKills = 0;
    let firstDeaths = 0;
    let clutchesWon = 0;
    let ratingWeighted = 0;
    const matchHistory: AggregatedPlayerStat['matchHistory'] = [];

    for (const match of data.matches) {
      if (match.status === 'upcoming') continue;
      for (const map of match.maps) {
        const stat = map.playerStats.find((ps) => ps.playerId === player.id);
        if (!stat) continue;
        const mapRounds = Math.max(map.team1Score + map.team2Score, 1);
        mapsPlayed += 1;
        roundsPlayed += mapRounds;
        kills += stat.kills;
        deaths += stat.deaths;
        assists += stat.assists;
        adrWeighted += stat.adr * mapRounds;
        kastWeighted += stat.kast * mapRounds;
        hsWeighted += stat.hsPercent * Math.max(stat.kills, 1);
        firstKills += stat.firstKills;
        firstDeaths += stat.firstDeaths;
        clutchesWon += stat.clutchesWon;
        ratingWeighted += stat.rating * mapRounds;

        const isTeam1 = stat.teamId === match.team1Id;
        const opponentId = isTeam1 ? match.team2Id : match.team1Id;
        const wonMap = isTeam1
          ? map.team1Score > map.team2Score
          : map.team2Score > map.team1Score;

        matchHistory.push({
          match,
          map,
          stat,
          opponent: teamMap.get(opponentId),
          wonMap,
        });
      }
    }

    const r = Math.max(roundsPlayed, 1);
    const avgAdr = mapsPlayed > 0 ? Math.round(adrWeighted / r) : 0;
    const avgKast = mapsPlayed > 0 ? Math.round(kastWeighted / r) : 0;
    const avgHs = kills > 0 ? Math.round(hsWeighted / kills) : 0;
    const avgRating =
      mapsPlayed > 0 ? Number((ratingWeighted / r).toFixed(2)) : 1.0;

    result.push({
      player,
      team: teamMap.get(player.teamId),
      mapsPlayed,
      roundsPlayed,
      kills,
      deaths,
      assists,
      kdDiff: kills - deaths,
      kdRatio: deaths > 0 ? Number((kills / deaths).toFixed(2)) : kills,
      adr: avgAdr,
      kast: avgKast,
      hsPercent: avgHs,
      firstKills,
      firstDeaths,
      clutchesWon,
      rating: avgRating,
      matchHistory: matchHistory.sort(
        (a, b) =>
          new Date(b.match.scheduledAt).getTime() -
          new Date(a.match.scheduledAt).getTime()
      ),
    });
  }

  return result.sort((a, b) => {
    if (b.mapsPlayed === 0 && a.mapsPlayed > 0) return -1;
    if (a.mapsPlayed === 0 && b.mapsPlayed > 0) return 1;
    return b.rating - a.rating;
  });
}

export function computeTeamRankings(data: TournamentData): RankedTeam[] {
  const playerStats = aggregateAllPlayers(data);
  const sorted = [...data.teams].sort((a, b) => b.points - a.points);

  return sorted.map((team, idx) => {
    const finishedMatches = data.matches.filter(
      (m) =>
        m.status === 'finished' &&
        (m.team1Id === team.id || m.team2Id === team.id)
    );
    let wins = 0;
    let losses = 0;
    for (const m of finishedMatches) {
      const isT1 = m.team1Id === team.id;
      const won = isT1
        ? m.team1MapsWon > m.team2MapsWon
        : m.team2MapsWon > m.team1MapsWon;
      if (won) wins++;
      else losses++;
    }
    const teamPlayers = playerStats.filter(
      (ps) => ps.player.teamId === team.id && ps.mapsPlayed > 0
    );
    const avgRating =
      teamPlayers.length > 0
        ? Number(
            (
              teamPlayers.reduce((s, p) => s + p.rating, 0) / teamPlayers.length
            ).toFixed(2)
          )
        : 1.0;
    return {
      rank: idx + 1,
      team,
      wins,
      losses,
      avgRating,
    };
  });
}

export function ratingColorClass(rating: number): string {
  if (rating >= 1.15) return 'text-[#4ba83b] font-bold';
  if (rating >= 1.05) return 'text-[#67bd57] font-semibold';
  if (rating >= 0.95) return 'text-[#e4e8ec]';
  return 'text-[#d94f4f] font-semibold';
}

export function formatStageRu(stage: Match['stage']): string {
  switch (stage) {
    case 'Quarterfinal':
      return 'Quarter-finals';
    case 'Semifinal':
      return 'Semi-finals';
    case 'ThirdPlace':
      return '3rd Place';
    case 'GrandFinal':
      return 'Grand final';
  }
}

export function formatMatchTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: '' };
  const date = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return { date, time };
}
