'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Radio,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import type { TimelineCategory, TimelineEvent, TimelineStatus } from '@/lib/types';
import { translate } from '@/lib/i18n';
import {
  categoryLabel,
  formatDhakaDate,
  formatDhakaTime,
  getNextUpcomingEvent,
  getTimelineStatus,
  getVisibleTimelineEvents,
  parseTimelineDate,
  timelineInstantIsEqual,
} from '@/lib/timeline';
import { CountdownTimer } from './CountdownTimer';
import { usePublicLocale } from './PublicLocaleProvider';
import styles from './BattleTimeline.module.css';

interface BattleTimelineProps {
  events?: TimelineEvent[];
  tournamentStartIso?: string;
  serverNow?: string;
  headingLevel?: 'h1' | 'h2';
}

const STATUS_LABEL_KEYS: Record<TimelineStatus, string> = {
  done: 'DONE',
  live: 'LIVE NOW',
  upcoming: 'UPCOMING',
  cancelled: 'CANCELLED',
};

function CategoryIcon({ category }: { category: TimelineCategory }) {
  const className = styles.categoryIcon;
  switch (category) {
    case 'registration':
      return <UserPlus className={className} aria-hidden="true" />;
    case 'payment':
      return <Wallet className={className} aria-hidden="true" />;
    case 'team':
      return <Users className={className} aria-hidden="true" />;
    case 'match':
      return <Swords className={className} aria-hidden="true" />;
    case 'results':
      return <Trophy className={className} aria-hidden="true" />;
    default:
      return <Radio className={className} aria-hidden="true" />;
  }
}

export function BattleTimeline({
  events = [],
  tournamentStartIso = '',
  serverNow,
  headingLevel: Heading = 'h2',
}: BattleTimelineProps) {
  const { locale } = usePublicLocale();
  const t = (text: string) => translate(locale, text);

  const initialNow = parseTimelineDate(serverNow);
  const [now, setNow] = useState(() => (Number.isFinite(initialNow) ? initialNow : Date.now()));
  const listRef = useRef<HTMLOListElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleEvents = useMemo(() => getVisibleTimelineEvents(events), [events]);
  const decoratedEvents = useMemo(
    () =>
      visibleEvents.map((event) => ({
        event,
        status: getTimelineStatus(event, now),
      })),
    [visibleEvents, now]
  );

  const nextEvent = useMemo(() => getNextUpcomingEvent(visibleEvents, now), [visibleEvents, now]);
  const liveEvent = decoratedEvents.find((item) => item.status === 'live')?.event;
  const tournamentStartMs = parseTimelineDate(tournamentStartIso);
  const tournamentStartIsFuture = Number.isFinite(tournamentStartMs) && tournamentStartMs > now;
  const countdownTarget = nextEvent?.startAt || (tournamentStartIsFuture ? tournamentStartIso : '');
  const countdownTitle = nextEvent?.title || (countdownTarget ? t('Tournament starts') : '');
  const nextEventId = nextEvent?.id;

  useEffect(() => {
    const list = listRef.current;
    const fill = fillRef.current;
    if (!list || !fill) return;

    let frame = 0;

    const measure = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const listRect = list.getBoundingClientRect();
        const nodes = Array.from(
          list.querySelectorAll<HTMLElement>('[data-timeline-node]')
        );

        let fillTo = 0;
        decoratedEvents.forEach((item, index) => {
          if (item.status !== 'done' && item.status !== 'live') return;
          const node = nodes[index];
          if (!node) return;
          const nodeRect = node.getBoundingClientRect();
          fillTo = Math.max(0, nodeRect.top - listRect.top + nodeRect.height / 2);
        });

        fill.style.height = `${fillTo}px`;
        fill.dataset.active = fillTo > 0 ? 'true' : 'false';
      });
    };

    measure();
    window.addEventListener('resize', measure);

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(list);
    }

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [decoratedEvents]);

  const countdownLabel = countdownTarget
    ? nextEvent
      ? t('NEXT DEADLINE')
      : t('TOURNAMENT START')
    : t('FINAL BOOYAH');

  return (
    <section id="battle-timeline" className={styles.section} aria-labelledby="battle-timeline-heading">
      <div className={styles.scanlines} aria-hidden="true" />
      <div className={styles.arenaGrid} aria-hidden="true" />
      <div className={styles.hud} aria-hidden="true">
        <svg viewBox="0 0 1600 170" preserveAspectRatio="none">
          <path d="M0 1h130L1 130M1600 1h-130l130 130" />
          <path d="M22 1h76L1 99M1578 1h-76l98 98" />
        </svg>
      </div>
      <span className={styles.ghostWord} aria-hidden="true">
        TIMELINE
      </span>

      <div className={styles.inner}>
        <div className={styles.heroRow}>
          <header className={styles.header}>
            <div className={styles.eyebrow}>
              <span className={styles.blinkDot} aria-hidden="true" />
              <span lang="en" translate="no">BBC // BATTLE SCHEDULE</span>
              <span className={styles.eyebrowRule} aria-hidden="true" />
            </div>

            <Heading id="battle-timeline-heading" className={styles.title} lang="en" translate="no">
              THE BATTLE TIMELINE
            </Heading>

            <p className={styles.subtitle} lang="en" translate="no">
              <span aria-hidden="true" />
              FROM FIRST DROP TO FINAL BOOYAH
              <span aria-hidden="true" />
            </p>

            <div className={styles.headerMeta}>
              <span className={styles.metaChip}>
                <CalendarDays aria-hidden="true" />
                {visibleEvents.length} {t(visibleEvents.length === 1 ? 'DEADLINE' : 'DEADLINES')}
              </span>
              <span className={styles.metaChip}>
                <Clock3 aria-hidden="true" />
                ASIA/DHAKA <b>UTC+6</b>
              </span>
            </div>
          </header>

          <aside className={styles.countdownCard} aria-label={t('Next deadline countdown')}>
            <span className={styles.cardCorner} aria-hidden="true" />
            <div className={styles.countdownTop}>
              <span className={styles.countdownLabel}>
                <span className={styles.tinyDot} aria-hidden="true" />
                {countdownLabel}
              </span>
              <span className={styles.syncTag}>
                <Radio aria-hidden="true" />
                {t('LIVE')}
              </span>
            </div>

            {countdownTarget ? (
              <>
                <h2 className={styles.countdownTitle}>{countdownTitle}</h2>
                <CountdownTimer
                  targetIso={countdownTarget}
                  variant="timeline"
                  locale={locale}
                />
                <p className={styles.countdownHint}>
                  <ArrowRight aria-hidden="true" />
                  {t('Countdown locks to the next visible deadline.')}
                </p>
              </>
            ) : (
              <div className={styles.countdownComplete}>
                <Trophy aria-hidden="true" />
                <p>{t('All published deadlines are complete.')}</p>
                <span>{t('Final Booyah secured.')}</span>
              </div>
            )}

            {liveEvent && (
              <div className={styles.liveNowBar}>
                <span className={styles.livePulse} aria-hidden="true" />
                <span className={styles.liveNowLabel}>{t('LIVE NOW')}</span>
                <span className={styles.liveNowTitle}>{liveEvent.title}</span>
              </div>
            )}
          </aside>
        </div>

        <div className={styles.feedHead}>
          <div>
            <p className={styles.feedEyebrow}>
              <span aria-hidden="true" />
              {t('SCHEDULE FEED')}
            </p>
            <h2 className={styles.feedTitle} lang="en" translate="no">FROM FIRST DROP TO FINAL BOOYAH</h2>
          </div>
          <div className={styles.legend} aria-hidden="true">
            {(['done', 'live', 'upcoming', 'cancelled'] as TimelineStatus[]).map((status) => (
              <span key={status} className={styles.legendItem} data-status={status}>
                <span className={styles.legendDot} />
                {t(STATUS_LABEL_KEYS[status])}
              </span>
            ))}
          </div>
        </div>

        {visibleEvents.length === 0 ? (
          <div className={styles.emptyState} role="status">
            <span className={styles.emptyIcon} aria-hidden="true">
              <Sparkles />
            </span>
            <p className={styles.emptyTitle}>{t('Schedule coming soon')}</p>
            <p className={styles.emptyCopy}>
              {t('The next battle windows will appear here once the organizer publishes them.')}
            </p>
            <span className={styles.emptyCode} aria-hidden="true">
              BBC // STANDBY
            </span>
          </div>
        ) : (
          <div className={styles.timelineShell}>
            <div className={styles.rail} aria-hidden="true">
              <span className={styles.railFill} ref={fillRef} />
            </div>

            <ol className={styles.timelineList} ref={listRef} aria-label={t('Battle schedule')}>
              {decoratedEvents.map(({ event, status }, index) => {
              const isTournamentStart = timelineInstantIsEqual(event.startAt, tournamentStartIso);
              const isNext = event.id === nextEventId;
              const untilDate = event.endAt ? formatDhakaDate(event.endAt, locale) : '';
              const untilTime = event.endAt ? formatDhakaTime(event.endAt, locale) : '';

              return (
                <li
                  key={event.id}
                  className={styles.timelineItem}
                  data-status={status}
                  aria-current={status === 'live' ? 'step' : undefined}
                  style={{ animationDelay: `${Math.min(index, 9) * 65}ms` } as CSSProperties}
                >
                  <span
                    className={styles.node}
                    data-status={status}
                    data-timeline-node
                    aria-hidden="true"
                  >
                    <span className={styles.nodePulse} />
                    <span className={styles.nodeNumber}>{String(index + 1).padStart(2, '0')}</span>
                  </span>

                  <article className={styles.card} data-status={status}>
                    <span className={styles.cardScan} aria-hidden="true" />
                    <span className={styles.ghostNumber} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div className={styles.cardTop}>
                      <span className={styles.category}>
                        <CategoryIcon category={event.category} />
                        {t(categoryLabel(event.category))}
                      </span>
                      <span className={styles.badgeGroup}>
                        {isNext && (
                          <span className={styles.nextRibbon}>
                            <span aria-hidden="true" />
                            {t('NEXT')}
                          </span>
                        )}
                        <span className={styles.statusBadge} data-status={status}>
                          {status === 'live' && (
                            <span className={styles.badgePulse} aria-hidden="true" />
                          )}
                          {t(STATUS_LABEL_KEYS[status])}
                        </span>
                      </span>
                    </div>

                    <h3 className={styles.cardTitle}>{event.title}</h3>
                    {event.description && (
                      <p className={styles.cardDescription}>{event.description}</p>
                    )}

                    <div className={styles.cardMeta}>
                      <time className={styles.dateChip} dateTime={event.startAt}>
                        <CalendarDays aria-hidden="true" />
                        <span>{formatDhakaDate(event.startAt, locale)}</span>
                      </time>
                      <time className={styles.timeChip} dateTime={event.startAt}>
                        <Clock3 aria-hidden="true" />
                        <span>{formatDhakaTime(event.startAt, locale)}</span>
                        <em>DHK</em>
                      </time>
                      {untilTime && event.endAt && (
                        <span className={styles.untilChip}>
                          <span className={styles.untilLabel}>{t('UNTIL')}</span>
                          <time dateTime={event.endAt}>
                            {untilDate} • {untilTime}
                          </time>
                        </span>
                      )}
                    </div>

                    {isTournamentStart && (
                      <span className={styles.startMarker}>
                        <Trophy aria-hidden="true" />
                        {t('TOURNAMENT START')}
                      </span>
                    )}
                  </article>
                </li>
              );
              })}
            </ol>
          </div>
        )}

        <footer className={styles.footerNote}>
          <span className={styles.footerSync}>
            <span className={styles.footerDot} aria-hidden="true" />
            {t('LIVE SCHEDULE SYNC')}
          </span>
          <span>{t('ALL TIMES SHOWN IN ASIA/DHAKA (UTC+6)')}</span>
        </footer>
      </div>
    </section>
  );
}
