'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, ClipboardList, Menu, Newspaper, ShieldCheck, Trophy, X } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';

const links = [
  { href: '/news', label: 'News & Updates', Icon: Newspaper },
  { href: '/timeline', label: 'Battle Timeline', Icon: CalendarClock },
  { href: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
  { href: '/register', label: 'Register & Status', Icon: ClipboardList },
  { href: '/manager/login', label: 'Control Room', Icon: ShieldCheck },
] as const;

export function MobileNavigationMenu({ locale, overlay }: { locale: Locale; overlay: boolean }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative lg:hidden" ref={menuRef}>
      <button
        type="button"
        aria-label={translate(locale, open ? 'Close navigation menu' : 'Open navigation menu')}
        aria-expanded={open}
        aria-controls="mobile-primary-menu"
        onClick={() => setOpen((value) => !value)}
        className={`inline-flex h-10 w-10 items-center justify-center rounded border transition-colors focus:outline-none focus-visible:ring-2 ${
          overlay
            ? 'border-white/25 text-white hover:border-[#ff3b4e] hover:text-[#ff6b7a] focus-visible:ring-[#ff3b4e]'
            : 'border-slate-700 text-white hover:border-volt-400 hover:text-volt-300 focus-visible:ring-volt-400'
        }`}
      >
        {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
      </button>

      <div
        id="mobile-primary-menu"
        className={`absolute right-0 top-[calc(100%+10px)] z-[70] w-60 origin-top-right rounded border border-red-500/30 bg-[#100b0e]/[.98] p-2 shadow-[0_18px_50px_rgba(0,0,0,.65)] backdrop-blur-xl transition duration-200 ${
          open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-[.98] opacity-0'
        }`}
        aria-hidden={!open}
      >
        <nav aria-label={translate(locale, 'Primary Navigation')} className="grid gap-1">
          {links.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center gap-3 rounded-sm px-3 text-xs font-semibold uppercase tracking-wider text-zinc-200 transition-colors hover:bg-red-500/10 hover:text-[#ff6b7a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b4e]"
            >
              <Icon size={17} aria-hidden="true" />
              <span>{translate(locale, label)}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
