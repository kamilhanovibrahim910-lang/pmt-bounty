import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy, TrendingUp, TrendingDown, Minus, Flame, Crosshair } from 'lucide-react';
import { TournamentData } from '../types';
import {
  aggregateAllPlayers,
  computeTeamRankings,
  formatMatchTime,
  formatStageRu,
  ratingColorClass,
} from '../utils/stats';
import { TeamCrest } from './TeamCrest';

export const LeftSidebar: React.FC<{ data: TournamentData }> = ({ data }) => {
  const rankings = computeTeamRankings(data);
  const players = aggregateAllPlayers(data);
  const topPlayer = players.find((p) => p.mapsPlayed > 0) || players[0];
  const fkLeader = [...players]
    .filter((p) => p.mapsPlayed > 0)
    .sort((a, b) => b.firstKills - a.firstKills)[0];
  const clutchLeader = [...players]
    .filter((p) => p.mapsPlayed > 0)
    .sort((a, b) => b.clutchesWon - a.clutchesWon)[0];

  return (
    <aside className="space-y-4" aria-label="Боковая панель рейтинга и турнира">
      {/* Featured Event */}
      <section className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <span>Текущий турнир</span>
          <Trophy className="w-3.5 h-3.5 text-[#d4af37]" aria-hidden="true" />
        </div>
        <Link
          to="/tournament"
          className="block p-3 bg-gradient-to-b from-[#25303c] to-[#20262c] hover:from-[#2b3847] transition-colors"
        >
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-[3px] bg-[#1b2229] border border-[#d4af37]/50 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#d4af37]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-white leading-tight truncate">
                {data.settings.shortName}
              </div>
              <div className="text-[11px] text-[#9aa5b1] truncate">{data.settings.dates}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-2 border-t border-[#363d45]">
            <div>
              <div className="text-[#7e8b99]">Prize pool</div>
              <div className="font-bold text-[#d4af37] tabular-nums">{data.settings.prizePool}</div>
            </div>
            <div>
              <div className="text-[#7e8b99]">Teams</div>
              <div className="font-bold text-[#e4e8ec] tabular-nums">
                {data.teams.length}/{data.settings.totalTeams || 8}
              </div>
            </div>
            <div className="col-span-2 pt-1 border-t border-[#2d343d]">
              <div className="text-[#7e8b99]">Location</div>
              <div className="font-semibold text-[#cfd6de] truncate">{data.settings.location}</div>
            </div>
          </div>
        </Link>
      </section>

      {/* Player of the Tournament */}
      {topPlayer && (
        <section className="hltv-box">
          <div className="hltv-box-header">
            <span>Лидер Рейтинга 2.1</span>
            <Flame className="w-3.5 h-3.5 text-[#e08a2e]" aria-hidden="true" />
          </div>
          <Link
            to={`/players/${topPlayer.player.id}`}
            className="block p-3 hltv-row-hover"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamCrest team={topPlayer.team} size={30} />
                <div className="min-w-0">
                  <div className="text-[14px] font-extrabold text-white truncate">
                    {topPlayer.player.nickname}
                  </div>
                  <div className="text-[11px] text-[#9aa5b1] truncate">
                    {topPlayer.team?.name} · {topPlayer.player.grade}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className={`text-[18px] font-display tabular-nums leading-none ${ratingColorClass(topPlayer.rating)}`}>
                  {topPlayer.rating.toFixed(2)}
                </div>
                <div className="text-[10px] text-[#7e8b99] uppercase mt-0.5">Rating 2.1</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 mt-3 pt-2 border-t border-[#363d45] text-center tabular-nums">
              <div>
                <div className="text-[12px] font-bold text-[#e4e8ec]">
                  {topPlayer.kills}/{topPlayer.deaths}
                </div>
                <div className="text-[10px] text-[#7e8b99]">K / D</div>
              </div>
              <div>
                <div className="text-[12px] font-bold text-[#e4e8ec]">{topPlayer.adr}</div>
                <div className="text-[10px] text-[#7e8b99]">ADR</div>
              </div>
              <div>
                <div className="text-[12px] font-bold text-[#e4e8ec]">{topPlayer.kast}%</div>
                <div className="text-[10px] text-[#7e8b99]">KAST</div>
              </div>
            </div>
          </Link>
        </section>
      )}

      {/* School Team Ranking (1-8) */}
      <section className="hltv-box">
        <div className="hltv-box-header">
          <span>Рейтинг команд</span>
          <Link to="/teams" className="text-[11px] font-semibold text-[#5c9ce6] normal-case hover:underline">
            Все 8
          </Link>
        </div>
        <div className="divide-y divide-[#313840]">
          {rankings.length === 0 ? (
            Array.from({ length: 4 }, (_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-2.5 py-2 text-xs text-[#7e8b99]"
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 text-[12px] font-bold tabular-nums">#{idx + 1}</span>
                  <TeamCrest size={18} />
                  <span>TBD</span>
                </div>
                <span className="text-[11px]">-</span>
              </div>
            ))
          ) : (
            rankings.map((item) => (
              <Link
                key={item.team.id}
                to={`/teams/${item.team.id}`}
                className="flex items-center justify-between px-2.5 py-2 text-xs hltv-row-hover"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 text-[12px] font-bold text-[#9aa5b1] tabular-nums">
                    #{item.rank}
                  </span>
                  <TeamCrest team={item.team} size={18} />
                  <span className="font-semibold text-[#e4e8ec] truncate">{item.team.name}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <span className="text-[11px] text-[#9aa5b1]">{item.team.points}</span>
                  {item.team.rankDelta > 0 ? (
                    <TrendingUp className="w-3 h-3 text-[#67bd57]" aria-label={`Поднялась на ${item.team.rankDelta}`} />
                  ) : item.team.rankDelta < 0 ? (
                    <TrendingDown className="w-3 h-3 text-[#d94f4f]" aria-label={`Опустилась на ${Math.abs(item.team.rankDelta)}`} />
                  ) : (
                    <Minus className="w-3 h-3 text-[#727e8a]" aria-label="Без изменений" />
                  )}
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* Round Highlights Leaders */}
      {(fkLeader || clutchLeader) && (
        <section className="hltv-box">
          <div className="hltv-box-header">
            <span>Лидеры по раундам</span>
            <Crosshair className="w-3.5 h-3.5 text-[#5c9ce6]" aria-hidden="true" />
          </div>
          <div className="p-2.5 space-y-2 text-xs">
            {fkLeader && (
              <Link
                to={`/players/${fkLeader.player.id}`}
                className="flex items-center justify-between p-1.5 rounded bg-[#1e2328] hover:bg-[#2f363d] transition-colors"
              >
                <div>
                  <div className="text-[10px] uppercase text-[#7e8b99] font-bold">Первые убийства (FK)</div>
                  <div className="font-bold text-[#e4e8ec]">{fkLeader.player.nickname}</div>
                </div>
                <div className="font-display text-base font-bold text-[#5c9ce6] tabular-nums">
                  {fkLeader.firstKills}
                </div>
              </Link>
            )}
            {clutchLeader && (
              <Link
                to={`/players/${clutchLeader.player.id}`}
                className="flex items-center justify-between p-1.5 rounded bg-[#1e2328] hover:bg-[#2f363d] transition-colors"
              >
                <div>
                  <div className="text-[10px] uppercase text-[#7e8b99] font-bold">Выиграно клатчей</div>
                  <div className="font-bold text-[#e4e8ec]">{clutchLeader.player.nickname}</div>
                </div>
                <div className="font-display text-base font-bold text-[#e08a2e] tabular-nums">
                  {clutchLeader.clutchesWon}
                </div>
              </Link>
            )}
          </div>
        </section>
      )}
    </aside>
  );
};

export const RightSidebar: React.FC<{ data: TournamentData }> = ({ data }) => {
  const teamMap = new Map(data.teams.map((t) => [t.id, t]));
  const upcomingAndLive = data.matches
    .filter((m) => m.status === 'live' || m.status === 'upcoming')
    .sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
    })
    .slice(0, 6);

  const recentResults = data.matches
    .filter((m) => m.status === 'finished')
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
    .slice(0, 6);

  const topPlayers = aggregateAllPlayers(data)
    .filter((p) => p.mapsPlayed > 0)
    .slice(0, 5);

  return (
    <aside className="space-y-4" aria-label="Матчи и результаты">
      {/* Matches Widget */}
      <section className="hltv-box">
        <div className="hltv-box-header">
          <span>Ближайшие матчи</span>
          <Link to="/matches" className="text-[11px] font-semibold text-[#5c9ce6] normal-case hover:underline">
            Все
          </Link>
        </div>
        {upcomingAndLive.length === 0 ? (
          <div className="p-3 text-xs text-[#9aa5b1]">Нет запланированных матчей</div>
        ) : (
          <div className="divide-y divide-[#313840]">
            {upcomingAndLive.map((m) => {
              const t1 = teamMap.get(m.team1Id);
              const t2 = teamMap.get(m.team2Id);
              const { date, time } = formatMatchTime(m.scheduledAt);
              const isLive = m.status === 'live';
              return (
                <Link
                  key={m.id}
                  to={`/matches/${m.id}`}
                  className={`block px-2.5 py-2 hltv-row-hover ${
                    isLive ? 'bg-[#d94f4f]/10 border-l-2 border-l-[#e04646]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#f28b8b] uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#e04646] animate-pulse" aria-hidden="true" />
                        LIVE · {m.format}
                      </span>
                    ) : (
                      <span className="text-[#9aa5b1] tabular-nums">
                        {date}, {time}
                      </span>
                    )}
                    <span className="text-[#7e8b99]">{formatStageRu(m.stage)}</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold truncate">
                        <TeamCrest team={t1} size={15} />
                        <span className="truncate">{t1?.name || 'TBD'}</span>
                      </span>
                      {isLive && (
                        <span className="font-bold tabular-nums text-[#e4e8ec]">
                          {m.team1MapsWon}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold truncate">
                        <TeamCrest team={t2} size={15} />
                        <span className="truncate">{t2?.name || 'TBD'}</span>
                      </span>
                      {isLive && (
                        <span className="font-bold tabular-nums text-[#e4e8ec]">
                          {m.team2MapsWon}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Latest Results Widget */}
      <section className="hltv-box">
        <div className="hltv-box-header">
          <span>Последние результаты</span>
          <Link to="/results" className="text-[11px] font-semibold text-[#5c9ce6] normal-case hover:underline">
            Все
          </Link>
        </div>
        {recentResults.length === 0 ? (
          <div className="p-3 text-xs text-[#9aa5b1]">Результаты пока не внесены</div>
        ) : (
          <div className="divide-y divide-[#313840]">
            {recentResults.map((m) => {
              const t1 = teamMap.get(m.team1Id);
              const t2 = teamMap.get(m.team2Id);
              const singleMap = m.maps.length === 1 ? m.maps[0] : null;
              const s1 = singleMap ? singleMap.team1Score : m.team1MapsWon;
              const s2 = singleMap ? singleMap.team2Score : m.team2MapsWon;
              const t1Win = s1 > s2;
              return (
                <Link
                  key={m.id}
                  to={`/matches/${m.id}`}
                  className="block px-2.5 py-2 hltv-row-hover text-xs"
                >
                  <div className="flex items-center justify-between text-[10px] text-[#7e8b99] mb-1">
                    <span>{formatStageRu(m.stage)}</span>
                    <span>{singleMap ? singleMap.mapName : m.format}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span className={`flex items-center gap-1.5 truncate ${t1Win ? 'font-bold text-white' : 'text-[#9aa5b1]'}`}>
                      <TeamCrest team={t1} size={15} />
                      <span className="truncate">{t1?.tag}</span>
                    </span>
                    <span className="font-bold px-1.5 py-0.5 rounded bg-[#1e2328] text-[11px]">
                      <span className={t1Win ? 'text-[#67bd57]' : 'text-[#9aa5b1]'}>{s1}</span>
                      <span className="text-[#727e8a] mx-0.5">:</span>
                      <span className={!t1Win ? 'text-[#67bd57]' : 'text-[#9aa5b1]'}>{s2}</span>
                    </span>
                    <span className={`flex items-center gap-1.5 truncate justify-end ${!t1Win ? 'font-bold text-white' : 'text-[#9aa5b1]'}`}>
                      <span className="truncate">{t2?.tag}</span>
                      <TeamCrest team={t2} size={15} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Top Players Mini Leaderboard */}
      <section className="hltv-box">
        <div className="hltv-box-header">
          <span>Топ-5 игроков</span>
          <Link to="/stats" className="text-[11px] font-semibold text-[#5c9ce6] normal-case hover:underline">
            Таблица
          </Link>
        </div>
        <div className="divide-y divide-[#313840]">
          {topPlayers.map((p, idx) => (
            <Link
              key={p.player.id}
              to={`/players/${p.player.id}`}
              className="flex items-center justify-between px-2.5 py-2 text-xs hltv-row-hover"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-4 text-[#7e8b99] font-bold tabular-nums">{idx + 1}.</span>
                <TeamCrest team={p.team} size={16} />
                <div className="min-w-0">
                  <div className="font-bold text-[#e4e8ec] truncate">{p.player.nickname}</div>
                  <div className="text-[10px] text-[#7e8b99] truncate">{p.team?.tag} · {p.mapsPlayed} карт</div>
                </div>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <div className={`text-xs ${ratingColorClass(p.rating)}`}>{p.rating.toFixed(2)}</div>
                <div className="text-[10px] text-[#7e8b99]">K/D {p.kdRatio}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </aside>
  );
};
