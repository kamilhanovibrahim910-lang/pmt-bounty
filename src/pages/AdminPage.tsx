import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  LogOut,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  Users,
  Calendar,
  BarChart2,
  Settings,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Radio,
  Download,
  ArrowLeftRight,
  Copy,
  Zap,
} from 'lucide-react';
import { api, IS_STATIC_MODE } from '../api/client';
import {
  BracketSlot,
  Match,
  MatchMap,
  MatchStage,
  MatchStatus,
  PlayerMapStat,
  PlayerRole,
  RoundLog,
  Side,
  Team,
  TournamentData,
  WinReason,
} from '../types';
import { computeRating21, formatStageRu } from '../utils/stats';
import { TeamCrest } from '../components/TeamCrest';

interface AdminPageProps {
  data: TournamentData;
  isAdmin: boolean;
  adminUsername: string | null;
  onRefresh: () => Promise<void>;
  onAuthChange: (auth: { authenticated: boolean; username: string | null }) => void;
}

type AdminTab = 'stats' | 'faceit' | 'gsi' | 'matches' | 'roster' | 'settings';

const CS2_MAPS = ['Mirage', 'Inferno', 'Ancient', 'Dust2', 'Nuke', 'Anubis', 'Train'];
const ROLES: PlayerRole[] = ['AWPer', 'Entry', 'IGL', 'Rifler', 'Lurker'];
const CRESTS: Team['crestShape'][] = ['flame', 'shield', 'crown', 'wolf', 'bolt', 'eagle', 'hex', 'star'];

export const AdminPage: React.FC<AdminPageProps> = ({
  data,
  isAdmin,
  adminUsername,
  onRefresh,
  onAuthChange,
}) => {
  // Auth state
  const [loginUser, setLoginUser] = useState('admin');
  const [loginPass, setLoginPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Console state
  const [activeTab, setActiveTab] = useState<AdminTab>('stats');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Match & Round Stats Editor state
  const [selectedMatchId, setSelectedMatchId] = useState<string>(data.matches[0]?.id || '');
  const [draftMatch, setDraftMatch] = useState<Match | null>(null);
  const [selectedMapIdx, setSelectedMapIdx] = useState<number>(0);
  const [newMapName, setNewMapName] = useState<string>('Mirage');
  const [selectedRoundIdx, setSelectedRoundIdx] = useState<number>(0);
  const [savingMatch, setSavingMatch] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [lostRoundsInput, setLostRoundsInput] = useState<Record<string, string>>({});
  const loadedMatchIdRef = useRef<string>('');
  const lastSettingsJsonRef = useRef<string>('');

  // Create Match form
  const [newMatchTeam1, setNewMatchTeam1] = useState(data.teams[0]?.id || 'TBD');
  const [newMatchTeam2, setNewMatchTeam2] = useState(data.teams[1]?.id || 'TBD');
  const [newMatchStage, setNewMatchStage] = useState<MatchStage>('Quarterfinal');
  const [newMatchSlot, setNewMatchSlot] = useState<BracketSlot | ''>('QF1');
  const [newMatchFormat, setNewMatchFormat] = useState<'BO1' | 'BO3' | 'BO5'>('BO3');
  const [newMatchStatus, setNewMatchStatus] = useState<MatchStatus>('upcoming');
  const [newMatchDate, setNewMatchDate] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [newMatchHeadline, setNewMatchHeadline] = useState('');

  // Team & Player forms
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamTag, setNewTeamTag] = useState('');
  const [newTeamClass, setNewTeamClass] = useState('');
  const [newTeamSeed, setNewTeamSeed] = useState<number>(data.teams.length + 1);

  const [newPlayerNick, setNewPlayerNick] = useState('');
  const [newPlayerFull, setNewPlayerFull] = useState('');
  const [newPlayerGrade, setNewPlayerGrade] = useState('10А');
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>('Rifler');
  const [newPlayerTeamId, setNewPlayerTeamId] = useState(data.teams[0]?.id || '');
  const [newPlayerNumber, setNewPlayerNumber] = useState('10');

  // News & Settings forms
  const [newsTitle, setNewsTitle] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsTag, setNewsTag] = useState<'Результат' | 'Анонс' | 'Регламент' | 'MVP'>('Результат');
  const [newsMatchId, setNewsMatchId] = useState('');

  const [settingsName, setSettingsName] = useState(data.settings.name);
  const [settingsMatchday, setSettingsMatchday] = useState(data.settings.currentMatchday);
  const [settingsDates, setSettingsDates] = useState(data.settings.dates);
  const [settingsPrize, setSettingsPrize] = useState(data.settings.prizePool);
  const [settingsLocation, setSettingsLocation] = useState(data.settings.location);
  const [settingsContacts, setSettingsContacts] = useState(data.settings.contacts || '+77711566873');

  const [curPass, setCurPass] = useState('');
  const [nextPass, setNextPass] = useState('');

  // Live GSI state
  const [gsiStatus, setGsiStatus] = useState<Awaited<ReturnType<typeof api.getGsiStatus>> | null>(null);
  const [gsiMatchId, setGsiMatchId] = useState<string>(data.matches[0]?.id || '');
  const [bindSelections, setBindSelections] = useState<Record<string, string>>({});

  // FACEIT API state
  const [faceitConfig, setFaceitConfig] = useState<Awaited<ReturnType<typeof api.getFaceitConfig>> | null>(null);
  const [faceitApiKeyInput, setFaceitApiKeyInput] = useState('');
  const [faceitCompType, setFaceitCompType] = useState<'hub' | 'championship'>('hub');
  const [faceitCompId, setFaceitCompId] = useState('');
  const [faceitAutoPoll, setFaceitAutoPoll] = useState(false);
  const [faceitSyncUrl, setFaceitSyncUrl] = useState('');
  const [faceitTargetMatchId, setFaceitTargetMatchId] = useState('');
  const [faceitAutoCreatePlayers, setFaceitAutoCreatePlayers] = useState(true);
  const [faceitBusy, setFaceitBusy] = useState(false);

  const teamMap = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const playerMap = useMemo(() => new Map(data.players.map((p) => [p.id, p])), [data.players]);

  useEffect(() => {
    if (!selectedMatchId && data.matches.length > 0) {
      setSelectedMatchId(data.matches[0].id);
    }
  }, [data.matches, selectedMatchId]);

  useEffect(() => {
    if (data.teams.length > 0) {
      if (!newPlayerTeamId || !data.teams.some((t) => t.id === newPlayerTeamId)) {
        setNewPlayerTeamId(data.teams[0].id);
      }
      if (!newMatchTeam1 || !data.teams.some((t) => t.id === newMatchTeam1)) {
        setNewMatchTeam1(data.teams[0].id);
      }
      if (!newMatchTeam2 || !data.teams.some((t) => t.id === newMatchTeam2)) {
        setNewMatchTeam2(data.teams[1]?.id || data.teams[0].id);
      }
    }
  }, [data.teams, newPlayerTeamId, newMatchTeam1, newMatchTeam2]);

  useEffect(() => {
    if (!selectedMatchId) {
      loadedMatchIdRef.current = '';
      setDraftMatch(null);
      setIsDirty(false);
      setLostRoundsInput({});
      return;
    }
    const found = data.matches.find((m) => m.id === selectedMatchId);
    if (!found) {
      loadedMatchIdRef.current = '';
      setDraftMatch(null);
      setIsDirty(false);
      setLostRoundsInput({});
      return;
    }
    const isNewMatchSelection = loadedMatchIdRef.current !== selectedMatchId;
    if (isNewMatchSelection || !draftMatch) {
      loadedMatchIdRef.current = selectedMatchId;
      setDraftMatch(JSON.parse(JSON.stringify(found)));
      setSelectedMapIdx(0);
      setSelectedRoundIdx(0);
      setIsDirty(false);
      setLostRoundsInput({});
      return;
    }
    if (!isDirty && JSON.stringify(found) !== JSON.stringify(draftMatch)) {
      setDraftMatch(JSON.parse(JSON.stringify(found)));
    }
  }, [selectedMatchId, data.matches, draftMatch, isDirty]);

  useEffect(() => {
    const serialized = JSON.stringify(data.settings);
    if (serialized === lastSettingsJsonRef.current) return;
    lastSettingsJsonRef.current = serialized;
    setSettingsName(data.settings.name);
    setSettingsMatchday(data.settings.currentMatchday);
    setSettingsDates(data.settings.dates);
    setSettingsPrize(data.settings.prizePool);
    setSettingsLocation(data.settings.location);
    setSettingsContacts(data.settings.contacts || '+77711566873');
  }, [data.settings]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'gsi' || IS_STATIC_MODE) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const st = await api.getGsiStatus();
        if (!cancelled) {
          setGsiStatus(st);
          if (st.activeMatchId) setGsiMatchId(st.activeMatchId);
        }
      } catch {
        // ignore transient poll errors
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAdmin, activeTab]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'faceit' || IS_STATIC_MODE) return;
    let cancelled = false;
    api
      .getFaceitConfig()
      .then((cfg) => {
        if (cancelled) return;
        setFaceitConfig(cfg);
        setFaceitCompType(cfg.competitionType);
        setFaceitCompId(cfg.competitionId);
        setFaceitAutoPoll(cfg.autoPollEnabled);
      })
      .catch(() => {
        // ignore transient error
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, activeTab]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await api.login(loginUser, loginPass);
      onAuthChange(res);
      setLoginPass('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    onAuthChange({ authenticated: false, username: null });
  };

  // --- Match & Round Editor Helpers ---
  const updateDraft = (next: Match) => {
    setDraftMatch(next);
    setIsDirty(true);
  };

  const buildDefaultPlayerStats = (t1Id: string, t2Id: string): PlayerMapStat[] => {
    const roster = data.players.filter((p) => p.teamId === t1Id || p.teamId === t2Id);
    return roster.map((p) => ({
      playerId: p.id,
      teamId: p.teamId,
      kills: 0,
      deaths: 0,
      assists: 0,
      adr: 70,
      kast: 70,
      hsPercent: 45,
      firstKills: 0,
      firstDeaths: 0,
      clutchesWon: 0,
      lostRounds: [],
      rating: 1.0,
    }));
  };

  const handleAddMapToDraft = () => {
    if (!draftMatch) return;
    const newMap: MatchMap = {
      id: `map-${Date.now()}`,
      mapName: newMapName,
      team1Score: 0,
      team2Score: 0,
      team1FirstHalfSide: 'CT',
      rounds: [],
      playerStats: buildDefaultPlayerStats(draftMatch.team1Id, draftMatch.team2Id),
    };
    const updated = { ...draftMatch, maps: [...draftMatch.maps, newMap] };
    updateDraft(updated);
    setSelectedMapIdx(updated.maps.length - 1);
    setSelectedRoundIdx(0);
    notify('ok', `Карта ${newMapName} добавлена — нажмите «Сохранить изменения»`);
  };

  const handleRemoveMap = (idx: number) => {
    if (!draftMatch) return;
    const maps = draftMatch.maps.filter((_, i) => i !== idx);
    updateDraft({ ...draftMatch, maps });
    setSelectedMapIdx(Math.max(0, idx - 1));
  };

  const handleAddRound = () => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    if (!map) return;

    const roundNumber = map.rounds.length + 1;
    const roster = data.players.filter(
      (p) => p.teamId === draftMatch.team1Id || p.teamId === draftMatch.team2Id
    );
    const prevLast = map.rounds[map.rounds.length - 1];
    const s1 = prevLast ? prevLast.team1ScoreAfter : 0;
    const s2 = prevLast ? prevLast.team2ScoreAfter : 0;

    const newRound: RoundLog = {
      roundNumber,
      winnerTeamId: draftMatch.team1Id,
      winnerSide: roundNumber <= 12 ? map.team1FirstHalfSide : map.team1FirstHalfSide === 'CT' ? 'T' : 'CT',
      reason: 'elimination',
      team1ScoreAfter: s1 + 1,
      team2ScoreAfter: s2,
      playerEvents: roster.map((p) => ({
        playerId: p.id,
        kills: 0,
        died: p.teamId === draftMatch.team2Id,
        assists: 0,
        firstKill: false,
        firstDeath: false,
      })),
    };

    const nextRounds = [...map.rounds, newRound];
    const nextMaps = draftMatch.maps.map((m, idx) =>
      idx === selectedMapIdx ? { ...m, rounds: nextRounds } : m
    );
    updateDraft({ ...draftMatch, maps: nextMaps });
    setSelectedRoundIdx(nextRounds.length - 1);
  };

  const updateRoundField = <K extends keyof RoundLog>(field: K, value: RoundLog[K]) => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    if (!map || !map.rounds[selectedRoundIdx]) return;

    const nextRounds = map.rounds.map((r, idx) =>
      idx === selectedRoundIdx ? { ...r, [field]: value } : r
    );
    const nextMaps = draftMatch.maps.map((m, idx) =>
      idx === selectedMapIdx ? { ...m, rounds: nextRounds } : m
    );
    updateDraft({ ...draftMatch, maps: nextMaps });
  };

  const updateRoundPlayerEvent = (
    playerId: string,
    patch: Partial<{
      kills: number;
      died: boolean;
      assists: number;
      firstKill: boolean;
      firstDeath: boolean;
      clutch: string;
    }>
  ) => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    const round = map?.rounds[selectedRoundIdx];
    if (!round) return;

    const exists = round.playerEvents.some((ev) => ev.playerId === playerId);
    const nextEvents = exists
      ? round.playerEvents.map((ev) => (ev.playerId === playerId ? { ...ev, ...patch } : ev))
      : [...round.playerEvents, { playerId, kills: 0, died: false, assists: 0, ...patch }];

    updateRoundField('playerEvents', nextEvents);
  };

  const handleDeleteLastRound = () => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    if (!map || map.rounds.length === 0) return;
    const nextRounds = map.rounds.slice(0, -1);
    const nextMaps = draftMatch.maps.map((m, idx) =>
      idx === selectedMapIdx ? { ...m, rounds: nextRounds } : m
    );
    updateDraft({ ...draftMatch, maps: nextMaps });
    setSelectedRoundIdx(Math.max(0, nextRounds.length - 1));
  };

  const syncPlayerStatsFromRounds = () => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    if (!map) return;

    let t1Score = 0;
    let t2Score = 0;
    const syncedRounds = map.rounds.map((r, idx) => {
      if (r.winnerTeamId === draftMatch.team1Id) t1Score++;
      else t2Score++;
      return {
        ...r,
        roundNumber: idx + 1,
        team1ScoreAfter: t1Score,
        team2ScoreAfter: t2Score,
      };
    });

    const totalRounds = Math.max(syncedRounds.length, 1);
    const existingById = new Map(map.playerStats.map((ps) => [ps.playerId, ps]));
    const roster = data.players.filter(
      (p) => p.teamId === draftMatch.team1Id || p.teamId === draftMatch.team2Id
    );

    const newStats: PlayerMapStat[] = roster.map((p) => {
      const prev = existingById.get(p.id);
      let kills = 0;
      let deaths = 0;
      let assists = 0;
      let firstKills = 0;
      let firstDeaths = 0;
      let clutchesWon = 0;
      let kastRounds = 0;
      const lostRounds: number[] = [];

      for (const r of syncedRounds) {
        const ev = r.playerEvents.find((e) => e.playerId === p.id);
        if (!ev) continue;
        kills += Number(ev.kills || 0);
        assists += Number(ev.assists || 0);
        if (ev.died) {
          deaths += 1;
          lostRounds.push(r.roundNumber);
        }
        if (ev.firstKill) firstKills += 1;
        if (ev.firstDeath) firstDeaths += 1;
        if (ev.clutch && ev.clutch.trim()) clutchesWon += 1;
        if (ev.kills > 0 || ev.assists > 0 || !ev.died) kastRounds += 1;
      }

      const kast = Math.round((kastRounds / totalRounds) * 100);
      const adr = prev?.adr && prev.adr > 0 ? prev.adr : Math.round((kills * 90 + assists * 25) / totalRounds + 18);
      const hsPercent = prev?.hsPercent ?? 45;
      const rating = computeRating21({
        kills,
        deaths,
        assists,
        rounds: totalRounds,
        adr,
        kast,
        firstKills,
      });

      return {
        playerId: p.id,
        teamId: p.teamId,
        kills,
        deaths,
        assists,
        adr,
        kast,
        hsPercent,
        firstKills,
        firstDeaths,
        clutchesWon,
        lostRounds,
        rating,
      };
    });

    const nextMaps = draftMatch.maps.map((m, idx) =>
      idx === selectedMapIdx
        ? {
            ...m,
            team1Score: t1Score,
            team2Score: t2Score,
            rounds: syncedRounds,
            playerStats: newStats,
          }
        : m
    );

    // Also update mapsWon automatically if finished
    let m1Won = 0;
    let m2Won = 0;
    nextMaps.forEach((m) => {
      if (m.team1Score > m.team2Score) m1Won++;
      else if (m.team2Score > m.team1Score) m2Won++;
    });

    updateDraft({
      ...draftMatch,
      team1MapsWon: m1Won,
      team2MapsWon: m2Won,
      maps: nextMaps,
    });
    setLostRoundsInput({});
    notify('ok', 'Статистика игроков, раунды выбывания, счёт и Rating 2.1 синхронизированы!');
  };

  const updateMapPlayerStat = (playerId: string, patch: Partial<PlayerMapStat>) => {
    if (!draftMatch) return;
    const map = draftMatch.maps[selectedMapIdx];
    if (!map) return;

    const totalRounds = Math.max(map.team1Score + map.team2Score, 1);
    const exists = map.playerStats.some((ps) => ps.playerId === playerId);
    const playerObj = playerMap.get(playerId);

    const list = exists
      ? map.playerStats
      : [
          ...map.playerStats,
          {
            playerId,
            teamId: playerObj?.teamId || draftMatch.team1Id,
            kills: 0,
            deaths: 0,
            assists: 0,
            adr: 70,
            kast: 70,
            hsPercent: 45,
            firstKills: 0,
            firstDeaths: 0,
            clutchesWon: 0,
            lostRounds: [],
            rating: 1.0,
          },
        ];

    const nextStats = list.map((ps) => {
      if (ps.playerId !== playerId) return ps;
      const merged = { ...ps, ...patch };
      if (patch.rating === undefined) {
        merged.rating = computeRating21({
          kills: merged.kills,
          deaths: merged.deaths,
          assists: merged.assists,
          rounds: totalRounds,
          adr: merged.adr,
          kast: merged.kast,
          firstKills: merged.firstKills,
        });
      }
      return merged;
    });

    const nextMaps = draftMatch.maps.map((m, idx) =>
      idx === selectedMapIdx ? { ...m, playerStats: nextStats } : m
    );
    updateDraft({ ...draftMatch, maps: nextMaps });
  };

  const handleSaveMatch = async () => {
    if (!draftMatch) return;
    setSavingMatch(true);
    try {
      await api.updateMatch(draftMatch.id, draftMatch);
      setIsDirty(false);
      setLostRoundsInput({});
      await onRefresh();
      notify('ok', 'Матч и по-раундовая статистика сохранены на сервере!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSavingMatch(false);
    }
  };

  // --- Match Creation ---
  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createMatch({
        team1Id: newMatchTeam1 || 'TBD',
        team2Id: newMatchTeam2 || 'TBD',
        stage: newMatchStage,
        bracketSlot: newMatchSlot || undefined,
        format: newMatchFormat,
        status: newMatchStatus,
        scheduledAt: new Date(newMatchDate).toISOString(),
        team1MapsWon: 0,
        team2MapsWon: 0,
        maps: [],
        headline: newMatchHeadline,
      });
      await onRefresh();
      setSelectedMatchId(created.id);
      setNewMatchHeadline('');
      setActiveTab('stats');
      notify('ok', 'Матч создан! Теперь можно добавить карты и раунды.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка создания матча');
    }
  };

  const handleGenerateQuarterFinals = async () => {
    try {
      const slots: BracketSlot[] = ['QF1', 'QF2', 'QF3', 'QF4'];
      for (let i = 0; i < 4; i++) {
        const slot = slots[i];
        if (data.matches.some((m) => m.bracketSlot === slot)) continue;
        const t1 = data.teams[i * 2]?.id || 'TBD';
        const t2 = data.teams[i * 2 + 1]?.id || 'TBD';
        await api.createMatch({
          team1Id: t1,
          team2Id: t2,
          stage: 'Quarterfinal',
          bracketSlot: slot,
          format: 'BO3',
          status: 'upcoming',
          scheduledAt: new Date(newMatchDate).toISOString(),
          team1MapsWon: 0,
          team2MapsWon: 0,
          maps: [],
          headline: `Quarter-final #${i + 1}`,
        });
      }
      await onRefresh();
      notify('ok', 'Сгенерированы матчи 1/4 финала (пустые слоты отмечены TBD)');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка генерации сетки');
    }
  };

  const handleDeleteMatch = async (id: string) => {
    try {
      await api.deleteMatch(id);
      await onRefresh();
      notify('ok', 'Матч удалён');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка удаления');
    }
  };

  // --- Team & Player CRUD ---
  const handleSaveTeamEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeam) return;
    try {
      await api.updateTeam(editingTeam.id, editingTeam);
      setEditingTeam(null);
      await onRefresh();
      notify('ok', `Команда ${editingTeam.name} обновлена`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка обновления команды');
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createTeam({
        name: newTeamName,
        tag: newTeamTag,
        classLabel: newTeamClass || 'Школьная команда',
        seed: Number(newTeamSeed || data.teams.length + 1),
        color: '#4a88c7',
        secondaryColor: '#e4e8ec',
        crestShape: 'shield',
        points: 500,
        rankDelta: 0,
      });
      setNewTeamName('');
      setNewTeamTag('');
      setNewTeamClass('');
      setNewTeamSeed(data.teams.length + 2);
      await onRefresh();
      notify('ok', 'Команда зарегистрирована и сразу добавлена в сетку 1/4 финала');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка добавления команды');
    }
  };

  const handleDeleteTeam = async (id: string) => {
    try {
      await api.deleteTeam(id);
      await onRefresh();
      notify('ok', 'Команда и её игроки удалены');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка удаления команды');
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPlayer({
        nickname: newPlayerNick,
        fullName: newPlayerFull || newPlayerNick,
        grade: newPlayerGrade,
        role: newPlayerRole,
        teamId: newPlayerTeamId,
        age: 16,
        jerseyNumber: Number(newPlayerNumber || 10),
      });
      setNewPlayerNick('');
      setNewPlayerFull('');
      await onRefresh();
      notify('ok', 'Игрок зарегистрирован в составе');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка регистрации игрока');
    }
  };

  const handleDeletePlayer = async (id: string) => {
    try {
      await api.deletePlayer(id);
      await onRefresh();
      notify('ok', 'Игрок удалён');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Ошибка удаления игрока');
    }
  };

  // --- Login View ---
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto mt-6">
        <section className="hltv-box overflow-hidden">
          <div className="hltv-box-header">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#5c9ce6]" aria-hidden="true" />
              Вход в админ-аккаунт турнира
            </span>
          </div>
          <form onSubmit={handleLogin} className="p-5 space-y-4">
            <p className="text-xs text-[#9aa5b1] leading-relaxed">
              Администратор может регистрировать команды и игроков, создавать матчи Лиги Чемпионов и вносить статистику по каждому раунду.
            </p>

            {authError && (
              <div
                role="alert"
                className="p-2.5 rounded bg-[#d94f4f]/15 border border-[#d94f4f]/60 text-xs text-[#f28b8b] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <div>
              <label htmlFor="admin-username" className="block text-xs font-bold text-[#cfd6de] mb-1">
                Логин администратора
              </label>
              <input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                className="w-full px-3 py-2 rounded-[3px] bg-[#1b1f23] border border-[#3c4550] text-base sm:text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-bold text-[#cfd6de] mb-1">
                Пароль
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Введите пароль администратора"
                className="w-full px-3 py-2 rounded-[3px] bg-[#1b1f23] border border-[#3c4550] text-base sm:text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="btn-press w-full py-2 px-4 rounded-[3px] bg-[#4a88c7] hover:bg-[#5c9ce6] text-white text-sm font-bold disabled:opacity-60"
            >
              {authLoading ? 'Проверка...' : 'Войти в панель судьи'}
            </button>

            <div className="p-2.5 rounded bg-[#1e2328] border border-[#363d45] text-[11px] text-[#9aa5b1]">
              Стандартные данные для локалхоста: логин <strong className="text-white">admin</strong>, пароль{' '}
              <strong className="text-white">school2026</strong> (можно сменить после входа).
            </div>
          </form>
        </section>
      </div>
    );
  }

  const activeMap = draftMatch?.maps[selectedMapIdx];
  const activeRound = activeMap?.rounds[selectedRoundIdx];

  return (
    <div className="space-y-4">
      {/* Admin Top Bar */}
      <div className="hltv-box p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#67bd57]" aria-hidden="true" />
            Админ-панель судьи ({adminUsername})
          </h1>
          <p className="text-xs text-[#9aa5b1] mt-0.5">
            Регистрация 8 команд, составов, матчей и учёт статистики по каждому раунду.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'stats'
                ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                : 'bg-[#1e2328] border-[#363d45] text-[#cfd6de] hover:text-white'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" aria-hidden="true" />
            Раунды и статы
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('faceit')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'faceit'
                ? 'bg-[#e08a2e] border-[#f5b963] text-[#14181c]'
                : 'bg-[#1e2328] border-[#363d45] text-[#f0a24b] hover:border-[#e08a2e]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            FACEIT API
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gsi')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'gsi'
                ? 'bg-[#e04646] border-[#f28b8b] text-white'
                : 'bg-[#1e2328] border-[#363d45] text-[#f28b8b] hover:border-[#e04646]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            Live GSI (CS2)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matches')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'matches'
                ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                : 'bg-[#1e2328] border-[#363d45] text-[#cfd6de] hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Матчи
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'roster'
                ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                : 'bg-[#1e2328] border-[#363d45] text-[#cfd6de] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            Команды и игроки
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border flex items-center gap-1.5 ${
              activeTab === 'settings'
                ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                : 'bg-[#1e2328] border-[#363d45] text-[#cfd6de] hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            Турнир и сброс
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="btn-press px-3 py-1.5 rounded-[3px] text-xs font-bold border border-[#d94f4f]/50 bg-[#d94f4f]/15 text-[#f28b8b] hover:bg-[#d94f4f]/25 flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Выйти
          </button>
        </div>
      </div>

      {/* Polite Status Banner */}
      <div role="status" aria-live="polite">
        {statusMsg && (
          <div
            className={`p-3 rounded-[3px] border text-xs flex items-center justify-between gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-[#4ba83b]/15 border-[#4ba83b]/60 text-[#86e375]'
                : 'bg-[#d94f4f]/15 border-[#d94f4f]/60 text-[#f28b8b]'
            }`}
          >
            <span className="flex items-center gap-2 font-semibold">
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              {statusMsg.text}
            </span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Скрыть
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: ROUND-BY-ROUND & PLAYER STATS EDITOR */}
      {activeTab === 'stats' && (
        <div className="space-y-4">
          <section className="hltv-box p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="select-match-stats" className="block text-xs font-bold text-[#cfd6de] mb-1">
                  Выберите матч для ввода статистики
                </label>
                <select
                  id="select-match-stats"
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-[3px] bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                >
                  {data.matches.map((m) => {
                    const t1 = teamMap.get(m.team1Id);
                    const t2 = teamMap.get(m.team2Id);
                    return (
                      <option key={m.id} value={m.id}>
                        [{formatStageRu(m.stage)}] {t1?.name || m.team1Id} vs {t2?.name || m.team2Id} ({m.status})
                      </option>
                    );
                  })}
                </select>
              </div>

              {draftMatch && (
                <div className="flex flex-wrap items-center gap-2">
                  {isDirty && (
                    <span className="px-2.5 py-1 rounded-[3px] bg-[#e08a2e]/20 border border-[#e08a2e]/60 text-[#f5b963] text-[11px] font-bold">
                      Есть несохранённые изменения
                    </span>
                  )}
                  <Link
                    to={`/matches/${draftMatch.id}`}
                    className="px-3 py-2 rounded-[3px] bg-[#1e2328] border border-[#363d45] text-xs font-bold text-[#5c9ce6] hover:border-[#5c9ce6] inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Открыть страницу матча
                  </Link>
                  <button
                    type="button"
                    onClick={handleSaveMatch}
                    disabled={savingMatch}
                    className="btn-press px-4 py-2 rounded-[3px] bg-[#4ba83b] hover:bg-[#59ba48] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {savingMatch ? 'Сохранение...' : 'Сохранить изменения'}
                  </button>
                </div>
              )}
            </div>

            {draftMatch && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-[#313840]">
                <div>
                  <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                    Статус матча
                  </label>
                  <select
                    value={draftMatch.status}
                    onChange={(e) =>
                      updateDraft({ ...draftMatch, status: e.target.value as MatchStatus })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#1b1f23] border border-[#363d45] text-base sm:text-xs text-white"
                  >
                    <option value="upcoming">Предстоящий</option>
                    <option value="live">LIVE (Идёт сейчас)</option>
                    <option value="finished">Завершён</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                    Карт выиграно ({teamMap.get(draftMatch.team1Id)?.tag})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={draftMatch.team1MapsWon}
                    onChange={(e) =>
                      updateDraft({ ...draftMatch, team1MapsWon: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#1b1f23] border border-[#363d45] text-base sm:text-xs text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                    Карт выиграно ({teamMap.get(draftMatch.team2Id)?.tag})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={draftMatch.team2MapsWon}
                    onChange={(e) =>
                      updateDraft({ ...draftMatch, team2MapsWon: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#1b1f23] border border-[#363d45] text-base sm:text-xs text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                    Заголовок / заметка матча
                  </label>
                  <input
                    type="text"
                    value={draftMatch.headline || ''}
                    onChange={(e) => updateDraft({ ...draftMatch, headline: e.target.value })}
                    placeholder="Напр.: Победа в овертайме"
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#1b1f23] border border-[#363d45] text-base sm:text-xs text-white"
                  />
                </div>
              </div>
            )}
          </section>

          {draftMatch && (
            <section className="hltv-box overflow-hidden">
              <div className="hltv-box-header flex-wrap gap-2">
                <span>Карты матча ({draftMatch.maps.length})</span>
                <div className="flex items-center gap-2 normal-case">
                  <select
                    value={newMapName}
                    onChange={(e) => setNewMapName(e.target.value)}
                    aria-label="Выбрать карту для добавления"
                    className="px-2 py-1 rounded bg-[#1b1f23] border border-[#3c4550] text-xs text-white"
                  >
                    {CS2_MAPS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddMapToDraft}
                    className="btn-press px-2.5 py-1 rounded bg-[#4a88c7] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Добавить карту
                  </button>
                </div>
              </div>

              {draftMatch.maps.length === 0 ? (
                <div className="p-5 text-center text-xs text-[#9aa5b1]">
                  Добавьте карту выше (например, Mirage), чтобы ввести раунды и статистику игроков.
                </div>
              ) : (
                <div className="p-4 space-y-4">
                  {/* Map Tabs */}
                  <div className="flex flex-wrap items-center gap-2">
                    {draftMatch.maps.map((mp, idx) => (
                      <div key={mp.id} className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMapIdx(idx);
                            setSelectedRoundIdx(0);
                          }}
                          className={`px-3 py-1.5 rounded-l-[3px] text-xs font-bold border ${
                            idx === selectedMapIdx
                              ? 'bg-[#4a88c7] border-[#5c9ce6] text-white'
                              : 'bg-[#1e2328] border-[#363d45] text-[#cfd6de]'
                          }`}
                        >
                          {mp.mapName} ({mp.team1Score}:{mp.team2Score})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveMap(idx)}
                          aria-label={`Удалить карту ${mp.mapName}`}
                          className="px-2 py-1.5 rounded-r-[3px] bg-[#2a2124] border border-l-0 border-[#363d45] text-[#f08b8b] hover:bg-[#d94f4f] hover:text-white text-xs"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  {activeMap && (
                    <>
                      {/* Map Score Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded bg-[#1b1f23] border border-[#363d45]">
                        <div>
                          <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                            Счёт {teamMap.get(draftMatch.team1Id)?.name}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={activeMap.team1Score}
                            onChange={(e) => {
                              const nextMaps = draftMatch.maps.map((m, i) =>
                                i === selectedMapIdx
                                  ? { ...m, team1Score: Number(e.target.value) }
                                  : m
                              );
                              updateDraft({ ...draftMatch, maps: nextMaps });
                            }}
                            className="w-full px-2.5 py-1.5 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                            Счёт {teamMap.get(draftMatch.team2Id)?.name}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={activeMap.team2Score}
                            onChange={(e) => {
                              const nextMaps = draftMatch.maps.map((m, i) =>
                                i === selectedMapIdx
                                  ? { ...m, team2Score: Number(e.target.value) }
                                  : m
                              );
                              updateDraft({ ...draftMatch, maps: nextMaps });
                            }}
                            className="w-full px-2.5 py-1.5 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                            1-я половина ({teamMap.get(draftMatch.team1Id)?.tag})
                          </label>
                          <select
                            value={activeMap.team1FirstHalfSide}
                            onChange={(e) => {
                              const nextMaps = draftMatch.maps.map((m, i) =>
                                i === selectedMapIdx
                                  ? { ...m, team1FirstHalfSide: e.target.value as Side }
                                  : m
                              );
                              updateDraft({ ...draftMatch, maps: nextMaps });
                            }}
                            className="w-full px-2.5 py-1.5 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                          >
                            <option value="CT">CT (Спецназ)</option>
                            <option value="T">T (Террористы)</option>
                          </select>
                        </div>
                      </div>

                      {/* ROUND-BY-ROUND EDITOR */}
                      <div className="bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="text-xs font-extrabold uppercase tracking-wide text-white">
                              По-раундовый редактор ({activeMap.rounds.length} раундов)
                            </h2>
                            <p className="text-[11px] text-[#9aa5b1]">
                              Отметьте, кто сколько убил и кто выбыл (проиграл) в каждом раунде, затем нажмите «Пересчитать из раундов».
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handleAddRound}
                              className="btn-press px-2.5 py-1.5 rounded bg-[#4a88c7] text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              Добавить раунд #{activeMap.rounds.length + 1}
                            </button>
                            {activeMap.rounds.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={handleDeleteLastRound}
                                  className="px-2.5 py-1.5 rounded bg-[#2a2124] border border-[#d94f4f]/50 text-[#f08b8b] text-xs font-bold"
                                >
                                  Удалить последний
                                </button>
                                <button
                                  type="button"
                                  onClick={syncPlayerStatsFromRounds}
                                  className="btn-press px-2.5 py-1.5 rounded bg-[#e08a2e] text-[#14181c] text-xs font-extrabold inline-flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                  Пересчитать из раундов
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {activeMap.rounds.length > 0 && (
                          <>
                            <div className="flex flex-wrap gap-1">
                              {activeMap.rounds.map((r, rIdx) => {
                                const t1Win = r.winnerTeamId === draftMatch.team1Id;
                                return (
                                  <button
                                    key={r.roundNumber}
                                    type="button"
                                    onClick={() => setSelectedRoundIdx(rIdx)}
                                    className={`px-2 py-1 rounded text-[11px] font-bold tabular-nums border ${
                                      rIdx === selectedRoundIdx
                                        ? 'bg-[#4a88c7] border-white text-white'
                                        : t1Win
                                          ? 'bg-[#25313e] border-[#3c4550] text-[#87b9f0]'
                                          : 'bg-[#352a20] border-[#4d3d2f] text-[#f0a24b]'
                                    }`}
                                  >
                                    R{r.roundNumber}
                                  </button>
                                );
                              })}
                            </div>

                            {activeRound && (
                              <div className="p-3 rounded bg-[#22272c] border border-[#363d45] space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                                      Победитель раунда #{activeRound.roundNumber}
                                    </label>
                                    <select
                                      value={activeRound.winnerTeamId}
                                      onChange={(e) => updateRoundField('winnerTeamId', e.target.value)}
                                      className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                                    >
                                      <option value={draftMatch.team1Id}>
                                        {teamMap.get(draftMatch.team1Id)?.name}
                                      </option>
                                      <option value={draftMatch.team2Id}>
                                        {teamMap.get(draftMatch.team2Id)?.name}
                                      </option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                                      Сторона победителя
                                    </label>
                                    <select
                                      value={activeRound.winnerSide}
                                      onChange={(e) =>
                                        updateRoundField('winnerSide', e.target.value as Side)
                                      }
                                      className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                                    >
                                      <option value="CT">CT</option>
                                      <option value="T">T</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-[#9aa5b1] mb-1">
                                      Условие победы
                                    </label>
                                    <select
                                      value={activeRound.reason}
                                      onChange={(e) =>
                                        updateRoundField('reason', e.target.value as WinReason)
                                      }
                                      className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                                    >
                                      <option value="elimination">Устранение врагов</option>
                                      <option value="bomb_exploded">Взрыв бомбы C4</option>
                                      <option value="bomb_defused">Разминирование C4</option>
                                      <option value="time">Истекло время</option>
                                    </select>
                                  </div>
                                </div>

                                {/* Per-player controls in this round */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {[draftMatch.team1Id, draftMatch.team2Id].map((tid) => {
                                    const teamObj = teamMap.get(tid);
                                    const roster = data.players.filter((p) => p.teamId === tid);
                                    return (
                                      <div
                                        key={tid}
                                        className="bg-[#1b1f23] border border-[#313840] rounded p-2.5 space-y-1.5"
                                      >
                                        <div className="text-xs font-bold text-white flex items-center gap-1.5 mb-1">
                                          <TeamCrest team={teamObj} size={15} />
                                          {teamObj?.name || 'TBD'}
                                        </div>
                                        {roster.length === 0 ? (
                                          <div className="p-2 rounded bg-[#24292e] text-[11px] text-[#9aa5b1] flex items-center justify-between gap-2">
                                            <span>В команде нет игроков.</span>
                                            <button
                                              type="button"
                                              onClick={() => setActiveTab('roster')}
                                              className="text-[#5c9ce6] font-bold hover:underline shrink-0"
                                            >
                                              Добавить игроков →
                                            </button>
                                          </div>
                                        ) : (
                                          roster.map((pl) => {
                                          const ev = activeRound.playerEvents.find(
                                            (x) => x.playerId === pl.id
                                          ) || {
                                            playerId: pl.id,
                                            kills: 0,
                                            died: false,
                                            assists: 0,
                                          };
                                          return (
                                            <div
                                              key={pl.id}
                                              className="flex flex-wrap items-center justify-between gap-2 py-1 px-2 rounded bg-[#24292e] text-xs tabular-nums"
                                            >
                                              <span className="font-bold text-[#e4e8ec] w-24 truncate">
                                                {pl.nickname}
                                              </span>
                                              <div className="flex items-center gap-2">
                                                <label className="flex items-center gap-1 text-[11px] text-[#9aa5b1]">
                                                  K:
                                                  <input
                                                    type="number"
                                                    min={0}
                                                    max={5}
                                                    value={ev.kills}
                                                    onChange={(e) =>
                                                      updateRoundPlayerEvent(pl.id, {
                                                        kills: Number(e.target.value),
                                                      })
                                                    }
                                                    className="w-11 px-1 py-0.5 rounded bg-[#181c20] border border-[#3c4550] text-center text-white"
                                                  />
                                                </label>
                                                <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    checked={ev.died}
                                                    onChange={(e) =>
                                                      updateRoundPlayerEvent(pl.id, {
                                                        died: e.target.checked,
                                                      })
                                                    }
                                                  />
                                                  <span className={ev.died ? 'text-[#f08b8b] font-bold' : 'text-[#9aa5b1]'}>
                                                    Умер
                                                  </span>
                                                </label>
                                                <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    checked={Boolean(ev.firstKill)}
                                                    onChange={(e) =>
                                                      updateRoundPlayerEvent(pl.id, {
                                                        firstKill: e.target.checked,
                                                      })
                                                    }
                                                  />
                                                  <span className="text-[#67bd57]">FK</span>
                                                </label>
                                                <input
                                                  type="text"
                                                  placeholder="Клатч"
                                                  value={ev.clutch || ''}
                                                  onChange={(e) =>
                                                    updateRoundPlayerEvent(pl.id, {
                                                      clutch: e.target.value,
                                                    })
                                                  }
                                                  className="w-14 px-1.5 py-0.5 rounded bg-[#181c20] border border-[#3c4550] text-[11px] text-white"
                                                />
                                              </div>
                                            </div>
                                          );
                                        })
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* DIRECT PLAYER MAP STATS TABLE */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-extrabold uppercase tracking-wide text-white">
                            Итоговая статистика игроков на карте {activeMap.mapName}
                          </h3>
                          <span className="text-[11px] text-[#9aa5b1]">
                            Раунды выбывания можно вписать через запятую (напр.: 2, 5, 11)
                          </span>
                        </div>
                        <div className="overflow-x-auto border border-[#363d45] rounded-[3px]">
                          <table className="w-full text-left border-collapse text-xs tabular-nums">
                            <thead>
                              <tr className="bg-[#1e2328] text-[#9aa5b1] text-[10px] uppercase border-b border-[#363d45]">
                                <th className="py-2 px-2.5">Игрок</th>
                                <th className="py-2 px-1.5 text-center">K</th>
                                <th className="py-2 px-1.5 text-center">D</th>
                                <th className="py-2 px-1.5 text-center">A</th>
                                <th className="py-2 px-1.5 text-center">ADR</th>
                                <th className="py-2 px-1.5 text-center">KAST%</th>
                                <th className="py-2 px-1.5 text-center">HS%</th>
                                <th className="py-2 px-2">Раунды выбывания</th>
                                <th className="py-2 px-2 text-right">Rating 2.1</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#313840]">
                              {(() => {
                                const matchPlayers = data.players.filter(
                                  (p) =>
                                    p.teamId === draftMatch.team1Id ||
                                    p.teamId === draftMatch.team2Id
                                );
                                if (matchPlayers.length === 0) {
                                  return (
                                    <tr className="bg-[#23282e]">
                                      <td colSpan={9} className="py-4 px-3 text-center text-xs text-[#9aa5b1]">
                                        У команд этого матча ещё нет зарегистрированных игроков.{' '}
                                        <button
                                          type="button"
                                          onClick={() => setActiveTab('roster')}
                                          className="text-[#5c9ce6] font-bold hover:underline"
                                        >
                                          Перейти во вкладку «Команды и игроки»
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                }
                                return matchPlayers.map((pl) => {
                                  const st = activeMap.playerStats.find(
                                    (s) => s.playerId === pl.id
                                  ) || {
                                    playerId: pl.id,
                                    teamId: pl.teamId,
                                    kills: 0,
                                    deaths: 0,
                                    assists: 0,
                                    adr: 70,
                                    kast: 70,
                                    hsPercent: 45,
                                    firstKills: 0,
                                    firstDeaths: 0,
                                    clutchesWon: 0,
                                    lostRounds: [],
                                    rating: 1.0,
                                  };
                                  const tm = teamMap.get(pl.teamId);
                                  const lrKey = `${activeMap.id}:${pl.id}`;
                                  return (
                                    <tr key={pl.id} className="bg-[#23282e]">
                                      <td className="py-1.5 px-2.5 whitespace-nowrap">
                                        <span className="font-bold text-white">{pl.nickname}</span>
                                        <span className="ml-1.5 text-[10px] text-[#9aa5b1]">
                                          ({tm?.tag})
                                        </span>
                                      </td>
                                      {(['kills', 'deaths', 'assists', 'adr', 'kast', 'hsPercent'] as const).map(
                                        (field) => (
                                          <td key={field} className="py-1.5 px-1 text-center">
                                            <input
                                              type="number"
                                              min={0}
                                              value={st[field]}
                                              onChange={(e) =>
                                                updateMapPlayerStat(pl.id, {
                                                  [field]: Number(e.target.value),
                                                })
                                              }
                                              className="w-12 px-1 py-1 rounded bg-[#181c20] border border-[#3c4550] text-center text-white"
                                            />
                                          </td>
                                        )
                                      )}
                                      <td className="py-1.5 px-2">
                                        <input
                                          type="text"
                                          value={lostRoundsInput[lrKey] ?? st.lostRounds.join(', ')}
                                          onChange={(e) => {
                                            const raw = e.target.value;
                                            setLostRoundsInput((prev) => ({
                                              ...prev,
                                              [lrKey]: raw,
                                            }));
                                            const parsed = raw
                                              .split(/[,\s]+/)
                                              .map((s) => Number(s.trim()))
                                              .filter((n) => Number.isInteger(n) && n > 0);
                                            updateMapPlayerStat(pl.id, { lostRounds: parsed });
                                          }}
                                          placeholder="2, 5, 9"
                                          className="w-36 px-2 py-1 rounded bg-[#181c20] border border-[#3c4550] text-white"
                                        />
                                      </td>
                                      <td className="py-1.5 px-2 text-right">
                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0.1"
                                          max="3"
                                          value={st.rating}
                                          onChange={(e) =>
                                            updateMapPlayerStat(pl.id, {
                                              rating: Number(e.target.value),
                                            })
                                          }
                                          className="w-16 px-1.5 py-1 rounded bg-[#181c20] border border-[#3c4550] text-right font-bold text-[#67bd57]"
                                        />
                                      </td>
                                    </tr>
                                  );
                                });
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: MATCHES SCHEDULE & CREATION */}
      {activeTab === 'matches' && (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-4 items-start">
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Создать новый матч</span>
            </div>
            <form onSubmit={handleCreateMatch} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Команда 1</label>
                <select
                  value={newMatchTeam1}
                  onChange={(e) => setNewMatchTeam1(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                >
                  <option value="TBD">TBD (Не объявлена)</option>
                  {data.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.classLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Команда 2</label>
                <select
                  value={newMatchTeam2}
                  onChange={(e) => setNewMatchTeam2(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                >
                  <option value="TBD">TBD (Не объявлена)</option>
                  {data.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.classLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Стадия</label>
                  <select
                    value={newMatchStage}
                    onChange={(e) => setNewMatchStage(e.target.value as MatchStage)}
                    className="w-full px-2 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="Quarterfinal">Quarter-finals (1/4)</option>
                    <option value="Semifinal">Semi-finals (1/2)</option>
                    <option value="ThirdPlace">3rd Place</option>
                    <option value="GrandFinal">Grand final</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Слот сетки</label>
                  <select
                    value={newMatchSlot}
                    onChange={(e) => setNewMatchSlot(e.target.value as BracketSlot | '')}
                    className="w-full px-2 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="QF1">QF1 (1/4 #1)</option>
                    <option value="QF2">QF2 (1/4 #2)</option>
                    <option value="QF3">QF3 (1/4 #3)</option>
                    <option value="QF4">QF4 (1/4 #4)</option>
                    <option value="SF1">SF1 (1/2 #1)</option>
                    <option value="SF2">SF2 (1/2 #2)</option>
                    <option value="GF">GF (Финал)</option>
                    <option value="">Без слота</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Формат</label>
                  <select
                    value={newMatchFormat}
                    onChange={(e) => setNewMatchFormat(e.target.value as 'BO1' | 'BO3' | 'BO5')}
                    className="w-full px-2 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="BO1">BO1</option>
                    <option value="BO3">BO3</option>
                    <option value="BO5">BO5</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Статус</label>
                  <select
                    value={newMatchStatus}
                    onChange={(e) => setNewMatchStatus(e.target.value as MatchStatus)}
                    className="w-full px-2 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="upcoming">Предстоящий</option>
                    <option value="live">LIVE</option>
                    <option value="finished">Завершён</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Дата и время</label>
                  <input
                    type="datetime-local"
                    value={newMatchDate}
                    onChange={(e) => setNewMatchDate(e.target.value)}
                    className="w-full px-2 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Анонс / заголовок</label>
                <input
                  type="text"
                  value={newMatchHeadline}
                  onChange={(e) => setNewMatchHeadline(e.target.value)}
                  placeholder="Напр.: Матч открытия Группы A"
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="btn-press w-full py-2 px-3 rounded bg-[#4a88c7] hover:bg-[#5c9ce6] text-white font-bold"
              >
                Создать матч
              </button>
              <button
                type="button"
                onClick={handleGenerateQuarterFinals}
                className="btn-press w-full py-2 px-3 rounded bg-[#1e2328] border border-[#3c4550] hover:border-[#5c9ce6] text-[#87b9f0] font-bold"
              >
                Сгенерировать 4 матча 1/4 финала
              </button>
            </form>
          </section>

          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Список всех матчей ({data.matches.length})</span>
            </div>
            <div className="divide-y divide-[#313840]">
              {data.matches.map((m) => {
                const t1 = teamMap.get(m.team1Id);
                const t2 = teamMap.get(m.team2Id);
                return (
                  <div
                    key={m.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {t1?.name || m.team1Id} vs {t2?.name || m.team2Id}
                      </div>
                      <div className="text-[11px] text-[#9aa5b1]">
                        {formatStageRu(m.stage)} · {m.format} · Статус: {m.status} · Карт: {m.maps.length}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMatchId(m.id);
                          setActiveTab('stats');
                        }}
                        className="px-2.5 py-1 rounded bg-[#4a88c7] text-white font-bold"
                      >
                        Статистика / раунды
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatch(m.id)}
                        aria-label="Удалить матч"
                        className="p-1.5 rounded bg-[#2a2124] border border-[#d94f4f]/50 text-[#f08b8b] hover:bg-[#d94f4f] hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: 8 TEAMS & PLAYERS REGISTRATION */}
      {activeTab === 'roster' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Teams column */}
          <div className="space-y-4">
            <section className="hltv-box overflow-hidden">
              <div className="hltv-box-header">
                <span>Команды турнира ({data.teams.length}/8)</span>
              </div>
              <div className="divide-y divide-[#313840]">
                {data.teams.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamCrest team={t} size={26} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {t.name} <span className="text-[#9aa5b1]">[{t.tag}]</span>
                        </div>
                        <div className="text-[11px] text-[#9aa5b1]">
                          {t.classLabel} · {t.points} pts
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingTeam(t)}
                        className="px-2.5 py-1 rounded bg-[#1e2328] border border-[#363d45] text-[#5c9ce6] font-bold hover:border-[#5c9ce6]"
                      >
                        Изменить
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(t.id)}
                        aria-label={`Удалить ${t.name}`}
                        className="p-1.5 rounded bg-[#2a2124] border border-[#d94f4f]/50 text-[#f08b8b]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {editingTeam && (
              <section className="hltv-box overflow-hidden border-[#5c9ce6]">
                <div className="hltv-box-header">
                  <span>Редактирование команды: {editingTeam.name}</span>
                </div>
                <form onSubmit={handleSaveTeamEdit} className="p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Название</label>
                      <input
                        type="text"
                        required
                        value={editingTeam.name}
                        onChange={(e) =>
                          setEditingTeam({ ...editingTeam, name: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Тег (3-4 буквы)</label>
                      <input
                        type="text"
                        required
                        value={editingTeam.tag}
                        onChange={(e) =>
                          setEditingTeam({ ...editingTeam, tag: e.target.value.toUpperCase() })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Класс / Подпись</label>
                      <input
                        type="text"
                        value={editingTeam.classLabel}
                        onChange={(e) =>
                          setEditingTeam({ ...editingTeam, classLabel: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Очки рейтинга</label>
                      <input
                        type="number"
                        value={editingTeam.points}
                        onChange={(e) =>
                          setEditingTeam({ ...editingTeam, points: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Цвет герба</label>
                      <input
                        type="color"
                        value={editingTeam.color}
                        onChange={(e) =>
                          setEditingTeam({ ...editingTeam, color: e.target.value })
                        }
                        className="w-full h-8 rounded bg-[#1b1f23] border border-[#3c4550]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#cfd6de] mb-1">Форма эмблемы</label>
                      <select
                        value={editingTeam.crestShape}
                        onChange={(e) =>
                          setEditingTeam({
                            ...editingTeam,
                            crestShape: e.target.value as Team['crestShape'],
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                      >
                        {CRESTS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded bg-[#4ba83b] text-white font-bold"
                    >
                      Сохранить команду
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTeam(null)}
                      className="px-3 py-1.5 rounded bg-[#1e2328] border border-[#363d45] text-[#9aa5b1]"
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="hltv-box overflow-hidden">
              <div className="hltv-box-header">
                <span>Добавить команду</span>
              </div>
              <form onSubmit={handleCreateTeam} className="p-4 grid grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Название (напр.: Eagles 10A)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={newTeamTag}
                  onChange={(e) => setNewTeamTag(e.target.value)}
                  placeholder="Тег (напр.: EGL)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <input
                  type="text"
                  value={newTeamClass}
                  onChange={(e) => setNewTeamClass(e.target.value)}
                  placeholder="Класс (напр.: 10А Профи)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={newTeamSeed}
                  onChange={(e) => setNewTeamSeed(Number(e.target.value))}
                  placeholder="Посев в 1/4 (1-8)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <button
                  type="submit"
                  className="col-span-2 py-2 rounded bg-[#4a88c7] text-white font-bold"
                >
                  Зарегистрировать команду
                </button>
              </form>
            </section>
          </div>

          {/* Players column */}
          <div className="space-y-4">
            <section className="hltv-box overflow-hidden">
              <div className="hltv-box-header">
                <span>Зарегистрировать игрока</span>
              </div>
              <form onSubmit={handleCreatePlayer} className="p-4 grid grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={newPlayerNick}
                  onChange={(e) => setNewPlayerNick(e.target.value)}
                  placeholder="Никнейм (напр.: s1lent)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <input
                  type="text"
                  value={newPlayerFull}
                  onChange={(e) => setNewPlayerFull(e.target.value)}
                  placeholder="Имя и фамилия"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <select
                  value={newPlayerTeamId}
                  onChange={(e) => setNewPlayerTeamId(e.target.value)}
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                >
                  {data.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newPlayerRole}
                  onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newPlayerGrade}
                  onChange={(e) => setNewPlayerGrade(e.target.value)}
                  placeholder="Класс (10А)"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <input
                  type="number"
                  value={newPlayerNumber}
                  onChange={(e) => setNewPlayerNumber(e.target.value)}
                  placeholder="Игровой №"
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-base sm:text-xs text-white"
                />
                <button
                  type="submit"
                  className="col-span-2 py-2 rounded bg-[#4a88c7] text-white font-bold"
                >
                  Добавить игрока в команду
                </button>
              </form>
            </section>

            <section className="hltv-box overflow-hidden">
              <div className="hltv-box-header">
                <span>Зарегистрированные игроки ({data.players.length})</span>
              </div>
              <div className="max-h-[460px] overflow-y-auto divide-y divide-[#313840]">
                {data.players.map((pl) => {
                  const tm = teamMap.get(pl.teamId);
                  return (
                    <div
                      key={pl.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamCrest team={tm} size={18} />
                        <div className="min-w-0">
                          <Link
                            to={`/players/${pl.id}`}
                            className="font-bold text-white hover:text-[#5c9ce6]"
                          >
                            {pl.nickname}
                          </Link>
                          <span className="text-[#9aa5b1] ml-1.5">
                            ({pl.fullName} · {pl.grade} · {pl.role})
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePlayer(pl.id)}
                        aria-label={`Удалить игрока ${pl.nickname}`}
                        className="p-1 rounded text-[#f08b8b] hover:bg-[#d94f4f]/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: NEWS, SETTINGS, PASSWORD & SEASON RESET */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Настройки Лиги Чемпионов</span>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.updateSettings({
                  name: settingsName,
                  currentMatchday: settingsMatchday,
                  dates: settingsDates,
                  prizePool: settingsPrize,
                  location: settingsLocation,
                  contacts: settingsContacts,
                });
                await onRefresh();
                notify('ok', 'Настройки турнира обновлены');
              }}
              className="p-4 space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Название турнира</label>
                <input
                  type="text"
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Текущая стадия (в шапке)</label>
                <input
                  type="text"
                  value={settingsMatchday}
                  onChange={(e) => setSettingsMatchday(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Date</label>
                  <input
                    type="text"
                    value={settingsDates}
                    onChange={(e) => setSettingsDates(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Prize pool</label>
                  <input
                    type="text"
                    value={settingsPrize}
                    onChange={(e) => setSettingsPrize(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">Location</label>
                  <input
                    type="text"
                    value={settingsLocation}
                    onChange={(e) => setSettingsLocation(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#cfd6de] mb-1">Contacts</label>
                <input
                  type="text"
                  value={settingsContacts}
                  onChange={(e) => setSettingsContacts(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#4a88c7] text-white font-bold"
              >
                Сохранить настройки
              </button>
            </form>
          </section>

          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Опубликовать новость / отчёт</span>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createNews({
                  title: newsTitle,
                  summary: newsSummary,
                  tag: newsTag,
                  date: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
                  matchId: newsMatchId || undefined,
                });
                setNewsTitle('');
                setNewsSummary('');
                await onRefresh();
                notify('ok', 'Новость опубликована на главной');
              }}
              className="p-4 space-y-3 text-xs"
            >
              <input
                type="text"
                required
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="Заголовок новости"
                className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
              />
              <textarea
                rows={2}
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder="Краткое описание итогов..."
                className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newsTag}
                  onChange={(e) => setNewsTag(e.target.value as typeof newsTag)}
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                >
                  <option value="Результат">Результат</option>
                  <option value="Анонс">Анонс</option>
                  <option value="MVP">MVP</option>
                  <option value="Регламент">Регламент</option>
                </select>
                <select
                  value={newsMatchId}
                  onChange={(e) => setNewsMatchId(e.target.value)}
                  className="px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
                >
                  <option value="">Без привязки к матчу</option>
                  {data.matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {teamMap.get(m.team1Id)?.tag} vs {teamMap.get(m.team2Id)?.tag}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#4ba83b] text-white font-bold"
              >
                Опубликовать
              </button>
            </form>
          </section>

          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Смена пароля администратора</span>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.changePassword(curPass, nextPass);
                  setCurPass('');
                  setNextPass('');
                  notify('ok', 'Пароль администратора изменён');
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Ошибка смены пароля');
                }
              }}
              className="p-4 space-y-3 text-xs"
            >
              <input
                type="password"
                required
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder="Текущий пароль"
                className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
              />
              <input
                type="password"
                required
                value={nextPass}
                onChange={(e) => setNextPass(e.target.value)}
                placeholder="Новый пароль (минимум 4 символа)"
                className="w-full px-2.5 py-2 rounded bg-[#1b1f23] border border-[#3c4550] text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#4a88c7] text-white font-bold"
              >
                Обновить пароль
              </button>
            </form>
          </section>

          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Управление данными сезона</span>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-[#9aa5b1]">
                Вы можете очистить демо-матчи и начать чистый школьный турнир для 8 команд с нуля, либо вернуть демонстрационную базу.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.resetTournament('empty');
                    await onRefresh();
                    notify('ok', 'База данных полностью очищена (0 команд, 0 игроков, 0 матчей)');
                  }}
                  className="px-3 py-2 rounded bg-[#d94f4f]/20 border border-[#d94f4f]/60 text-[#f28b8b] font-bold hover:bg-[#d94f4f]/30"
                >
                  Удалить всю БД (полностью пустая)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.resetTournament('blank');
                    await onRefresh();
                    notify('ok', 'Создан чистый шаблон на 8 команд');
                  }}
                  className="px-3 py-2 rounded bg-[#2a2124] border border-[#d94f4f]/40 text-[#f28b8b] font-bold hover:bg-[#d94f4f]/20"
                >
                  Шаблон 8 команд (0 матчей)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.resetTournament('demo');
                    await onRefresh();
                    notify('ok', 'Демо-данные Лиги Чемпионов восстановлены');
                  }}
                  className="px-3 py-2 rounded bg-[#1e2328] border border-[#363d45] text-[#cfd6de] font-bold hover:border-[#5c9ce6]"
                >
                  Восстановить демо-турнир
                </button>
              </div>
              <div className="pt-3 border-t border-[#313840] space-y-2">
                <div className="font-bold text-[#cfd6de]">
                  Экспорт / Импорт базы данных (для GitHub Pages и резервных копий)
                </div>
                <p className="text-[11px] text-[#9aa5b1]">
                  На GitHub Pages изменения из админки сохраняются в браузере. Чтобы их увидели все зрители, скачайте{' '}
                  <code className="text-[#87b9f0]">tournament.json</code> и замените файл{' '}
                  <code className="text-[#87b9f0]">public/data/tournament.json</code> в репозитории GitHub.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(data, null, 2)], {
                        type: 'application/json',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'tournament.json';
                      a.click();
                      URL.revokeObjectURL(url);
                      notify('ok', 'Файл tournament.json скачан');
                    }}
                    className="btn-press px-3 py-1.5 rounded bg-[#4a88c7] text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Скачать tournament.json
                  </button>
                  {IS_STATIC_MODE && (
                    <label className="btn-press px-3 py-1.5 rounded bg-[#1e2328] border border-[#363d45] text-[#cfd6de] font-bold cursor-pointer hover:border-[#5c9ce6]">
                      Загрузить tournament.json
                      <input
                        type="file"
                        accept="application/json,.json"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const parsed = JSON.parse(await file.text()) as TournamentData;
                            await api.importStaticTournament(parsed);
                            await onRefresh();
                            notify('ok', 'База данных загружена из JSON');
                          } catch (err) {
                            notify(
                              'err',
                              err instanceof Error ? err.message : 'Некорректный JSON файл'
                            );
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB: LIVE GSI (CS2 GAME STATE INTEGRATION) */}
      {activeTab === 'gsi' && (
        <div className="space-y-4">
          {IS_STATIC_MODE && (
            <div className="hltv-box p-4 border-[#e08a2e]/60 bg-[#28231d] text-xs text-[#f5d0a9]">
              <strong>Режим GitHub Pages (статический сайт):</strong> автоматический приёмник CS2 GSI работает только при запущенном Node.js-сервере (<code className="text-white">node server/index.mjs</code> на локалхосте или на Railway/VPS). На GitHub Pages статистику матчей можно заполнять вручную во вкладке «Раунды и статы» или выгружать через <code className="text-white">tournament.json</code>.
            </div>
          )}
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span className="flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#e04646]" aria-hidden="true" />
                Live Приёмник CS2 GSI (/api/gsi)
              </span>
              <a
                href="/api/gsi/config"
                download="gamestate_integration_pmt.cfg"
                className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#4ba83b] text-white text-[11px] font-bold normal-case"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Скачать .cfg для CS2
              </a>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="space-y-3 bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3.5">
                <div className="font-extrabold text-white uppercase tracking-wide text-[11px]">
                  Как подключить CS2 за 3 шага:
                </div>
                <ol className="list-decimal list-inside space-y-2 text-[#cfd6de] leading-relaxed">
                  <li>
                    Нажмите <strong>«Скачать .cfg для CS2»</strong> и положите файл{' '}
                    <code className="px-1 py-0.5 rounded bg-[#262b30] text-[#87b9f0]">
                      gamestate_integration_pmt.cfg
                    </code>{' '}
                    в папку{' '}
                    <code className="px-1 py-0.5 rounded bg-[#262b30] text-[#87b9f0]">
                      Counter-Strike Global Offensive\game\csgo\cfg\
                    </code>
                  </li>
                  <li>
                    Выберите активный матч ниже и нажмите{' '}
                    <strong>«Подключить приёмник к матчу»</strong>.
                  </li>
                  <li>
                    Зайдите на сервер Fastcup в CS2 как{' '}
                    <strong>наблюдатель / GOTV</strong>. Игра сама начнёт обновлять раунды, киллы, смерти и выбывания!
                  </li>
                </ol>
              </div>

              <div className="space-y-3 bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-white uppercase tracking-wide text-[11px]">
                    Привязка активного матча
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      gsiStatus?.lastSeenAt
                        ? 'bg-[#4ba83b]/20 text-[#67bd57]'
                        : 'bg-[#333c46] text-[#9aa5b1]'
                    }`}
                  >
                    {gsiStatus?.lastSeenAt
                      ? `Пакетов: ${gsiStatus.packetsReceived} · Раундов: ${gsiStatus.roundsRecorded}`
                      : 'Ожидание сигнала от CS2'}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-[#9aa5b1] mb-1">
                    Матч, в который пишутся живые раунды
                  </label>
                  <select
                    value={gsiMatchId}
                    onChange={(e) => setGsiMatchId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="">Выберите матч</option>
                    {data.matches.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{formatStageRu(m.stage)}] {teamMap.get(m.team1Id)?.name || 'TBD'} vs{' '}
                        {teamMap.get(m.team2Id)?.name || 'TBD'} ({m.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!gsiMatchId}
                    onClick={async () => {
                      await api.selectGsiMatch({ matchId: gsiMatchId });
                      const st = await api.getGsiStatus();
                      setGsiStatus(st);
                      notify('ok', 'Приёмник GSI привязан к выбранному матчу');
                    }}
                    className="btn-press px-3 py-1.5 rounded bg-[#4a88c7] text-white font-bold disabled:opacity-50"
                  >
                    Подключить приёмник к матчу
                  </button>

                  {gsiStatus?.activeMatchId && (() => {
                    const m = data.matches.find((x) => x.id === gsiStatus.activeMatchId);
                    if (!m || m.team1Id === 'TBD' || m.team2Id === 'TBD') return null;
                    const nextCt = gsiStatus.ctTeamId === m.team1Id ? m.team2Id : m.team1Id;
                    return (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.selectGsiMatch({ ctTeamId: nextCt });
                          const st = await api.getGsiStatus();
                          setGsiStatus(st);
                          notify('ok', `CT сторона назначена команде: ${teamMap.get(nextCt)?.name}`);
                        }}
                        className="px-3 py-1.5 rounded bg-[#262b30] border border-[#3c4550] text-[#cfd6de] font-bold inline-flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                        Поменять стороны CT/T
                      </button>
                    );
                  })()}

                  <button
                    type="button"
                    disabled={!gsiMatchId}
                    onClick={async () => {
                      await api.selectGsiMatch({ matchId: gsiMatchId });
                      const m = data.matches.find((x) => x.id === gsiMatchId);
                      const roster = data.players.filter(
                        (p) => m && (p.teamId === m.team1Id || p.teamId === m.team2Id)
                      );
                      const nextRound = (m?.maps[0]?.rounds.length || 0) + 1;
                      const allplayers: Record<string, unknown> = {};
                      roster.forEach((p, idx) => {
                        const isCt = p.teamId === m?.team1Id;
                        allplayers[p.steamId || `7656119800000000${idx + 1}`] = {
                          name: p.nickname,
                          team: isCt ? 'CT' : 'T',
                          state: { health: isCt && idx % 2 === 0 ? 100 : 0 },
                          match_stats: {
                            kills: nextRound + (idx % 3),
                            assists: idx % 2,
                            deaths: isCt && idx % 2 === 0 ? 0 : nextRound,
                            mvps: idx === 0 ? 1 : 0,
                          },
                        };
                      });
                      const res = await api.sendGsiPayload({
                        auth: { token: gsiStatus?.token || 'pmt-bounty-gsi-2027' },
                        map: {
                          name: 'de_mirage',
                          phase: 'live',
                          round: nextRound,
                          team_ct: { score: nextRound },
                          team_t: { score: 0 },
                          round_wins: { [String(nextRound)]: 'ct_win_elimination' },
                        },
                        round: { phase: 'over', win_team: 'CT' },
                        allplayers,
                      });
                      await onRefresh();
                      const st = await api.getGsiStatus();
                      setGsiStatus(st);
                      notify(
                        'ok',
                        `Тестовый пакет обработан! Записан раунд: ${res.roundRecorded ?? 'live'}, счёт ${res.score}`
                      );
                    }}
                    className="px-3 py-1.5 rounded bg-[#e08a2e] text-[#14181c] font-extrabold disabled:opacity-50"
                  >
                    Тест: отправить раунд GSI
                  </button>
                </div>

                {gsiStatus?.lastMapName && (
                  <div className="pt-2 border-t border-[#313840] text-[11px] text-[#9aa5b1] tabular-nums">
                    Карта: <strong className="text-white">{gsiStatus.lastMapName}</strong> · Раунд:{' '}
                    <strong className="text-white">{gsiStatus.currentRound}</strong> · CT{' '}
                    <strong className="text-[#5c9ce6]">{gsiStatus.scoreCT}</strong> :{' '}
                    <strong className="text-[#e08a2e]">{gsiStatus.scoreT}</strong> T
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Detected Players & SteamID Binding */}
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Игроки из потока CS2 GSI ({gsiStatus?.detectedPlayers.length || 0})</span>
              <span className="text-[11px] text-[#9aa5b1] normal-case">
                Авто-сопоставление по нику или привязка по SteamID64
              </span>
            </div>
            {!gsiStatus || gsiStatus.detectedPlayers.length === 0 ? (
              <div className="p-4 text-xs text-[#9aa5b1]">
                Пока нет активных игроков в потоке GSI. Как только CS2 отправит первый пакет или вы нажмёте «Тест», игроки появятся здесь.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="bg-[#1e2328] text-[#9aa5b1] text-[10px] uppercase border-b border-[#363d45]">
                      <th className="py-2 px-3">CS2 Ник / SteamID</th>
                      <th className="py-2 px-2 text-center">Сторона</th>
                      <th className="py-2 px-2 text-center">K / D / A</th>
                      <th className="py-2 px-3">Привязан к игроку турнира</th>
                      <th className="py-2 px-3 text-right">Ручная привязка</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#313840]">
                    {gsiStatus.detectedPlayers.map((dp) => (
                      <tr key={dp.steamId} className="hltv-row-hover">
                        <td className="py-2 px-3">
                          <div className="font-bold text-white">{dp.name}</div>
                          <div className="text-[10px] text-[#7e8b99]">{dp.steamId}</div>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              dp.teamSide === 'CT'
                                ? 'bg-[#5c9ce6]/20 text-[#87b9f0]'
                                : 'bg-[#e08a2e]/20 text-[#f0a24b]'
                            }`}
                          >
                            {dp.teamSide}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center text-[#cfd6de]">
                          {dp.kills} / {dp.deaths} / {dp.assists}
                        </td>
                        <td className="py-2 px-3">
                          {dp.matchedNickname ? (
                            <span className="text-[#67bd57] font-bold">
                              ✓ {dp.matchedNickname}
                            </span>
                          ) : (
                            <span className="text-[#f08b8b]">Не сопоставлен</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={bindSelections[dp.steamId] || dp.matchedPlayerId || ''}
                              onChange={(e) =>
                                setBindSelections((prev) => ({
                                  ...prev,
                                  [dp.steamId]: e.target.value,
                                }))
                              }
                              className="px-2 py-1 rounded bg-[#1b1f23] border border-[#3c4550] text-[11px] text-white"
                            >
                              <option value="">Выбрать игрока...</option>
                              {data.players.map((pl) => (
                                <option key={pl.id} value={pl.id}>
                                  {pl.nickname} ({teamMap.get(pl.teamId)?.tag})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                const pid = bindSelections[dp.steamId] || dp.matchedPlayerId;
                                if (!pid) return;
                                await api.bindGsiPlayer(pid, dp.steamId);
                                await onRefresh();
                                const st = await api.getGsiStatus();
                                setGsiStatus(st);
                                notify('ok', `SteamID ${dp.steamId} привязан`);
                              }}
                              className="px-2 py-1 rounded bg-[#4a88c7] text-white text-[11px] font-bold"
                            >
                              Привязать
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: FACEIT DATA API v4 + WEBHOOKS */}
      {activeTab === 'faceit' && (
        <div className="space-y-4">
          {IS_STATIC_MODE && (
            <div className="hltv-box p-4 border-[#e08a2e]/60 bg-[#28231d] text-xs text-[#f5d0a9]">
              <strong>Режим GitHub Pages (статический сайт):</strong> запросы к FACEIT API и вебхуки требуют запущенного Node.js-сервера (<code className="text-white">node server/index.mjs</code> на локалхосте, Railway или VPS).
            </div>
          )}

          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#e08a2e]" aria-hidden="true" />
                Интеграция с FACEIT Data API v4 и Webhooks
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold normal-case ${
                  faceitConfig?.hasApiKey
                    ? 'bg-[#4ba83b]/20 text-[#67bd57]'
                    : 'bg-[#333c46] text-[#9aa5b1]'
                }`}
              >
                {faceitConfig?.hasApiKey
                  ? `API Key сохранён (${faceitConfig.apiKeyMasked}) · Синхронизировано: ${faceitConfig.syncedCount}`
                  : 'API Key не задан'}
              </span>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              {/* Settings & Auto-Polling */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setFaceitBusy(true);
                  try {
                    const updated = await api.updateFaceitConfig({
                      apiKey: faceitApiKeyInput.trim() || undefined,
                      competitionType: faceitCompType,
                      competitionId: faceitCompId,
                      autoPollEnabled: faceitAutoPoll,
                    });
                    setFaceitConfig(updated);
                    setFaceitApiKeyInput('');
                    notify('ok', 'Настройки FACEIT API сохранены');
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Ошибка сохранения FACEIT');
                  } finally {
                    setFaceitBusy(false);
                  }
                }}
                className="space-y-3 bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3.5"
              >
                <div className="font-extrabold text-white uppercase tracking-wide text-[11px]">
                  1. Ключ API и авто-проверка Hub / Tournament
                </div>

                <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#9aa5b1] leading-relaxed">
                  <li>
                    Зайдите на <strong className="text-[#cfd6de]">developers.faceit.com</strong> →{' '}
                    <strong className="text-[#cfd6de]">App Studio</strong> → создайте приложение и скопируйте{' '}
                    <strong className="text-white">Server-Side API Key</strong> (бесплатно).
                  </li>
                  <li>
                    Вставьте ключ ниже. Для полного автомата на локалхосте укажите ID вашего FACEIT Hub/Championship и включите авто-опрос каждые 60 сек.
                  </li>
                </ol>

                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">
                    FACEIT Server-Side API Key
                  </label>
                  <input
                    type="password"
                    value={faceitApiKeyInput}
                    onChange={(e) => setFaceitApiKeyInput(e.target.value)}
                    placeholder={
                      faceitConfig?.hasApiKey
                        ? `Сохранён (${faceitConfig.apiKeyMasked}) — введите новый чтобы заменить`
                        : 'Вставьте Bearer API Key с developers.faceit.com'
                    }
                    className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-[#cfd6de] mb-1">Тип турнира FACEIT</label>
                    <select
                      value={faceitCompType}
                      onChange={(e) =>
                        setFaceitCompType(e.target.value as 'hub' | 'championship')
                      }
                      className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                    >
                      <option value="hub">Hub (Хаб)</option>
                      <option value="championship">Championship (Турнир)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#cfd6de] mb-1">
                      ID Хаба / Турнира
                    </label>
                    <input
                      type="text"
                      value={faceitCompId}
                      onChange={(e) => setFaceitCompId(e.target.value)}
                      placeholder="Напр.: 7c1a...-..."
                      className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#cfd6de] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faceitAutoPoll}
                    onChange={(e) => setFaceitAutoPoll(e.target.checked)}
                  />
                  <span>Авто-проверка завершённых матчей каждые 60 сек</span>
                </label>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={faceitBusy || IS_STATIC_MODE}
                    className="btn-press px-3 py-1.5 rounded bg-[#4a88c7] text-white font-bold disabled:opacity-50"
                  >
                    Сохранить настройки FACEIT
                  </button>
                  <button
                    type="button"
                    disabled={faceitBusy || IS_STATIC_MODE || !faceitConfig?.hasApiKey || !faceitCompId}
                    onClick={async () => {
                      setFaceitBusy(true);
                      try {
                        const res = await api.pollFaceitNow();
                        const cfg = await api.getFaceitConfig();
                        setFaceitConfig(cfg);
                        await onRefresh();
                        notify(
                          'ok',
                          `Проверка FACEIT завершена: загружено новых матчей — ${res.importedCount}`
                        );
                      } catch (err) {
                        notify('err', err instanceof Error ? err.message : 'Ошибка опроса FACEIT');
                      } finally {
                        setFaceitBusy(false);
                      }
                    }}
                    className="btn-press px-3 py-1.5 rounded bg-[#262b30] border border-[#3c4550] hover:border-[#5c9ce6] text-[#cfd6de] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Проверить хаб/турнир сейчас
                  </button>
                </div>

                {faceitConfig?.webhookUrl && (
                  <div className="pt-3 border-t border-[#313840] space-y-1.5">
                    <label className="block text-[11px] font-bold text-[#9aa5b1]">
                      Webhook URL (для FACEIT App Studio → событие{' '}
                      <code className="text-[#87b9f0]">match_status_finished</code> на публичном сервере):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={faceitConfig.webhookUrl}
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#262b30] border border-[#363d45] text-[11px] text-[#cfd6de]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(faceitConfig.webhookUrl);
                          notify('ok', 'Webhook URL скопирован в буфер обмена');
                        }}
                        className="px-2.5 py-1.5 rounded bg-[#262b30] border border-[#3c4550] text-[#cfd6de] hover:text-white inline-flex items-center gap-1 shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Копировать
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {/* Manual Match Sync by URL or ID */}
              <div className="space-y-3 bg-[#1b1f23] border border-[#363d45] rounded-[3px] p-3.5">
                <div className="font-extrabold text-white uppercase tracking-wide text-[11px]">
                  2. Быстрый импорт матча по ссылке FACEIT
                </div>
                <p className="text-[11px] text-[#9aa5b1] leading-relaxed">
                  Вставьте ссылку на комнату матча FACEIT (или ID вида{' '}
                  <code className="text-[#87b9f0]">1-...</code>) — сервер сам заберёт счёт карт, киллы, смерти, ассисты, HS%, ADR и посчитает Rating 2.1.
                </p>

                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">
                    Ссылка на матч FACEIT или Match ID
                  </label>
                  <input
                    type="text"
                    value={faceitSyncUrl}
                    onChange={(e) => setFaceitSyncUrl(e.target.value)}
                    placeholder="https://www.faceit.com/en/cs2/room/1-..."
                    className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#cfd6de] mb-1">
                    В какой матч на сайте записать статистику
                  </label>
                  <select
                    value={faceitTargetMatchId}
                    onChange={(e) => setFaceitTargetMatchId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-[#262b30] border border-[#3c4550] text-base sm:text-xs text-white"
                  >
                    <option value="">Авто-подбор по командам (или создать новый матч)</option>
                    {data.matches.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{formatStageRu(m.stage)}] {teamMap.get(m.team1Id)?.name || 'TBD'} vs{' '}
                        {teamMap.get(m.team2Id)?.name || 'TBD'} ({m.status})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#cfd6de] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faceitAutoCreatePlayers}
                    onChange={(e) => setFaceitAutoCreatePlayers(e.target.checked)}
                  />
                  <span>Автоматически добавлять новых игроков в состав команды</span>
                </label>

                <button
                  type="button"
                  disabled={faceitBusy || IS_STATIC_MODE || !faceitSyncUrl.trim()}
                  onClick={async () => {
                    setFaceitBusy(true);
                    try {
                      const res = await api.syncFaceitMatch({
                        matchUrlOrId: faceitSyncUrl,
                        targetMatchId: faceitTargetMatchId || undefined,
                        autoCreatePlayers: faceitAutoCreatePlayers,
                      });
                      const cfg = await api.getFaceitConfig();
                      setFaceitConfig(cfg);
                      await onRefresh();
                      setSelectedMatchId(res.match.id);
                      setFaceitSyncUrl('');
                      notify(
                        'ok',
                        res.pendingStats
                          ? 'Матч FACEIT привязан — статистика появится сразу после окончания карты'
                          : `Готово! Загружено карт: ${res.mapsCount}, записей игроков: ${res.playersCount}`
                      );
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Ошибка импорта матча');
                    } finally {
                      setFaceitBusy(false);
                    }
                  }}
                  className="btn-press w-full py-2 px-3 rounded bg-[#e08a2e] hover:bg-[#f0a24b] text-[#14181c] font-extrabold disabled:opacity-50"
                >
                  {faceitBusy ? 'Загрузка с FACEIT...' : 'Загрузить статистику с FACEIT'}
                </button>

                <button
                  type="button"
                  disabled={faceitBusy || IS_STATIC_MODE}
                  onClick={async () => {
                    setFaceitBusy(true);
                    try {
                      const res = await api.testFaceitSync(faceitTargetMatchId || undefined);
                      const cfg = await api.getFaceitConfig();
                      setFaceitConfig(cfg);
                      await onRefresh();
                      setSelectedMatchId(res.match.id);
                      notify(
                        'ok',
                        `Тестовый матч FACEIT импортирован: карт ${res.mapsCount}, записей игроков ${res.playersCount}`
                      );
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Ошибка теста FACEIT');
                    } finally {
                      setFaceitBusy(false);
                    }
                  }}
                  className="btn-press w-full py-2 px-3 rounded bg-[#262b30] border border-[#3c4550] hover:border-[#5c9ce6] text-[#cfd6de] font-bold disabled:opacity-50"
                >
                  Тест: симулировать завершённый матч FACEIT
                </button>

                {faceitConfig?.lastError && (
                  <div className="p-2 rounded bg-[#d94f4f]/15 border border-[#d94f4f]/60 text-[11px] text-[#f28b8b]">
                    Последняя ошибка: {faceitConfig.lastError}
                  </div>
                )}

                {faceitConfig?.lastSyncAt && (
                  <div className="text-[11px] text-[#9aa5b1]">
                    Последняя синхронизация:{' '}
                    <span className="text-white tabular-nums">
                      {new Date(faceitConfig.lastSyncAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* FACEIT Sync Log */}
          <section className="hltv-box overflow-hidden">
            <div className="hltv-box-header">
              <span>Журнал синхронизаций FACEIT ({faceitConfig?.recentEvents.length || 0})</span>
            </div>
            {!faceitConfig || faceitConfig.recentEvents.length === 0 ? (
              <div className="p-4 text-xs text-[#9aa5b1]">
                Событий синхронизации FACEIT пока нет.
              </div>
            ) : (
              <div className="divide-y divide-[#313840] text-xs">
                {faceitConfig.recentEvents.map((ev, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-[#1e2328] border border-[#363d45] text-[10px] font-bold text-[#f0a24b] shrink-0">
                        {ev.type}
                      </span>
                      <span className="text-[#e4e8ec] truncate">{ev.message}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums text-[11px] text-[#7e8b99]">
                      {ev.matchId && (
                        <Link
                          to={`/matches/${ev.matchId}`}
                          className="text-[#5c9ce6] hover:underline font-bold"
                        >
                          Открыть матч
                        </Link>
                      )}
                      <span>{new Date(ev.at).toLocaleString('ru-RU')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
