'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import {
  BookOpen,
  LogOut,
  Download,
  Check,
  X,
  RefreshCw,
  KeyRound,
  Settings,
  Users,
  Activity,
  Newspaper,
  CalendarClock,
  Trophy,
} from 'lucide-react';
import { NewsFeed } from '@/components/NewsFeed';
import { TimelineManager } from '@/components/TimelineManager';
import { LeaderboardManager } from '@/components/manager/LeaderboardManager';
import { LEADERBOARD_MODES } from '@/lib/leaderboardTypes';
import { normalizeTournamentName, normalizeWalletNumber, type NewsPost } from '@/lib/types';
import { normalizeBdPhone } from '@/lib/validation';

const RulebookManager = dynamic(() => import('@/components/manager/RulebookManager'), {
  ssr: false,
  loading: () => <div role="status" className="rounded-xl border border-white/10 bg-arena-900 p-6 text-sm text-slate-400">Loading Rulebook editor…</div>,
});

interface TeamRecord {
  registrationId: string;
  mode: string;
  teamName: string;
  teamCode: string;
  leaderName: string;
  leaderPhone: string;
  players: { name: string; uid: string }[];
  subName: string;
  subUid: string;
  status: string;
  createdTime: string;
  payment: {
    paymentId: string;
    method: string;
    senderPhone: string;
    transactionId: string;
    amount: number;
    status: string;
    rejectionReason: string;
  } | null;
}

interface OverviewPayload {
  manager: { email: string; role: string };
  config: Record<string, string>;
  room: { roomId: string; password: string; releaseTime: string };
  slotCounts: Record<string, number>;
  dailyRegistrationCounts?: Record<string, number>;
  teams: TeamRecord[];
  logs: { logId: string; manager: string; action: string; target: string; details: string; timestamp: string }[];
}

function parseNewsPosts(raw?: string): NewsPost[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map((post) => ['Update', 'Schedule'].includes(String(post?.category)) ? { ...post, category: 'Announcement' } : post) as NewsPost[];
  } catch {
    return [];
  }
}

function toDhakaDateTimeInput(value?: string) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function fromDhakaDateTimeInput(value?: string) {
  return value ? `${value}:00+06:00` : '';
}

export default function ManagerDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<
    'teams' | 'config' | 'room' | 'logs' | 'news' | 'timeline' | 'leaderboard' | 'rulebook'
  >('teams');
  const [leaderboardOpened, setLeaderboardOpened] = useState(false);
  const [rulebookOpened, setRulebookOpened] = useState(false);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const enabledLeaderboardModes = useMemo(() => {
    const configuredModes = new Set(
      String(data?.config.enabled_modes ?? '')
        .split(',')
        .map((item) => item.trim().toUpperCase())
    );
    const enabled = LEADERBOARD_MODES.filter((mode) => configuredModes.has(mode));
    return enabled.length ? enabled : [...LEADERBOARD_MODES];
  }, [data?.config.enabled_modes]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'rulebook') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab('rulebook');
      setRulebookOpened(true);
    }
  }, []);

  const [cfgForm, setCfgForm] = useState<Record<string, string>>({});
  const [roomForm, setRoomForm] = useState({ roomId: '', password: '', releaseTime: '' });
  const [saving, setSaving] = useState(false);
  const overviewRequestInFlight = useRef(false);
  const configFormDirty = useRef(false);

  const loadOverview = useCallback(async (quiet = false) => {
    if (overviewRequestInFlight.current) return;
    overviewRequestInFlight.current = true;
    if (!quiet) setLoading(true);
    try {
      const res = await fetch('/api/manager/overview', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/manager/login');
        return;
      }
      const json = await res.json();
      if (json.ok && json.data) {
        const overview: OverviewPayload = json.data;
        setData({
          ...overview,
          teams: overview.teams.map((team) => ({
            ...team,
            leaderPhone: normalizeBdPhone(String(team.leaderPhone ?? '')) || team.leaderPhone,
            payment: team.payment
              ? {
                  ...team.payment,
                  senderPhone: normalizeBdPhone(String(team.payment.senderPhone ?? '')) || team.payment.senderPhone,
                }
              : null,
          })),
        });
        if (quiet) {
          if (!configFormDirty.current) {
            setCfgForm({
              ...(json.data.config || {}),
              tournament_name: normalizeTournamentName(json.data.config?.tournament_name),
              tournament_start_iso: toDhakaDateTimeInput(json.data.config?.tournament_start_iso),
              tournament_end_iso: toDhakaDateTimeInput(json.data.config?.tournament_end_iso),
              bkash_number: normalizeWalletNumber(json.data.config?.bkash_number),
              nagad_number: normalizeWalletNumber(json.data.config?.nagad_number),
            });
          }
        } else {
          setCfgForm({
            ...(json.data.config || {}),
            tournament_name: normalizeTournamentName(json.data.config?.tournament_name),
            tournament_start_iso: toDhakaDateTimeInput(json.data.config?.tournament_start_iso),
            tournament_end_iso: toDhakaDateTimeInput(json.data.config?.tournament_end_iso),
            bkash_number: normalizeWalletNumber(json.data.config?.bkash_number),
            nagad_number: normalizeWalletNumber(json.data.config?.nagad_number),
          });
          setRoomForm({
            roomId: json.data.room?.roomId || '',
            password: json.data.room?.password || '',
            releaseTime: json.data.room?.releaseTime || '',
          });
        }
      }
    } finally {
      overviewRequestInFlight.current = false;
      if (!quiet) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOverview();
    const refreshTimer = window.setInterval(() => {
      void loadOverview(true);
    }, 8000);
    return () => window.clearInterval(refreshTimer);
  }, [loadOverview]);

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to sign out?')) return;
    await fetch('/api/manager/logout', { method: 'POST' });
    router.push('/manager/login');
  };

  const handleDecision = async (paymentId: string, decision: 'APPROVED' | 'REJECTED') => {
    let rejectionReason = '';
    if (decision === 'REJECTED') {
      const input = window.prompt('Enter rejection reason (shown to the team on status lookup):');
      if (!input || !input.trim()) return;
      rejectionReason = input.trim();
    } else if (!window.confirm('Approve this payment claim after verifying your bKash/Nagad statement?')) {
      return;
    }

    setSaving(true);
    setBannerMsg(null);
    try {
      const res = await fetch('/api/manager/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, decision, rejectionReason }),
      });
      const json = await res.json();
      if (!json.ok) {
        setBannerMsg(`Error: ${json.error}`);
      } else {
        setBannerMsg(`Payment ${paymentId} marked as ${decision}.`);
        await loadOverview();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBannerMsg(null);
    const updates = {
      ...cfgForm,
      bkash_number: normalizeWalletNumber(cfgForm.bkash_number),
      nagad_number: normalizeWalletNumber(cfgForm.nagad_number),
      tournament_start_iso: fromDhakaDateTimeInput(cfgForm.tournament_start_iso),
      tournament_end_iso: fromDhakaDateTimeInput(cfgForm.tournament_end_iso),
    };
    setCfgForm({
      ...cfgForm,
      bkash_number: updates.bkash_number,
      nagad_number: updates.nagad_number,
    });
    try {
      const res = await fetch('/api/manager/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      const json = await res.json();
      setBannerMsg(json.ok ? 'Tournament configuration saved to Google Sheet.' : `Error: ${json.error}`);
      if (json.ok) {
        configFormDirty.current = false;
        await loadOverview();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBannerMsg(null);
    try {
      const res = await fetch('/api/manager/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roomForm),
      });
      const json = await res.json();
      setBannerMsg(json.ok ? 'Room credentials & release schedule updated.' : `Error: ${json.error}`);
      if (json.ok) await loadOverview();
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Loading Control Room...
      </div>
    );
  }

  if (!data) return null;

  const filteredTeams = data.teams.filter((t) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      t.teamName.toLowerCase().includes(q) ||
      t.registrationId.toLowerCase().includes(q) ||
      String(t.leaderPhone ?? '').includes(q) ||
      (t.payment?.transactionId || '').toLowerCase().includes(q);
    const matchesMode = modeFilter === 'ALL' || t.mode === modeFilter;
    const payStatus = t.payment?.status || 'PENDING';
    const matchesStatus = statusFilter === 'ALL' || payStatus === statusFilter;
    return matchesSearch && matchesMode && matchesStatus;
  });

  const pendingCount = data.teams.filter((t) => t.payment?.status === 'PENDING').length;
  const approvedCount = data.teams.filter((t) => t.payment?.status === 'APPROVED').length;
  return (
    <div className="min-h-screen bg-arena-950 text-slate-100">
      <header className="border-b border-white/10 bg-arena-900/95">
        <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-3 px-3 py-2 sm:px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Image
              src="/images/logos/bbc-logo.png"
              alt="Baliadangi BOOYAH Community"
              width={720}
              height={276}
              priority
              className="h-6 sm:h-8 w-auto shrink-0 object-contain"
            />
            <div className="min-w-0">
              <span className="block text-[9px] font-mono font-bold uppercase tracking-[0.16em] text-volt-300 sm:text-[11px] sm:tracking-widest">
                Organizer control room
              </span>
              <span className="block truncate font-display text-xs font-bold uppercase text-white sm:text-lg">
                {normalizeTournamentName(data.config.tournament_name)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden text-xs text-slate-400 lg:inline">{data.manager.email}</span>
            <button
              type="button"
              onClick={() => void loadOverview()}
              aria-label="Refresh dashboard data"
              title="Refresh from Google Sheet"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-volt-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] space-y-6 px-3 py-5 sm:px-5 sm:py-8 lg:px-8">
        {bannerMsg && (
          <div role="status" aria-live="polite" className="rounded-2xl border border-volt-400/30 bg-volt-500/10 px-4 py-3 text-sm text-zinc-100">
            {bannerMsg}
          </div>
        )}

        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-volt-300">Organizer workspace</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">Welcome back</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              A quick look at your tournament. Review registrations and keep everything running smoothly.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-2 text-xs font-medium text-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {data.teams.length} {data.teams.length === 1 ? 'registration' : 'registrations'} in total
          </div>
        </section>

        <section aria-label="Tournament overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="min-w-0 rounded-2xl border border-trophy-400/15 bg-gradient-to-br from-trophy-400/[0.08] to-arena-900 p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Needs review</div>
            <div className="mt-2 font-display text-3xl font-bold text-trophy-400">{pendingCount}</div>
            <div className="mt-1 text-xs text-zinc-500">Payments waiting for you</div>
          </div>
          <div className="min-w-0 rounded-2xl border border-emerald-400/15 bg-gradient-to-br from-emerald-400/[0.08] to-arena-900 p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Approved</div>
            <div className="mt-2 font-display text-3xl font-bold text-emerald-400">{approvedCount}</div>
            <div className="mt-1 text-xs text-zinc-500">Teams ready to compete</div>
          </div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-arena-900 p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Solo slots</div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {data.slotCounts.SOLO || 0} / {data.config.max_slots_solo || 0}
            </div>
            <div className="mt-1 text-xs text-zinc-500">Registered / capacity</div>
          </div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-arena-900 p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Duo slots</div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {data.slotCounts.DUO || 0} / {data.config.max_slots_duo || 0}
            </div>
            <div className="mt-1 text-xs text-zinc-500">Registered / capacity</div>
          </div>
          <div className="col-span-2 min-w-0 rounded-2xl border border-white/10 bg-arena-900 p-4 sm:col-span-1 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Squad slots</div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {data.slotCounts.SQUAD || 0} / {data.config.max_slots_squad || 0}
            </div>
            <div className="mt-1 text-xs text-zinc-500">Registered / capacity</div>
          </div>
        </section>

        <nav aria-label="Organizer sections" className="grid grid-cols-2 gap-2 border-b border-white/10 pb-4 sm:flex sm:flex-wrap">
          {[
            { id: 'teams', label: 'Teams & payments', icon: Users },
            { id: 'timeline', label: 'Battle timeline', icon: CalendarClock },
            { id: 'room', label: 'Room setup', icon: KeyRound },
            { id: 'config', label: 'Event settings', icon: Settings },
            { id: 'logs', label: 'Activity log', icon: Activity },
            { id: 'news', label: 'News & Updates', icon: Newspaper },
            { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
            { id: 'rulebook', label: 'Rulebook', icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as typeof tab);
                  if (item.id === 'leaderboard') setLeaderboardOpened(true);
                  if (item.id === 'rulebook') setRulebookOpened(true);
                  router.replace(item.id === 'rulebook' ? '/manager?tab=rulebook' : '/manager', { scroll: false });
                }}
                aria-pressed={tab === item.id}
                className={`inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl px-2 sm:px-4 text-[11px] font-bold sm:text-xs ${
                  tab === item.id
                    ? 'bg-volt-500 text-white shadow-[0_8px_24px_rgba(225,29,56,0.2)]'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-white/20 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {leaderboardOpened && (
          <div className={tab === 'leaderboard' ? 'min-w-0' : 'hidden'}>
            <LeaderboardManager
              isActive={tab === 'leaderboard'}
              enabledModes={enabledLeaderboardModes}
            />
          </div>
        )}

        {rulebookOpened && (
          <div className={tab === 'rulebook' ? 'min-w-0' : 'hidden'}>
            <RulebookManager />
          </div>
        )}

        {tab === 'news' && (
          <div className="rounded-xl border border-white/10 bg-[#08070a] p-3 sm:p-5">
            <NewsFeed posts={parseNewsPosts(data.config.news_posts)} managerPosts={parseNewsPosts(data.config.news_posts)} matchDate={data.config.tournament_start_iso || ''} locale="en" tickerText={data.config.news_ticker_text || ''} tickerTextBn={data.config.news_ticker_text_bn || ''} managerTools />
          </div>
        )}

        {tab === 'teams' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search team, TrxID, phone, or Reg ID..."
                className="w-full bg-arena-900 border border-slate-700 rounded px-3.5 py-2.5 text-sm text-white outline-none focus:border-volt-400"
              />
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  aria-label="Filter by mode"
                  className="w-full sm:w-auto bg-arena-900 border border-slate-700 rounded px-3 py-2.5 text-sm text-white"
                >
                  <option value="ALL">All Modes</option>
                  <option value="SOLO">Solo</option>
                  <option value="DUO">Duo</option>
                  <option value="SQUAD">Squad</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by payment status"
                  className="w-full sm:w-auto bg-arena-900 border border-slate-700 rounded px-3 py-2.5 text-sm text-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
                <a
                  href={`/api/manager/export?mode=${modeFilter}&status=${statusFilter}`}
                  className="col-span-2 inline-flex items-center justify-center gap-2 bg-arena-800 hover:bg-arena-700 border border-slate-700 text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded text-white sm:col-span-1 sm:ml-auto"
                >
                  <Download className="w-4 h-4 text-volt-400" />
                  Export CSV
                </a>
              </div>
            </div>

            <div className="grid gap-3 lg:hidden">
              {filteredTeams.map((t) => (
                <article key={t.registrationId} className="min-w-0 rounded-2xl border border-white/10 bg-arena-900 p-4 shadow-lg shadow-black/10">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="break-words font-bold text-white">{t.teamName}</h2>
                      <p className="mt-1 text-xs font-mono text-volt-300">
                        {t.mode} <span className="text-slate-600">/</span> {t.registrationId}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        t.payment?.status === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : t.payment?.status === 'REJECTED'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-trophy-500/15 text-trophy-400'
                      }`}
                    >
                      {t.payment?.status || t.status}
                    </span>
                  </div>

                  <p className="mt-3 break-all rounded-lg bg-black/20 px-3 py-2 text-xs text-slate-400">
                    Team code: <span className="font-mono text-slate-200">
                      {t.teamCode || 'Not stored when this team registered'}
                    </span>
                  </p>

                  <div className="mt-4 grid gap-4 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                    <section className="min-w-0">
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Captain & roster</h3>
                      <p className="mt-1 break-words text-sm font-medium text-slate-200">{t.leaderName}</p>
                      <p className="break-all text-xs text-slate-400">{t.leaderPhone}</p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-400">
                        {t.players.map((p, idx) => (
                          <li key={idx} className="break-words">
                            {p.name} <span className="font-mono text-slate-500">({p.uid})</span>
                          </li>
                        ))}
                        {t.subName && (
                          <li className="break-words text-slate-500">
                            Substitute: {t.subName} <span className="font-mono">({t.subUid})</span>
                          </li>
                        )}
                      </ul>
                    </section>

                    <section className="min-w-0">
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Payment claim</h3>
                      {t.payment ? (
                        <div className="mt-1 space-y-1 text-sm">
                          <p className="font-semibold text-slate-200">{t.payment.method} · {t.payment.amount} BDT</p>
                          <p className="break-all font-mono text-xs text-trophy-400">TrxID: {t.payment.transactionId}</p>
                          <p className="break-all text-xs text-slate-400">Sent from {t.payment.senderPhone}</p>
                          {t.payment.rejectionReason && (
                            <p className="break-words pt-1 text-xs text-rose-300">{t.payment.rejectionReason}</p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-slate-500">No payment claim yet</p>
                      )}
                    </section>
                  </div>

                  {t.payment && (
                    <div className="mt-4 flex gap-2 border-t border-white/[0.07] pt-4">
                      <button
                        type="button"
                        disabled={saving || t.payment.status === 'APPROVED'}
                        onClick={() => handleDecision(t.payment!.paymentId, 'APPROVED')}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-40"
                      >
                        <Check className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={saving || t.payment.status === 'REJECTED'}
                        onClick={() => handleDecision(t.payment!.paymentId, 'REJECTED')}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-40"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {filteredTeams.length === 0 && (
                <p className="rounded-2xl border border-white/10 bg-arena-900 p-6 text-center text-sm text-slate-400">
                  No teams match the current filters. Try changing your search or selections.
                </p>
              )}
            </div>

            <div className="hidden overflow-x-auto rounded-2xl border border-white/10 bg-arena-900 lg:block">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-arena-950/60">
                    <th className="p-3.5">Team / Mode</th>
                    <th className="p-3.5">Captain & Roster</th>
                    <th className="p-3.5">Payment Claim</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredTeams.map((t) => (
                    <tr key={t.registrationId} className="hover:bg-arena-950/40 align-top">
                      <td className="p-3.5">
                        <div className="font-bold text-white">{t.teamName}</div>
                        <div className="text-xs font-mono text-volt-400">
                          {t.mode} • {t.registrationId}
                        </div>
                        <div className="mt-1 break-all text-[11px] font-mono text-trophy-400">
                          Team Code: {t.teamCode || 'Not stored when this team registered'}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="text-slate-200 font-medium">
                          {t.leaderName} ({t.leaderPhone})
                        </div>
                        <div className="text-xs text-slate-400 mt-1 space-y-0.5">
                          {t.players.map((p, idx) => (
                            <div key={idx}>
                              {p.name} — <span className="font-mono">{p.uid}</span>
                            </div>
                          ))}
                          {t.subName && (
                            <div className="text-slate-500">
                              Sub: {t.subName} ({t.subUid})
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        {t.payment ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-white">
                              {t.payment.method} — {t.payment.amount} BDT
                            </div>
                            <div className="font-mono text-xs text-trophy-400">
                              TrxID: {t.payment.transactionId}
                            </div>
                            <div className="text-xs text-slate-400">From: {t.payment.senderPhone}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">No claim</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold uppercase ${
                            t.payment?.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : t.payment?.status === 'REJECTED'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-trophy-500/20 text-trophy-400'
                          }`}
                        >
                          {t.payment?.status || t.status}
                        </span>
                        {t.payment?.rejectionReason && (
                          <p className="text-xs text-rose-300 mt-1 max-w-xs">{t.payment.rejectionReason}</p>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        {t.payment && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={saving || t.payment.status === 'APPROVED'}
                              onClick={() => handleDecision(t.payment!.paymentId, 'APPROVED')}
                              className="inline-flex items-center gap-1 bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 text-emerald-300 border border-emerald-400/40 px-2.5 py-1.5 rounded text-xs font-bold"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={saving || t.payment.status === 'REJECTED'}
                              onClick={() => handleDecision(t.payment!.paymentId, 'REJECTED')}
                              className="inline-flex items-center gap-1 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 text-rose-300 border border-rose-400/40 px-2.5 py-1.5 rounded text-xs font-bold"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredTeams.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No teams match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'timeline' && (
          <TimelineManager
            rawEvents={data.config.timeline_events || '[]'}
            selectedStartId={data.config.tournament_start_event_id || ''}
            onSaved={() => void loadOverview()}
          />
        )}

        {tab === 'room' && (
          <form onSubmit={handleSaveRoom} className="max-w-xl bg-arena-900 border border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-2xl uppercase font-bold text-white">
              Custom Room ID, Password & Release Gate
            </h2>
            <p className="text-xs text-slate-400">
              Credentials stay hidden on the server until both payment approval and release timestamp pass.
            </p>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">Room ID</label>
              <input
                type="text"
                value={roomForm.roomId}
                onChange={(e) => setRoomForm({ ...roomForm, roomId: e.target.value })}
                placeholder="e.g., 48291044"
                className="w-full bg-arena-950 border border-slate-700 rounded px-3.5 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">Room Password</label>
              <input
                type="text"
                value={roomForm.password}
                onChange={(e) => setRoomForm({ ...roomForm, password: e.target.value })}
                placeholder="e.g., 9921"
                className="w-full bg-arena-950 border border-slate-700 rounded px-3.5 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Release Time (ISO 8601 with +06:00 for Asia/Dhaka)
              </label>
              <input
                type="text"
                required
                value={roomForm.releaseTime}
                onChange={(e) => setRoomForm({ ...roomForm, releaseTime: e.target.value })}
                placeholder="2026-12-20T19:45:00+06:00"
                className="w-full bg-arena-950 border border-slate-700 rounded px-3.5 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider px-6 py-2.5 rounded text-sm transition-colors"
            >
              {saving ? 'Saving...' : 'Save Room Settings'}
            </button>
          </form>
        )}

        {tab === 'config' && (
          <form onSubmit={handleSaveConfig} className="bg-arena-900 border border-slate-800 rounded-lg p-6 space-y-5">
            <h2 className="font-display text-2xl uppercase font-bold text-white">
              Live Tournament Configuration
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { key: 'tournament_name', label: 'Tournament Name' },
                { key: 'organizer_name', label: 'Organizer Name' },
                { key: 'registration_status', label: 'Registration Status (OPEN | CLOSED)' },
                { key: 'tournament_start_iso', label: 'Fallback Start Time (Timeline selection controls the hero countdown)' },
                { key: 'tournament_end_iso', label: 'Tournament Ending Date & Time (Asia/Dhaka)' },
                { key: 'enabled_modes', label: 'Enabled Modes (e.g., SOLO,DUO,SQUAD)' },
                { key: 'prize_pool', label: 'Prize Pool Display Text' },
                { key: 'entry_fee_solo', label: 'Solo Entry Fee (BDT)' },
                { key: 'entry_fee_duo', label: 'Duo Entry Fee (BDT)' },
                { key: 'entry_fee_squad', label: 'Squad Entry Fee (BDT)' },
                { key: 'max_slots_solo', label: 'Max Solo Slots' },
                { key: 'max_slots_duo', label: 'Max Duo Slots' },
                { key: 'max_slots_squad', label: 'Max Squad Slots' },
                { key: 'daily_registration_limit_solo', label: 'Daily Solo Registration Limit' },
                { key: 'daily_registration_limit_duo', label: 'Daily Duo Registration Limit' },
                { key: 'daily_registration_limit_squad', label: 'Daily Squad Registration Limit' },
                { key: 'bkash_number', label: 'Official bKash Number' },
                { key: 'nagad_number', label: 'Official Nagad Number' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">{field.label}</label>
                  <input
                    type={field.key.startsWith('daily_registration_limit_') ? 'number' : field.key === 'tournament_start_iso' || field.key === 'tournament_end_iso' ? 'datetime-local' : 'text'}
                    min={field.key.startsWith('daily_registration_limit_') ? 1 : undefined}
                    step={field.key.startsWith('daily_registration_limit_') ? 1 : field.key === 'tournament_start_iso' || field.key === 'tournament_end_iso' ? 60 : undefined}
                    value={cfgForm[field.key] || ''}
                    onChange={(e) => {
                      configFormDirty.current = true;
                      setCfgForm({ ...cfgForm, [field.key]: e.target.value });
                    }}
                    className="w-full bg-arena-950 border border-slate-700 rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-2 text-xs text-slate-400 sm:grid-cols-3">
              {(['SOLO', 'DUO', 'SQUAD'] as const).map((mode) => {
                const key = `daily_registration_limit_${mode.toLowerCase()}`;
                const count = data?.dailyRegistrationCounts?.[mode] ?? 0;
                const limit = Number(data?.config[key] || 0);
                return (
                  <p key={mode}>
                    {mode}: <span className="font-bold text-white">{count}/{limit}</span>
                    {' '}successful today | Remaining <span className="font-bold text-white">{Math.max(0, limit - count)}</span>
                  </p>
                );
              })}
            </div>
            <div className="space-y-4">
              {[
                { key: 'announcement', label: 'Live Announcement Banner', rows: 2 },
                { key: 'announcement_bn', label: 'Live Announcement Banner (Bengali)', rows: 2 },
                { key: 'payment_instructions', label: 'Payment Instructions', rows: 3 },
                { key: 'payment_instructions_bn', label: 'Payment Instructions (Bengali)', rows: 3 },
                { key: 'rules_text', label: 'Tournament Rules', rows: 4 },
                { key: 'rules_text_bn', label: 'Tournament Rules (Bengali)', rows: 4 },
                { key: 'contact_info', label: 'Organizer Contact / Support Info', rows: 2 },
              ].map((area) => (
                <div key={area.key}>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">{area.label}</label>
                  <textarea
                    rows={area.rows}
                    value={cfgForm[area.key] || ''}
                    onChange={(e) => {
                      configFormDirty.current = true;
                      setCfgForm({ ...cfgForm, [area.key]: e.target.value });
                    }}
                    className="w-full bg-arena-950 border border-slate-700 rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider px-6 py-3 rounded text-sm transition-colors"
            >
              {saving ? 'Updating Sheet...' : 'Publish Changes to Live Site'}
            </button>
          </form>
        )}

        {tab === 'logs' && (
          <div className="space-y-3">
            <div className="grid gap-3 md:hidden">
              {data.logs.map((l) => (
                <article key={l.logId} className="rounded-lg border border-slate-800 bg-arena-900 p-3.5 text-xs">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
                    <dt className="text-slate-500">Time</dt>
                    <dd className="break-words font-mono text-slate-300">{l.timestamp}</dd>
                    <dt className="text-slate-500">Manager</dt>
                    <dd className="break-words text-slate-200">{l.manager}</dd>
                    <dt className="text-slate-500">Action</dt>
                    <dd className="break-words font-bold text-volt-400">{l.action}</dd>
                    <dt className="text-slate-500">Target</dt>
                    <dd className="break-words font-mono text-slate-300">{l.target}</dd>
                    <dt className="text-slate-500">Details</dt>
                    <dd className="break-words text-slate-400">{l.details}</dd>
                  </dl>
                </article>
              ))}
              {data.logs.length === 0 && (
                <p className="rounded-lg border border-slate-800 bg-arena-900 p-4 text-center text-sm text-slate-400">
                  No audit log entries yet.
                </p>
              )}
            </div>
            <div className="hidden overflow-x-auto rounded-lg border border-slate-800 bg-arena-900 md:block">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-arena-950 text-slate-400 uppercase">
                    <th className="p-3">Time</th>
                    <th className="p-3">Manager</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Target</th>
                    <th className="p-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.logs.map((l) => (
                    <tr key={l.logId}>
                      <td className="p-3 font-mono text-slate-400">{l.timestamp}</td>
                      <td className="p-3 text-slate-200">{l.manager}</td>
                      <td className="p-3 font-bold text-volt-400">{l.action}</td>
                      <td className="p-3 font-mono text-slate-300">{l.target}</td>
                      <td className="p-3 text-slate-400">{l.details}</td>
                    </tr>
                  ))}
                  {data.logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No audit log entries yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
