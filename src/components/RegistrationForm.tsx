'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Copy, AlertTriangle, ArrowRight, ArrowLeft } from 'lucide-react';
import {
  GameMode,
  normalizeWalletNumber,
  PaymentMethod,
  PlayerEntry,
  PublicTournamentConfig,
} from '@/lib/types';
import { validateRegistrationPayload, validateSubstitutePlayer } from '@/lib/validation';

interface RegistrationReceipt {
  registrationId: string;
  paymentId: string;
  teamCode: string;
  mode: GameMode;
  teamName: string;
  amount: number;
  leaderPhone: string;
}

const REGISTRATION_RECEIPT_STORAGE_KEY = 'bbc-registration-receipt';

function isRegistrationReceipt(value: unknown): value is RegistrationReceipt {
  if (!value || typeof value !== 'object') return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.registrationId === 'string' &&
    typeof receipt.paymentId === 'string' &&
    typeof receipt.teamCode === 'string' &&
    receipt.teamCode.trim().length > 0 &&
    ['SOLO', 'DUO', 'SQUAD'].includes(String(receipt.mode)) &&
    typeof receipt.teamName === 'string' &&
    typeof receipt.amount === 'number' &&
    typeof receipt.leaderPhone === 'string'
  );
}

export function RegistrationForm({ config }: { config: PublicTournamentConfig }) {
  const defaultMode = config.enabledModes[0] || 'SQUAD';
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mode, setMode] = useState<GameMode>(defaultMode);
  const [teamName, setTeamName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [players, setPlayers] = useState<PlayerEntry[]>([
    { name: '', uid: '' },
    { name: '', uid: '' },
    { name: '', uid: '' },
    { name: '', uid: '' },
  ]);
  const [subName, setSubName] = useState('');
  const [subUid, setSubUid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BKASH');
  const [senderPhone, setSenderPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [receiptWarning, setReceiptWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);
  const [receiptRestored, setReceiptRestored] = useState(false);

  const requiredCount = mode === 'SOLO' ? 1 : mode === 'DUO' ? 2 : 4;
  const activePlayers = players.slice(0, requiredCount);
  const expectedFee = config.fees[mode] || 0;

  useEffect(() => {
    try {
      const savedReceipt = sessionStorage.getItem(REGISTRATION_RECEIPT_STORAGE_KEY);
      if (savedReceipt) {
        const parsedReceipt: unknown = JSON.parse(savedReceipt);
        if (isRegistrationReceipt(parsedReceipt)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setReceipt(parsedReceipt);
          setStep(4);
        } else {
          console.error('Saved registration receipt has an invalid format.');
          sessionStorage.removeItem(REGISTRATION_RECEIPT_STORAGE_KEY);
          setReceiptWarning('A saved registration receipt could not be restored. Use your copied Team Code if you have one.');
        }
      }
    } catch (storageError) {
      console.error('Unable to restore the saved registration receipt.', storageError);
      setReceiptWarning('This browser could not restore your saved receipt. Use your copied Team Code if you have one.');
    } finally {
      setReceiptRestored(true);
    }
  }, []);

  const updatePlayer = (index: number, field: 'name' | 'uid', val: string) => {
    setPlayers((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: val };
      return next;
    });
  };

  const handleSubmit = async () => {
    setError(null);
    setReceiptWarning(null);
    const payload = {
      mode,
      teamName: mode === 'SOLO' ? activePlayers[0]?.name || '' : teamName,
      leaderName,
      leaderPhone,
      players: activePlayers,
      subName,
      subUid,
      paymentMethod,
      senderPhone,
      transactionId,
      amount: expectedFee,
    };

    const clientErr = validateRegistrationPayload(payload);
    if (clientErr) {
      setError(clientErr);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Registration failed.');
      } else if (typeof json.data?.teamCode !== 'string' || !json.data.teamCode.trim()) {
        setError(
          'Your registration was received, but a Team Code was not returned. Do not submit again; please contact the organizer.'
        );
      } else {
        const newReceipt: RegistrationReceipt = {
          ...json.data,
          teamCode: json.data.teamCode.trim(),
          leaderPhone,
        };
        setReceipt(newReceipt);
        try {
          sessionStorage.setItem(REGISTRATION_RECEIPT_STORAGE_KEY, JSON.stringify(newReceipt));
        } catch (storageError) {
          console.error('Unable to save the registration receipt in this browser session.', storageError);
          setReceiptWarning('Registration succeeded, but this browser could not save your receipt. Copy your Team Code before leaving or refreshing.');
        }
        setStep(4);
      }
    } catch {
      setError('Network error while submitting registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyTeamCode = async () => {
    if (!receipt?.teamCode) return;
    await navigator.clipboard.writeText(receipt.teamCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (!receiptRestored) {
    return (
      <div role="status" className="bg-arena-900 border border-red-500/25 rounded-lg p-5 sm:p-8 text-sm text-slate-300">
        Checking for a saved registration receipt...
      </div>
    );
  }

  return (
    <div className="bg-arena-900 border border-red-500/25 rounded-lg p-5 sm:p-8 space-y-6">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">
            STEP {step} OF 4
          </span>
          <h2 className="font-display text-2xl sm:text-3xl uppercase font-bold text-white">
            {step === 1 && 'Select Mode & Roster'}
            {step === 2 && 'Review Team Details'}
            {step === 3 && 'Submit Payment Claim'}
            {step === 4 && 'Registration Submitted'}
          </h2>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase text-zinc-400">Entry Fee</div>
          <div className="font-display text-xl font-bold text-trophy-400">{expectedFee} BDT</div>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded text-sm">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {receiptWarning && (
        <div role="status" className="bg-amber-950/60 border border-amber-500/40 text-amber-100 px-4 py-3 rounded text-sm">
          {receiptWarning}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              1. Choose Enabled Mode
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(['SOLO', 'DUO', 'SQUAD'] as GameMode[]).map((m) => {
                const enabled = config.enabledModes.includes(m);
                const left = Math.max(0, (config.maxSlots[m] || 0) - (config.registeredCounts[m] || 0));
                const full = left === 0;
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!enabled || full}
                    onClick={() => setMode(m)}
                    className={`p-3 rounded border text-left transition-colors ${
                      mode === m
                        ? 'bg-volt-500/15 border-volt-400 text-white'
                        : 'bg-arena-950 border-slate-800 text-slate-400 hover:border-slate-600'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <div className="font-display text-lg font-bold">{m}</div>
                    <div className="text-xs text-trophy-400 font-semibold">{config.fees[m]} BDT</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {!enabled ? 'Disabled' : full ? 'Full' : `${left} slots left`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {mode !== 'SOLO' && (
            <div>
              <label htmlFor="teamName" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Team Name *
              </label>
              <input
                id="teamName"
                type="text"
                maxLength={40}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g., Baliadangi Warriors"
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="leaderName" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                {mode === 'SOLO' ? 'Player Real Name *' : 'Team Captain Name *'}
              </label>
              <input
                id="leaderName"
                type="text"
                maxLength={40}
                value={leaderName}
                onChange={(e) => setLeaderName(e.target.value)}
                placeholder="Full name"
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="leaderPhone" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Captain Phone (Bangladesh) *
              </label>
              <input
                id="leaderPhone"
                type="tel"
                maxLength={14}
                value={leaderPhone}
                onChange={(e) => setLeaderPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Starting Roster ({requiredCount} {requiredCount === 1 ? 'Player' : 'Players'}) *
            </div>
            {activePlayers.map((p, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-arena-950/70 p-3 rounded border border-slate-800">
                <input
                  type="text"
                  maxLength={40}
                  value={p.name}
                  onChange={(e) => updatePlayer(idx, 'name', e.target.value)}
                  placeholder={`Player ${idx + 1} In-Game Name (IGN)`}
                  aria-label={`Player ${idx + 1} In-Game Name`}
                  className="bg-arena-900 border border-slate-700 focus:border-volt-400 rounded px-3 py-2 text-sm text-white outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={p.uid}
                  onChange={(e) => updatePlayer(idx, 'uid', e.target.value)}
                  placeholder={`Player ${idx + 1} Free Fire UID (8–12 digits)`}
                  aria-label={`Player ${idx + 1} Free Fire UID`}
                  className="bg-arena-900 border border-slate-700 focus:border-volt-400 rounded px-3 py-2 text-sm text-white font-mono outline-none"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Substitute Player (Required for every mode)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="subName" className="mb-1 block text-xs font-semibold text-slate-300">
                  Substitute IGN *
                </label>
                <input
                  id="subName"
                  type="text"
                  required
                  maxLength={40}
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Substitute in-game name"
                  className="bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label htmlFor="subUid" className="mb-1 block text-xs font-semibold text-slate-300">
                  Substitute UID *
                </label>
                <input
                  id="subUid"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={12}
                  value={subUid}
                  onChange={(e) => setSubUid(e.target.value)}
                  placeholder="8–12 digit Free Fire UID"
                  className="bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3 py-2 text-sm text-white font-mono outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => {
                const substituteError = validateSubstitutePlayer(subName, subUid, activePlayers);
                if (substituteError) {
                  setError(substituteError);
                  return;
                }
                setError(null);
                setStep(2);
              }}
              className="inline-flex items-center gap-2 bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider px-6 py-2.5 rounded transition-colors"
            >
              Review Roster
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="bg-arena-950 border border-zinc-800 rounded p-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-400">Mode:</span>
              <span className="font-bold text-volt-400">{mode}</span>
            </div>
            {mode !== 'SOLO' && (
              <div className="flex justify-between">
                <span className="text-zinc-400">Team Name:</span>
                <span className="font-semibold text-white">{teamName || '—'}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zinc-400">Captain & Phone:</span>
              <span className="font-semibold text-white">{leaderName} ({leaderPhone})</span>
            </div>
            <div className="border-t border-zinc-800 pt-2">
              <div className="text-xs uppercase text-zinc-400 mb-1.5">Players</div>
              <ul className="space-y-1">
                {activePlayers.map((p, i) => (
                  <li key={i} className="flex justify-between text-zinc-200">
                    <span>{i + 1}. {p.name || 'Missing IGN'}</span>
                    <span className="font-mono text-xs text-zinc-400">UID: {p.uid || 'Missing'}</span>
                  </li>
                ))}
                <li className="flex justify-between text-zinc-300 pt-1 border-t border-zinc-800/70">
                  <span>Substitute: {subName}</span>
                  <span className="font-mono text-xs text-zinc-400">UID: {subUid}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-white px-4 py-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Edit Details
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(3);
              }}
              className="inline-flex items-center gap-2 bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider px-6 py-2.5 rounded transition-colors"
            >
              Proceed to Payment
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div className="bg-arena-950 border border-trophy-400/30 rounded p-4 space-y-2.5 text-sm">
            <div className="font-display uppercase tracking-wider text-trophy-400 font-bold">
              Payment Instructions — Send Exactly {expectedFee} BDT
            </div>
            <p className="text-slate-300 whitespace-pre-line">{config.paymentInstructions}</p>
            <div className="grid sm:grid-cols-2 gap-2.5 pt-2">
              <div className="flex items-center justify-between gap-3 bg-arena-900 border border-slate-800 rounded px-3 py-2">
                <div className="min-w-0">
                  <span className="text-xs uppercase text-slate-400 font-bold block">Official payment number</span>
                  <span className="mt-1 block font-mono text-lg font-bold tracking-wider text-white">
                    {normalizeWalletNumber(config.bkashNumber) || 'Not configured'}
                  </span>
                </div>
                <span className="flex h-10 w-[72px] shrink-0 items-center justify-center overflow-hidden rounded bg-white">
                  <Image
                    src="/images/payment_methods/bkash2848.jpg"
                    alt="bKash"
                    width={135}
                    height={90}
                    unoptimized
                    loading="eager"
                    className="h-full w-full object-contain"
                  />
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-arena-900 border border-slate-800 rounded px-3 py-2">
                <div className="min-w-0">
                  <span className="text-xs uppercase text-slate-400 font-bold block">Official payment number</span>
                  <span className="mt-1 block font-mono text-lg font-bold tracking-wider text-white">
                    {normalizeWalletNumber(config.nagadNumber) || 'Not configured'}
                  </span>
                </div>
                <span className="flex h-10 w-[72px] shrink-0 items-center justify-center overflow-hidden rounded bg-white">
                  <Image
                    src="/images/payment_methods/Nagad-Horizontal-Logo.wine.svg"
                    alt="Nagad"
                    width={145}
                    height={70}
                    unoptimized
                    loading="eager"
                    className="h-full w-full object-contain"
                  />
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Payment Wallet Used *
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['BKASH', 'NAGAD'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  aria-label={`Pay with ${m === 'BKASH' ? 'bKash' : 'Nagad'}`}
                  aria-pressed={paymentMethod === m}
                  className={`flex items-center justify-center py-2.5 px-4 rounded border ${
                    paymentMethod === m
                      ? 'bg-volt-500/15 border-volt-400 text-white'
                      : 'bg-arena-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <span className="flex h-9 w-[76px] items-center justify-center overflow-hidden rounded bg-white">
                    <Image
                      src={
                        m === 'BKASH'
                          ? '/images/payment_methods/bkash2848.jpg'
                          : '/images/payment_methods/Nagad-Horizontal-Logo.wine.svg'
                      }
                      alt=""
                      width={145}
                      height={90}
                      unoptimized
                      loading="eager"
                      className="h-full w-full object-contain"
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="senderPhone" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Sender Mobile Number *
              </label>
              <input
                id="senderPhone"
                type="tel"
                maxLength={14}
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="trxId" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Transaction ID (TrxID) *
              </label>
              <input
                id="trxId"
                type="text"
                maxLength={20}
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                placeholder="e.g., BHG78K9L2P"
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white font-mono uppercase outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Note: All payments are manually verified by organizers against official wallet statements before approval.
          </p>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white px-4 py-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 bg-volt-500 hover:bg-volt-400 disabled:opacity-50 text-white font-display font-bold uppercase tracking-wider px-6 py-3 rounded transition-colors"
            >
              {submitting ? 'Submitting Claim...' : 'Submit Registration & Claim'}
            </button>
          </div>
        </div>
      )}

      {step === 4 && receipt && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 text-emerald-400">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <h3 className="font-display text-xl uppercase font-bold text-white">
                Slot Reserved — Payment Pending Review
              </h3>
              <p className="text-xs text-zinc-400">Registration ID: {receipt.registrationId}</p>
            </div>
          </div>

          <div className="bg-arena-950 border-2 border-trophy-400/60 rounded-lg p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-trophy-400">
            Your Private Team Code
            </div>
            <div className="flex items-center justify-between gap-3 bg-arena-900 border border-zinc-700 rounded px-4 py-3">
              <code className="font-mono text-xl sm:text-2xl font-bold text-white tracking-wider">
                {receipt.teamCode}
              </code>
              <button
                type="button"
                onClick={copyTeamCode}
                className="inline-flex items-center gap-1.5 bg-volt-500 hover:bg-volt-400 text-white text-xs font-bold uppercase px-3 py-2 rounded transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This code is saved in this browser tab and will remain available after a refresh. It is also available to organizers in the Control Room. Copy it somewhere safe in case you switch devices or close this tab. You need this Team Code and your registered phone number ({receipt.leaderPhone}) to check approval status and unlock the Room ID & Password.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
