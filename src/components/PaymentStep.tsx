'use client';

import Image from 'next/image';
import Link from 'next/link';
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
import {
  getRegistrationIssueMessage,
  type RegistrationIssue,
} from '@/lib/validation/registration';
import { getSupportLinks, SupportIcon } from './TournamentRulesPayment';
import styles from './PaymentStep.module.css';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';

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
  fieldErrors: Record<string, RegistrationIssue>;
  touchedFields: Set<string>;
  submitting: boolean;
  rulebookAccepted: boolean;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onSenderPhoneChange: (value: string) => void;
  onTransactionIdChange: (value: string) => void;
  onPaymentFieldBlur: (field: 'senderPhone' | 'transactionId') => void;
  onClearError: () => void;
  onRulebookAcceptedChange: (accepted: boolean) => void;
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
  fieldErrors,
  touchedFields,
  submitting,
  rulebookAccepted,
  onPaymentMethodChange,
  onSenderPhoneChange,
  onTransactionIdChange,
  onPaymentFieldBlur,
  onClearError,
  onRulebookAcceptedChange,
  onBack,
  onSubmit,
}: PaymentStepProps) {
  const { locale } = usePublicLocale();
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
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
  const paymentMethodError =
    touchedFields.has('paymentMethod') && fieldErrors.paymentMethod
      ? getRegistrationIssueMessage(fieldErrors.paymentMethod.code, locale)
      : undefined;
  const senderError =
    touchedFields.has('senderPhone') && fieldErrors.senderPhone
      ? getRegistrationIssueMessage(fieldErrors.senderPhone.code, locale)
      : undefined;
  const transactionError =
    touchedFields.has('transactionId') && fieldErrors.transactionId
      ? getRegistrationIssueMessage(fieldErrors.transactionId.code, locale)
      : undefined;
  const rulebookError =
    touchedFields.has('rulebookAccepted') && fieldErrors.rulebookAccepted
      ? getRegistrationIssueMessage(fieldErrors.rulebookAccepted.code, locale)
      : undefined;
  const amountError =
    touchedFields.has('amount') && fieldErrors.amount
      ? getRegistrationIssueMessage(fieldErrors.amount.code, locale)
      : undefined;
  const supportLinks = getSupportLinks(config.contactInfo);
  const paymentInstructions =
    (locale === 'bn' ? config.paymentInstructionsBn || '' : config.paymentInstructions || '').trim() ||
    t('Send exactly ৳{fee} BDT using bKash or Nagad Send Money. Do not use Payment or Merchant options. Keep the TrxID from the confirmation message and submit it below.', { fee: feeLabel });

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
      setCopyError(t('{wallet} is not configured yet. Contact the organizer before sending money.', { wallet: wallet.name }));
      return;
    }

    try {
      await navigator.clipboard.writeText(number);
      setCopyError(null);
      markCopied(wallet.id);
    } catch {
      setCopiedKey(null);
      setCopyError(t('Could not copy automatically. Select the {wallet} number and copy it manually.', { wallet: wallet.name }));
    }
  };

  const progressSteps: Array<{ title: string; detail: string; state: 'done' | 'now' | 'todo' }> = [
    {
      title: t('Team details locked'),
      detail: t('{mode} entry for {team}', { mode, team: displayTeam }),
      state: 'done',
    },
    {
      title: t('Send the fee'),
      detail: t('Send exactly ৳{fee} BDT through bKash or Nagad.', { fee: feeLabel }),
      state: trxStarted ? 'done' : 'now',
    },
    {
      title: t('Submit the TrxID'),
      detail: t('Add the wallet that paid, sender number, and transaction ID.'),
      state: trxStarted ? 'now' : 'todo',
    },
    {
      title: t('Team Code issued'),
      detail: t('Your private code appears right after the claim is submitted.'),
      state: 'todo',
    },
    {
      title: t('Room unlocks after approval'),
      detail: t('The organizer verifies payment, then room credentials release on schedule.'),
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
            {t('Team details ready for {team}. One step left: pay ৳{fee} and submit your TrxID.', { team: displayTeam, fee: feeLabel })}
          </span>
        </div>

        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>{t('Step 03 — Payment checkpoint')}</span>
            <h2 id="payment-step-heading" className={`${styles.title} hero-victory-text`}>
              {t('Payment & support')}
            </h2>
            <p className={styles.lede}>
              {t('Pay the {mode} entry fee outside the site, then submit your payment claim. Your private Team Code is issued instantly; room access unlocks after the organizer approves your payment.', { mode })}
            </p>
            <div className={styles.heroMeta}>
              <span>
                <LockKeyhole aria-hidden="true" />
                {t('{mode} entry', { mode })}
              </span>
              <span>
                <ShieldCheck aria-hidden="true" />
                {t('Manual verification')}
              </span>
              <span>
                <Hash aria-hidden="true" />
                {t('TrxID required')}
              </span>
            </div>
          </div>

          <div
            id="amount"
            className={styles.feePlate}
            role="group"
            tabIndex={-1}
            aria-describedby={amountError ? 'amount-error' : undefined}
          >
            <span className={styles.feeLabel}>{t('Entry fee')}</span>
            <div className={styles.feeAmount}>
              <span className={styles.currency} aria-hidden="true">
                ৳
              </span>
              <span className={styles.feeNumber}>{feeLabel}</span>
            </div>
            <span className={styles.feeUnit}>{t('BDT · per {who}', { who: mode === 'SOLO' ? 'player' : 'team' })}</span>
            {amountError && (
              <span id="amount-error" role="alert" className={styles.inlineError}>
                <AlertTriangle aria-hidden="true" />
                <span>{amountError}</span>
              </span>
            )}
          </div>
        </header>

        <div className={styles.sectionLabel}>
          <span className={styles.sectionIndex}>01</span>
          <div>
            <h3>{t('Send the fee')}</h3>
            <p>{t('Tap a card to copy its number, then send ৳{fee} using Send Money.', { fee: feeLabel })}</p>
          </div>
        </div>

        <div className={styles.instruction}>
          <div className={styles.instructionHead}>
            <span className={styles.instructionLabel}>
              <ClipboardList aria-hidden="true" />
              {t('Payment instructions')}
            </span>
            <span className={styles.instructionBadge}>{t('Read before paying')}</span>
          </div>
          <p className={styles.instructionText}>{paymentInstructions}</p>
        </div>

        <div
          id="payment-method-selection"
          role="group"
          tabIndex={-1}
          aria-describedby={paymentMethodError ? 'payment-method-error' : undefined}
          className={`${styles.methodsStage} ${paymentMethodError ? styles.methodsStageError : ''}`}
        >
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
                    id={selected ? 'payment-method' : undefined}
                    className={styles.methodButton}
                    onClick={() => handleWalletClick(wallet)}
                    aria-label={
                      numberLabel
                        ? t('Copy {wallet} personal number {number}', { wallet: wallet.name, number: numberLabel })
                        : t('{wallet} personal number is not configured', { wallet: wallet.name })
                    }
                    aria-pressed={selected}
                    aria-describedby={selected && paymentMethodError ? 'payment-method-error' : undefined}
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
                      <span className={styles.methodLabel}>{t('Personal number')}</span>
                      <span className={styles.numberRow}>
                        <span className={styles.numberValue}>
                          {numberLabel || t('Not configured')}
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
                          ? t('Not configured')
                          : copied
                            ? t('Number copied!')
                            : selected
                              ? t('Selected for this claim')
                              : t('Tap to copy')}
                      </span>
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
        {paymentMethodError && (
          <p id="payment-method-error" role="alert" className={styles.inlineError}>
            <AlertTriangle aria-hidden="true" />
            <span>{paymentMethodError}</span>
          </p>
        )}

        {copyError && (
          <p className={styles.copyNotice} role="alert">
            <AlertTriangle aria-hidden="true" />
            {copyError}
          </p>
        )}

        <div className={styles.progressHeader}>
          <span>{t('Claim route')}</span>
          <span>{trxStarted ? t('TrxID stage') : t('Payment stage')}</span>
        </div>
        <ol className={styles.progress} aria-label={t('Payment progress')}>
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
                {t('Claim checkpoint')}
              </span>
              <h3 className={styles.vaultTitle}>{t('Team Code vault')}</h3>
            </div>
            <span className={styles.vaultBadge}>
              {t('{wallet} selected', { wallet: paymentMethod === 'BKASH' ? 'bKash' : 'Nagad' })}
            </span>
          </div>

          <p className={styles.vaultIntro}>
            {t('Enter the sender number and TrxID from your payment message. Submitting this claim reserves your slot and unlocks your private Team Code. The organizer still checks the payment manually before room details are released.')}
          </p>

          <label
            htmlFor="rulebook-agreement"
            className="mb-5 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-zinc-200"
          >
            <input
              id="rulebook-agreement"
              type="checkbox"
              required
              checked={rulebookAccepted}
              aria-invalid={Boolean(rulebookError)}
              aria-describedby={rulebookError ? 'rulebook-agreement-error' : undefined}
              onChange={(event) => {
                onRulebookAcceptedChange(event.target.checked);
                onClearError();
              }}
              className="mt-1 h-4 w-4 shrink-0 accent-volt-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
            />
            <span>
              {locale === 'bn' ? 'আমি ' : 'I have read and agree to the '}
              <Link
                href="/rules"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-volt-300 underline decoration-volt-400/50 underline-offset-4 hover:text-white"
              >
                {t('Rulebook')}
              </Link>
              {locale === 'bn' ? ' পড়েছি এবং মানছি' : ''}
            </span>
          </label>
          {rulebookError && (
            <p id="rulebook-agreement-error" role="alert" className={styles.inlineError}>
              <AlertTriangle aria-hidden="true" />
              <span>{rulebookError}</span>
            </p>
          )}

          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="payment-sender-phone">
              <span className={styles.fieldLabel}>
                <Smartphone aria-hidden="true" />
                {t('Sender mobile number')}
              </span>
              <input
                id="payment-sender-phone"
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                maxLength={11}
                value={senderPhone}
                onChange={(event) => {
                  onSenderPhoneChange(event.target.value.replace(/\D/g, '').slice(0, 11));
                  onClearError();
                }}
                onBlur={() => onPaymentFieldBlur('senderPhone')}
                placeholder="01XXXXXXXXX"
                aria-invalid={Boolean(senderError)}
                aria-describedby={`payment-sender-help${senderError ? ' payment-sender-phone-error' : ''}`}
              />
              <span id="payment-sender-help" className={styles.fieldHint}>
                {senderReady ? t('Valid sender number.') : t('The number that sent the money.')}
              </span>
              {senderError && (
                <span id="payment-sender-phone-error" role="alert" className={styles.inlineError}>
                  <AlertTriangle aria-hidden="true" />
                  <span>{senderError}</span>
                </span>
              )}
            </label>

            <label className={styles.field} htmlFor="payment-trx-id">
              <span className={styles.fieldLabel}>
                <Hash aria-hidden="true" />
                {t('Transaction ID (TrxID)')}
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
                onBlur={() => {
                  onTransactionIdChange(transactionId.trim().toUpperCase());
                  onPaymentFieldBlur('transactionId');
                }}
                placeholder="e.g., BHG78K9L2P"
                aria-invalid={Boolean(transactionError)}
                aria-describedby={`payment-trx-help${transactionError ? ' payment-trx-id-error' : ''}`}
              />
              <span id="payment-trx-help" className={styles.fieldHint}>
                {trxReady ? t('TrxID format looks good.') : t('6–20 letters or numbers from the payment message.')}
              </span>
              {transactionError && (
                <span id="payment-trx-id-error" role="alert" className={styles.inlineError}>
                  <AlertTriangle aria-hidden="true" />
                  <span>{transactionError}</span>
                </span>
              )}
            </label>
          </div>

          {error && (
            <div className={styles.alert} role="alert">
              <AlertTriangle aria-hidden="true" />
              <span>{t(error)}</span>
            </div>
          )}

          <div className={styles.claimActions}>
            <p className={styles.claimNote}>
              <ShieldCheck aria-hidden="true" />
              {t('Keep your Team Code private. You need it with your captain phone to check status and unlock the room.')}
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
                  {t('Submitting claim…')}
                </>
              ) : (
                <>
                  <ShieldCheck aria-hidden="true" />
                  {t('Submit claim & unlock code')}
                </>
              )}
            </button>
          </div>
        </form>

        <section className={styles.supportWrap} aria-labelledby="payment-support-heading">
          <div className={styles.supportCopy}>
            <span className={styles.online}>
              <span className={styles.onlineDot} aria-hidden="true" />
              {t('Organizers online')}
            </span>
            <h3 id="payment-support-heading" className={styles.supportTitle}>
              {t('Need a hand?')}
            </h3>
            <p>
              {t('Payment stuck or your TrxID is not accepted? Message the organizers and include your Team Code plus a screenshot of the payment.')}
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
                  aria-label={t('Open {label}', { label: link.label })}
                >
                  {content}
                </a>
              ) : (
                <span
                  key={link.id}
                  className={`${styles.supportLink} ${styles.supportLinkDisabled}`}
                  aria-disabled="true"
                  title={t('{label} is not configured', { label: link.label })}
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
            {t('Edit team details')}
          </button>
          <span className={styles.securityNote}>
            <LockKeyhole aria-hidden="true" />
            {t('Payment details are shared only with the organizer')}
          </span>
        </div>
      </div>
    </section>
  );
}
