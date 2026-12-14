export type GroupId = 'A' | 'B';

export type PlayerRole = 'IGL' | 'AWPer' | 'Entry' | 'Rifler' | 'Lurker';

export type MatchStage =
  | 'Quarterfinal'
  | 'Semifinal'
  | 'ThirdPlace'
  | 'GrandFinal';

export type BracketSlot = 'QF1' | 'QF2' | 'QF3' | 'QF4' | 'SF1' | 'SF2' | 'GF';

export type MatchStatus = 'upcoming' | 'live' | 'finished';

export type WinReason = 'elimination' | 'bomb_exploded' | 'bomb_defused' | 'time';

export type Side = 'CT' | 'T';

export interface Team {
  id: string;
  name: string;
  tag: string;
  classLabel: string;
  group?: GroupId;
  seed?: number;
  color: string;
  secondaryColor: string;
  crestShape: 'shield' | 'crown' | 'eagle' | 'bolt' | 'star' | 'wolf' | 'flame' | 'hex';
  points: number;
  rankDelta: number;
}

export interface Player {
  id: string;
  nickname: string;
  fullName: string;
  grade: string;
  role: PlayerRole;
  teamId: string;
  age: number;
  jerseyNumber: number;
  steamId?: string;
  faceitNickname?: string;
}

export interface RoundPlayerStat {
  playerId: string;
  kills: number;
  died: boolean;
  assists: number;
  firstKill?: boolean;
  firstDeath?: boolean;
  clutch?: string;
}

export interface RoundLog {
  roundNumber: number;
  winnerTeamId: string;
  winnerSide: Side;
  reason: WinReason;
  team1ScoreAfter: number;
  team2ScoreAfter: number;
  mvpPlayerId?: string;
  playerEvents: RoundPlayerStat[];
  note?: string;
}

export interface PlayerMapStat {
  playerId: string;
  teamId: string;
  kills: number;
  deaths: number;
  assists: number;
  adr: number;
  kast: number;
  hsPercent: number;
  firstKills: number;
  firstDeaths: number;
  clutchesWon: number;
  lostRounds: number[];
  rating: number;
}

export interface MatchMap {
  id: string;
  mapName: string;
  team1Score: number;
  team2Score: number;
  team1FirstHalfSide: Side;
  rounds: RoundLog[];
  playerStats: PlayerMapStat[];
}

export interface Match {
  id: string;
  team1Id: string; // team id or 'TBD'
  team2Id: string; // team id or 'TBD'
  stage: MatchStage;
  bracketSlot?: BracketSlot;
  format: 'BO1' | 'BO3' | 'BO5';
  status: MatchStatus;
  scheduledAt: string;
  team1MapsWon: number;
  team2MapsWon: number;
  maps: MatchMap[];
  headline?: string;
  streams?: string;
  faceitMatchId?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  date: string;
  tag: 'Результат' | 'Анонс' | 'Регламент' | 'MVP';
  matchId?: string;
  playerId?: string;
}

export interface TournamentSettings {
  name: string;
  shortName: string;
  season: string;
  location: string;
  prizePool: string;
  dates: string;
  formatLabel: string;
  currentMatchday: string;
  totalTeams: number;
  contacts?: string;
}

export interface TournamentData {
  settings: TournamentSettings;
  teams: Team[];
  players: Player[];
  matches: Match[];
  news: NewsItem[];
}
