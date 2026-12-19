'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export function RouteNavigationProgress() {
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const timeoutRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      timeoutRef.current = window.setTimeout(() => setActive(false), 0);
    }
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || href.startsWith('#') || target.hasAttribute('download') || target.getAttribute('target') === '_blank') return;

      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;

      setActive(true);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setActive(false), 8000);
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!active) return null;
  return (
    <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[9999] h-1 overflow-hidden bg-transparent">
      <div className="h-full w-[72%] origin-left animate-[nav-progress_1.2s_ease-in-out_infinite] bg-volt-400 shadow-[0_0_10px_rgba(34,211,238,.8)]" />
    </div>
  );
}
