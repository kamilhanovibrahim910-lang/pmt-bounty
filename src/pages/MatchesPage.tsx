import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Radio } from 'lucide-react';
import { MatchStage, TournamentData } from '../types';
import { formatMatchTime, formatStageRu } from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';
import { RightSidebar } from '../components/SidebarWidgets';

interface MatchesPageProps {
  data: TournamentData;
  mode: 'matches' | 'results';
}

const STAGES: ('ALL' | MatchStage)[] = [
  'ALL',
  'Quarterfinal',
  'Semifinal',
  'ThirdPlace',
  'GrandFinal',
];

export const MatchesPage: React.FC<MatchesPageProps> = ({ data, mode }) => {
  const [stageFilter, setStageFilter] = useState<'ALL' | MatchStage>('ALL');
  const teamMap = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);

  const filtered = useMemo(() => {
    return data.matches
      .filter((m) => {
        if (mode === 'matches') return m.status === 'live' || m.status === 'upcoming';
        return m.status === 'finished';
      })
      .filter((m) => (stageFilter === 'ALL' ? true : m.stage === stageFilter))
      .sort((a, b) => {
        if (mode === 'matches') {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (b.status === 'live' && a.status !== 'live') return 1;
          return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
        }
        return new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime();
      });
  }, [data.matches, mode, stageFilter]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-4 items-start">
      <div className="space-y-4 min-w-0">
        <div className="hltv-box p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
                {mode === 'matches' ? (
                  <>
                    <Calendar className="w-4 h-4 text-[#5c9ce6]" aria-hidden="true" />
                    Матчи и расписание
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#67bd57]" aria-hidden="true" />
                    Результаты матчей
                  </>
                )}
              </h1>
              <p className="text-xs text-[#9aa5b1] mt-0.5">
                {mode === 'matches'
                  ? 'Текущие live-игры и сетка Single elimination bracket'
                  : 'Завершённые матчи с по-раундовой статистикой и Rating 2.1'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStageFilter(st)}
                  className={`px-2.5 py-1 rounded-[3px] text-[11px] font-bold border transition-colors ${
                    stageFilter === st
                      ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                      : 'bg-[#1e2328] border-[#363d45] text-[#9aa5b1] hover:text-white'
                  }`}
                >
                  {st === 'ALL' ? 'Все стадии' : formatStageRu(st)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="hltv-box overflow-hidden">
          <div className="hltv-box-header">
            <span>
              {mode === 'matches' ? 'Активные и предстоящие' : 'Архив результатов'} ({filtered.length})
            </span>
            <span className="text-[10px] text-[#9aa5b1] normal-case">
              Нажмите на матч для просмотра раундов
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#9aa5b1]">
              В выбранной категории матчей пока нет.
            </div>
          ) : (
            <div className="divide-y divide-[#313840]">
              {filtered.map((m) => {
                const t1 = m.team1Id !== 'TBD' ? teamMap.get(m.team1Id) : undefined;
                const t2 = m.team2Id !== 'TBD' ? teamMap.get(m.team2Id) : undefined;
                const { date, time } = formatMatchTime(m.scheduledAt);
                const isLive = m.status === 'live';
                const singleMap = m.maps.length === 1 ? m.maps[0] : null;
                const s1 = singleMap ? singleMap.team1Score : m.team1MapsWon;
                const s2 = singleMap ? singleMap.team2Score : m.team2MapsWon;
                const t1Won = m.status === 'finished' && s1 > s2;
                const t2Won = m.status === 'finished' && s2 > s1;

                return (
                  <Link
                    key={m.id}
                    to={`/matches/${m.id}`}
                    className={`block p-3 sm:px-4 hltv-row-hover ${
                      isLive ? 'bg-[#d94f4f]/10 border-l-2 border-l-[#e04646]' : ''
                    }`}
                  >
                    <div className="grid grid-cols-[72px_1fr_auto_1fr_76px] sm:grid-cols-[90px_1fr_auto_1fr_115px] items-center gap-2 sm:gap-3 text-xs tabular-nums">
                      <div className="text-[11px]">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#f28b8b] uppercase">
                            <Radio className="w-3 h-3 animate-pulse" aria-hidden="true" />
                            LIVE
                          </span>
                        ) : (
                          <div>
                            <div className="font-bold text-[#e4e8ec]">{time}</div>
                            <div className="text-[10px] text-[#7e8b99]">{date}</div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                        <span className={`truncate ${t1Won ? 'font-bold text-white' : 'text-[#cfd6de]'}`}>
                          {t1?.name || 'TBD'}
                        </span>
                        <TeamCrest team={t1} size={22} />
                      </div>

                      <div className="px-2.5 py-1 rounded bg-[#181c20] border border-[#363d45] font-bold text-center min-w-[54px]">
                        {m.status === 'upcoming' ? (
                          <span className="text-[#9aa5b1]">vs</span>
                        ) : (
                          <span>
                            <span className={t1Won ? 'text-[#67bd57]' : 'text-[#cfd6de]'}>{s1}</span>
                            <span className="text-[#4c5763] mx-1">:</span>
                            <span className={t2Won ? 'text-[#67bd57]' : 'text-[#cfd6de]'}>{s2}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <TeamCrest team={t2} size={22} />
                        <span className={`truncate ${t2Won ? 'font-bold text-white' : 'text-[#cfd6de]'}`}>
                          {t2?.name || 'TBD'}
                        </span>
                      </div>

                      <div className="text-right">
                        <div className="text-[11px] font-semibold text-[#5c9ce6] truncate">
                          {formatStageRu(m.stage)}
                        </div>
                        <div className="text-[10px] text-[#7e8b99]">
                          {singleMap ? singleMap.mapName : m.format}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <RightSidebar data={data} />
    </div>
  );
};
