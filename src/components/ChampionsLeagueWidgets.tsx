import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Phone, Trophy, Users, X, Maximize2 } from 'lucide-react';
import { BracketSlot, Match, Player, Team, TournamentData } from '../types';
import { formatMatchTime } from '../utils/stats';
import { TeamCrest } from './TeamCrest';

interface ResolvedSlot {
  slot: BracketSlot;
  match?: Match;
  team1?: Team;
  team2?: Team;
  score1: string | number;
  score2: string | number;
  t1Won: boolean;
  t2Won: boolean;
}

function getMatchWinner(match: Match | undefined, teamMap: Map<string, Team>): Team | undefined {
  if (!match || match.status !== 'finished') return undefined;
  if (match.team1MapsWon > match.team2MapsWon) return teamMap.get(match.team1Id);
  if (match.team2MapsWon > match.team1MapsWon) return teamMap.get(match.team2Id);
  if (match.maps.length > 0) {
    const s1 = match.maps.reduce((s, m) => s + m.team1Score, 0);
    const s2 = match.maps.reduce((s, m) => s + m.team2Score, 0);
    if (s1 > s2) return teamMap.get(match.team1Id);
    if (s2 > s1) return teamMap.get(match.team2Id);
  }
  return undefined;
}

function getMatchLoser(match: Match | undefined, teamMap: Map<string, Team>): Team | undefined {
  const winner = getMatchWinner(match, teamMap);
  if (!match || !winner) return undefined;
  const loserId = match.team1Id === winner.id ? match.team2Id : match.team1Id;
  return loserId !== 'TBD' ? teamMap.get(loserId) : undefined;
}

function resolveBracket(data: TournamentData) {
  const teamMap = new Map(data.teams.map((t) => [t.id, t]));
  const qfMatches = data.matches.filter((m) => m.stage === 'Quarterfinal');
  const sfMatches = data.matches.filter((m) => m.stage === 'Semifinal');
  const gfMatches = data.matches.filter((m) => m.stage === 'GrandFinal');

  const pickMatch = (slot: BracketSlot, stageMatches: Match[], fallbackIdx: number): Match | undefined => {
    const bySlot = data.matches.find((m) => m.bracketSlot === slot);
    if (bySlot) return bySlot;
    return stageMatches[fallbackIdx];
  };

  const buildSlot = (
    slot: BracketSlot,
    match: Match | undefined,
    fallbackT1?: Team,
    fallbackT2?: Team
  ): ResolvedSlot => {
    const team1 = match
      ? match.team1Id !== 'TBD'
        ? teamMap.get(match.team1Id)
        : undefined
      : fallbackT1;
    const team2 = match
      ? match.team2Id !== 'TBD'
        ? teamMap.get(match.team2Id)
        : undefined
      : fallbackT2;

    const singleMap = match && match.maps.length === 1 ? match.maps[0] : null;
    const raw1 = match ? (singleMap ? singleMap.team1Score : match.team1MapsWon) : null;
    const raw2 = match ? (singleMap ? singleMap.team2Score : match.team2MapsWon) : null;

    const hasScore = match && match.status !== 'upcoming';
    const t1Won = Boolean(match?.status === 'finished' && raw1 !== null && raw2 !== null && raw1 > raw2);
    const t2Won = Boolean(match?.status === 'finished' && raw1 !== null && raw2 !== null && raw2 > raw1);

    return {
      slot,
      match,
      team1,
      team2,
      score1: hasScore && raw1 !== null ? raw1 : '-',
      score2: hasScore && raw2 !== null ? raw2 : '-',
      t1Won,
      t2Won,
    };
  };

  const qf1 = buildSlot('QF1', pickMatch('QF1', qfMatches, 0), data.teams[0], data.teams[1]);
  const qf2 = buildSlot('QF2', pickMatch('QF2', qfMatches, 1), data.teams[2], data.teams[3]);
  const qf3 = buildSlot('QF3', pickMatch('QF3', qfMatches, 2), data.teams[4], data.teams[5]);
  const qf4 = buildSlot('QF4', pickMatch('QF4', qfMatches, 3), data.teams[6], data.teams[7]);

  const sf1 = buildSlot(
    'SF1',
    pickMatch('SF1', sfMatches, 0),
    getMatchWinner(qf1.match, teamMap),
    getMatchWinner(qf2.match, teamMap)
  );
  const sf2 = buildSlot(
    'SF2',
    pickMatch('SF2', sfMatches, 1),
    getMatchWinner(qf3.match, teamMap),
    getMatchWinner(qf4.match, teamMap)
  );

  const gf = buildSlot(
    'GF',
    pickMatch('GF', gfMatches, 0),
    getMatchWinner(sf1.match, teamMap),
    getMatchWinner(sf2.match, teamMap)
  );

  const champion = getMatchWinner(gf.match, teamMap);
  const runnerUp = getMatchLoser(gf.match, teamMap);
  const thirdPlaceA = getMatchLoser(sf1.match, teamMap);
  const thirdPlaceB = getMatchLoser(sf2.match, teamMap);

  return { qf1, qf2, qf3, qf4, sf1, sf2, gf, champion, runnerUp, thirdPlaceA, thirdPlaceB };
}

/* HLTV Event Banner + 4-Column Event Info Bar */
export const EventInfoBar: React.FC<{ data: TournamentData }> = ({ data }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <section aria-label="Информация о турнире" className="hltv-box overflow-hidden">
      {/* HLTV Top Event Banner Image */}
      <div className="relative h-[150px] sm:h-[195px] bg-gradient-to-br from-[#16202c] via-[#1f2c3c] to-[#131920] overflow-hidden border-b border-[#363d45]">
        {!imgError && (
          <img
            src={`${import.meta.env.BASE_URL}images/event-banner.png`}
            alt="PMT Bounty — IEM Turkish/Kazakh"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        {imgError && (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5c9ce6]">
              IEM Turkish / Kazakh
            </span>
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-wide mt-1">
              PMT BOUNTY
            </span>
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#1b1f23]/90 to-transparent pointer-events-none"
        />
      </div>

      {/* Event Name Row */}
      <div className="px-4 py-2.5 bg-[#232b34] border-b border-[#363d45] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-4 h-4 text-[#d4af37]" aria-hidden="true" />
          <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
            {data.settings.name}
          </h1>
          <span className="text-xs font-semibold text-[#9aa5b1]">
            · {data.settings.season || 'IEM Turkish/Kazakh'}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-[3px] bg-[#181c20] border border-[#363d45] text-[11px] font-bold text-[#5c9ce6] tabular-nums">
          {data.teams.length} / {data.settings.totalTeams || 8} teams
        </span>
      </div>

      {/* HLTV 4-column Event Bar: Date | Prize pool | Teams | Location */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#313840] bg-[#1e2328] text-xs">
        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7e8b99]">
            <Calendar className="w-3 h-3 text-[#5c9ce6]" aria-hidden="true" />
            Date
          </div>
          <div className="font-bold text-[#e4e8ec] mt-0.5 tabular-nums">
            {data.settings.dates}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7e8b99]">
            <Trophy className="w-3 h-3 text-[#d4af37]" aria-hidden="true" />
            Prize pool
          </div>
          <div className="font-extrabold text-[#d4af37] mt-0.5 tabular-nums">
            {data.settings.prizePool}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7e8b99]">
            <Users className="w-3 h-3 text-[#5c9ce6]" aria-hidden="true" />
            Teams
          </div>
          <div className="font-bold text-[#e4e8ec] mt-0.5 tabular-nums">
            {data.settings.totalTeams || 8}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7e8b99]">
            <MapPin className="w-3 h-3 text-[#e08a2e]" aria-hidden="true" />
            Location
          </div>
          <div className="font-bold text-[#e4e8ec] mt-0.5">
            {data.settings.location}
          </div>
        </div>
      </div>
    </section>
  );
};

/* HLTV Prize Distribution Box (1st: 10.000, 2nd: 5.000, 3rd-4th: 2.500, 3rd-4th: 2.500) */
export const PrizeDistributionSection: React.FC<{ data: TournamentData }> = ({ data }) => {
  const { champion, runnerUp, thirdPlaceA, thirdPlaceB } = useMemo(
    () => resolveBracket(data),
    [data]
  );

  const rows: { place: string; prize: string; team?: Team; accent: string }[] = [
    { place: '1st', prize: '10.000₸', team: champion, accent: 'text-[#d4af37]' },
    { place: '2nd', prize: '5.000₸', team: runnerUp, accent: 'text-[#cfd6de]' },
    { place: '3rd-4th', prize: '2.500₸', team: thirdPlaceA, accent: 'text-[#c78b59]' },
    { place: '3rd-4th', prize: '2.500₸', team: thirdPlaceB, accent: 'text-[#c78b59]' },
  ];

  return (
    <section className="hltv-box overflow-hidden" aria-label="Распределение призового фонда">
      <div className="hltv-box-header">
        <span>Prize distribution</span>
        <span className="text-[11px] font-bold text-[#d4af37] normal-case tabular-nums">
          Total: {data.settings.prizePool}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#313840] bg-[#1e2328]">
        {rows.map((row, idx) => (
          <div key={idx} className="p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className={`font-extrabold ${row.accent}`}>{row.place}</span>
              <span className="font-bold text-[#e4e8ec]">{row.prize}</span>
            </div>
            {row.team ? (
              <Link
                to={`/teams/${row.team.id}`}
                className="flex items-center gap-2 text-xs font-bold text-white hover:text-[#5c9ce6]"
              >
                <TeamCrest team={row.team} size={18} />
                <span className="truncate">{row.team.name}</span>
              </Link>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8c98a6]">
                <TeamCrest size={18} />
                <span>TBD</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

/* HLTV.org Authentic "Teams attending" 8-card Grid with Hover/Focus 5-player Roster Tooltip */
export const TeamsAttendingGrid: React.FC<{ data: TournamentData }> = ({ data }) => {
  const playersByTeam = useMemo(() => {
    const map = new Map<string, Player[]>();
    for (const p of data.players) {
      const list = map.get(p.teamId) || [];
      list.push(p);
      map.set(p.teamId, list);
    }
    return map;
  }, [data.players]);

  const totalSlots = data.settings.totalTeams || 8;
  const slots = Array.from({ length: totalSlots }, (_, idx) => data.teams[idx]);

  return (
    <section className="hltv-box" aria-label="Участвующие команды">
      <div className="hltv-box-header">
        <span>Teams attending</span>
        <span className="text-[11px] text-[#9aa5b1] normal-case">
          Наведите на команду, чтобы увидеть состав (5 игроков)
        </span>
      </div>
      <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {slots.map((team, idx) => {
          const roster = team ? (playersByTeam.get(team.id) || []).slice(0, 5) : [];

          if (!team) {
            return (
              <div
                key={`tbd-${idx}`}
                className="bg-[#1e2328] border border-[#313840] rounded-[3px] overflow-hidden flex flex-col"
              >
                <div className="px-2 py-1 bg-[#181c20] border-b border-[#2b3138] flex items-center justify-between text-[10px] text-[#727e8a] tabular-nums">
                  <span>#{idx + 1}</span>
                  <span>Invited</span>
                </div>
                <div className="py-4 flex items-center justify-center">
                  <TeamCrest size={34} />
                </div>
                <div className="px-2 py-1.5 bg-[#23282f] border-t border-[#2d343c] text-center text-xs font-bold text-[#8c98a6]">
                  TBD
                </div>
              </div>
            );
          }

          return (
            <div key={team.id} className="relative group">
              <Link
                to={`/teams/${team.id}`}
                className="block bg-[#222830] hover:bg-[#2a323c] border border-[#39424d] hover:border-[#5c9ce6] rounded-[3px] overflow-hidden transition-colors"
              >
                <div className="px-2 py-1 bg-[#191e24] border-b border-[#2f363f] flex items-center justify-between text-[10px] text-[#9aa5b1] tabular-nums">
                  <span>#{idx + 1}</span>
                  <span className="text-[#5c9ce6] font-semibold">{team.tag}</span>
                </div>
                <div className="py-4 flex items-center justify-center">
                  <TeamCrest team={team} size={36} />
                </div>
                <div className="px-2 py-1.5 bg-[#28303a] border-t border-[#363d45] text-center text-xs font-bold text-white truncate">
                  {team.name}
                </div>
              </Link>

              {/* Floating Roster Popover on Hover or Keyboard Focus */}
              <div
                role="tooltip"
                className="pointer-events-none opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 transition-all duration-150 origin-top absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-52 bg-[#1a1f25] border border-[#5c9ce6]/70 rounded-[3px] shadow-2xl p-2.5 z-30"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#5c9ce6] pb-1 mb-1.5 border-b border-[#313840] flex items-center justify-between">
                  <span className="truncate">{team.name}</span>
                  <span>Состав ({roster.length}/5)</span>
                </div>
                {roster.length === 0 ? (
                  <div className="text-[11px] text-[#8c98a6] py-1">
                    Игроки ещё не зарегистрированы
                  </div>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {roster.map((pl, pIdx) => (
                      <li
                        key={pl.id}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-bold text-white truncate">
                          <span className="text-[#7e8b99] mr-1 tabular-nums">{pIdx + 1}.</span>
                          {pl.nickname}
                        </span>
                        <span className="text-[10px] text-[#9aa5b1] shrink-0">{pl.role}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* HLTV Match Node inside the Single Elimination Bracket */
const BracketMatchCard: React.FC<{
  slotData: ResolvedSlot;
  isGrandFinal?: boolean;
}> = ({ slotData, isGrandFinal = false }) => {
  const { match, team1, team2, score1, score2, t1Won, t2Won } = slotData;
  const isLive = match?.status === 'live';
  const timeInfo = match ? formatMatchTime(match.scheduledAt) : null;
  const defaultFormat = isGrandFinal ? 'BO5' : 'BO3';

  const content = (
    <div
      className={`rounded-[3px] border overflow-hidden transition-colors ${
        isGrandFinal
          ? 'bg-[#252c34] border-[#d4af37]/70 hover:border-[#d4af37]'
          : isLive
            ? 'bg-[#2a2226] border-[#e04646]/70 hover:border-[#e04646]'
            : 'bg-[#22272d] border-[#39424d] hover:border-[#5c9ce6]'
      }`}
    >
      <div className="px-2 py-1 bg-[#191d22] border-b border-[#313840] flex items-center justify-between text-[10px]">
        <span className={`font-bold ${isGrandFinal ? 'text-[#d4af37]' : 'text-[#8794a3]'}`}>
          {match ? match.format : defaultFormat}
        </span>
        {isLive ? (
          <span className="text-[#f28b8b] font-bold">LIVE</span>
        ) : timeInfo ? (
          <span className="text-[#7e8b99] tabular-nums">{timeInfo.date}</span>
        ) : (
          <span className="text-[#727e8a]">TBD</span>
        )}
      </div>

      <div
        className={`flex items-center justify-between px-2.5 py-2 border-b border-[#2e353d] text-xs tabular-nums ${
          t1Won ? 'bg-[#4ba83b]/12' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <TeamCrest team={team1} size={18} />
          <span
            className={`truncate ${
              !team1
                ? 'text-[#8c98a6] font-semibold'
                : t1Won
                  ? 'text-white font-bold'
                  : 'text-[#cfd6de] font-semibold'
            }`}
          >
            {team1 ? team1.name : 'TBD'}
          </span>
        </div>
        <span
          className={`ml-2 px-1.5 py-0.5 rounded bg-[#181c20] min-w-[22px] text-center font-bold text-[11px] ${
            t1Won ? 'text-[#67bd57]' : 'text-[#9aa5b1]'
          }`}
        >
          {score1}
        </span>
      </div>

      <div
        className={`flex items-center justify-between px-2.5 py-2 text-xs tabular-nums ${
          t2Won ? 'bg-[#4ba83b]/12' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <TeamCrest team={team2} size={18} />
          <span
            className={`truncate ${
              !team2
                ? 'text-[#8c98a6] font-semibold'
                : t2Won
                  ? 'text-white font-bold'
                  : 'text-[#cfd6de] font-semibold'
            }`}
          >
            {team2 ? team2.name : 'TBD'}
          </span>
        </div>
        <span
          className={`ml-2 px-1.5 py-0.5 rounded bg-[#181c20] min-w-[22px] text-center font-bold text-[11px] ${
            t2Won ? 'text-[#67bd57]' : 'text-[#9aa5b1]'
          }`}
        >
          {score2}
        </span>
      </div>
    </div>
  );

  if (match) {
    return (
      <Link to={`/matches/${match.id}`} className="block">
        {content}
      </Link>
    );
  }
  return content;
};

/* Full HLTV.org Style Single Elimination Bracket (Quarter-finals -> Semi-finals -> Grand final) */
export const SingleEliminationBracket: React.FC<{ data: TournamentData }> = ({ data }) => {
  const { qf1, qf2, qf3, qf4, sf1, sf2, gf, champion } = useMemo(() => resolveBracket(data), [data]);

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[580px] bg-[#1b1f23] p-3 rounded-[3px] border border-[#313840]">
        <div className="grid grid-cols-[1fr_22px_1fr_22px_1fr] items-center mb-3 text-center">
          <div className="bg-[#2a3139] border border-[#39424d] rounded-[2px] py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#cfd6de]">
            Quarter-finals
          </div>
          <div />
          <div className="bg-[#2a3139] border border-[#39424d] rounded-[2px] py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#cfd6de]">
            Semi-finals
          </div>
          <div />
          <div className="bg-[#2a3139] border border-[#d4af37]/50 rounded-[2px] py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#d4af37]">
            Grand final
          </div>
        </div>

        <div className="grid grid-cols-[1fr_22px_1fr_22px_1fr] items-stretch">
          <div className="flex flex-col justify-between gap-2.5">
            <BracketMatchCard slotData={qf1} />
            <BracketMatchCard slotData={qf2} />
            <BracketMatchCard slotData={qf3} />
            <BracketMatchCard slotData={qf4} />
          </div>

          <div className="flex flex-col justify-around py-8" aria-hidden="true">
            <div className="h-[88px] flex items-center">
              <div className="w-1/2 h-full border-y border-r border-[#46515e] rounded-r-[2px]" />
              <div className="w-1/2 h-[1px] bg-[#46515e]" />
            </div>
            <div className="h-[88px] flex items-center">
              <div className="w-1/2 h-full border-y border-r border-[#46515e] rounded-r-[2px]" />
              <div className="w-1/2 h-[1px] bg-[#46515e]" />
            </div>
          </div>

          <div className="flex flex-col justify-around py-8 gap-10">
            <BracketMatchCard slotData={sf1} />
            <BracketMatchCard slotData={sf2} />
          </div>

          <div className="flex flex-col justify-center py-20" aria-hidden="true">
            <div className="h-[184px] flex items-center">
              <div className="w-1/2 h-full border-y border-r border-[#46515e] rounded-r-[2px]" />
              <div className="w-1/2 h-[1px] bg-[#46515e]" />
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2.5">
            <BracketMatchCard slotData={gf} isGrandFinal />
            <div className="bg-[#22272d] border border-[#363d45] rounded-[3px] px-2.5 py-2 flex items-center justify-between gap-1 text-[11px]">
              <span className="flex items-center gap-1 text-[#d4af37] font-bold shrink-0">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Winner
              </span>
              {champion ? (
                <span className="flex items-center gap-1 font-extrabold text-white truncate">
                  <TeamCrest team={champion} size={15} />
                  <span className="truncate">{champion.name}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[#8c98a6] font-semibold">
                  <TeamCrest size={15} />
                  TBD
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* Inline HLTV Bracket Section placed directly above Teams attending */
export const InlineBracketSection: React.FC<{ data: TournamentData }> = ({ data }) => {
  return (
    <section className="hltv-box overflow-hidden" aria-label="Сетка Single elimination bracket">
      <div className="hltv-box-header">
        <span>Playoffs · Single elimination bracket</span>
        <span className="text-[11px] text-[#9aa5b1] normal-case">
          Кто с кем играет · Клик по матчу открывает статистику
        </span>
      </div>
      <div className="p-2.5 sm:p-3 bg-[#20252b]">
        <SingleEliminationBracket data={data} />
      </div>
    </section>
  );
};

/* Clickable HLTV "Format -> Playoffs: Single elimination Bo3 - Grand final Bo5" Card */
export const PlayoffsFormatCard: React.FC<{ data: TournamentData }> = ({ data }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) {
      dlg.showModal();
    } else if (!modalOpen && dlg.open) {
      dlg.close();
    }
  }, [modalOpen]);

  return (
    <>
      <section className="hltv-box overflow-hidden" aria-label="Формат турнира">
        <div className="hltv-box-header">
          <span>Format</span>
          <span className="text-[10px] font-normal text-[#9aa5b1] normal-case">
            Нажмите на Playoffs, чтобы открыть сетку
          </span>
        </div>

        <div className="p-3 sm:p-4 bg-[#20252b]">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-press w-full text-left p-4 rounded-[3px] bg-[#262d35] hover:bg-[#2d3640] border border-[#3c4550] hover:border-[#5c9ce6] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
          >
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-12 h-12 rounded-[3px] bg-[#1a2026] border border-[#3c4550] group-hover:border-[#5c9ce6] flex items-center justify-center shrink-0">
                <svg width="28" height="24" viewBox="0 0 28 24" fill="none" aria-hidden="true">
                  <path
                    d="M2 4H9V9H2M2 15H9V20H2M9 6.5H15V17.5H9M15 12H26"
                    stroke="#5c9ce6"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="25" cy="12" r="2" fill="#d4af37" />
                </svg>
              </div>
              <div>
                <div className="text-base font-extrabold text-white group-hover:text-[#87b9f0]">
                  Playoffs
                </div>
                <div className="text-xs font-semibold text-[#cfd6de] mt-0.5">
                  Single elimination Bo3
                </div>
                <div className="text-xs text-[#9aa5b1]">
                  - Grand final Bo5
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block text-[11px] text-[#9aa5b1]">
                <div>Quarter-finals · Semi-finals · Grand final</div>
                <div className="text-[#d4af37] font-bold">Prize pool: {data.settings.prizePool}</div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#4a88c7] text-white text-xs font-bold shrink-0">
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                Открыть сетку
              </span>
            </div>
          </button>
        </div>
      </section>

      <dialog
        ref={dialogRef}
        onCancel={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        aria-labelledby="bracket-modal-title"
        className="m-auto w-[96vw] max-w-[960px] rounded-[3px] bg-[#262b30] border border-[#454e58] text-[#e4e8ec] p-0 shadow-2xl backdrop:bg-black/75 overscroll-contain"
      >
        <div className="px-4 py-3 bg-[#2d3844] border-b border-[#3c4550] flex items-center justify-between gap-3">
          <div>
            <h2
              id="bracket-modal-title"
              className="text-sm font-extrabold text-white uppercase tracking-wide flex items-center gap-2"
            >
              <Trophy className="w-4 h-4 text-[#d4af37]" aria-hidden="true" />
              Playoffs — Single elimination bracket
            </h2>
            <p className="text-[11px] text-[#cfd6de]">
              {data.settings.name} · {data.settings.dates} · {data.settings.location} · Prize pool:{' '}
              {data.settings.prizePool}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Закрыть сетку плей-офф"
            className="p-1.5 rounded bg-[#1e262f] border border-[#3e4b59] text-[#cfd6de] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <SingleEliminationBracket data={data} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9aa5b1]">
            <span>Необъявленные слоты отмечены значком «?» и статусом TBD.</span>
            <Link
              to="/admin"
              onClick={() => setModalOpen(false)}
              className="text-[#5c9ce6] font-bold hover:underline"
            >
              Назначить команды и счета в Админ-панели →
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
};

/* Contacts Row */
export const ContactsBannerRow: React.FC<{ contacts?: string }> = ({
  contacts = '+77711566873',
}) => {
  return (
    <section className="hltv-box px-4 py-3 flex items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 text-[#cfd6de] font-bold">
        <Phone className="w-3.5 h-3.5 text-[#5c9ce6]" aria-hidden="true" />
        <span>Contacts:</span>
        <a
          href={`tel:${contacts.replace(/\s+/g, '')}`}
          className="text-[#5c9ce6] hover:underline tabular-nums"
        >
          {contacts}
        </a>
      </div>
      <span className="text-[11px] text-[#7e8b99]">Turkestan, Kazakhstan</span>
    </section>
  );
};
