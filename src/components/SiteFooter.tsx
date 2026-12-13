'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUp } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import type {
  CSSProperties,
  FocusEvent as ReactFocusEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import type { GameMode, PublicTournamentConfig } from '@/lib/types';
import { getSupportLinks, SupportIcon } from './TournamentRulesPayment';
import styles from './SiteFooter.module.css';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';

type Props = {
  config: PublicTournamentConfig;
};

type PointerPosition = {
  clientX: number;
  clientY: number;
};

const navigation = [
  { id: '01', label: 'Home', href: '/', step: 0 },
  { id: '02', label: 'News & Updates', href: '/news', step: 1 },
  { id: '03', label: 'Battle Timeline', href: '/timeline', step: 2 },
  { id: '04', label: 'Leaderboard', href: '/leaderboard', step: 3 },
  { id: '05', label: 'Rulebook', href: '/rules', step: 4 },
  { id: '06', label: 'Register & Status', href: '/register', step: 5 },
  { id: '07', label: 'Organizer Login', href: '/manager/login', step: 6 },
] as const;

function getFeeLabel(config: PublicTournamentConfig): string | undefined {
  const amounts = config.enabledModes
    .map((mode: GameMode) => config.fees[mode])
    .filter((amount) => Number.isFinite(amount));
  if (amounts.length === 0) return undefined;

  const lowest = Math.min(...amounts);
  const highest = Math.max(...amounts);
  const format = (amount: number) =>
    new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(amount);

  return lowest === highest
    ? `${format(lowest)} BDT`
    : `${format(lowest)}–${format(highest)} BDT`;
}

export function SiteFooter({ config }: Props) {
  const { locale } = usePublicLocale();
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
  const footerRef = useRef<HTMLElement>(null);
  const pointerFrame = useRef<number | null>(null);
  const pendingPosition = useRef<PointerPosition | null>(null);
  const reducedMotion = useRef(false);
  const pointerOnLink = useRef(false);
  const focusOnLink = useRef(false);
  const activeGlowLink = useRef<HTMLElement | null>(null);
  const companyName = config.organizerName.trim() || 'Baliadangi BOOYAH Community (BBC)';
  const feeLabel = getFeeLabel(config);
  const socialLinks = getSupportLinks(config.contactInfo).filter((link) => link.kind !== 'generic');
  const infoRows = [
    config.prizePool.trim() ? { label: t('Prize Pool'), value: config.prizePool.trim() } : null,
    feeLabel ? { label: t('Entry Fee'), value: feeLabel } : null,
    config.enabledModes.length
      ? { label: t('Format'), value: config.enabledModes.join(' / ') }
      : null,
  ].filter((row): row is { label: string; value: string } => row !== null);

  const applyGlow = useCallback((clientX: number, clientY: number) => {
    const footer = footerRef.current;
    if (!footer) return;

    const footerRect = footer.getBoundingClientRect();
    footer.style.setProperty('--pointer-x', `${clientX - footerRect.left}px`);
    footer.style.setProperty('--pointer-y', `${clientY - footerRect.top}px`);

    footer.querySelectorAll<HTMLElement>(`.${styles.gl}`).forEach((element) => {
      const rect = element.getBoundingClientRect();
      element.style.setProperty('--glow-x', `${clientX - rect.left}px`);
      element.style.setProperty('--glow-y', `${clientY - rect.top}px`);
    });
  }, []);

  const queuePointerGlow = useCallback(
    (position: PointerPosition) => {
      pendingPosition.current = position;
      if (pointerFrame.current !== null) return;
      pointerFrame.current = window.requestAnimationFrame(() => {
        pointerFrame.current = null;
        const latestPosition = pendingPosition.current;
        if (latestPosition) applyGlow(latestPosition.clientX, latestPosition.clientY);
      });
    },
    [applyGlow]
  );

  const setActiveGlowLink = (link: HTMLElement) => {
    activeGlowLink.current?.classList.remove(styles.linkGlowActive);
    activeGlowLink.current = link;
    link.classList.add(styles.linkGlowActive);
    footerRef.current?.classList.add(styles.glowActive);
  };

  const clearActiveGlowLink = () => {
    if (pointerOnLink.current || focusOnLink.current) return;
    activeGlowLink.current?.classList.remove(styles.linkGlowActive);
    activeGlowLink.current = null;
    footerRef.current?.classList.remove(styles.glowActive);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pointerOnLink.current || event.pointerType === 'touch') return;
    queuePointerGlow({ clientX: event.clientX, clientY: event.clientY });
  };

  const handleLinkPointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    pointerOnLink.current = true;
    focusOnLink.current = false;
    setActiveGlowLink(event.currentTarget);
    applyGlow(event.clientX, event.clientY);
  };

  const handleLinkPointerLeave = () => {
    pointerOnLink.current = false;
    clearActiveGlowLink();
  };

  const handleLinkFocus = (event: ReactFocusEvent<HTMLElement>) => {
    if (!event.currentTarget.matches(':focus-visible')) return;
    focusOnLink.current = true;
    setActiveGlowLink(event.currentTarget);
    const rect = event.currentTarget.getBoundingClientRect();
    applyGlow(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const handleLinkBlur = () => {
    focusOnLink.current = false;
    clearActiveGlowLink();
  };

  const handleBackToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion.current ? 'auto' : 'smooth',
    });
  };

  useEffect(() => {
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion.current = reducedQuery.matches;
    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion.current = event.matches;
    };
    reducedQuery.addEventListener('change', handleReducedMotionChange);

    return () => {
      reducedQuery.removeEventListener('change', handleReducedMotionChange);
      if (pointerFrame.current !== null) {
        window.cancelAnimationFrame(pointerFrame.current);
        pointerFrame.current = null;
      }
    };
  }, []);

  return (
    <footer
      ref={footerRef}
      className={styles.footer}
      aria-label={t('Tournament footer')}
      onPointerMove={handlePointerMove}
    >
      <div className={styles.footerContent}>
        <div className={styles.topRow}>
          <div className={styles.brandLockup}>
            <Image
              src="/images/logos/bbc-logo.png"
              alt={`${companyName} logo`}
              width={720}
              height={276}
              unoptimized
              className={styles.logo}
            />
          </div>
        </div>

        <div className={styles.mainGrid}>
          <div className={styles.navigationColumn}>
            {config.tournamentName.trim() && (
              <p className={styles.eventName}>{config.tournamentName}</p>
            )}
            <nav aria-label={t('Footer navigation')}>
              <ul className={styles.navigationList}>
                {navigation.map((item) => (
                  <li
                    className={styles.navigationItem}
                    key={item.id}
                    style={{ '--step': item.step } as CSSProperties}
                  >
                    <Link
                      className={`${styles.navigationLink} ${styles.gl}`}
                      href={item.href}
                      onPointerEnter={handleLinkPointerEnter}
                      onPointerLeave={handleLinkPointerLeave}
                      onFocus={handleLinkFocus}
                      onBlur={handleLinkBlur}
                    >
                      <span className={styles.navigationArrow} aria-hidden="true">↗</span>
                      <span className={styles.navigationIndex}>{item.id}</span>
                      <span>{t(item.label)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <aside className={styles.infoColumn} aria-label={t('Tournament information and social links')}>
            <div className={styles.infoRows}>
              {infoRows.map((row) => (
                <div className={styles.infoRow} key={row.label}>
                  <span>{row.label}</span>
                  <strong>{row.value}</strong>
                </div>
              ))}
            </div>

            <div className={styles.socialLinks}>
              {socialLinks.map((link) => {
                const content = (
                  <span className={styles.socialIconTile} aria-hidden="true">
                    <SupportIcon kind={link.kind} />
                  </span>
                );
                const className = `${styles.socialButton} ${styles[link.kind]} ${
                  link.href ? '' : styles.socialButtonUnavailable
                }`;

                return link.href ? (
                  <a
                    className={className}
                    href={link.href}
                    key={link.id}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t(link.label)}
                    title={t(link.label)}
                    onPointerEnter={handleLinkPointerEnter}
                    onPointerLeave={handleLinkPointerLeave}
                    onFocus={handleLinkFocus}
                    onBlur={handleLinkBlur}
                  >
                    {content}
                  </a>
                ) : (
                  <div
                    className={className}
                    key={link.id}
                    aria-label={t('{label} destination is not configured', { label: link.label })}
                    title={t('{label} destination is not configured', { label: link.label })}
                    aria-disabled="true"
                    onPointerEnter={handleLinkPointerEnter}
                    onPointerLeave={handleLinkPointerLeave}
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>

        <div className={`${styles.wordmark} ${styles.gl}`} aria-hidden="true">
          BOOYAH
        </div>

        <div className={styles.utilityBar}>
          <p>© 2027 {companyName}</p>
          <button
            className={styles.backToTop}
            type="button"
            onClick={handleBackToTop}
            aria-label={t('Back to top')}
            title={t('Back to top')}
          >
            <ArrowUp aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
