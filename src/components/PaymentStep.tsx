'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Copy,
  Hash,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { GameMode, normalizeWalletNumber, PaymentMethod, PublicTournamentConfig } from '@/lib/types';
import { isValidTrxId, normalizeBdPhone } from '@/lib/validation';
import { getSupportLinks, SupportIcon } from './TournamentRulesPayment';
import styles from './PaymentStep.module.css';

interface PaymentStepProps {
  config: PublicTournamentConfig;
  mode: GameMode;
  teamName: string;
  leaderName: string;
  expectedFee: number;
  paymentMethod: PaymentMethod;
  senderPhone: string;
  transactionId: string;
  error: string | null;
  submitting: boolean;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onSenderPhoneChange: (value: string) => void;
  onTransactionIdChange: (value: string) => void;
  onClearError: () => void;
  onBack: () => void;
  onSubmit: () => void;
}

interface WalletOption {
  id: PaymentMethod;
  name: string;
  logo: string;
  accent: string;
  coverLogo?: boolean;
}

const WALLETS: WalletOption[] = [
  {
    id: 'BKASH',
    name: 'bKash',
    logo: '/images/payment_methods/bkash2848.jpg',
    accent: '#e2136e',
    coverLogo: true,
  },
  {
    id: 'NAGAD',
    name: 'Nagad',
    logo: '/images/payment_methods/Nagad-Horizontal-Logo.wine.svg',
    accent: '#f26522',
  },
];

function formatFee(value: number): string {
  return new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 }).format(value);
}

function formatWalletNumber(value: string): string {
  const normalized = normalizeWalletNumber(value);
  if (/^01\d{9}$/.test(normalized)) {
    return `${normalized.slice(0, 5)} ${normalized.slice(5)}`;
  }
  return normalized;
}

export function PaymentStep({
  config,
  mode,
  teamName,
  leaderName,
  expectedFee,
  paymentMethod,
  senderPhone,
  transactionId,
  error,
  submitting,
  onPaymentMethodChange,
  onSenderPhoneChange,
  onTransactionIdChange,
  onClearError,
  onBack,
  onSubmit,
}: PaymentStepProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const walletNumbers: Record<PaymentMethod, string> = {
    BKASH: normalizeWalletNumber(config.bkashNumber),
    NAGAD: normalizeWalletNumber(config.nagadNumber),
  };

  const displayTeam = teamName.trim() || leaderName.trim() || 'your team';
  const feeLabel = formatFee(expectedFee);
  const trxStarted = transactionId.trim().length > 0;
  const senderReady = Boolean(normalizeBdPhone(senderPhone));
  const trxReady = isValidTrxId(transactionId);
  const supportLinks = getSupportLinks(config.contactInfo);
  const paymentInstructions =
    (config.paymentInstructions || '').trim() ||
    `Send exactly ৳${feeLabel} BDT using bKash or Nagad Send Money. Do not use Payment or Merchant options. Keep the TrxID from the confirmation message and submit it below.`;

  const markCopied = (key: string) => {
    setCopiedKey(key);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      copyTimerRef.current = null;
    }, 2400);
  };

  const handleWalletClick = async (wallet: WalletOption) => {
    onClearError();
    onPaymentMethodChange(wallet.id);

    const number = walletNumbers[wallet.id];
    if (!number) {
      setCopiedKey(null);
      setCopyError(`${wallet.name} is not configured yet. Contact the organizer before sending money.`);
      return;
    }

    try {
      await navigator.clipboard.writeText(number);
      setCopyError(null);
      markCopied(wallet.id);
    } catch {
      setCopiedKey(null);
      setCopyError(`Could not copy automatically. Select the ${wallet.name} number and copy it manually.`);
    }
  };

  const progressSteps: Array<{ title: string; detail: string; state: 'done' | 'now' | 'todo' }> = [
    {
      title: 'Team details locked',
      detail: `${mode} entry for ${displayTeam}`,
      state: 'done',
    },
    {
      title: 'Send the fee',
      detail: `Send exactly ৳${feeLabel} BDT through bKash or Nagad.`,
      state: trxStarted ? 'done' : 'now',
    },
    {
      title: 'Submit the TrxID',
      detail: 'Add the wallet that paid, sender number, and transaction ID.',
      state: trxStarted ? 'now' : 'todo',
    },
    {
      title: 'Team Code issued',
      detail: 'Your private code appears right after the claim is submitted.',
      state: 'todo',
    },
    {
      title: 'Room unlocks after approval',
      detail: 'The organizer verifies payment, then room credentials release on schedule.',
      state: 'todo',
    },
  ];

  return (
    <section className={styles.page} aria-labelledby="payment-step-heading">
      <div className={styles.hud} aria-hidden="true">
        <svg viewBox="0 0 1600 150" preserveAspectRatio="none">
          <path d="M0 1h115L1 115M1600 1h-115l114 114" />
          <path d="M18 1h68L1 86M1582 1h-68l85 85" />
        </svg>
      </div>

      <div className={styles.inner}>
        <div className={styles.statusBar} role="status">
          <span className={styles.statusDot} aria-hidden="true" />
          <span>
            Team details ready for <strong>{displayTeam}</strong>. One step left: pay ৳{feeLabel} and
            submit your TrxID.
          </span>
        </div>

        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>Step 03 — Payment checkpoint</span>
            <h2 id="payment-step-heading" className={`${styles.title} hero-victory-text`}>
              Payment &amp; support
            </h2>
            <p className={styles.lede}>
              Pay the <strong>{mode}</strong> entry fee outside the site, then submit your payment
              claim. Your private Team Code is issued instantly; room access unlocks after the
              organizer approves your payment.
            </p>
            <div className={styles.heroMeta}>
              <span>
                <LockKeyhole aria-hidden="true" />
                {mode} entry
              </span>
              <span>
                <ShieldCheck aria-hidden="true" />
                Manual verification
              </span>
              <span>
                <Hash aria-hidden="true" />
                TrxID required
              </span>
            </div>
          </div>

          <div className={styles.feePlate}>
            <span className={styles.feeLabel}>Entry fee</span>
            <div className={styles.feeAmount}>
              <span className={styles.currency} aria-hidden="true">
                ৳
              </span>
              <span className={styles.feeNumber}>{feeLabel}</span>
            </div>
            <span className={styles.feeUnit}>BDT · per {mode === 'SOLO' ? 'player' : 'team'}</span>
          </div>
        </header>

        <div className={styles.sectionLabel}>
          <span className={styles.sectionIndex}>01</span>
          <div>
            <h3>Send the fee</h3>
            <p>Tap a card to copy its number, then send ৳{feeLabel} using Send Money.</p>
          </div>
        </div>

        <div className={styles.instruction}>
          <div className={styles.instructionHead}>
            <span className={styles.instructionLabel}>
              <ClipboardList aria-hidden="true" />
              Payment instructions
            </span>
            <span className={styles.instructionBadge}>Read before paying</span>
          </div>
          <p className={styles.instructionText}>{paymentInstructions}</p>
        </div>

        <div className={styles.methodsStage}>
          <div className={styles.methods}>
            {WALLETS.map((wallet) => {
              const number = walletNumbers[wallet.id];
              const numberLabel = formatWalletNumber(number);
              const selected = paymentMethod === wallet.id;
              const copied = copiedKey === wallet.id;

              return (
                <article
                  key={wallet.id}
                  className={`${styles.methodCard} ${
                    selected ? styles.methodSelected : ''
                  }`}
                  style={{ '--method': wallet.accent } as CSSProperties}
                >
                  <button
                    type="button"
                    className={styles.methodButton}
                    onClick={() => handleWalletClick(wallet)}
                    aria-label={
                      numberLabel
                        ? `Copy ${wallet.name} personal number ${numberLabel}`
                        : `${wallet.name} personal number is not configured`
                    }
                    aria-pressed={selected}
                  >
                    <span className={styles.methodLogoWrap}>
                      <Image
                        src={wallet.logo}
                        alt=""
                        width={300}
                        height={150}
                        unoptimized
                        loading="eager"
                        className={`${styles.methodLogoImage} ${
                          wallet.coverLogo ? styles.methodLogoCover : ''
                        }`}
                      />
                      <span className={styles.methodCheck} aria-hidden="true">
                        <Check />
                      </span>
                    </span>

                    <span className={styles.methodInfo}>
                      <span className={styles.methodLabel}>Personal number</span>
                      <span className={styles.numberRow}>
                        <span className={styles.numberValue}>
                          {numberLabel || 'Not configured'}
                        </span>
                        <span className={styles.numberIcon} aria-hidden="true">
                          {copied ? <Check /> : <Copy />}
                        </span>
                      </span>
                      <span
                        className={`${styles.copyStatus} ${
                          copied ? styles.copyStatusDone : ''
                        }`}
                        role="status"
                        aria-live="polite"
                      >
                        {!numberLabel
                          ? 'Not configured'
                          : copied
                            ? 'Number copied!'
                            : selected
                              ? 'Selected for this claim'
                              : 'Tap to copy'}
                      </span>
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>

        {copyError && (
          <p className={styles.copyNotice} role="alert">
            <AlertTriangle aria-hidden="true" />
            {copyError}
          </p>
        )}

        <div className={styles.progressHeader}>
          <span>Claim route</span>
          <span>{trxStarted ? 'TrxID stage' : 'Payment stage'}</span>
        </div>
        <ol className={styles.progress} aria-label="Payment progress">
          {progressSteps.map((progressStep) => {
            const stateClass =
              progressStep.state === 'done'
                ? styles.stepDone
                : progressStep.state === 'now'
                  ? styles.stepNow
                  : '';

            return (
              <li
                key={progressStep.title}
                className={`${styles.step} ${stateClass}`}
                aria-current={progressStep.state === 'now' ? 'step' : undefined}
              >
                <strong>{progressStep.title}</strong>
                <p>{progressStep.detail}</p>
              </li>
            );
          })}
        </ol>

        <form
          className={`${styles.vault} ${error ? styles.vaultError : ''}`}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          noValidate
        >
          <div className={styles.vaultHead}>
            <div>
              <span className={styles.vaultKicker}>
                <LockKeyhole aria-hidden="true" />
                Claim checkpoint
              </span>
              <h3 className={styles.vaultTitle}>Team Code vault</h3>
            </div>
            <span className={styles.vaultBadge}>
              {paymentMethod === 'BKASH' ? 'bKash' : 'Nagad'} selected
            </span>
          </div>

          <p className={styles.vaultIntro}>
            Enter the sender number and TrxID from your payment message. Submitting this claim
            reserves your slot and unlocks your private Team Code. The organizer still checks the
            payment manually before room details are released.
          </p>

          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="payment-sender-phone">
              <span className={styles.fieldLabel}>
                <Smartphone aria-hidden="true" />
                Sender mobile number
              </span>
              <input
                id="payment-sender-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={14}
                value={senderPhone}
                onChange={(event) => {
                  onSenderPhoneChange(event.target.value);
                  onClearError();
                }}
                onBlur={(event) => {
                  const normalized = normalizeBdPhone(event.target.value);
                  if (normalized) onSenderPhoneChange(normalized);
                }}
                placeholder="01XXXXXXXXX"
                aria-describedby="payment-sender-help"
              />
              <span id="payment-sender-help" className={styles.fieldHint}>
                {senderReady ? 'Valid sender number.' : 'The number that sent the money.'}
              </span>
            </label>

            <label className={styles.field} htmlFor="payment-trx-id">
              <span className={styles.fieldLabel}>
                <Hash aria-hidden="true" />
                Transaction ID (TrxID)
              </span>
              <input
                id="payment-trx-id"
                type="text"
                maxLength={20}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={transactionId}
                onChange={(event) => {
                  onTransactionIdChange(event.target.value.toUpperCase());
                  onClearError();
                }}
                placeholder="e.g., BHG78K9L2P"
                aria-describedby="payment-trx-help"
              />
              <span id="payment-trx-help" className={styles.fieldHint}>
                {trxReady ? 'TrxID format looks good.' : '6–20 letters or numbers from the payment message.'}
              </span>
            </label>
          </div>

          {error && (
            <div className={styles.alert} role="alert">
              <AlertTriangle aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className={styles.claimActions}>
            <p className={styles.claimNote}>
              <ShieldCheck aria-hidden="true" />
              Keep your Team Code private. You need it with your captain phone to check status and
              unlock the room.
            </p>
            <button
              type="submit"
              className={`${styles.claimButton} clip-cta`}
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className={styles.spinner} aria-hidden="true" />
                  Submitting claim…
                </>
              ) : (
                <>
                  <ShieldCheck aria-hidden="true" />
                  Submit claim &amp; unlock code
                </>
              )}
            </button>
          </div>
        </form>

        <section className={styles.supportWrap} aria-labelledby="payment-support-heading">
          <div className={styles.supportCopy}>
            <span className={styles.online}>
              <span className={styles.onlineDot} aria-hidden="true" />
              Organizers online
            </span>
            <h3 id="payment-support-heading" className={styles.supportTitle}>
              Need a hand?
            </h3>
            <p>
              Payment stuck or your TrxID is not accepted? Message the organizers and include your
              Team Code plus a screenshot of the payment.
            </p>
          </div>

          <div className={styles.supportGrid}>
            {supportLinks.map((link) => {
              const content = (
                <>
                  <span className={`${styles.supportIcon} ${styles[link.kind]}`}>
                    <SupportIcon kind={link.kind} />
                  </span>
                  <span className={styles.supportText}>
                    <span className={styles.supportLabel}>{link.label}</span>
                    <span className={styles.supportSub}>{link.subline}</span>
                  </span>
                  {link.href && <ArrowRight className={styles.supportArrow} aria-hidden="true" />}
                </>
              );

              return link.href ? (
                <a
                  key={link.id}
                  className={styles.supportLink}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${link.label}`}
                >
                  {content}
                </a>
              ) : (
                <span
                  key={link.id}
                  className={`${styles.supportLink} ${styles.supportLinkDisabled}`}
                  aria-disabled="true"
                  title={`${link.label} is not configured`}
                >
                  {content}
                </span>
              );
            })}
          </div>
        </section>

        <div className={styles.pageFooter}>
          <button type="button" className={styles.backButton} onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
            Edit team details
          </button>
          <span className={styles.securityNote}>
            <LockKeyhole aria-hidden="true" />
            Payment details are shared only with the organizer
          </span>
        </div>
      </div>
    </section>
  );
}
