import { Megaphone } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';

export function AnnouncementBanner({ announcement, locale = 'en' }: { announcement: string; locale?: Locale }) {
  return (
    <section
      aria-label={translate(locale, 'Tournament Announcement')}
      className="border-b border-volt-400/25 bg-volt-500/10 py-4 sm:py-5"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Megaphone
          aria-hidden="true"
          className="h-[6vh] w-[6vh] shrink-0 text-volt-400"
        />
        <div
          className="announcement-viewport min-w-0 flex-1"
          role="region"
          aria-label={translate(locale, 'Announcement text')}
          tabIndex={0}
        >
          <div className="announcement-track">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                className="announcement-item"
                aria-hidden={copy === 1}
              >
                <p className="whitespace-nowrap font-cascadia text-[5vh] leading-none text-slate-100">
                  {announcement}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
