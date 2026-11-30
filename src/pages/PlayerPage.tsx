import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Crosshair, Skull, Trophy } from 'lucide-react';
import { TournamentData } from '../types';
import {
  aggregateAllPlayers,
  formatMatchTime,
  formatStageRu,
  ratingColorClass,
} from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';

export const PlayerPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const { id } = useParams<{ id: string }>();
  const allStats = aggregateAllPlayers(data);
  const playerStat = allStats.find((p) => p.player.id === id);

  if (!playerStat) {
    return (
      <div className="hltv-box p-6 text-center space-y-3">
        <h1 className="text-lg font-bold text-white">Игрок не найден</h1>
        <Link
          to="/stats"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#4a88c7] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          К общей статистике
        </Link>
      </div>
    );
  }

  const { player, team, matchHistory } = playerStat;
  const rankIdx = allStats.findIndex((p) => p.player.id === player.id) + 1;
  const dpr =
    playerStat.roundsPlayed > 0
      ? (playerStat.deaths / playerStat.roundsPlayed).toFixed(2)
      : '0.00';
  const kpr =
    playerStat.roundsPlayed > 0
      ? (playerStat.kills / playerStat.roundsPlayed).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <Link to="/stats" className="inline-flex items-center gap-1.5 text-[#9aa5b1] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Рейтинг игроков
        </Link>
        <span className="text-[#7e8b99]">Профиль игрока · #{rankIdx} в турнире</span>
      </div>

      {/* HLTV Player Profile Header */}
      <section className="hltv-box overflow-hidden">
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#262e37] via-[#22282f] to-[#1e2328] flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-[3px] bg-[#1a2026] border border-[#3c4550] flex flex-col items-center justify-center relative shrink-0">
              <TeamCrest team={team} size={44} />
              <span className="text-[10px] font-bold text-[#9aa5b1] mt-1 tabular-nums">
                #{player.jerseyNumber}
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {player.nickname}
                </h1>
                <span className="px-2 py-0.5 rounded bg-[#4a88c7]/20 border border-[#4a88c7]/50 text-[#87b9f0] text-xs font-bold">
                  {player.role}
                </span>
              </div>
              <div className="text-sm text-[#cfd6de] mt-0.5">
                {player.fullName} · Класс <strong className="text-white">{player.grade}</strong> ·{' '}
                {player.age} лет
              </div>
              {team && (
                <Link
                  to={`/teams/${team.id}`}
                  className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold text-[#5c9ce6] hover:underline"
                >
                  <TeamCrest team={team} size={16} />
                  <span>{team.name}</span>
                  <span className="text-[#7e8b99] font-normal">(Группа {team.group})</span>
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-5 bg-[#1b1f23] border border-[#363d45] rounded-[3px] px-5 py-3 tabular-nums self-stretch md:self-auto justify-between md:justify-end">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9aa5b1] font-bold">
                HLTV Rating 2.1
              </div>
              <div className={`font-display text-4xl font-bold leading-none mt-1 ${ratingColorClass(playerStat.rating)}`}>
                {playerStat.rating.toFixed(2)}
              </div>
            </div>
            <div className="h-10 w-px bg-[#363d45]" aria-hidden="true" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9aa5b1] font-bold">
                K/D Ratio
              </div>
              <div className="font-display text-3xl font-bold text-white leading-none mt-1">
                {playerStat.kdRatio.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* HLTV 6-Column Core Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-t border-[#363d45] divide-y sm:divide-y-0 sm:divide-x divide-[#313840] bg-[#1e2328] tabular-nums">
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">Убийств / Карт</div>
            <div className="text-lg font-extrabold text-white mt-0.5">
              {playerStat.kills}{' '}
              <span className="text-xs font-normal text-[#7e8b99]">
                / {playerStat.mapsPlayed} карт
              </span>
            </div>
          </div>
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">Смертей (DPR)</div>
            <div className="text-lg font-extrabold text-[#e4e8ec] mt-0.5">
              {playerStat.deaths}{' '}
              <span className="text-xs font-normal text-[#7e8b99]">({dpr})</span>
            </div>
          </div>
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">ADR / KPR</div>
            <div className="text-lg font-extrabold text-white mt-0.5">
              {playerStat.adr}{' '}
              <span className="text-xs font-normal text-[#7e8b99]">({kpr})</span>
            </div>
          </div>
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">KAST%</div>
            <div className="text-lg font-extrabold text-[#67bd57] mt-0.5">
              {playerStat.kast}%
            </div>
          </div>
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">В голову (HS%)</div>
            <div className="text-lg font-extrabold text-[#e08a2e] mt-0.5">
              {playerStat.hsPercent}%
            </div>
          </div>
          <div className="p-3.5 text-center">
            <div className="text-[11px] text-[#9aa5b1] uppercase font-bold">FK / Клатчи</div>
            <div className="text-lg font-extrabold text-[#5c9ce6] mt-0.5">
              {playerStat.firstKills} / {playerStat.clutchesWon}
            </div>
          </div>
        </div>
      </section>

      {/* Rating Trend Chart across played maps */}
      {matchHistory.length > 0 && (
        <section className="hltv-box overflow-hidden">
          <div className="hltv-box-header">
            <span className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-[#5c9ce6]" aria-hidden="true" />
              Динамика Rating 2.1 по картам
            </span>
            <span className="text-[11px] text-[#9aa5b1] normal-case">
              Всего сыграно {playerStat.roundsPlayed} раундов
            </span>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {[...matchHistory].reverse().map((item) => {
                const heightPct = Math.min(100, Math.max(15, (item.stat.rating / 1.8) * 100));
                const barColor =
                  item.stat.rating >= 1.15
                    ? 'bg-[#4ba83b]'
                    : item.stat.rating >= 1.0
                      ? 'bg-[#5c9ce6]'
                      : 'bg-[#d94f4f]';
                return (
                  <Link
                    key={item.map.id}
                    to={`/matches/${item.match.id}`}
                    className="bg-[#1e2328] border border-[#363d45] hover:border-[#5c9ce6] rounded-[3px] p-2.5 flex flex-col justify-between transition-colors"
                  >
                    <div className="flex items-center justify-between text-[10px] text-[#9aa5b1]">
                      <span className="truncate font-semibold">vs {item.opponent?.tag}</span>
                      <span className={item.wonMap ? 'text-[#67bd57]' : 'text-[#d94f4f]'}>
                        {item.wonMap ? 'W' : 'L'}
                      </span>
                    </div>
                    <div className="h-16 flex items-end my-2 bg-[#161a1e] rounded-[2px] p-1">
                      <div
                        className={`w-full rounded-[2px] ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[11px] text-[#9aa5b1]">{item.map.mapName}</span>
                      <span className={ratingColorClass(item.stat.rating)}>
                        {item.stat.rating.toFixed(2)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Detailed Match & Round Loss Log */}
      <section className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#d4af37]" aria-hidden="true" />
            История матчей и раунды выбывания
          </span>
          <span className="text-[11px] text-[#9aa5b1] normal-case">
            Точный учёт смертей по каждому раунду
          </span>
        </div>

        {matchHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#9aa5b1]">
            Игрок ещё не провёл ни одной карты в текущем сезоне.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="bg-[#1e2328] text-[#9aa5b1] text-[10px] uppercase border-b border-[#363d45]">
                  <th scope="col" className="py-2 px-3">Дата / Стадия</th>
                  <th scope="col" className="py-2 px-3">Соперник</th>
                  <th scope="col" className="py-2 px-2">Карта</th>
                  <th scope="col" className="py-2 px-2 text-center">K - D - A</th>
                  <th scope="col" className="py-2 px-2 text-center">ADR</th>
                  <th scope="col" className="py-2 px-3">В каких раундах проиграл (выбыл)</th>
                  <th scope="col" className="py-2 px-3 text-right">Rating 2.1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#313840]">
                {matchHistory.map((item) => {
                  const { date } = formatMatchTime(item.match.scheduledAt);
                  const totalMapRounds = item.map.team1Score + item.map.team2Score;
                  return (
                    <tr key={item.map.id} className="hltv-row-hover">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Link
                          to={`/matches/${item.match.id}`}
                          className="text-[#e4e8ec] hover:text-[#5c9ce6] font-semibold block"
                        >
                          {formatStageRu(item.match.stage)}
                        </Link>
                        <span className="text-[10px] text-[#7e8b99]">{date}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Link
                          to={`/matches/${item.match.id}`}
                          className="flex items-center gap-2 font-semibold text-[#e4e8ec] hover:text-[#5c9ce6]"
                        >
                          <TeamCrest team={item.opponent} size={18} />
                          <span>{item.opponent?.name || 'Соперник'}</span>
                        </Link>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className="font-semibold text-[#cfd6de]">{item.map.mapName}</span>
                        <span
                          className={`ml-1.5 text-[11px] font-bold ${
                            item.wonMap ? 'text-[#67bd57]' : 'text-[#d94f4f]'
                          }`}
                        >
                          {item.map.team1Score}:{item.map.team2Score}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold text-white whitespace-nowrap">
                        {item.stat.kills} - {item.stat.deaths} - {item.stat.assists}
                      </td>
                      <td className="py-2.5 px-2 text-center text-[#cfd6de]">{item.stat.adr}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {item.stat.lostRounds.length === 0 ? (
                            <span className="text-[11px] text-[#67bd57]">Выжил все {totalMapRounds} р.</span>
                          ) : (
                            item.stat.lostRounds.map((rn) => (
                              <Link
                                key={rn}
                                to={`/matches/${item.match.id}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#1e2328] border border-[#363d45] text-[#f08b8b] text-[10px] font-bold hover:border-[#d94f4f]"
                              >
                                <Skull className="w-2.5 h-2.5" aria-hidden="true" />
                                R{rn}
                              </Link>
                            ))
                          )}
                        </div>
                      </td>
                      <td className={`py-2.5 px-3 text-right ${ratingColorClass(item.stat.rating)}`}>
                        {item.stat.rating.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
