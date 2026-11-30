import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ArrowUpDown } from 'lucide-react';
import { PlayerRole, TournamentData } from '../types';
import { aggregateAllPlayers, ratingColorClass } from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';

type SortKey = 'rating' | 'kills' | 'deaths' | 'kdRatio' | 'kdDiff' | 'adr' | 'kast' | 'hsPercent' | 'firstKills';

export const StatsPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('rating');
  const [sortAsc, setSortAsc] = useState(false);

  const aggregated = useMemo(() => aggregateAllPlayers(data), [data]);

  const rows = useMemo(() => {
    return aggregated
      .filter((r) => (teamFilter === 'ALL' ? true : r.player.teamId === teamFilter))
      .filter((r) => (roleFilter === 'ALL' ? true : r.player.role === roleFilter))
      .sort((a, b) => {
        const diff = a[sortKey] - b[sortKey];
        return sortAsc ? diff : -diff;
      });
  }, [aggregated, teamFilter, roleFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const renderHeaderBtn = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className={`inline-flex items-center gap-1 uppercase hover:text-white ${
        sortKey === key ? 'text-[#5c9ce6]' : 'text-[#9aa5b1]'
      }`}
    >
      <span>{label}</span>
      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="hltv-box p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#5c9ce6]" aria-hidden="true" />
            Статистика игроков турнира (Rating 2.1)
          </h1>
          <p className="text-xs text-[#9aa5b1] mt-0.5">
            Нажмите на любого игрока, чтобы увидеть детальную историю матчей и раунды выбывания.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="stats-team-filter" className="sr-only">
            Фильтр по команде
          </label>
          <select
            id="stats-team-filter"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-[3px] bg-[#1e2328] border border-[#363d45] text-base sm:text-xs text-[#e4e8ec]"
          >
            <option value="ALL">Все 8 команд</option>
            {data.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <label htmlFor="stats-role-filter" className="sr-only">
            Фильтр по роли
          </label>
          <select
            id="stats-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | PlayerRole)}
            className="px-2.5 py-1.5 rounded-[3px] bg-[#1e2328] border border-[#363d45] text-base sm:text-xs text-[#e4e8ec]"
          >
            <option value="ALL">Все роли</option>
            <option value="AWPer">AWPer</option>
            <option value="Entry">Entry</option>
            <option value="IGL">IGL</option>
            <option value="Rifler">Rifler</option>
            <option value="Lurker">Lurker</option>
          </select>
        </div>
      </div>

      <div className="hltv-box overflow-hidden">
        <div className="hltv-box-header">
          <span>Лидерборд игроков ({rows.length})</span>
          <span className="text-[11px] text-[#9aa5b1] normal-case">Клик по заголовку сортирует таблицу</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-[#1e2328] text-[10px] uppercase border-b border-[#363d45]">
                <th scope="col" className="py-2.5 px-3 w-8 text-[#9aa5b1]">#</th>
                <th scope="col" className="py-2.5 px-3 text-[#9aa5b1]">Игрок</th>
                <th scope="col" className="py-2.5 px-2 text-[#9aa5b1]">Команда</th>
                <th scope="col" className="py-2.5 px-2 text-center text-[#9aa5b1]">Карты</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('kills', 'K')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('deaths', 'D')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('kdDiff', '+/-')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('kdRatio', 'K/D')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('adr', 'ADR')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('kast', 'KAST')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('hsPercent', 'HS%')}</th>
                <th scope="col" className="py-2.5 px-2 text-center">{renderHeaderBtn('firstKills', 'FK')}</th>
                <th scope="col" className="py-2.5 px-3 text-right">{renderHeaderBtn('rating', 'Rating 2.1')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#313840]">
              {rows.map((r, idx) => (
                <tr key={r.player.id} className="hltv-row-hover">
                  <td className="py-2.5 px-3 font-bold text-[#7e8b99]">{idx + 1}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <Link
                      to={`/players/${r.player.id}`}
                      className="font-bold text-[#e4e8ec] hover:text-[#5c9ce6] flex items-center gap-2"
                    >
                      <span>{r.player.nickname}</span>
                      <span className="text-[10px] font-normal text-[#9aa5b1]">
                        ({r.player.grade} · {r.player.role})
                      </span>
                    </Link>
                  </td>
                  <td className="py-2.5 px-2 whitespace-nowrap">
                    {r.team ? (
                      <Link
                        to={`/teams/${r.team.id}`}
                        className="inline-flex items-center gap-1.5 text-[#cfd6de] hover:text-[#5c9ce6]"
                      >
                        <TeamCrest team={r.team} size={16} />
                        <span>{r.team.tag}</span>
                      </Link>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#9aa5b1]">{r.mapsPlayed}</td>
                  <td className="py-2.5 px-2 text-center font-bold text-white">{r.kills}</td>
                  <td className="py-2.5 px-2 text-center text-[#9aa5b1]">{r.deaths}</td>
                  <td
                    className={`py-2.5 px-2 text-center font-bold ${
                      r.kdDiff > 0
                        ? 'text-[#67bd57]'
                        : r.kdDiff < 0
                          ? 'text-[#d94f4f]'
                          : 'text-[#9aa5b1]'
                    }`}
                  >
                    {r.kdDiff > 0 ? `+${r.kdDiff}` : r.kdDiff}
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#e4e8ec]">{r.kdRatio.toFixed(2)}</td>
                  <td className="py-2.5 px-2 text-center text-[#cfd6de]">{r.adr}</td>
                  <td className="py-2.5 px-2 text-center text-[#cfd6de]">{r.kast}%</td>
                  <td className="py-2.5 px-2 text-center text-[#cfd6de]">{r.hsPercent}%</td>
                  <td className="py-2.5 px-2 text-center text-[#5c9ce6] font-semibold">
                    {r.firstKills}
                  </td>
                  <td className={`py-2.5 px-3 text-right text-[13px] ${ratingColorClass(r.rating)}`}>
                    {r.rating.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
