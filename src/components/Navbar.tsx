'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, CalendarClock, ClipboardList, House, Newspaper, Trophy } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNavigationMenu } from './MobileNavigationMenu';
import { AccountNavActions } from './account/AccountNavActions';
import { getSession, type AccountSession } from '@/lib/account/api';
import styles from './Navbar.module.css';

interface NavbarProps {
  tournamentName?: string;
  eventLogoUrl?: string;
  overlay?: boolean;
  locale?: Locale;
  isLive?: boolean;
}

const links = [
  { href: '/', label: 'Home', Icon: House },
  { href: '/news', label: 'News & Updates', Icon: Newspaper },
  { href: '/timeline', label: 'Battle Timeline', Icon: CalendarClock },
  { href: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
  { href: '/rules', label: 'Rulebook', Icon: BookOpen },
  { href: '/register', label: 'Register & Status', Icon: ClipboardList },
] as const;

function getRouteHref(pathname: string) {
  return links.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))?.href ?? null;
}

export function Navbar({ tournamentName, eventLogoUrl, overlay = false, locale = 'en', isLive = true }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const customLogo = !overlay && eventLogoUrl ? eventLogoUrl : null;
  const navRef = useRef<HTMLElement>(null);
  const activePillRef = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(false);
  const [sectionActive, setSectionActive] = useState<{ pathname: string; href: string } | null>(null);
  const [accountSession, setAccountSession] = useState<AccountSession | null>(null);
  const routeHref = getRouteHref(pathname);
  const activeHref = sectionActive?.pathname === pathname ? sectionActive.href : routeHref;

  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;

    const sections = Array.from(main.querySelectorAll<HTMLElement>('section[id], [data-nav-href]'));
    const matchingSections = sections.flatMap((section) => {
      const sectionHref = section.dataset.navHref ?? `/${section.id}`;
      return links.some(({ href }) => href === sectionHref) ? [{ section, href: sectionHref }] : [];
    });
    if (!matchingSections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const section = matchingSections.find(({ section: item }) => item === visible.target);
        if (section) setSectionActive({ pathname, href: section.href });
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    matchingSections.forEach(({ section }) => observer.observe(section));
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    let frame = 0;
    const updateScrollState = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        setCompact((current) => (current === (scrollTop > 24) ? current : scrollTop > 24));
      });
    };

    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refreshSession = () => {
      void getSession().then((nextSession) => {
        if (active) setAccountSession(nextSession);
      });
    };
    refreshSession();
    window.addEventListener('bbc-account-session', refreshSession);
    window.addEventListener('storage', refreshSession);
    return () => {
      active = false;
      window.removeEventListener('bbc-account-session', refreshSession);
      window.removeEventListener('storage', refreshSession);
    };
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    const pill = activePillRef.current;
    if (!nav || !pill) return;
    const activeLink = nav.querySelector<HTMLElement>('[data-active="true"]');

    const updatePill = () => {
      if (!activeLink) {
        pill.style.width = '0px';
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      pill.style.width = `${linkRect.width}px`;
      pill.style.transform = `translate(${linkRect.left - navRect.left}px, -50%)`;
    };

    updatePill();
    const observer = new ResizeObserver(updatePill);
    observer.observe(nav);
    if (activeLink) observer.observe(activeLink);
    return () => observer.disconnect();
  }, [activeHref, locale]);

  return (
    <header className={`${styles.header} ${overlay ? styles.overlay : ''}`}>
      <div className={styles.frame}>
        <div className={`${styles.bar} ${compact ? styles.compact : ''} ${accountSession ? styles.accountBarLoggedIn : ''}`}>
          <Link
            href="/"
            aria-label={tournamentName || 'Baliadangi Booyah Community Home'}
            className={styles.logoLink}
          >
            {customLogo ? (
              <Image
                src={customLogo}
                alt={`${tournamentName || 'BBC Esports'} logo`}
                width={36}
                height={36}
                sizes="36px"
                className={styles.customLogo}
              />
            ) : (
              <Image
                src="/images/logos/bbc-logo.png"
                alt="Baliadangi BOOYAH Community logo"
                width={720}
                height={276}
                priority
                className={styles.logo}
              />
            )}
          </Link>

          <nav
            ref={navRef}
            aria-label={translate(locale, 'Primary Navigation')}
            className={styles.desktopNav}
          >
            <span ref={activePillRef} className={styles.activePill} aria-hidden="true" />
            {links.slice(0, 6).map(({ href, label, Icon }) => {
              const active = activeHref === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={translate(locale, label)}
                  aria-current={active ? 'page' : undefined}
                  data-active={active}
                  className={`${styles.navLink} ${href === '/register' ? styles.cta : ''}`}
                  title={translate(locale, label)}
                  prefetch
                  onPointerEnter={() => router.prefetch(href)}
                >
                  <Icon className={styles.navIcon} aria-hidden="true" />
                  {href === '/leaderboard' && isLive && <span className={styles.liveDot} aria-hidden="true" />}
                  <span className={styles.navLabel}>{translate(locale, label)}</span>
                </Link>
              );
            })}
          </nav>

          <div className={styles.desktopTools}>
            <LanguageSwitcher />
          </div>

          <MobileNavigationMenu locale={locale} activeHref={activeHref} isLive={isLive} />
          <AccountNavActions />
        </div>
      </div>
    </header>
  );
}
