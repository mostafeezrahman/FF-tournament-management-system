'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LogOut,
  Download,
  Check,
  X,
  RefreshCw,
  KeyRound,
  Settings,
  Users,
  Activity,
} from 'lucide-react';
import { normalizeTournamentName } from '@/lib/types';

interface TeamRecord {
  registrationId: string;
  mode: string;
  teamName: string;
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
  teams: TeamRecord[];
  logs: { logId: string; manager: string; action: string; target: string; details: string; timestamp: string }[];
}

export default function ManagerDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'teams' | 'config' | 'room' | 'logs'>('teams');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const [cfgForm, setCfgForm] = useState<Record<string, string>>({});
  const [roomForm, setRoomForm] = useState({ roomId: '', password: '', releaseTime: '' });
  const [saving, setSaving] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/manager/overview', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/manager/login');
        return;
      }
      const json = await res.json();
      if (json.ok && json.data) {
        setData(json.data);
        setCfgForm({
          ...(json.data.config || {}),
          tournament_name: normalizeTournamentName(json.data.config?.tournament_name),
        });
        setRoomForm({
          roomId: json.data.room?.roomId || '',
          password: json.data.room?.password || '',
          releaseTime: json.data.room?.releaseTime || '',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // The dashboard must fetch its external overview once when the route mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOverview();
  }, [loadOverview]);

  const handleLogout = async () => {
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
    try {
      const res = await fetch('/api/manager/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: cfgForm }),
      });
      const json = await res.json();
      setBannerMsg(json.ok ? 'Tournament configuration saved to Google Sheet.' : `Error: ${json.error}`);
      if (json.ok) await loadOverview();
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
      <header className="border-b border-red-950/60 bg-arena-900">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-volt-400 block">
              ORGANIZER CONTROL ROOM
            </span>
            <span className="font-display text-lg font-bold uppercase text-white">
              {normalizeTournamentName(data.config.tournament_name)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-400">{data.manager.email}</span>
            <button
              type="button"
              onClick={loadOverview}
              title="Refresh from Google Sheet"
              className="p-2 rounded border border-slate-700 hover:border-volt-400 text-slate-300"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold uppercase px-3 py-2 rounded"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {bannerMsg && (
          <div className="bg-volt-500/15 border border-volt-400/40 text-zinc-100 px-4 py-3 rounded text-sm">
            {bannerMsg}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-arena-900 border border-zinc-800 rounded p-4">
            <div className="text-xs uppercase text-zinc-400">Pending Review</div>
            <div className="font-display text-3xl font-bold text-trophy-400 mt-1">{pendingCount}</div>
          </div>
          <div className="bg-arena-900 border border-zinc-800 rounded p-4">
            <div className="text-xs uppercase text-zinc-400">Approved Teams</div>
            <div className="font-display text-3xl font-bold text-emerald-400 mt-1">{approvedCount}</div>
          </div>
          <div className="bg-arena-900 border border-slate-800 rounded p-4">
            <div className="text-xs uppercase text-slate-400">Solo Slots</div>
            <div className="font-display text-2xl font-bold text-white mt-1">
              {data.slotCounts.SOLO || 0} / {data.config.max_slots_solo || 0}
            </div>
          </div>
          <div className="bg-arena-900 border border-slate-800 rounded p-4">
            <div className="text-xs uppercase text-slate-400">Duo Slots</div>
            <div className="font-display text-2xl font-bold text-white mt-1">
              {data.slotCounts.DUO || 0} / {data.config.max_slots_duo || 0}
            </div>
          </div>
          <div className="bg-arena-900 border border-slate-800 rounded p-4">
            <div className="text-xs uppercase text-slate-400">Squad Slots</div>
            <div className="font-display text-2xl font-bold text-white mt-1">
              {data.slotCounts.SQUAD || 0} / {data.config.max_slots_squad || 0}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {[
            { id: 'teams', label: 'Teams & Payments', icon: Users },
            { id: 'room', label: 'Room Credentials', icon: KeyRound },
            { id: 'config', label: 'Event Settings & Announcements', icon: Settings },
            { id: 'logs', label: 'Audit Logs', icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors ${
                  tab === item.id
                    ? 'bg-volt-500 text-white'
                    : 'bg-arena-900 text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'teams' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search team, TrxID, phone, or Reg ID..."
                  className="bg-arena-900 border border-slate-700 rounded px-3.5 py-2 text-sm text-white w-full sm:w-72 outline-none focus:border-volt-400"
                />
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  aria-label="Filter by mode"
                  className="bg-arena-900 border border-slate-700 rounded px-3 py-2 text-sm text-white"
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
                  className="bg-arena-900 border border-slate-700 rounded px-3 py-2 text-sm text-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <a
                href={`/api/manager/export?mode=${modeFilter}&status=${statusFilter}`}
                className="inline-flex items-center gap-2 bg-arena-800 hover:bg-arena-700 border border-slate-700 text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded text-white"
              >
                <Download className="w-4 h-4 text-volt-400" />
                Export CSV
              </a>
            </div>

            <div className="overflow-x-auto bg-arena-900 border border-slate-800 rounded-lg">
              <table className="w-full text-left text-sm border-collapse">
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
                        No teams match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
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
                { key: 'tournament_start_iso', label: 'Match Start ISO (Asia/Dhaka +06:00)' },
                { key: 'enabled_modes', label: 'Enabled Modes (e.g., SOLO,DUO,SQUAD)' },
                { key: 'prize_pool', label: 'Prize Pool Display Text' },
                { key: 'entry_fee_solo', label: 'Solo Entry Fee (BDT)' },
                { key: 'entry_fee_duo', label: 'Duo Entry Fee (BDT)' },
                { key: 'entry_fee_squad', label: 'Squad Entry Fee (BDT)' },
                { key: 'max_slots_solo', label: 'Max Solo Slots' },
                { key: 'max_slots_duo', label: 'Max Duo Slots' },
                { key: 'max_slots_squad', label: 'Max Squad Slots' },
                { key: 'bkash_number', label: 'Official bKash Number' },
                { key: 'nagad_number', label: 'Official Nagad Number' },
                { key: 'hero_banner_url', label: 'Hero Banner URL (HTTPS or /images/...)' },
                { key: 'event_logo_url', label: 'Event Logo URL (HTTPS or /images/...)' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">{field.label}</label>
                  <input
                    type="text"
                    value={cfgForm[field.key] || ''}
                    onChange={(e) => setCfgForm({ ...cfgForm, [field.key]: e.target.value })}
                    className="w-full bg-arena-950 border border-slate-700 rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              ))}
            </div>

            <div className="space-y-4">
              {[
                { key: 'announcement', label: 'Live Announcement Banner', rows: 2 },
                { key: 'description', label: 'Event Description', rows: 2 },
                { key: 'payment_instructions', label: 'Payment Instructions', rows: 3 },
                { key: 'rules_text', label: 'Tournament Rules', rows: 4 },
                { key: 'contact_info', label: 'Organizer Contact / Support Info', rows: 2 },
              ].map((area) => (
                <div key={area.key}>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">{area.label}</label>
                  <textarea
                    rows={area.rows}
                    value={cfgForm[area.key] || ''}
                    onChange={(e) => setCfgForm({ ...cfgForm, [area.key]: e.target.value })}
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
          <div className="bg-arena-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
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
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
