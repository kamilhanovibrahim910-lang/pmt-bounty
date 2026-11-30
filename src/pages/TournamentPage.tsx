import React from 'react';
import { TournamentData } from '../types';
import {
  ContactsBannerRow,
  EventInfoBar,
  InlineBracketSection,
  PlayoffsFormatCard,
  PrizeDistributionSection,
  TeamsAttendingGrid,
} from '../components/ChampionsLeagueWidgets';

export const TournamentPage: React.FC<{ data: TournamentData }> = ({ data }) => {
  const mapCounts = new Map<string, { played: number; totalRounds: number }>();
  for (const m of data.matches) {
    if (m.status === 'upcoming') continue;
    for (const mp of m.maps) {
      const cur = mapCounts.get(mp.mapName) || { played: 0, totalRounds: 0 };
      cur.played += 1;
      cur.totalRounds += mp.team1Score + mp.team2Score;
      mapCounts.set(mp.mapName, cur);
    }
  }

  const mapsList = Array.from(mapCounts.entries()).sort((a, b) => b[1].played - a[1].played);

  return (
    <div className="space-y-4">
      <EventInfoBar data={data} />

      <PrizeDistributionSection data={data} />

      <InlineBracketSection data={data} />

      <TeamsAttendingGrid data={data} />

      <PlayoffsFormatCard data={data} />

      <ContactsBannerRow contacts={data.settings.contacts} />

      {mapsList.length > 0 && (
        <section className="hltv-box overflow-hidden">
          <div className="hltv-box-header">
            <span>Статистика карт турнира</span>
            <span className="text-[11px] text-[#9aa5b1] normal-case">
              Сыграно карт: {mapsList.reduce((s, [, v]) => s + v.played, 0)}
            </span>
          </div>
          <div className="p-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 tabular-nums">
            {mapsList.map(([name, info]) => (
              <div
                key={name}
                className="bg-[#1e2328] border border-[#363d45] rounded-[3px] p-2.5 text-center"
              >
                <div className="text-xs font-extrabold text-white">{name}</div>
                <div className="text-lg font-display font-bold text-[#5c9ce6] mt-0.5">
                  {info.played}x
                </div>
                <div className="text-[10px] text-[#7e8b99]">{info.totalRounds} раундов</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
