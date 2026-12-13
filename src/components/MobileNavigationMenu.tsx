'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { BookOpen, CalendarClock, ClipboardList, House, Menu, Newspaper, ShieldCheck, Trophy, X } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import styles from './Navbar.module.css';

const links = [
  { href: '/', label: 'Home', Icon: House },
  { href: '/news', label: 'News & Updates', Icon: Newspaper },
  { href: '/timeline', label: 'Battle Timeline', Icon: CalendarClock },
  { href: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
  { href: '/rules', label: 'Rulebook', Icon: BookOpen },
  { href: '/register', label: 'Register & Status', Icon: ClipboardList },
  { href: '/manager/login', label: 'Control Room', Icon: ShieldCheck },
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
  const [open, setOpen] = useState(false);
  const portalRoot = useSyncExternalStore(subscribeToDocument, getPortalRoot, getServerPortalRoot);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);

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
              <span className={styles.drawerTitle}>{translate(locale, 'Primary Navigation')}</span>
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
              {links.filter(({ href }) => href !== '/register' && href !== '/manager/login').map(({ href, label, Icon }) => {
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
                <Link
                  href="/manager/login"
                  aria-current={activeHref === '/manager/login' ? 'page' : undefined}
                  onClick={closeMenu}
                  className={styles.drawerControl}
                >
                  <ShieldCheck className={styles.drawerIcon} aria-hidden="true" />
                  <span>{translate(locale, 'Control Room')}</span>
                </Link>
                <LanguageSwitcher />
              </div>
            </div>
          </aside>
        </div>,
        portalRoot,
      )}
    </div>
  );
}
