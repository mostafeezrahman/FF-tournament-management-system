'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Lock, Unlock, AlertCircle, KeyRound, Download } from 'lucide-react';
import { StatusLookupResult } from '@/lib/types';
import { normalizeBdPhone } from '@/lib/validation';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';

function formatBangladeshDateTime(value: string | undefined, locale: 'en' | 'bn'): string {
  if (!value) return translate(locale, 'Not available');

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return translate(locale, 'Not available');

  const formattedDateTime = new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  }).format(date);

  return `${formattedDateTime} · ${translate(locale, 'Bangladesh time (UTC+06:00)')}`;
}

export function StatusLookup() {
  const { locale } = usePublicLocale();
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
  const [teamCode, setTeamCode] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StatusLookupResult | null>(null);

  const [roomCreds, setRoomCreds] = useState<{ roomId: string; password: string } | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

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

  const handleDownloadPdf = async () => {
    setPdfError(null);
    setDownloadingPdf(true);

    try {
      const element = document.querySelector<HTMLElement>('.team-details-print');
      if (!element) throw new Error('Approved team details are unavailable.');

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      await document.fonts.ready;
      const canvas = await html2canvas(element, {
        scale: 2,
        width: 760,
        windowWidth: 800,
        windowHeight: Math.max(1000, element.scrollHeight),
        useCORS: true,
        backgroundColor: '#ffffff',
        scrollY: 0,
        onclone: (_document, clonedElement) => {
          clonedElement.style.position = 'fixed';
          clonedElement.style.top = '0';
          clonedElement.style.left = '0';
          clonedElement.style.opacity = '1';

          if (clonedElement.scrollHeight === 0) {
            throw new Error('Approved team details rendered without content.');
          }
        },
      });

      if (canvas.width === 0 || canvas.height === 0) {
        throw new Error('Approved team details rendered as an empty image.');
      }

      const context = canvas.getContext('2d');
      if (!context) throw new Error('Unable to verify the generated PDF content.');
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let visiblePixelCount = 0;
      for (let index = 0; index < pixels.length; index += 16) {
        if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) {
          visiblePixelCount += 1;
        }
      }
      if (visiblePixelCount < 50) throw new Error('Approved team PDF capture is blank.');

      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const margin = 10;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const contentWidth = pageWidth - margin * 2;
      const imageHeight = canvas.height * contentWidth / canvas.width;
      const pageContentHeight = pageHeight - margin * 2;
      const image = canvas.toDataURL('image/jpeg', 0.98);

      pdf.addImage(image, 'JPEG', margin, margin, contentWidth, imageHeight);
      let remainingHeight = imageHeight - pageContentHeight;
      while (remainingHeight > 0) {
        const imageTop = margin - (imageHeight - remainingHeight);
        pdf.addPage();
        pdf.addImage(image, 'JPEG', margin, imageTop, contentWidth, imageHeight);
        remainingHeight -= pageContentHeight;
      }

      const pdfBlob = pdf.output('blob');
      if (pdfBlob.size < 1024) throw new Error('Generated PDF file is empty or incomplete.');

      const downloadUrl = URL.createObjectURL(pdfBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = `${result?.teamCode.toLowerCase() || 'approved-team'}.pdf`;
      downloadLink.style.display = 'none';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
    } catch (downloadError) {
      console.error('Failed to generate approved team PDF.', downloadError);
      setPdfError('Unable to download the PDF. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div id="lookup" className="bg-arena-900 border border-red-950/60 rounded-lg p-5 sm:p-8 space-y-6">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">{t('PLAYER PORTAL')}</span>
        <h2 className="font-display text-2xl sm:text-3xl uppercase font-bold text-white">
          {t('Team Status & Room Credentials')}
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          {t('Enter your one-time Team Code and registered captain mobile number.')}
        </p>
      </div>

      <form onSubmit={handleLookup} className="grid sm:grid-cols-3 gap-3">
        <input
          type="text"
          required
          value={teamCode}
          onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
          placeholder={t('Team Code (e.g., FF-XXXX-XXXX)')}
          aria-label={t('Team Code')}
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
          placeholder={t('Registered Phone (01XXXXXXXXX)')}
          aria-label={t('Registered Phone Number')}
          className="bg-arena-950 border border-zinc-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 bg-volt-500 hover:bg-volt-400 disabled:opacity-50 text-white font-display font-bold uppercase tracking-wider px-5 py-2.5 rounded transition-colors"
        >
          <Search className="w-4 h-4" />
          {loading ? t('Checking...') : t('Check Status')}
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 text-sm text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{t(error)}</span>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {result.payment.status === 'APPROVED' && (
            <div className="print-download-actions flex flex-col items-end">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-2 rounded bg-volt-500 px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-volt-400 disabled:cursor-wait disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {downloadingPdf ? t('Preparing PDF...') : t('Download Approved Team PDF')}
              </button>
              {pdfError && <p role="alert" className="mt-2 text-right text-sm text-rose-300">{t(pdfError)}</p>}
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
              {t('PAYMENT: {status}', { status: t(result.payment.status) })}
            </span>
          </div>

          {result.payment.status === 'REJECTED' && result.payment.rejectionReason && (
            <div className="bg-rose-950/50 border border-rose-500/30 rounded p-3 text-sm text-rose-200">
              <strong>{t('Rejection Reason:')}</strong> {result.payment.rejectionReason}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs uppercase text-slate-400">{t('Payment Claim')}</div>
              <div className="text-slate-200 mt-1">
                {result.payment.method} • {result.payment.amount} BDT • TrxID:{' '}
                <span className="font-mono">{result.payment.transactionId}</span>
              </div>
            </div>
            <div>
              <div className="text-xs uppercase text-slate-400">{t('Registered Roster')}</div>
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
                <span>{t('Room ID & Password unlock here once your payment is approved and release time arrives.')}</span>
              </div>
            ) : roomCreds ? (
              <div className="bg-arena-900 border border-emerald-400/50 rounded-lg p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-widest">
                  <Unlock className="w-4 h-4" />
                  {t('Official Custom Room Credentials')}
                </div>
                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-arena-950 px-3 py-2 rounded border border-slate-800">
                    <span className="text-xs text-slate-400 block">{t('ROOM ID')}</span>
                    <span className="font-mono text-lg font-bold text-white">{roomCreds.roomId}</span>
                  </div>
                  <div className="bg-arena-950 px-3 py-2 rounded border border-slate-800">
                    <span className="text-xs text-slate-400 block">{t('PASSWORD')}</span>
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
              {loadingRoom ? t('Verifying Release Time...') : t('Retrieve Room ID & Password')}
                </button>
                {roomError && <p className="text-xs text-amber-300">{t(roomError)}</p>}
              </div>
            )}
          </div>
          </div>

          {result.payment.status === 'APPROVED' && typeof document !== 'undefined' &&
            createPortal(
              <div className="team-details-print" aria-hidden="true">
                <header className="pdf-header">
                  <p className="pdf-eyebrow">{result.roomState.tournamentName || 'Free Fire Tournament'}</p>
                  <h1 className="pdf-title">{t('Approved Team Registration')}</h1>
                  <div className="pdf-status">{t('Payment approved')}</div>
                  <p className="pdf-caption">{t('Official registration details for your tournament team')}</p>
                </header>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">{t('Team details')}</h2>
                  <dl className="pdf-details-grid">
                    <div><dt>{t('Team name')}</dt><dd>{result.teamName}</dd></div>
                    <div><dt>{t('Game mode')}</dt><dd>{result.mode}</dd></div>
                    <div><dt>{t('Private team code')}</dt><dd className="pdf-monospace">{result.teamCode}</dd></div>
                    <div><dt>{t('Registration ID')}</dt><dd className="pdf-monospace">{result.registrationId}</dd></div>
                    <div><dt>{t('Team captain')}</dt><dd>{result.leaderName}</dd></div>
                    <div><dt>{t('Captain phone')}</dt><dd className="pdf-monospace">{result.leaderPhone}</dd></div>
                    <div className="pdf-detail-wide"><dt>{t('Registration date and time')}</dt><dd>{formatBangladeshDateTime(result.createdTime, locale)}</dd></div>
                  </dl>
                </section>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">{t('Registered players')}</h2>
                  <table className="pdf-roster">
                    <thead>
                      <tr>
                        <th>{t('Slot')}</th>
                        <th>{t('In-game name')}</th>
                        <th>{t('Free Fire UID')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.players.map((player, index) => (
                        <tr key={`${player.uid}-${index}`}>
                          <td>{index + 1}</td>
                          <td>{player.name}</td>
                          <td className="pdf-monospace">{player.uid}</td>
                        </tr>
                      ))}
                      {(result.subName || result.subUid) && (
                        <tr>
                          <td>{t('Substitute')}</td>
                          <td>{result.subName || '—'}</td>
                          <td className="pdf-monospace">{result.subUid || '—'}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </section>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">{t('Payment details')}</h2>
                  <dl className="pdf-payment-summary">
                    <div><dt>{t('Approval status')}</dt><dd>{t('APPROVED')}</dd></div>
                    <div>
                      <dt>{t('Payment claim')}</dt>
                      <dd>
                        {result.payment.method || '—'} • {result.payment.amount} BDT • TrxID:{' '}
                        <span className="pdf-monospace">{result.payment.transactionId || '—'}</span>
                      </dd>
                    </div>
                  </dl>
                  <dl className="pdf-details-grid">
                    <div><dt>{t('Payment reference')}</dt><dd className="pdf-monospace">{result.payment.paymentId || '—'}</dd></div>
                    <div><dt>{t('Sender phone')}</dt><dd className="pdf-monospace">{result.payment.senderPhone || '—'}</dd></div>
                  </dl>
                </section>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">{t('Room information')}</h2>
                  {roomCreds ? (
                    <dl className="pdf-details-grid">
                      <div><dt>{t('Room ID')}</dt><dd className="pdf-monospace">{roomCreds.roomId}</dd></div>
                      <div><dt>{t('Room password')}</dt><dd className="pdf-monospace">{roomCreds.password}</dd></div>
                    </dl>
                  ) : (
                    <div className="pdf-room-note">
                      <p>{t('Room details are not available yet. Please check the player portal again at the scheduled release time.')}</p>
                      {result.roomState.releaseTime && (
                        <p className="pdf-release-time">
                          <strong>{t('Scheduled release:')}</strong> {formatBangladeshDateTime(result.roomState.releaseTime, locale)}
                        </p>
                      )}
                    </div>
                  )}
                </section>

                <footer className="pdf-footer">
                  {t('Keep your private team code secure. This document contains personal registration information verified by the tournament organizer.')}
                </footer>
              </div>,
              document.body
            )}
        </div>
      )}
    </div>
  );
}
