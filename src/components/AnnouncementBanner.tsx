'use client';

import { useEffect, useRef } from 'react';
import { Megaphone } from 'lucide-react';

export function AnnouncementBanner({ announcement }: { announcement: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    if (!section || !viewport) return;

    const handleWheel = (event: WheelEvent) => {
      if (viewport.scrollWidth <= viewport.clientWidth) return;

      const deltaX = event.shiftKey ? event.deltaY : event.deltaX;
      const delta = deltaX || event.deltaY;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
      const nextScrollLeft = viewport.scrollLeft + delta * scale;
      const maxScrollLeft = viewport.scrollWidth - viewport.clientWidth;
      const clampedScrollLeft = Math.max(0, Math.min(nextScrollLeft, maxScrollLeft));

      if (clampedScrollLeft !== viewport.scrollLeft) {
        const reachedBoundary = delta > 0
          ? clampedScrollLeft === maxScrollLeft
          : clampedScrollLeft === 0;

        viewport.scrollLeft = clampedScrollLeft;

        if (!reachedBoundary || event.deltaY === 0) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    };

    section.addEventListener('wheel', handleWheel, { passive: false });
    return () => section.removeEventListener('wheel', handleWheel);
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Tournament Announcement"
      className="border-b border-volt-400/25 bg-volt-500/10 py-4 sm:py-5"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Megaphone
          aria-hidden="true"
          className="h-[6vh] w-[6vh] shrink-0 text-volt-400"
        />
        <div
          ref={viewportRef}
          className="announcement-viewport min-w-0 flex-1"
          role="region"
          aria-label="Announcement text. Scroll horizontally to read the full message."
          tabIndex={0}
        >
          <div className="announcement-track">
            <div className="announcement-item">
              <p className="whitespace-nowrap font-cascadia text-[5vh] leading-none text-slate-100">
                {announcement}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
