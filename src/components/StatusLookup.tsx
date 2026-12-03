'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Lock, Unlock, AlertCircle, KeyRound, Download } from 'lucide-react';
import { StatusLookupResult } from '@/lib/types';
import { normalizeBdPhone } from '@/lib/validation';

export function StatusLookup() {
  const [teamCode, setTeamCode] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StatusLookupResult | null>(null);

  const [roomCreds, setRoomCreds] = useState<{ roomId: string; password: string } | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setRoomCreds(null);
    setRoomError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/public/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamCode, leaderPhone: normalizeBdPhone(leaderPhone) || leaderPhone }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Unable to verify registration.');
      } else {
        setResult({ ...json.data, teamCode: teamCode.trim().toUpperCase() });
      }
    } catch {
      setError('Network error while checking status.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockRoom = async () => {
    setRoomError(null);
    setLoadingRoom(true);
    try {
      const res = await fetch('/api/public/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamCode, leaderPhone: normalizeBdPhone(leaderPhone) || leaderPhone }),
      });
      const json = await res.json();
      if (!json.ok) {
        setRoomError(json.error || 'Room credentials are currently locked.');
      } else {
        setRoomCreds(json.data);
      }
    } catch {
      setRoomError('Network error while requesting room credentials.');
    } finally {
      setLoadingRoom(false);
    }
  };

  return (
    <div id="lookup" className="bg-arena-900 border border-red-950/60 rounded-lg p-5 sm:p-8 space-y-6">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">PLAYER PORTAL</span>
        <h2 className="font-display text-2xl sm:text-3xl uppercase font-bold text-white">
          Team Status & Room Credentials
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Enter your one-time Team Code and registered captain mobile number.
        </p>
      </div>

      <form onSubmit={handleLookup} className="grid sm:grid-cols-3 gap-3">
        <input
          type="text"
          required
          value={teamCode}
          onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
          placeholder="Team Code (e.g., FF-XXXX-XXXX)"
          aria-label="Team Code"
          className="bg-arena-950 border border-zinc-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white font-mono uppercase outline-none"
        />
        <input
          type="tel"
          required
          value={leaderPhone}
          onChange={(e) => setLeaderPhone(e.target.value)}
          onBlur={(e) => {
            const normalizedPhone = normalizeBdPhone(e.target.value);
            if (normalizedPhone) setLeaderPhone(normalizedPhone);
          }}
          placeholder="Registered Phone (01XXXXXXXXX)"
          aria-label="Registered Phone Number"
          className="bg-arena-950 border border-zinc-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 bg-volt-500 hover:bg-volt-400 disabled:opacity-50 text-white font-display font-bold uppercase tracking-wider px-5 py-2.5 rounded transition-colors"
        >
          <Search className="w-4 h-4" />
          {loading ? 'Checking...' : 'Check Status'}
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 text-sm text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {result.payment.status === 'APPROVED' && (
            <div className="print-download-actions flex justify-end">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded bg-volt-500 px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-volt-400"
              >
                <Download className="h-4 w-4" />
                Download Approved Team PDF
              </button>
            </div>
          )}

          <div className="bg-arena-950 border border-slate-800 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="text-xs font-mono text-slate-400">{result.registrationId} • {result.mode}</div>
              <h3 className="font-display text-2xl font-bold text-white uppercase">{result.teamName}</h3>
            </div>
            <span
              className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wider border ${
                result.payment.status === 'APPROVED'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40'
                  : result.payment.status === 'REJECTED'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                  : 'bg-trophy-500/20 text-trophy-400 border-trophy-400/40'
              }`}
            >
              PAYMENT: {result.payment.status}
            </span>
          </div>

          {result.payment.status === 'REJECTED' && result.payment.rejectionReason && (
            <div className="bg-rose-950/50 border border-rose-500/30 rounded p-3 text-sm text-rose-200">
              <strong>Rejection Reason:</strong> {result.payment.rejectionReason}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs uppercase text-slate-400">Payment Claim</div>
              <div className="text-slate-200 mt-1">
                {result.payment.method} • {result.payment.amount} BDT • TrxID:{' '}
                <span className="font-mono">{result.payment.transactionId}</span>
              </div>
            </div>
            <div>
              <div className="text-xs uppercase text-slate-400">Registered Roster</div>
              <ul className="text-slate-200 mt-1 space-y-0.5">
                {result.players.map((p, idx) => (
                  <li key={idx}>
                    {p.name} <span className="font-mono text-xs text-slate-400">({p.uid})</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4">
            {result.payment.status !== 'APPROVED' ? (
              <div className="flex items-center gap-2.5 text-sm text-slate-400">
                <Lock className="w-4 h-4 text-slate-500" />
                <span>Room ID & Password unlock here once your payment is approved and release time arrives.</span>
              </div>
            ) : roomCreds ? (
              <div className="bg-arena-900 border border-emerald-400/50 rounded-lg p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-widest">
                  <Unlock className="w-4 h-4" />
                  Official Custom Room Credentials
                </div>
                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-arena-950 px-3 py-2 rounded border border-slate-800">
                    <span className="text-xs text-slate-400 block">ROOM ID</span>
                    <span className="font-mono text-lg font-bold text-white">{roomCreds.roomId}</span>
                  </div>
                  <div className="bg-arena-950 px-3 py-2 rounded border border-slate-800">
                    <span className="text-xs text-slate-400 block">PASSWORD</span>
                    <span className="font-mono text-lg font-bold text-trophy-400">{roomCreds.password}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={loadingRoom}
                  onClick={handleUnlockRoom}
                  className="inline-flex items-center gap-2 bg-trophy-400 hover:bg-trophy-500 text-arena-950 font-display font-bold uppercase tracking-wider px-5 py-2.5 rounded text-sm"
                >
                  <KeyRound className="w-4 h-4" />
                  {loadingRoom ? 'Verifying Release Time...' : 'Retrieve Room ID & Password'}
                </button>
                {roomError && <p className="text-xs text-amber-300">{roomError}</p>}
              </div>
            )}
          </div>
          </div>

          {result.payment.status === 'APPROVED' && typeof document !== 'undefined' &&
            createPortal(
              <div className="team-details-print hidden">
                <header className="border-b-2 border-slate-400 pb-4">
                  <p className="text-sm font-bold uppercase tracking-widest">{result.roomState.tournamentName || 'Free Fire Tournament'}</p>
                  <h1 className="mt-2 text-2xl font-bold uppercase">Approved Team Registration</h1>
                  <p className="mt-1 text-sm">Organizer payment approval: APPROVED</p>
                </header>

                <section className="mt-5">
                  <h2 className="mb-3 text-lg font-bold uppercase">Team Details</h2>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    <div><dt className="font-bold">Team Name</dt><dd>{result.teamName}</dd></div>
                    <div><dt className="font-bold">Game Mode</dt><dd>{result.mode}</dd></div>
                    <div><dt className="font-bold">Private Team Code</dt><dd className="font-mono">{result.teamCode}</dd></div>
                    <div><dt className="font-bold">Registration ID</dt><dd className="font-mono">{result.registrationId}</dd></div>
                    <div><dt className="font-bold">Captain</dt><dd>{result.leaderName}</dd></div>
                    <div><dt className="font-bold">Captain Phone</dt><dd className="font-mono">{result.leaderPhone}</dd></div>
                    <div className="col-span-2"><dt className="font-bold">Registered</dt><dd>{result.createdTime || '—'}</dd></div>
                  </dl>
                </section>

                <section className="mt-5 border-t border-slate-300 pt-4">
                  <h2 className="mb-3 text-lg font-bold uppercase">Registered Roster</h2>
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-400 text-left">
                        <th className="py-2 pr-3">Slot</th>
                        <th className="py-2 pr-3">Player Name</th>
                        <th className="py-2">Free Fire UID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.players.map((player, index) => (
                        <tr key={`${player.uid}-${index}`} className="border-b border-slate-200">
                          <td className="py-2 pr-3">{index + 1}</td>
                          <td className="py-2 pr-3">{player.name}</td>
                          <td className="py-2 font-mono">{player.uid}</td>
                        </tr>
                      ))}
                      {(result.subName || result.subUid) && (
                        <tr className="border-b border-slate-200">
                          <td className="py-2 pr-3">Substitute</td>
                          <td className="py-2 pr-3">{result.subName || '—'}</td>
                          <td className="py-2 font-mono">{result.subUid || '—'}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </section>

                <section className="mt-5 border-t border-slate-300 pt-4">
                  <h2 className="mb-3 text-lg font-bold uppercase">Payment Approval</h2>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    <div><dt className="font-bold">Status</dt><dd>APPROVED</dd></div>
                    <div><dt className="font-bold">Payment ID</dt><dd className="font-mono">{result.payment.paymentId || '—'}</dd></div>
                    <div><dt className="font-bold">Payment Method</dt><dd>{result.payment.method || '—'}</dd></div>
                    <div><dt className="font-bold">Amount</dt><dd>{result.payment.amount} BDT</dd></div>
                    <div><dt className="font-bold">Sender Phone</dt><dd className="font-mono">{result.payment.senderPhone || '—'}</dd></div>
                    <div className="col-span-2"><dt className="font-bold">Transaction ID</dt><dd className="break-all font-mono">{result.payment.transactionId || '—'}</dd></div>
                  </dl>
                </section>

                <section className="mt-5 border-t border-slate-300 pt-4">
                  <h2 className="mb-3 text-lg font-bold uppercase">Room Information</h2>
                  {roomCreds ? (
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      <div><dt className="font-bold">Room ID</dt><dd className="font-mono">{roomCreds.roomId}</dd></div>
                      <div><dt className="font-bold">Password</dt><dd className="font-mono">{roomCreds.password}</dd></div>
                    </dl>
                  ) : (
                    <div className="text-sm">
                      <p>Room credentials have not been released. Check Team Status again when the organizer announces the release.</p>
                      {result.roomState.releaseTime && <p className="mt-1">Scheduled release: {result.roomState.releaseTime}</p>}
                    </div>
                  )}
                </section>

                <footer className="mt-6 border-t border-slate-300 pt-3 text-xs">
                  Keep your private Team Code secure. This document contains the roster and registration details verified by the organizer.
                </footer>
              </div>,
              document.body
            )}
        </div>
      )}
    </div>
  );
}
