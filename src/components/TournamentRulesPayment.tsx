'use client';

import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { PublicTournamentConfig } from '@/lib/types';
import { normalizeBdPhone } from '@/lib/validation';
import styles from './TournamentRulesPayment.module.css';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';

type Props = {
  config: PublicTournamentConfig;
  locale?: 'en' | 'bn';
};

type Severity = 'must' | 'warn' | 'info';
type SupportKind = 'whatsapp' | 'facebook' | 'generic';

interface SupportLink {
  id: string;
  label: string;
  href?: string;
  subline: string;
  kind: SupportKind;
}

function splitRules(value: string): string[] {
  const text = value.trim();
  if (!text) return [];

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);

  return lines.length > 1
    ? lines
    : (lines[0] || text)
        .split(/(?<=[.!?])\s+/)
        .map((rule) => rule.trim())
        .filter(Boolean);
}

function getSeverity(text: string): Severity {
  if (/\b(prohibited|disqualification|must|confidential)\b/i.test(text)) return 'must';
  if (/\b(join|follow|abusive|ready)\b/i.test(text)) return 'warn';
  return 'info';
}

function findPhone(value: string): string | undefined {
  return value.match(/\+?\d[\d\s().-]{7,}\d/g)?.find((candidate) => {
    const digits = candidate.replace(/\D/g, '');
    return digits.length >= 9 && digits.length <= 15;
  })?.trim();
}

function makeWhatsAppUrl(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('01')) digits = `88${digits}`;
  else if (/^1[3-9]\d{8}$/.test(digits)) digits = `880${digits}`;
  return `https://wa.me/${digits}`;
}

export function getSupportLinks(value: string): SupportLink[] {
  const urlMatches = [...value.matchAll(/https?:\/\/[^\s<>"']+/gi)];
  const links: SupportLink[] = [];
  let previousMatchEnd = 0;

  for (const match of urlMatches) {
    const href = match[0].replace(/[),.;\]}]+$/, '');
    const matchIndex = match.index ?? 0;
    const lineStart = value.lastIndexOf('\n', matchIndex) + 1;
    const segmentStart = Math.max(lineStart, previousMatchEnd);
    const segment = value.slice(segmentStart, matchIndex).trim();
    previousMatchEnd = matchIndex + match[0].length;

    let parsed: URL;
    try {
      parsed = new URL(href);
    } catch {
      continue;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;

    const labelContext = segment.replace(/[:|,-]+\s*$/, '').trim();
    const host = parsed.hostname.replace(/^www\./, '');
    const context = `${segment} ${host}`;
    const kind: SupportKind = /whats?app|wa\.me/i.test(context)
      ? 'whatsapp'
      : /facebook|fb\.com|m\.me/i.test(context)
        ? 'facebook'
        : 'generic';
    const phone = findPhone(`${segment} ${parsed.pathname} ${parsed.search}`);

    links.push({
      id: href,
      label:
        kind === 'whatsapp'
          ? 'WhatsApp'
          : kind === 'facebook'
            ? 'Facebook group'
            : labelContext || host,
      href,
      subline:
        kind === 'whatsapp'
          ? normalizeBdPhone(phone || '') || phone || host
          : kind === 'facebook'
            ? 'Join the community'
            : host,
      kind,
    });
  }

  if (!links.some((link) => link.kind === 'whatsapp')) {
    const phone = findPhone(value.replace(/https?:\/\/[^\s<>"']+/gi, ' '));
    if (phone) {
      links.push({
        id: 'whatsapp-phone',
        label: 'WhatsApp',
        href: makeWhatsAppUrl(phone),
        subline: normalizeBdPhone(phone) || phone,
        kind: 'whatsapp',
      });
    }
  }

  if (links.length === 0 && value.trim()) {
    links.push({
      id: 'contact-info',
      label: value.trim(),
      subline: '',
      kind: 'generic',
    });
  }

  if (!links.some((link) => link.kind === 'whatsapp')) {
    links.push({
      id: 'whatsapp-unconfigured',
      label: 'WhatsApp',
      subline: 'Not configured',
      kind: 'whatsapp',
    });
  }

  if (!links.some((link) => link.kind === 'facebook')) {
    links.push({
      id: 'facebook-unconfigured',
      label: 'Facebook group',
      subline: 'Not configured',
      kind: 'facebook',
    });
  }

  const order: Record<SupportKind, number> = { whatsapp: 0, facebook: 1, generic: 2 };
  return [...new Map(links.map((link) => [link.id, link])).values()].sort(
    (first, second) => order[first.kind] - order[second.kind]
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"
      />
    </svg>
  );
}

export function SupportIcon({ kind }: { kind: SupportKind }) {
  if (kind === 'whatsapp') return <WhatsAppIcon />;
  if (kind === 'facebook') return <FacebookIcon />;
  return <ExternalLink aria-hidden="true" />;
}

export function TournamentRulesPayment({ config }: Props) {
  const { locale } = usePublicLocale();
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
  const rules = splitRules(locale === 'bn' ? config.rulesTextBn || '' : config.rulesText);
  const [showAllRules, setShowAllRules] = useState(false);

  return (
    <section className={styles.rulesSection} aria-labelledby="tournament-rules-heading">
      <div className={styles.rulesHud} aria-hidden="true">
        <svg viewBox="0 0 1600 150" preserveAspectRatio="none">
          <path d="M0 1h115L1 115M1600 1h-115l114 114" />
          <path d="M18 1h68L1 86M1582 1h-68l85 85" />
        </svg>
      </div>
      <span className={styles.rulesGhost} aria-hidden="true">RULES</span>

      <div className={styles.rulesContent}>
        <header className={styles.rulesHeader}>
          <h2 id="tournament-rules-heading" className={`${styles.rulesHeading} hero-victory-text`} lang="en" translate="no">
            TOURNAMENT RULES
          </h2>
          <p className={styles.rulesSubline}>
            {t('Read before you drop ')}<span>/</span> {t('Play fair ')}<span>/</span> {t('Fight hard')}
          </p>
          <div className={styles.rulePill}>
            {rules.length} {t(rules.length === 1 ? 'rule' : 'rules')}
          </div>
        </header>

        {rules.length === 0 ? (
          <div className={styles.emptyState}>{t('No rules published yet.')}</div>
        ) : (
          <>
            <ol className={styles.rulesGrid}>
              {rules.slice(0, showAllRules ? rules.length : 6).map((rule, index) => {
                const severity = getSeverity(rule);
                const tag = t(severity === 'must' ? 'Must' : severity === 'warn' ? 'Warn' : 'Info');
                return (
                  <li
                    key={`${index}-${rule}`}
                    className={`${styles.ruleCard} ${styles[severity]} glass-surface`}
                  >
                    <div className={styles.ruleTop}>
                      <span className={styles.ruleSeverity}>{tag}</span>
                    </div>
                    <p className={styles.ruleText}>{rule}</p>
                    <span className={styles.ruleIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </li>
                );
              })}
            </ol>
            {rules.length > 6 && (
              <button
                type="button"
                className={`${styles.showRulesButton} clip-cta`}
                onClick={() => setShowAllRules((shown) => !shown)}
                aria-expanded={showAllRules}
              >
                {showAllRules ? t('Show fewer rules') : t('Show all {count} rules', { count: rules.length })}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function TournamentSupport({ config }: Props) {
  const { locale } = usePublicLocale();
  const t = (text: string) => translate(locale, text);
  const supportLinks = getSupportLinks(config.contactInfo);
  const logoDescription = config.organizerName ? `${config.organizerName} logo` : '';

  return (
    <section className={styles.supportSection} aria-labelledby="support-heading">
      <div className={styles.supportCard}>
        <div className={styles.brandLogo}>
          <Image
            src="/images/logos/bbc-logo.png"
            alt={logoDescription}
            width={720}
            height={276}
            unoptimized
          />
        </div>
        <h2 id="support-heading" className={`${styles.supportHeading} hero-victory-text`}>
          Need help?
        </h2>
        <p className={styles.supportIntro}>
          {t('Payment stuck or room code missing? Message the organizers and include your private team code.')}
        </p>

        {supportLinks.length > 0 ? (
          <div className={styles.supportLinks}>
            {supportLinks.map((link) => {
              const content = (
                <span className={`${styles.platformIcon} ${styles[link.kind]}`}>
                  <SupportIcon kind={link.kind} />
                </span>
              );

              return link.href ? (
                <a
                  className={`${styles.supportLink} clip-corner`}
                  href={link.href}
                  key={link.id}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.label}
                  title={link.label}
                >
                  {content}
                </a>
              ) : (
                <span
                  className={`${styles.supportLink} ${styles.supportLinkDisabled} clip-corner`}
                  key={link.id}
                  aria-label={`${link.label} is not configured`}
                  aria-disabled="true"
                  title={`${link.label} is not configured`}
                >
                  {content}
                </span>
              );
            })}
          </div>
        ) : null}

        <p className={styles.supportStatus} role="status" aria-live="polite">
          <span className={styles.onlineDot} aria-hidden="true" />
          {t('Organizers are online')}
        </p>
      </div>
    </section>
  );
}
