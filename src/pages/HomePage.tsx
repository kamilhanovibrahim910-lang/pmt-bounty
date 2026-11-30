import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Newspaper, Radio } from 'lucide-react';
import { TournamentData } from '../types';
import { formatMatchTime, formatStageRu } from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';
import { LeftSidebar, RightSidebar } from '../components/SidebarWidgets';
import {
  ContactsBannerRow,
  EventInfoBar,
  InlineBracketSection,
  PlayoffsFormatCard,
  PrizeDistributionSection,
  TeamsAttendingGrid,
} from '../components/ChampionsLeagueWidgets';

export const HomePage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const teamMap = new Map(data.teams.map((t) => [t.id, t]));

  const featuredMatch =
    data.matches.find((m) => m.status === 'live') ||
    data.matches.find((m) => m.status === 'upcoming') ||
    data.matches[0];

  const ft1 = featuredMatch && featuredMatch.team1Id !== 'TBD' ? teamMap.get(featuredMatch.team1Id) : undefined;
  const ft2 = featuredMatch && featuredMatch.team2Id !== 'TBD' ? teamMap.get(featuredMatch.team2Id) : undefined;
  const featuredTime = featuredMatch ? formatMatchTime(featuredMatch.scheduledAt) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[225px_minmax(0,1fr)_255px] gap-4 items-start">
      {/* Left Sidebar (Rankings + Top Player + Event) */}
      <div className="order-2 lg:order-1">
        <LeftSidebar data={data} />
      </div>

      {/* Center HLTV Feed */}
      <div className="order-1 lg:order-2 space-y-4 min-w-0">
        {/* 1. Event Banner + Date / Prize pool / Teams / Location */}
        <EventInfoBar data={data} />

        {/* 2. Prize distribution (1st 10.000, 2nd 5.000, 3rd-4th 2.500 x2) */}
        <PrizeDistributionSection data={data} />

        {/* 3. Single elimination bracket directly above Teams attending */}
        <InlineBracketSection data={data} />

        {/* 4. Teams attending (8 cards with hover 5-player roster tooltip) */}
        <TeamsAttendingGrid data={data} />

        {/* 4. Format -> Playoffs / Single elimination Bo3 - Grand final Bo5 (clickable -> bracket modal) */}
        <PlayoffsFormatCard data={data} />

        {/* 5. Contacts */}
        <ContactsBannerRow contacts={data.settings.contacts} />

        {/* Featured / Live Match Banner */}
        {featuredMatch && (
          <section
            aria-label="Главный матч дня"
            className={`hltv-box overflow-hidden ${
              featuredMatch.status === 'live'
                ? 'border-[#e04646]/70'
                : 'border-[#4a88c7]/50'
            }`}
          >
            <div className="px-3.5 py-2 bg-[#232b34] border-b border-[#363d45] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                {featuredMatch.status === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#f28b8b]">
                    <Radio className="w-3.5 h-3.5 text-[#e04646] animate-pulse" aria-hidden="true" />
                    Матч в прямом эфире
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#5c9ce6]">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Центральный матч · {featuredTime?.date}, {featuredTime?.time}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#1b1f23] text-[#d4af37] border border-[#3c4550]">
                {formatStageRu(featuredMatch.stage)} · {featuredMatch.format}
              </span>
            </div>

            <div className="p-4 sm:p-5 bg-gradient-to-br from-[#262e37] via-[#21272e] to-[#1b2025]">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
                <Link
                  to={ft1 ? `/teams/${ft1.id}` : '/tournament'}
                  className="flex flex-col sm:flex-row items-center sm:justify-end gap-2.5 text-center sm:text-right group min-w-0"
                >
                  <div className="order-2 sm:order-1 min-w-0">
                    <div className="text-sm sm:text-base font-extrabold text-white group-hover:text-[#5c9ce6] truncate">
                      {ft1?.name || 'TBD'}
                    </div>
                    <div className="text-[11px] text-[#9aa5b1]">{ft1?.classLabel || 'Ожидается'}</div>
                  </div>
                  <TeamCrest team={ft1} size={42} className="order-1 sm:order-2" />
                </Link>

                <div className="text-center px-2 sm:px-4 tabular-nums">
                  {featuredMatch.status === 'upcoming' ? (
                    <div className="font-display text-2xl sm:text-3xl font-bold text-[#9aa5b1]">
                      VS
                    </div>
                  ) : (
                    <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight flex items-center gap-2">
                      <span
                        className={
                          featuredMatch.team1MapsWon >= featuredMatch.team2MapsWon
                            ? 'text-[#67bd57]'
                            : 'text-[#9aa5b1]'
                        }
                      >
                        {featuredMatch.team1MapsWon}
                      </span>
                      <span className="text-[#4c5763] text-2xl">:</span>
                      <span
                        className={
                          featuredMatch.team2MapsWon >= featuredMatch.team1MapsWon
                            ? 'text-[#67bd57]'
                            : 'text-[#9aa5b1]'
                        }
                      >
                        {featuredMatch.team2MapsWon}
                      </span>
                    </div>
                  )}
                  {featuredMatch.maps.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                      {featuredMatch.maps.map((mp) => (
                        <span
                          key={mp.id}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-[#181c20] border border-[#363d45] text-[#cfd6de]"
                        >
                          {mp.mapName} {mp.team1Score}:{mp.team2Score}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  to={ft2 ? `/teams/${ft2.id}` : '/tournament'}
                  className="flex flex-col sm:flex-row items-center gap-2.5 text-center sm:text-left group min-w-0"
                >
                  <TeamCrest team={ft2} size={42} />
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-extrabold text-white group-hover:text-[#5c9ce6] truncate">
                      {ft2?.name || 'TBD'}
                    </div>
                    <div className="text-[11px] text-[#9aa5b1]">{ft2?.classLabel || 'Ожидается'}</div>
                  </div>
                </Link>
              </div>

              <div className="mt-4 pt-3 border-t border-[#363d45]/80 flex flex-col sm:flex-row items-center justify-between gap-2">
                <p className="text-xs text-[#9aa5b1] text-center sm:text-left">
                  {featuredMatch.headline ||
                    'Смотрите подробную статистику игроков, K/D, Rating 2.1 и историю каждого раунда'}
                </p>
                <Link
                  to={`/matches/${featuredMatch.id}`}
                  className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#4a88c7] hover:bg-[#5c9ce6] text-white text-xs font-bold shrink-0"
                >
                  <span>Открыть статистику матча</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* HLTV News & Match Chronicles Feed */}
        {data.news.length > 0 && (
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span className="flex items-center gap-1.5">
                <Newspaper className="w-3.5 h-3.5 text-[#5c9ce6]" aria-hidden="true" />
                Лента новостей и отчётов
              </span>
              <Link to="/results" className="text-[11px] font-semibold text-[#5c9ce6] normal-case hover:underline">
                Все результаты
              </Link>
            </div>
            <div className="divide-y divide-[#313840]">
              {data.news.map((item) => {
                const target = item.matchId
                  ? `/matches/${item.matchId}`
                  : item.playerId
                    ? `/players/${item.playerId}`
                    : '/tournament';
                return (
                  <Link key={item.id} to={target} className="block p-3 hltv-row-hover">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          item.tag === 'Результат'
                            ? 'bg-[#4ba83b]/15 text-[#67bd57]'
                            : item.tag === 'MVP'
                              ? 'bg-[#d4af37]/15 text-[#d4af37]'
                              : item.tag === 'Анонс'
                                ? 'bg-[#4a88c7]/20 text-[#87b9f0]'
                                : 'bg-[#333c46] text-[#cfd6de]'
                        }`}
                      >
                        {item.tag}
                      </span>
                      <span className="text-[11px] text-[#7e8b99] tabular-nums">{item.date}</span>
                    </div>
                    <h2 className="text-[13.5px] font-bold text-[#e4e8ec] leading-snug">
                      {item.title}
                    </h2>
                    {item.summary && (
                      <p className="text-xs text-[#9aa5b1] mt-1 leading-relaxed">
                        {item.summary}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Right Sidebar (Matches + Results + Top 5) */}
      <div className="order-3">
        <RightSidebar data={data} />
      </div>
    </div>
  );
};
