'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties, MouseEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';
import styles from './PaymentGuidelineVideo.module.css';

function formatTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0:00';
  const total = Math.floor(value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function PaymentGuidelineVideo() {
  const { locale } = usePublicLocale();
  const t = (text: string) => translate(locale, text);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playControlRef = useRef<HTMLButtonElement>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [watched, setWatched] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (started) playControlRef.current?.focus({ preventScroll: true });
  }, [started]);

  const startVideo = () => {
    const video = videoRef.current;
    if (!video) return;

    setFailed(false);
    setLoading(true);
    const playback = video.play();
    if (playback) {
      playback.catch(() => {
        setLoading(false);
        setFailed(true);
      });
    }
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      if (video.ended) {
        video.currentTime = 0;
        setCurrentTime(0);
      }
      setWatched(false);
      setFailed(false);
      const playback = video.play();
      if (playback) {
        playback.catch(() => setFailed(true));
      }
      return;
    }

    video.pause();
  };

  const handleSeek = (event: ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;

    const next = Number(event.currentTarget.value);
    if (!Number.isFinite(next)) return;
    video.currentTime = next;
    setCurrentTime(next);
    if (video.ended) setWatched(false);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const blockContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section className={styles.section} aria-labelledby="payment-guideline-heading">
      <span className={styles.scanlines} aria-hidden="true" />
      <span className={styles.grid} aria-hidden="true" />
      <span className={styles.hud} aria-hidden="true">
        <svg viewBox="0 0 900 120" preserveAspectRatio="none">
          <path d="M0 1h84L1 84M900 1h-84l84 84" />
        </svg>
      </span>

      <header className={styles.header}>
        <p className={styles.kicker} lang="en" translate="no">
          <span className={styles.blinkDot} aria-hidden="true" />
          BBC // PAYMENT BRIEFING
        </p>

        <div className={styles.headingRow}>
          <h2
            id="payment-guideline-heading"
            className={styles.title}
            lang="en"
            translate="no"
          >
            PAYMENT <span>GUIDELINE</span>
          </h2>
          <span className={styles.mustWatchBadge}>
            <ShieldCheck aria-hidden="true" />
            {t('WATCH BEFORE YOU REGISTER')}
          </span>
        </div>

        <p className={styles.subtitle}>
          {t('See exactly how to send the entry fee, copy the bKash or Nagad number, and submit your TrxID.')}
        </p>
      </header>

      <div
        className={styles.player}
        onContextMenu={blockContextMenu}
        onDragStart={(event) => event.preventDefault()}
      >
        <video
          ref={videoRef}
          className={styles.video}
          src="/videos/payment-guideline.mp4"
          playsInline
          preload="metadata"
          controls={false}
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          disableRemotePlayback
          onClick={togglePlayback}
          onPlay={() => {
            setStarted(true);
            setPlaying(true);
            setLoading(false);
            setBuffering(false);
            setWatched(false);
          }}
          onPlaying={() => {
            setStarted(true);
            setPlaying(true);
            setLoading(false);
            setBuffering(false);
          }}
          onPause={() => setPlaying(false)}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
          onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          onEnded={(event) => {
            setPlaying(false);
            setBuffering(false);
            setWatched(true);
            setCurrentTime(event.currentTarget.duration || 0);
          }}
          onError={() => {
            setFailed(true);
            setLoading(false);
            setPlaying(false);
          }}
          aria-label={t('Payment guideline video')}
        />

        {!started && (
          <button
            type="button"
            className={styles.cover}
            onClick={startVideo}
            aria-label={t('Play payment guideline video')}
            aria-busy={loading}
          >
            <span className={styles.coverBg} aria-hidden="true" />
            <span className={styles.coverGhost} aria-hidden="true">
              PAY
            </span>

            <span className={styles.characterVyra} aria-hidden="true">
              <Image
                src="/images/characters/vyra.webp"
                alt=""
                fill
                draggable={false}
                sizes="(max-width: 640px) 210px, 220px"
                className={styles.characterImage}
              />
            </span>
            <span className={styles.characterKairo} aria-hidden="true">
              <Image
                src="/images/characters/kairo.webp"
                alt=""
                fill
                draggable={false}
                sizes="(max-width: 640px) 290px, 310px"
                className={styles.characterImage}
              />
            </span>

            <span className={styles.coverShade} aria-hidden="true" />
            <span className={styles.cornerTop} aria-hidden="true" />
            <span className={styles.cornerBottom} aria-hidden="true" />

            <span className={styles.coverContent}>
              <span className={styles.coverTag}>
                <Smartphone aria-hidden="true" />
                {t('PAYMENT WALKTHROUGH')}
              </span>
              <span className={styles.posterHeadline} lang="en" translate="no">
                SEND MONEY.
                <br />
                SAVE YOUR TRXID.
                <br />
                LOCK YOUR SLOT.
              </span>
              <span className={styles.posterSub}>
                {t('bKash / Nagad • Correct number • TrxID')}
              </span>
              <span className={styles.playRow}>
                <span className={styles.playButton} aria-hidden="true">
                  {loading ? (
                    <LoaderCircle className={styles.spinner} />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                </span>
                <span className={styles.playLabel}>
                  {loading ? t('LOADING VIDEO') : t('PLAY VIDEO')}
                </span>
              </span>
            </span>
          </button>
        )}

        {started && (
          <>
            <div className={styles.controls} role="group" aria-label={t('Video controls')}>
              <button
                ref={playControlRef}
                type="button"
                className={styles.playToggle}
                onClick={togglePlayback}
                aria-label={watched ? t('Replay video') : playing ? t('Pause video') : t('Play video')}
              >
                {watched ? <RotateCcw /> : playing ? <Pause /> : <Play fill="currentColor" />}
              </button>

              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={duration > 0 ? Math.min(currentTime, duration) : 0}
                onChange={handleSeek}
                disabled={duration <= 0}
                className={styles.seek}
                style={{ '--progress': `${progress}%` } as CSSProperties}
                aria-label={t('Seek video')}
                aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
              />

              <span className={styles.time} aria-hidden="true">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              <button
                type="button"
                className={styles.muteToggle}
                onClick={toggleMute}
                aria-label={muted ? t('Unmute video') : t('Mute video')}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
            </div>

            {!playing && !buffering && (
              <button
                type="button"
                className={styles.centerPlay}
                onClick={togglePlayback}
                aria-label={watched ? t('Replay video') : t('Play video')}
              >
                {watched ? <RotateCcw /> : <Play fill="currentColor" />}
              </button>
            )}

            {buffering && (
              <span className={styles.buffering} role="status" aria-label={t('LOADING VIDEO')}>
                <LoaderCircle />
              </span>
            )}

            {watched && (
              <span className={styles.watchedBadge} role="status">
                <CheckCircle2 aria-hidden="true" />
                {t('Guideline watched')}
              </span>
            )}
          </>
        )}
      </div>

      {failed && (
        <p className={styles.error} role="alert">
          <AlertTriangle aria-hidden="true" />
          {t('The video could not play. Please refresh the page and try again.')}
        </p>
      )}

      <div className={styles.steps}>
        <span>
          <b>01</b> {t('Choose bKash or Nagad')}
        </span>
        <span>
          <b>02</b> {t('Send the exact entry fee')}
        </span>
        <span>
          <b>03</b> {t('Submit the TrxID below')}
        </span>
        <span className={styles.downHint}>
          <ArrowDown aria-hidden="true" />
          {t('Registration form below')}
        </span>
      </div>
    </section>
  );
}
