import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Users, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { TournamentData } from '../types';
import {
  aggregateAllPlayers,
  computeTeamRankings,
  formatMatchTime,
  formatStageRu,
  ratingColorClass,
} from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';

export const TeamsPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const rankings = computeTeamRankings(data);
  const allPlayers = aggregateAllPlayers(data);

  return (
    <div className="space-y-4">
      <div className="hltv-box p-4">
        <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-[#5c9ce6]" aria-hidden="true" />
          Рейтинг и составы 8 команд
        </h1>
        <p className="text-xs text-[#9aa5b1] mt-0.5">
          Все участники Школьной Лиги Чемпионов CS2. Нажмите на команду или игрока для просмотра детальной статистики.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rankings.map((item) => {
          const roster = allPlayers.filter((p) => p.player.teamId === item.team.id);
          return (
            <div key={item.team.id} className="hltv-box overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#2a3138] border-b border-[#363d45] flex items-center justify-between">
                <Link
                  to={`/teams/${item.team.id}`}
                  className="flex items-center gap-2.5 hover:text-[#5c9ce6]"
                >
                  <span className="font-display text-lg font-bold text-[#9aa5b1] tabular-nums">
                    #{item.rank}
                  </span>
                  <TeamCrest team={item.team} size={28} />
                  <div>
                    <div className="font-extrabold text-sm text-white">{item.team.name}</div>
                    <div className="text-[11px] text-[#9aa5b1]">
                      {item.team.classLabel} · 1/4 финала
                    </div>
                  </div>
                </Link>
                <div className="text-right tabular-nums">
                  <div className="text-xs font-bold text-[#e4e8ec] flex items-center justify-end gap-1">
                    <span>{item.team.points} pts</span>
                    {item.team.rankDelta > 0 ? (
                      <TrendingUp className="w-3.5 h-3.5 text-[#67bd57]" aria-hidden="true" />
                    ) : item.team.rankDelta < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5 text-[#d94f4f]" aria-hidden="true" />
                    ) : (
                      <Minus className="w-3.5 h-3.5 text-[#727e8a]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-[10px] text-[#7e8b99]">
                    W {item.wins} - L {item.losses} · Avg {item.avgRating.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="p-2.5 grid grid-cols-5 gap-1.5 bg-[#1e2328]">
                {roster.length === 0 ? (
                  <div className="col-span-5 py-3 text-center text-xs text-[#7e8b99]">
                    Игроки не зарегистрированы
                  </div>
                ) : (
                  roster.map((rp) => (
                    <Link
                      key={rp.player.id}
                      to={`/players/${rp.player.id}`}
                      className="p-2 rounded-[3px] bg-[#262b30] border border-[#363d45] hover:border-[#5c9ce6] text-center transition-colors"
                    >
                      <div className="text-xs font-bold text-white truncate">
                        {rp.player.nickname}
                      </div>
                      <div className="text-[10px] text-[#7e8b99] truncate">{rp.player.role}</div>
                      <div className={`text-xs mt-1 tabular-nums ${ratingColorClass(rp.rating)}`}>
                        {rp.rating.toFixed(2)}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TeamDetailPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const { id } = useParams<{ id: string }>();
  const rankings = computeTeamRankings(data);
  const ranked = rankings.find((r) => r.team.id === id);

  if (!ranked) {
    return (
      <div className="hltv-box p-6 text-center space-y-3">
        <h1 className="text-lg font-bold text-white">Команда не найдена</h1>
        <Link
          to="/teams"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#4a88c7] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Ко всем командам
        </Link>
      </div>
    );
  }

  const { team } = ranked;
  const teamMap = new Map(data.teams.map((t) => [t.id, t]));
  const roster = aggregateAllPlayers(data).filter((p) => p.player.teamId === team.id);
  const teamMatches = data.matches
    .filter((m) => m.team1Id === team.id || m.team2Id === team.id)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <Link to="/teams" className="inline-flex items-center gap-1.5 text-[#9aa5b1] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Все команды
        </Link>
        <span className="text-[#7e8b99]">Рейтинг #{ranked.rank}</span>
      </div>

      {/* Team Hero */}
      <section className="hltv-box p-5 sm:p-6 bg-gradient-to-r from-[#262e37] to-[#1e2328] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <TeamCrest team={team} size={56} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-white">{team.name}</h1>
              <span className="px-2 py-0.5 rounded bg-[#1b1f23] border border-[#363d45] text-xs font-bold text-[#9aa5b1]">
                {team.tag}
              </span>
            </div>
            <div className="text-xs text-[#9aa5b1] mt-1">
              {team.classLabel} · Playoffs (Single elimination bracket)
            </div>
          </div>
        </div>
        <div className="flex items-center gap-5 bg-[#1b1f23] border border-[#363d45] rounded-[3px] px-4 py-2.5 tabular-nums">
          <div>
            <div className="text-[10px] uppercase text-[#7e8b99] font-bold">Школьный ранг</div>
            <div className="font-display text-2xl font-bold text-[#5c9ce6]">#{ranked.rank}</div>
          </div>
          <div className="h-8 w-px bg-[#363d45]" aria-hidden="true" />
          <div>
            <div className="text-[10px] uppercase text-[#7e8b99] font-bold">Ср. Rating 2.1</div>
            <div className={`font-display text-2xl font-bold ${ratingColorClass(ranked.avgRating)}`}>
              {ranked.avgRating.toFixed(2)}
            </div>
          </div>
          <div className="h-8 w-px bg-[#363d45]" aria-hidden="true" />
          <div>
            <div className="text-[10px] uppercase text-[#7e8b99] font-bold">В / П</div>
            <div className="font-display text-2xl font-bold text-white">
              {ranked.wins} - {ranked.losses}
            </div>
          </div>
        </div>
      </section>

      {/* Roster Stats Table */}
      <section className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <span>Состав команды ({roster.length})</span>
          <span className="text-[11px] text-[#9aa5b1] normal-case">Индивидуальные показатели</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-[#1e2328] text-[#9aa5b1] text-[10px] uppercase border-b border-[#363d45]">
                <th scope="col" className="py-2 px-3">Игрок</th>
                <th scope="col" className="py-2 px-2">Класс</th>
                <th scope="col" className="py-2 px-2">Роль</th>
                <th scope="col" className="py-2 px-2 text-center">Карт</th>
                <th scope="col" className="py-2 px-2 text-center">K / D</th>
                <th scope="col" className="py-2 px-2 text-center">K/D Ratio</th>
                <th scope="col" className="py-2 px-2 text-center">ADR</th>
                <th scope="col" className="py-2 px-2 text-center">KAST</th>
                <th scope="col" className="py-2 px-3 text-right">Rating 2.1</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#313840]">
              {roster.map((rp) => (
                <tr key={rp.player.id} className="hltv-row-hover">
                  <td className="py-2.5 px-3 font-bold">
                    <Link
                      to={`/players/${rp.player.id}`}
                      className="text-white hover:text-[#5c9ce6]"
                    >
                      {rp.player.nickname}{' '}
                      <span className="font-normal text-[#9aa5b1]">({rp.player.fullName})</span>
                    </Link>
                  </td>
                  <td className="py-2.5 px-2 text-[#9aa5b1]">{rp.player.grade}</td>
                  <td className="py-2.5 px-2">
                    <span className="px-1.5 py-0.5 rounded bg-[#1e2328] border border-[#363d45] text-[10px] font-bold text-[#87b9f0]">
                      {rp.player.role}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#9aa5b1]">{rp.mapsPlayed}</td>
                  <td className="py-2.5 px-2 text-center text-[#e4e8ec]">
                    {rp.kills} / {rp.deaths}
                  </td>
                  <td className="py-2.5 px-2 text-center font-semibold text-white">
                    {rp.kdRatio.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#cfd6de]">{rp.adr}</td>
                  <td className="py-2.5 px-2 text-center text-[#cfd6de]">{rp.kast}%</td>
                  <td className={`py-2.5 px-3 text-right ${ratingColorClass(rp.rating)}`}>
                    {rp.rating.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Team Matches */}
      <section className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <span>Матчи команды ({teamMatches.length})</span>
        </div>
        <div className="divide-y divide-[#313840]">
          {teamMatches.map((m) => {
            const isT1 = m.team1Id === team.id;
            const opponent = teamMap.get(isT1 ? m.team2Id : m.team1Id);
            const singleMap = m.maps.length === 1 ? m.maps[0] : null;
            const myScore = singleMap
              ? isT1
                ? singleMap.team1Score
                : singleMap.team2Score
              : isT1
                ? m.team1MapsWon
                : m.team2MapsWon;
            const oppScore = singleMap
              ? isT1
                ? singleMap.team2Score
                : singleMap.team1Score
              : isT1
                ? m.team2MapsWon
                : m.team1MapsWon;
            const won = m.status === 'finished' && myScore > oppScore;
            const { date, time } = formatMatchTime(m.scheduledAt);

            return (
              <Link
                key={m.id}
                to={`/matches/${m.id}`}
                className="flex items-center justify-between px-3.5 py-2.5 hltv-row-hover text-xs tabular-nums"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[11px] text-[#7e8b99] w-24 shrink-0">
                    {date}, {time}
                  </span>
                  <span className="text-[#5c9ce6] font-semibold shrink-0">
                    {formatStageRu(m.stage)}
                  </span>
                  <span className="flex items-center gap-1.5 font-bold text-[#e4e8ec] truncate">
                    <span className="text-[#7e8b99] font-normal">vs</span>
                    <TeamCrest team={opponent} size={18} />
                    <span className="truncate">{opponent?.name || 'TBD'}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {singleMap && (
                    <span className="text-[11px] text-[#9aa5b1] hidden sm:inline">
                      {singleMap.mapName}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded font-bold bg-[#181c20] border border-[#363d45] ${
                      m.status === 'upcoming'
                        ? 'text-[#9aa5b1]'
                        : won
                          ? 'text-[#67bd57]'
                          : 'text-[#d94f4f]'
                    }`}
                  >
                    {m.status === 'upcoming' ? m.format : `${myScore} : ${oppScore}`}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
};
