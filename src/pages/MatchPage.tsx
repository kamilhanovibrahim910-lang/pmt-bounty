import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, Radio, Shield, Skull, Swords } from 'lucide-react';
import { MatchMap, PlayerMapStat, TournamentData } from '../types';
import { formatMatchTime, formatStageRu, ratingColorClass } from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';
import { RoundIcon } from '../components/RoundIcon';

const REASON_LABELS: Record<string, string> = {
  elimination: 'Устранение команды',
  bomb_exploded: 'Взрыв бомбы C4',
  bomb_defused: 'Бомба обезврежена',
  time: 'Истекло время раунда',
};

export const MatchPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const { id } = useParams<{ id: string }>();
  const match = data.matches.find((m) => m.id === id);

  const [selectedMapIdx, setSelectedMapIdx] = useState<number>(0);
  const [selectedRoundNum, setSelectedRoundNum] = useState<number | null>(null);

  useEffect(() => {
    setSelectedMapIdx(0);
    setSelectedRoundNum(null);
  }, [id]);

  const teamMap = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const playerMap = useMemo(() => new Map(data.players.map((p) => [p.id, p])), [data.players]);

  if (!match) {
    return (
      <div className="hltv-box p-6 text-center space-y-3">
        <h1 className="text-lg font-bold text-white">Матч не найден</h1>
        <p className="text-xs text-[#9aa5b1]">Возможно, матч был удалён или ещё не создан.</p>
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#4a88c7] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          К расписанию матчей
        </Link>
      </div>
    );
  }

  const team1 = match.team1Id !== 'TBD' ? teamMap.get(match.team1Id) : undefined;
  const team2 = match.team2Id !== 'TBD' ? teamMap.get(match.team2Id) : undefined;
  const { date, time } = formatMatchTime(match.scheduledAt);
  const activeMap: MatchMap | undefined = match.maps[selectedMapIdx];

  const activeRound =
    activeMap?.rounds.find((r) => r.roundNumber === selectedRoundNum) ||
    activeMap?.rounds[activeMap.rounds.length - 1] ||
    null;

  const renderScoreboardTable = (teamId: string, teamObj: typeof team1, stats: PlayerMapStat[]) => {
    const teamStats = stats
      .filter((s) => s.teamId === teamId)
      .sort((a, b) => b.rating - a.rating);

    return (
      <div className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <Link
            to={`/teams/${teamId}`}
            className="flex items-center gap-2 hover:text-[#5c9ce6] normal-case text-[13px]"
          >
            <TeamCrest team={teamObj} size={20} />
            <span>{teamObj?.name || 'Команда'}</span>
            <span className="text-[11px] font-normal text-[#9aa5b1]">
              ({teamObj?.classLabel})
            </span>
          </Link>
          <span className="text-[11px] text-[#9aa5b1] normal-case">
            Клик по номеру раунда открывает детали выбывания
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-[#1e2328] text-[#9aa5b1] text-[10px] uppercase border-b border-[#363d45]">
                <th scope="col" className="py-2 px-3">Игрок</th>
                <th scope="col" className="py-2 px-2 text-center">K</th>
                <th scope="col" className="py-2 px-2 text-center">D</th>
                <th scope="col" className="py-2 px-2 text-center">A</th>
                <th scope="col" className="py-2 px-2 text-center">+/-</th>
                <th scope="col" className="py-2 px-2 text-center">ADR</th>
                <th scope="col" className="py-2 px-2 text-center">KAST</th>
                <th scope="col" className="py-2 px-2 text-center">HS%</th>
                <th scope="col" className="py-2 px-2 text-center">FK/FD</th>
                <th scope="col" className="py-2 px-3">Раунды выбывания (где умер)</th>
                <th scope="col" className="py-2 px-3 text-right">Rating 2.1</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#313840]">
              {teamStats.map((st) => {
                const p = playerMap.get(st.playerId);
                const diff = st.kills - st.deaths;
                return (
                  <tr key={st.playerId} className="hltv-row-hover">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <Link
                        to={`/players/${st.playerId}`}
                        className="font-bold text-[#e4e8ec] hover:text-[#5c9ce6] flex items-center gap-2"
                      >
                        <span>{p?.nickname || st.playerId}</span>
                        <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-[#1e2328] text-[#9aa5b1] border border-[#363d45]">
                          {p?.role || 'Rifler'}
                        </span>
                      </Link>
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-[#e4e8ec]">{st.kills}</td>
                    <td className="py-2.5 px-2 text-center text-[#9aa5b1]">{st.deaths}</td>
                    <td className="py-2.5 px-2 text-center text-[#9aa5b1]">{st.assists}</td>
                    <td
                      className={`py-2.5 px-2 text-center font-bold ${
                        diff > 0
                          ? 'text-[#67bd57]'
                          : diff < 0
                            ? 'text-[#d94f4f]'
                            : 'text-[#9aa5b1]'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                    <td className="py-2.5 px-2 text-center text-[#e4e8ec]">{st.adr}</td>
                    <td className="py-2.5 px-2 text-center text-[#cfd6de]">{st.kast}%</td>
                    <td className="py-2.5 px-2 text-center text-[#cfd6de]">{st.hsPercent}%</td>
                    <td className="py-2.5 px-2 text-center text-[#9aa5b1]">
                      <span className="text-[#67bd57]">{st.firstKills}</span>:
                      <span className="text-[#d94f4f]">{st.firstDeaths}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      {st.lostRounds.length === 0 ? (
                        <span className="text-[11px] text-[#67bd57]">Не умирал</span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {st.lostRounds.map((rn) => (
                            <button
                              key={rn}
                              type="button"
                              onClick={() => setSelectedRoundNum(rn)}
                              title={`Показать события раунда ${rn}`}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                activeRound?.roundNumber === rn
                                  ? 'bg-[#d94f4f] border-[#f08b8b] text-white'
                                  : 'bg-[#1e2328] border-[#363d45] text-[#f08b8b] hover:border-[#d94f4f]'
                              }`}
                            >
                              R{rn}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className={`py-2.5 px-3 text-right text-[13px] ${ratingColorClass(st.rating)}`}>
                      {st.rating.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <Link to="/matches" className="inline-flex items-center gap-1.5 text-[#9aa5b1] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Все матчи
        </Link>
        <span className="text-[#7e8b99]">
          {data.settings.shortName} · {formatStageRu(match.stage)}
        </span>
      </div>

      {/* HLTV Match Hero Box */}
      <section className="hltv-box overflow-hidden">
        <div className="px-4 py-2 bg-[#232b34] border-b border-[#363d45] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#d4af37] uppercase">
            {formatStageRu(match.stage)} · {match.format}
          </span>
          <span className="flex items-center gap-1.5 text-[#9aa5b1] tabular-nums">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {date}, {time}
          </span>
        </div>

        <div className="p-5 sm:p-6 bg-gradient-to-b from-[#28303a] to-[#21262c]">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            {/* Team 1 */}
            <Link
              to={team1 ? `/teams/${team1.id}` : '/tournament'}
              className="flex flex-col items-center sm:items-end text-center sm:text-right gap-2 group"
            >
              <TeamCrest team={team1} size={52} />
              <div>
                <h1 className="text-base sm:text-xl font-extrabold text-white group-hover:text-[#5c9ce6]">
                  {team1?.name || 'TBD'}
                </h1>
                <div className="text-xs text-[#9aa5b1]">
                  {team1?.classLabel || 'Команда не объявлена'}
                </div>
              </div>
            </Link>

            {/* Center Score */}
            <div className="text-center px-3 sm:px-6 tabular-nums">
              {match.status === 'live' && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#d94f4f]/20 border border-[#d94f4f]/60 text-[#f28b8b] text-[10px] font-bold uppercase mb-2">
                  <Radio className="w-3 h-3 animate-pulse" aria-hidden="true" />
                  LIVE
                </div>
              )}
              {match.status === 'finished' && (
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#67bd57] uppercase mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Матч завершён
                </div>
              )}
              {match.status === 'upcoming' ? (
                <div className="font-display text-3xl font-bold text-[#9aa5b1]">VS</div>
              ) : (
                <div className="font-display text-4xl sm:text-5xl font-bold flex items-center justify-center gap-3">
                  <span
                    className={
                      match.team1MapsWon > match.team2MapsWon
                        ? 'text-[#67bd57]'
                        : 'text-[#9aa5b1]'
                    }
                  >
                    {match.team1MapsWon}
                  </span>
                  <span className="text-[#4c5763] text-3xl">:</span>
                  <span
                    className={
                      match.team2MapsWon > match.team1MapsWon
                        ? 'text-[#67bd57]'
                        : 'text-[#9aa5b1]'
                    }
                  >
                    {match.team2MapsWon}
                  </span>
                </div>
              )}
            </div>

            {/* Team 2 */}
            <Link
              to={team2 ? `/teams/${team2.id}` : '/tournament'}
              className="flex flex-col items-center sm:items-start text-center sm:text-left gap-2 group"
            >
              <TeamCrest team={team2} size={52} />
              <div>
                <div className="text-base sm:text-xl font-extrabold text-white group-hover:text-[#5c9ce6]">
                  {team2?.name || 'TBD'}
                </div>
                <div className="text-xs text-[#9aa5b1]">
                  {team2?.classLabel || 'Команда не объявлена'}
                </div>
              </div>
            </Link>
          </div>

          {match.headline && (
            <p className="mt-4 pt-3 border-t border-[#363d45] text-center text-xs text-[#cfd6de]">
              {match.headline}
            </p>
          )}
        </div>

        {/* Map Selector Tabs */}
        {match.maps.length > 0 && (
          <div className="bg-[#1b1f23] border-t border-[#363d45] px-3 py-2 flex flex-wrap gap-2">
            {match.maps.map((mp, idx) => {
              const active = idx === selectedMapIdx;
              return (
                <button
                  key={mp.id}
                  type="button"
                  onClick={() => {
                    setSelectedMapIdx(idx);
                    setSelectedRoundNum(null);
                  }}
                  className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border tabular-nums flex items-center gap-2 ${
                    active
                      ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                      : 'bg-[#262b30] border-[#363d45] text-[#cfd6de] hover:bg-[#2f363d]'
                  }`}
                >
                  <span>{mp.mapName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#181c20] text-[11px]">
                    {mp.team1Score}:{mp.team2Score}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* No Maps Yet */}
      {!activeMap ? (
        <div className="hltv-box p-6 text-center space-y-2">
          <div className="text-sm font-bold text-[#e4e8ec]">
            Карты и по-раундовая статистика ещё не внесены
          </div>
          <p className="text-xs text-[#9aa5b1]">
            Администратор может добавить сыгранные карты, раунды и статистику игроков в Админ-панели.
          </p>
          <Link
            to="/admin"
            className="inline-block mt-2 px-3 py-1.5 rounded bg-[#4a88c7] text-white text-xs font-bold"
          >
            Внести статистику в Админ-панели
          </Link>
        </div>
      ) : (
        <>
          {/* HLTV Round History Bar */}
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>
                История раундов · {activeMap.mapName} ({activeMap.team1Score}:{activeMap.team2Score})
              </span>
              <div className="flex items-center gap-3 text-[10px] normal-case">
                <span className="inline-flex items-center gap-1 text-[#5c9ce6]">
                  <Shield className="w-3 h-3" aria-hidden="true" /> CT сторона
                </span>
                <span className="inline-flex items-center gap-1 text-[#e08a2e]">
                  <Swords className="w-3 h-3" aria-hidden="true" /> T сторона
                </span>
              </div>
            </div>

            {activeMap.rounds.length === 0 ? (
              <div className="p-4 text-xs text-[#9aa5b1]">
                Детальный лог по раундам не заполнен (отображается только итоговая таблица карты).
              </div>
            ) : (
              <div className="p-3 sm:p-4 space-y-3">
                {/* Round Grid: Team 1 Top Row, Round Divider, Team 2 Bottom Row */}
                <div className="overflow-x-auto pb-1">
                  <div className="min-w-[680px] space-y-1">
                    {/* Team 1 row */}
                    <div className="flex items-center gap-1">
                      <div className="w-24 shrink-0 text-[11px] font-bold text-[#e4e8ec] truncate pr-2">
                        {team1?.tag}
                      </div>
                      <div className="flex items-center gap-1 flex-1">
                        {activeMap.rounds.map((r, idx) => {
                          const t1Won = r.winnerTeamId === match.team1Id;
                          const isSelected = activeRound?.roundNumber === r.roundNumber;
                          return (
                            <React.Fragment key={r.roundNumber}>
                              {idx === 12 && (
                                <div
                                  className="w-[2px] h-6 bg-[#4c5763] mx-1 shrink-0"
                                  title="Смена сторон"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedRoundNum(r.roundNumber)}
                                aria-label={`Раунд ${r.roundNumber}: ${
                                  t1Won ? team1?.name : team2?.name
                                } (${REASON_LABELS[r.reason] || r.reason})`}
                                className={`w-6 h-6 rounded-[2px] flex items-center justify-center border transition-colors shrink-0 ${
                                  isSelected
                                    ? 'bg-[#36424f] border-[#e4e8ec]'
                                    : t1Won
                                      ? 'bg-[#1e252c] border-[#3c4550] hover:border-[#5c9ce6]'
                                      : 'bg-[#181b1f] border-transparent opacity-40 hover:opacity-80'
                                }`}
                              >
                                {t1Won ? (
                                  <RoundIcon side={r.winnerSide} reason={r.reason} size={14} />
                                ) : (
                                  <span className="text-[9px] text-[#727e8a] tabular-nums">
                                    {r.roundNumber}
                                  </span>
                                )}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    {/* Team 2 row */}
                    <div className="flex items-center gap-1">
                      <div className="w-24 shrink-0 text-[11px] font-bold text-[#e4e8ec] truncate pr-2">
                        {team2?.tag}
                      </div>
                      <div className="flex items-center gap-1 flex-1">
                        {activeMap.rounds.map((r, idx) => {
                          const t2Won = r.winnerTeamId === match.team2Id;
                          const isSelected = activeRound?.roundNumber === r.roundNumber;
                          return (
                            <React.Fragment key={r.roundNumber}>
                              {idx === 12 && (
                                <div className="w-[2px] h-6 bg-[#4c5763] mx-1 shrink-0" />
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedRoundNum(r.roundNumber)}
                                aria-label={`Раунд ${r.roundNumber}`}
                                className={`w-6 h-6 rounded-[2px] flex items-center justify-center border transition-colors shrink-0 ${
                                  isSelected
                                    ? 'bg-[#36424f] border-[#e4e8ec]'
                                    : t2Won
                                      ? 'bg-[#1e252c] border-[#3c4550] hover:border-[#e08a2e]'
                                      : 'bg-[#181b1f] border-transparent opacity-40 hover:opacity-80'
                                }`}
                              >
                                {t2Won ? (
                                  <RoundIcon side={r.winnerSide} reason={r.reason} size={14} />
                                ) : (
                                  <span className="text-[9px] text-[#727e8a] tabular-nums">
                                    {r.roundNumber}
                                  </span>
                                )}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Selected Round Inspector */}
                {activeRound && (
                  <div className="bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-[#313840]">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-[#2d3844] font-bold text-white tabular-nums">
                          Раунд {activeRound.roundNumber}
                        </span>
                        <span className="font-bold text-[#e4e8ec]">
                          Победа:{' '}
                          <span
                            className={
                              activeRound.winnerSide === 'CT'
                                ? 'text-[#5c9ce6]'
                                : 'text-[#e08a2e]'
                            }
                          >
                            {teamMap.get(activeRound.winnerTeamId)?.name} ({activeRound.winnerSide})
                          </span>
                        </span>
                        <span className="text-[#9aa5b1]">
                          · {REASON_LABELS[activeRound.reason] || activeRound.reason}
                        </span>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-[#cfd6de]">
                        Счёт после раунда: {activeRound.team1ScoreAfter}:{activeRound.team2ScoreAfter}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {[match.team1Id, match.team2Id].map((tid) => {
                        const tm = teamMap.get(tid);
                        const teamEvents = activeRound.playerEvents.filter(
                          (ev) => playerMap.get(ev.playerId)?.teamId === tid
                        );
                        return (
                          <div key={tid} className="bg-[#23282e] rounded-[3px] border border-[#313840] p-2.5">
                            <div className="flex items-center gap-1.5 font-bold text-[#e4e8ec] mb-2">
                              <TeamCrest team={tm} size={16} />
                              <span>{tm?.name}</span>
                            </div>
                            <div className="space-y-1">
                              {teamEvents.map((ev) => {
                                const pl = playerMap.get(ev.playerId);
                                return (
                                  <div
                                    key={ev.playerId}
                                    className="flex items-center justify-between py-1 px-2 rounded bg-[#1b1f23] tabular-nums"
                                  >
                                    <Link
                                      to={`/players/${ev.playerId}`}
                                      className="font-semibold text-[#e4e8ec] hover:text-[#5c9ce6]"
                                    >
                                      {pl?.nickname || ev.playerId}
                                    </Link>
                                    <div className="flex items-center gap-2">
                                      {ev.firstKill && (
                                        <span className="px-1 py-0.5 rounded bg-[#4ba83b]/20 text-[#67bd57] text-[10px] font-bold">
                                          FK
                                        </span>
                                      )}
                                      {ev.firstDeath && (
                                        <span className="px-1 py-0.5 rounded bg-[#d94f4f]/20 text-[#f08b8b] text-[10px] font-bold">
                                          FD
                                        </span>
                                      )}
                                      {ev.clutch && (
                                        <span className="px-1 py-0.5 rounded bg-[#d4af37]/20 text-[#d4af37] text-[10px] font-bold">
                                          Клатч {ev.clutch}
                                        </span>
                                      )}
                                      <span className="text-[#cfd6de] font-bold">
                                        {ev.kills} K
                                      </span>
                                      {ev.died ? (
                                        <span className="inline-flex items-center gap-1 text-[#d94f4f] font-semibold text-[11px]">
                                          <Skull className="w-3 h-3" aria-hidden="true" />
                                          Выбыл
                                        </span>
                                      ) : (
                                        <span className="text-[#67bd57] font-semibold text-[11px]">
                                          Выжил
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Team 1 & Team 2 HLTV Scoreboards */}
          <section aria-label="Таблица статистики игроков матча" className="space-y-4">
            {renderScoreboardTable(match.team1Id, team1, activeMap.playerStats)}
            {renderScoreboardTable(match.team2Id, team2, activeMap.playerStats)}
          </section>
        </>
      )}
    </div>
  );
};
