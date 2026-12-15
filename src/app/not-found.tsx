import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, House, SearchX, Trophy } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { translate, type Locale } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const title = locale === 'bn'
    ? '৪০৪ — পাতা পাওয়া যায়নি | বালিয়াডাঙ্গী বুয়াহ কাপ R1'
    : '404 — Page Not Found | Baliadangi BOOYAH Cup R1';
  const description = locale === 'bn'
    ? 'অনুরোধ করা পাতাটি পাওয়া যায়নি।'
    : 'The requested page could not be found.';

  return { title, description };
}

export default async function NotFound() {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const t = (text: string) => translate(locale, text);
  const fontClass = locale === 'bn' ? 'font-sans' : 'font-display';

  return (
    <div className={`relative flex min-h-screen flex-col overflow-hidden bg-arena-950 ${fontClass}`}>
      <Navbar tournamentName="Baliadangi BOOYAH Cup R1" locale={locale} />

      <main className="broadcast-grid relative flex flex-1 items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-volt-500/10 blur-3xl"
        />

        <section className="relative mx-auto w-full max-w-4xl text-center">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-volt-400/30 bg-volt-500/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-volt-300">
            <SearchX aria-hidden="true" className="h-4 w-4" />
            {t('Page not found')}
          </div>

          <div className="relative mx-auto max-w-3xl">
            <p
              aria-hidden="true"
              className="select-none text-[8rem] font-bold leading-none tracking-[-0.08em] text-white/[0.045] sm:text-[12rem] lg:text-[16rem]"
            >
              404
            </p>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="space-y-4 px-4">
                <p className="text-xs font-bold uppercase tracking-[0.35em] text-volt-400">
                  {t('Wrong drop zone')}
                </p>
                <h1 className="not-found-heading text-4xl font-normal uppercase leading-tight text-white sm:text-6xl">
                  {t('This page has left the arena')}
                </h1>
                <p className="mx-auto max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
                  {t('The link may be outdated, incomplete, or pointing to a page that no longer exists.')}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              href="/"
              className="clip-cta inline-flex min-h-12 items-center justify-center gap-2 bg-volt-500 px-6 py-3 font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
            >
              <House aria-hidden="true" className="h-4 w-4" />
              {t('Back to home')}
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded border border-white/15 bg-white/[0.04] px-6 py-3 font-bold uppercase tracking-wider text-white transition-colors hover:border-volt-400/60 hover:bg-volt-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {t('Registration & status')}
            </Link>
          </div>

          <nav aria-label={t('Helpful links')} className="mx-auto mt-10 grid max-w-2xl gap-3 sm:grid-cols-2">
            <Link
              href="/timeline"
              className="group flex items-center gap-4 rounded border border-white/10 bg-black/20 p-4 text-left transition-colors hover:border-volt-400/40 hover:bg-volt-500/[0.06]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-white/[0.06] text-volt-300">
                <CalendarClock aria-hidden="true" className="h-5 w-5" />
              </span>
              <span>
                <span className="block font-bold uppercase text-white">{t('Battle timeline')}</span>
                <span className="mt-0.5 block text-xs text-zinc-500">{t('Check the next tournament deadline')}</span>
              </span>
            </Link>
            <Link
              href="/leaderboard"
              className="group flex items-center gap-4 rounded border border-white/10 bg-black/20 p-4 text-left transition-colors hover:border-volt-400/40 hover:bg-volt-500/[0.06]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-white/[0.06] text-volt-300">
                <Trophy aria-hidden="true" className="h-5 w-5" />
              </span>
              <span>
                <span className="block font-bold uppercase text-white">{t('Leaderboard')}</span>
                <span className="mt-0.5 block text-xs text-zinc-500">{t('View live tournament standings')}</span>
              </span>
            </Link>
          </nav>
        </section>
      </main>
    </div>
  );
}
