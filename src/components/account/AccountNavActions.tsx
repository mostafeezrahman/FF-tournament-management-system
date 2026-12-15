'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, LogOut, UserPlus } from 'lucide-react';
import { getSession, prefetchAccountData, signOut, type AccountSession } from '@/lib/account/api';
import { accountText } from '@/lib/account/messages';
import { usePublicLocale } from '@/components/PublicLocaleProvider';
import { AccountIcon } from '@/components/AccountIcon';
import styles from '@/components/Navbar.module.css';

const menuLinks = [
  ['/profile', 'Profile'],
  ['/team', 'My Team'],
  ['/tournaments', 'My Tournaments'],
  ['/settings', 'Account settings'],
] as const;

function initials(fullName: string): string {
  return fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

export function AccountNavActions() {
  const { locale } = usePublicLocale();
  const router = useRouter();
  const pathname = usePathname();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const text = (key: string) => accountText(locale, key);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getSession().then((next) => {
        if (active) setSession(next);
      });
    };
    const handleSession = () => refresh();
    refresh();
    window.addEventListener('bbc-account-session', handleSession);
    window.addEventListener('storage', handleSession);
    return () => {
      active = false;
      window.removeEventListener('bbc-account-session', handleSession);
      window.removeEventListener('storage', handleSession);
    };
  }, []);

  useEffect(() => {
    const message = window.sessionStorage.getItem('bbc-account-toast');
    if (!message) return;
    window.sessionStorage.removeItem('bbc-account-toast');
    const frame = window.requestAnimationFrame(() => setToast(accountText(locale, message)));
    const timer = window.setTimeout(() => setToast(''), 4000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [pathname, locale]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    menuRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) setConfirmOpen(false);
      if (event.key === 'Tab') {
        const dialog = document.querySelector<HTMLElement>('[data-account-signout-dialog]');
        if (!dialog) return;
        const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled])'));
        const [first, last] = [focusable[0], focusable[focusable.length - 1]];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.querySelector<HTMLButtonElement>('[data-account-signout-cancel]')?.focus();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, busy]);

  const finishSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      window.dispatchEvent(new Event('bbc-account-session'));
      window.sessionStorage.setItem('bbc-account-toast', 'Signed out');
      setConfirmOpen(false);
      router.push('/');
    } catch {
      setToast(text('Unable to save. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.accountActions} ref={wrapperRef}>
      {session ? (
        <div className={styles.accountSignedIn}>
          <Link
            href="/profile"
            className={styles.accountMobileProfile}
            aria-label={locale === 'bn' ? 'প্রোফাইল' : 'Profile'}
          >
            <span className={styles.accountAvatar} aria-hidden="true">{initials(session.fullName)}</span>
          </Link>
          <button
            ref={triggerRef}
            className={styles.accountIdentity}
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className={styles.accountAvatar} aria-hidden="true">{initials(session.fullName)}</span>
            <span className={styles.accountFirstName}>{session.fullName.split(/\s+/)[0]}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className={styles.accountDropdown} role="menu" ref={menuRef}>
              {menuLinks.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  onMouseEnter={() => { void prefetchAccountData(); }}
                  onFocus={() => { void prefetchAccountData(); }}
                  className={styles.accountMenuLink}
                >
                  {text(label)}
                </Link>
              ))}
              <button
                type="button"
                role="menuitem"
                className={`${styles.accountMenuLink} ${styles.accountSignOut}`}
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmOpen(true);
                }}
              >
                <LogOut size={15} aria-hidden="true" />
                {text('Sign out')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.accountSignedOut}>
          <button
            ref={triggerRef}
            className={styles.accountIdentity}
            type="button"
            aria-label={locale === 'bn' ? 'অ্যাকাউন্ট' : 'Account'}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <AccountIcon />
          </button>
          {menuOpen && (
            <div className={styles.accountDropdown} role="menu" ref={menuRef}>
              <Link href="/signin" role="menuitem" className={styles.accountMenuLink} onClick={() => setMenuOpen(false)}>
                <KeyRound size={15} aria-hidden="true" />{text('Sign in')}
              </Link>
              <Link href="/signup" role="menuitem" className={styles.accountMenuLink} onClick={() => setMenuOpen(false)}>
                <UserPlus size={15} aria-hidden="true" />{text('Sign up')}
              </Link>
            </div>
          )}
        </div>
      )}
      {toast && <div className={styles.accountToast} role="status" aria-live="polite">{toast}</div>}
      {confirmOpen && (
        <div className={styles.accountModalBackdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setConfirmOpen(false);
        }}>
          <section
            data-account-signout-dialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-signout-title"
            className={styles.accountConfirm}
          >
            <h2 id="account-signout-title">{text('Sign out?')}</h2>
            <p>{text('Are you sure you want to sign out?')}</p>
            <div className={styles.accountConfirmActions}>
              <button type="button" data-account-signout-cancel onClick={() => setConfirmOpen(false)} disabled={busy}>
                {text('Cancel')}
              </button>
              <button type="button" onClick={() => void finishSignOut()} disabled={busy}>
                <LogOut size={15} aria-hidden="true" />
                {busy ? text('Loading...') : text('Sign out')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
