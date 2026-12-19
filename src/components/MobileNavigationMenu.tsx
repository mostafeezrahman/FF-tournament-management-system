'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, CalendarClock, ClipboardList, House, LogOut, Menu, Newspaper, Trophy, X } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { getSession, signOut, type AccountSession } from '@/lib/account/api';
import { accountText } from '@/lib/account/messages';
import { AccountIcon } from './AccountIcon';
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const portalRoot = useSyncExternalStore(subscribeToDocument, getPortalRoot, getServerPortalRoot);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const signOutTriggerRef = useRef<HTMLButtonElement>(null);
  const signOutDialogRef = useRef<HTMLElement>(null);
  const signOutCancelRef = useRef<HTMLButtonElement>(null);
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
      if (confirmSignOutOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        triggerRef.current?.focus();
        setOpen(false);
        setAccountMenuOpen(false);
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
  }, [confirmSignOutOpen, open]);

  useEffect(() => {
    if (!confirmSignOutOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !signingOut) {
        event.preventDefault();
        setConfirmSignOutOpen(false);
        requestAnimationFrame(() => signOutTriggerRef.current?.focus());
        return;
      }
      if (event.key !== 'Tab' || !signOutDialogRef.current) return;

      const focusable = Array.from(
        signOutDialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])'),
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
    signOutCancelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmSignOutOpen, signingOut]);

  const closeMenu = () => {
    triggerRef.current?.focus();
    setOpen(false);
    setAccountMenuOpen(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError('');
    try {
      await signOut();
      window.dispatchEvent(new Event('bbc-account-session'));
      setConfirmSignOutOpen(false);
      closeMenu();
      router.push('/');
    } catch {
      setSignOutError(accountText(locale, 'Unable to sign out. Please try again.'));
    } finally {
      setSigningOut(false);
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
        onClick={() => {
          setOpen((value) => !value);
          setAccountMenuOpen(false);
        }}
        className={styles.menuButton}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>

      {portalRoot && createPortal(
        <>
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
              aria-hidden={confirmSignOutOpen}
              inert={confirmSignOutOpen}
            >
              <div className={styles.drawerHeader}>
                <Link
                  href="/"
                  aria-label={locale === 'bn' ? 'হোম' : 'Home'}
                  onClick={closeMenu}
                  className={styles.drawerLogo}
                >
                  <Image src="/images/logos/bbc-icon.png" alt="" width={40} height={40} />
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
                      prefetch
                      onPointerEnter={() => router.prefetch(href)}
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
                  <div className={styles.drawerFooterActions}>
                    <div className={styles.drawerAccountGroup}>
                      {session ? (
                        <>
                          <Link
                            href="/profile"
                            onClick={closeMenu}
                            className={styles.drawerAccountTrigger}
                            aria-label={locale === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My account'}
                          >
                            <AccountIcon />
                          </Link>
                          <button
                            ref={signOutTriggerRef}
                            type="button"
                            className={styles.drawerSignOut}
                            onClick={() => {
                              setSignOutError('');
                              setConfirmSignOutOpen(true);
                            }}
                            disabled={signingOut}
                          >
                            <LogOut size={17} aria-hidden="true" />
                            <span>{accountText(locale, signingOut ? 'Loading...' : 'Sign out')}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={styles.drawerAccountTrigger}
                            aria-label={translate(locale, 'Account')}
                            aria-expanded={accountMenuOpen}
                            aria-controls="mobile-account-links"
                            onClick={() => setAccountMenuOpen((value) => !value)}
                          >
                            <AccountIcon />
                          </button>
                          {accountMenuOpen && (
                            <div id="mobile-account-links" className={styles.drawerAccountMenu}>
                              <Link href="/signin" onClick={closeMenu}>{translate(locale, 'Sign in')}</Link>
                              <Link href="/signup" onClick={closeMenu}>{translate(locale, 'Sign up')}</Link>
                            </div>
                          )}
                          <Link
                            href="/signin"
                            onClick={closeMenu}
                            className={styles.drawerMyAccount}
                          >
                            {locale === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My Account'}
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
          {confirmSignOutOpen && (
            <div
              className={styles.accountModalBackdrop}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !signingOut) {
                  setConfirmSignOutOpen(false);
                  requestAnimationFrame(() => signOutTriggerRef.current?.focus());
                }
              }}
            >
              <section
                ref={signOutDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="mobile-account-signout-title"
                className={styles.accountConfirm}
              >
                <h2 id="mobile-account-signout-title">{accountText(locale, 'Sign out?')}</h2>
                <p>{accountText(locale, 'Are you sure you want to sign out?')}</p>
                {signOutError && (
                  <div className={styles.accountConfirmError} role="alert">{signOutError}</div>
                )}
                <div className={styles.accountConfirmActions}>
                  <button
                    ref={signOutCancelRef}
                    type="button"
                    onClick={() => {
                      if (signingOut) return;
                      setConfirmSignOutOpen(false);
                      requestAnimationFrame(() => signOutTriggerRef.current?.focus());
                    }}
                    disabled={signingOut}
                  >
                    {accountText(locale, 'Cancel')}
                  </button>
                  <button type="button" onClick={() => void handleSignOut()} disabled={signingOut}>
                    <LogOut size={15} aria-hidden="true" />
                    {accountText(locale, signingOut ? 'Loading...' : 'Sign out')}
                  </button>
                </div>
              </section>
            </div>
          )}
        </>,
        portalRoot,
      )}
    </div>
  );
}
