'use client';

import { useEffect, useRef, useState } from 'react';
import { Megaphone } from 'lucide-react';

export function AnnouncementBanner({ announcement }: { announcement: string }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLParagraphElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [duration, setDuration] = useState(12);

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const updateOverflow = () => {
      const contentWidth = content.scrollWidth;
      setIsOverflowing(contentWidth > viewport.clientWidth);
      setDuration(Math.max(12, Math.ceil((contentWidth + 48) / 36)));
    };

    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [announcement]);

  const item = (
    <div className="announcement-marquee-item">
      <p ref={contentRef} className="whitespace-nowrap text-sm font-medium text-slate-100">{announcement}</p>
    </div>
  );

  return (
    <section aria-label="Tournament Announcement" className="border-b border-volt-400/25 bg-volt-500/10">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3.5">
        <Megaphone aria-hidden="true" className="h-5 w-5 shrink-0 text-volt-400" />
        <div
          ref={viewportRef}
          className="announcement-viewport min-w-0 flex-1"
          tabIndex={isOverflowing ? 0 : undefined}
        >
          <div
            className={isOverflowing ? 'announcement-marquee' : 'announcement-marquee-track'}
            style={isOverflowing ? { animationDuration: `${duration}s` } : undefined}
          >
            {item}
            {isOverflowing && (
              <div aria-hidden="true" className="announcement-marquee-item">
                <p className="whitespace-nowrap text-sm font-medium text-slate-100">{announcement}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
