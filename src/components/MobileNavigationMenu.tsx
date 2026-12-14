'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { BookOpen, CalendarClock, ClipboardList, House, LogOut, Menu, Newspaper, Trophy, UserRound, X } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { getSession, signOut, type AccountSession } from '@/lib/account/api';
import { useRouter } from 'next/navigation';
import { LanguageSwitcher } from './LanguageSwitcher';
import styles from './Navbar.module.css';

const links = [
  { href: '/', label: 'Home', Icon: House },
  { href: '/news', label: 'News & Updates', Icon: Newspaper },
  { href: '/timeline', label: 'Battle Timeline', Icon: CalendarClock },
  { href: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
  { href: '/rules', label: 'Rulebook', Icon: BookOpen },
  { href: '/register', label: 'Register & Status', Icon: ClipboardList },
] as const;

function subscribeToDocument() {
  return () => {};
}

function getPortalRoot(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.body;
}

function getServerPortalRoot(): null {
  return null;
}

interface MobileNavigationMenuProps {
  locale: Locale;
  activeHref: string | null;
  isLive: boolean;
}

export function MobileNavigationMenu({ locale, activeHref, isLive }: MobileNavigationMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const signOutCancelRef = useRef<HTMLButtonElement>(null);
  const portalRoot = useSyncExternalStore(subscribeToDocument, getPortalRoot, getServerPortalRoot);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getSession().then((nextSession) => {
        if (active) setSession(nextSession);
      });
    };
    refresh();
    window.addEventListener('bbc-account-session', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener('bbc-account-session', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) triggerRef.current?.focus();
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => {
      drawerRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);

  useEffect(() => {
    if (!signOutOpen) return;
    signOutCancelRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !signOutBusy) {
        setSignOutOpen(false);
      }
      if (event.key !== 'Tab') return;
      const dialog = document.querySelector<HTMLElement>('[data-mobile-signout-dialog]');
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled])'));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [signOutOpen, signOutBusy]);

  const confirmSignOut = async () => {
    setSignOutBusy(true);
    try {
      await signOut();
      window.dispatchEvent(new Event('bbc-account-session'));
      setSignOutOpen(false);
      setOpen(false);
      setSession(null);
      window.sessionStorage.setItem('bbc-account-toast', 'Signed out');
      router.push('/');
    } finally {
      setSignOutBusy(false);
    }
  };

  return (
    <div className={styles.mobileMenu}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={translate(locale, open ? 'Close navigation menu' : 'Open navigation menu')}
        aria-expanded={open}
        aria-controls="mobile-primary-menu"
        onClick={() => setOpen((value) => !value)}
        className={styles.menuButton}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>

      {portalRoot && createPortal(
        <div
          className={`${styles.drawerLayer} ${open ? styles.drawerLayerOpen : ''}`}
          aria-hidden={!open}
          inert={!open}
        >
          <button
            type="button"
            className={styles.drawerBackdrop}
            aria-label={locale === 'bn' ? 'মেনু বন্ধ করুন' : 'Close navigation menu'}
            onClick={closeMenu}
          />
          <aside
            id="mobile-primary-menu"
            ref={drawerRef}
            className={styles.drawer}
            role="dialog"
            aria-modal="true"
            aria-label={translate(locale, 'Primary Navigation')}
          >
            <div className={styles.drawerHeader}>
              <Link
                href={session ? '/profile' : '/signin'}
                onClick={closeMenu}
                className={styles.drawerAccountTop}
                aria-label={session
                  ? (locale === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My account')
                  : (locale === 'bn' ? 'সাইন ইন' : 'Sign in')}
              >
                <span className={styles.drawerAccountIcon}>
                  <UserRound size={17} aria-hidden="true" />
                </span>
                <span>{session
                  ? (locale === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My account')
                  : (locale === 'bn' ? 'সাইন ইন' : 'Sign in')}</span>
              </Link>
              <button
                type="button"
                aria-label={translate(locale, 'Close navigation menu')}
                onClick={closeMenu}
                className={styles.drawerClose}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>

            <nav className={styles.drawerLinks}>
              {links.filter(({ href }) => href !== '/register').map(({ href, label, Icon }) => {
                const active = activeHref === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeMenu}
                    className={`${styles.drawerLink} ${active ? styles.drawerActive : ''}`}
                  >
                    <Icon className={styles.drawerIcon} aria-hidden="true" />
                    <span>{translate(locale, label)}</span>
                    {href === '/leaderboard' && isLive && <span className={styles.liveDot} aria-hidden="true" />}
                  </Link>
                );
              })}
            </nav>

            <div className={styles.drawerBottom}>
              <Link
                href="/register"
                aria-current={activeHref === '/register' ? 'page' : undefined}
                onClick={closeMenu}
                className={`${styles.drawerCta} ${activeHref === '/register' ? styles.drawerActive : ''}`}
              >
                <ClipboardList className={styles.drawerIcon} aria-hidden="true" />
                <span>{translate(locale, 'Register & Status')}</span>
              </Link>
              <div className={styles.drawerFooter}>
                <LanguageSwitcher />
                {session && (
                  <button
                    type="button"
                    className={styles.drawerSignOut}
                    onClick={() => setSignOutOpen(true)}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>{locale === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>,
        portalRoot,
      )}
      {portalRoot && signOutOpen && createPortal(
        <div
          className={styles.accountModalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !signOutBusy) setSignOutOpen(false);
          }}
        >
          <section
            data-mobile-signout-dialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-signout-title"
            className={styles.accountConfirm}
          >
            <h2 id="mobile-signout-title">{locale === 'bn' ? 'সাইন আউট করবেন?' : 'Sign out?'}</h2>
            <p>{locale === 'bn' ? 'আপনি কি সাইন আউট করতে চান?' : 'Are you sure you want to sign out?'}</p>
            <div className={styles.accountConfirmActions}>
              <button ref={signOutCancelRef} type="button" onClick={() => setSignOutOpen(false)} disabled={signOutBusy}>
                {locale === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="button" onClick={() => void confirmSignOut()} disabled={signOutBusy}>
                <LogOut size={15} aria-hidden="true" />
                {signOutBusy
                  ? (locale === 'bn' ? 'লোড হচ্ছে...' : 'Loading...')
                  : (locale === 'bn' ? 'সাইন আউট' : 'Sign Out')}
              </button>
            </div>
          </section>
        </div>,
        portalRoot,
      )}
    </div>
  );
}
