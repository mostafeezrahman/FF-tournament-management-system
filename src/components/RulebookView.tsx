'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FileDown } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import {
  DEFAULT_RULEBOOK_SETTINGS,
  type BilingualText,
  type RulebookBlock,
  type RulebookPublishedPayload,
  type RulebookScoring,
  type RulebookTable,
} from '@/lib/rulebookTypes';
import styles from './RulebookView.module.css';

interface RulebookViewProps {
  payload: RulebookPublishedPayload | null;
  locale: Locale;
  error?: string;
  preview?: boolean;
}

function localizedText(value: BilingualText | undefined, locale: Locale): string {
  if (!value) return '';
  return value[locale]?.trim() || value[locale === 'bn' ? 'en' : 'bn']?.trim() || '';
}

function allowedHref(raw: string): string | null {
  const href = raw.trim();
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return null;
  try {
    const url = new URL(href);
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') return href;
  } catch {
    return null;
  }
  return null;
}

function inlineContent(text: string): ReactNode[] {
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  const result: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) result.push(text.slice(lastIndex, match.index));
    if (match[1]) {
      result.push(<strong key={`bold-${key++}`}>{match[1]}</strong>);
    } else {
      const href = allowedHref(match[3]);
      result.push(
        href ? (
          <a
            key={`link-${key++}`}
            href={href}
            target={href.startsWith('mailto:') ? undefined : '_blank'}
            rel={href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
          >
            {match[2]}
          </a>
        ) : (
          match[0]
        ),
      );
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) result.push(text.slice(lastIndex));
  return result;
}

function scoringTable(scoring: RulebookScoring, locale: Locale): RulebookTable {
  const modes: Array<{ key: keyof RulebookScoring; label: BilingualText }> = [
    { key: 'SOLO', label: { en: 'Solo', bn: 'সোলো' } },
    { key: 'DUO', label: { en: 'Duo', bn: 'ডুও' } },
    { key: 'SQUAD', label: { en: 'Squad', bn: 'স্কোয়াড' } },
  ];
  const ordinal = (position: number) => {
    if (locale === 'bn') return new Intl.NumberFormat('bn-BD').format(position) + 'তম';
    const suffix = position % 100 >= 11 && position % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[position % 10] || 'th';
    return `${position}${suffix}`;
  };
  return {
    headers: [
      { en: 'Mode', bn: 'মোড' },
      { en: 'Placement points by place', bn: 'স্থান অনুযায়ী প্লেসমেন্ট পয়েন্ট' },
      { en: 'Kill point', bn: 'কিল পয়েন্ট' },
    ],
    alignments: ['left', 'left', 'center'],
    rows: modes.map(({ key, label }) => {
      const mode = scoring[key];
      const points = mode.placementPoints.map((point, index) => `${ordinal(index + 1)}: ${new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en').format(point)}`);
      return {
        cells: [
          { text: label },
          { text: { en: points.join(', '), bn: points.join(', ') } },
          { text: { en: String(mode.killPoint), bn: new Intl.NumberFormat('bn-BD').format(mode.killPoint) } },
        ],
      };
    }),
  };
}

function TableView({ table, locale }: { table: RulebookTable; locale: Locale }) {
  return (
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={locale === 'bn' ? 'নিয়মের টেবিল' : 'Rulebook table'}>
      <table className={styles.table}>
        <thead>
          <tr>
            {table.headers.map((header, index) => (
              <th key={index} scope="col" style={{ textAlign: table.alignments[index] || 'left' }}>
                {localizedText(header, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.cells.map((cell, cellIndex) => (
                <td key={cellIndex} style={{ textAlign: table.alignments[cellIndex] || 'left' }}>
                  {cell.severity ? (
                    <span className={`${styles.severity} ${styles[`severity${cell.severity}`]}`}>
                      {localizedText(cell.text, locale)}
                    </span>
                  ) : localizedText(cell.text, locale)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BlockView({
  block,
  locale,
  scoring,
}: {
  block: RulebookBlock;
  locale: Locale;
  scoring: RulebookScoring;
}) {
  if (block.type === 'paragraph') {
    return <p className={styles.paragraph}>{inlineContent(localizedText(block.data.text, locale))}</p>;
  }
  if (block.type === 'formula') {
    return <div className={styles.formula}>{inlineContent(localizedText(block.data.text, locale))}</div>;
  }
  if (block.type === 'list') {
    const List = block.data.style === 'numbered' ? 'ol' : 'ul';
    return (
      <List className={`${styles.list} ${block.data.style === 'numbered' ? styles.numbered : ''}`}>
        {block.data.items.map((item, index) => (
          <li key={index}>{inlineContent(localizedText(item, locale))}</li>
        ))}
      </List>
    );
  }
  if (block.type === 'callout') {
    return (
      <aside className={`${styles.callout} ${styles[`callout${block.data.variant}`]}`}>
        {block.data.title && <h3>{localizedText(block.data.title, locale)}</h3>}
        <p>{inlineContent(localizedText(block.data.text, locale))}</p>
      </aside>
    );
  }
  const table = block.type === 'linkedScoring' && block.data.linked
    ? scoringTable(scoring, locale)
    : block.data.table;
  return <TableView table={table} locale={locale} />;
}

export function RulebookView({ payload, locale, error, preview = false }: RulebookViewProps) {
  const visibleSections = useMemo(
    () => (payload?.document.sections || []).filter((section) => section.visible).sort((a, b) => a.order - b.order),
    [payload],
  );
  const [activeSection, setActiveSection] = useState(visibleSections[0]?.id || '');
  const progressRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const settings = payload?.document.settings || DEFAULT_RULEBOOK_SETTINGS;
  const scoring = payload?.scoring;
  const safeScoring: RulebookScoring = scoring || {
    SOLO: { placementPoints: [], killPoint: 0, booyahBonus: 0, penalty: 0 },
    DUO: { placementPoints: [], killPoint: 0, booyahBonus: 0, penalty: 0 },
    SQUAD: { placementPoints: [], killPoint: 0, booyahBonus: 0, penalty: 0 },
  };
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
  const contentLabel = localizedText(settings.contentsLabel, locale);
  const downloadLabel = localizedText(settings.downloadPdfLabel, locale);
  const storedPdfHint = localizedText(settings.pdfPrintHint, locale);
  const oldPdfHint = locale === 'bn'
    ? 'ব্রাউজারের প্রিন্ট অপশন থেকে এই রুলবুক PDF হিসেবে সংরক্ষণ করুন।'
    : 'Use your browser’s print dialog to save this rulebook as a PDF.';
  const pdfDownloadHint = storedPdfHint === oldPdfHint
    ? localizedText(DEFAULT_RULEBOOK_SETTINGS.pdfPrintHint, locale)
    : storedPdfHint;
  const updatedDate = payload?.lastPublishedAt
    ? new Date(payload.lastPublishedAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const handleDownloadPdf = async () => {
    setPdfError(false);
    setDownloadingPdf(true);

    try {
      const element = pageRef.current;
      if (!element) throw new Error('The Rulebook content is unavailable.');

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      await document.fonts.ready;

      const exportWidth = 794;
      let sectionRanges: Array<{ top: number; bottom: number }> = [];
      const canvas = await html2canvas(element, {
        scale: 2,
        width: exportWidth,
        windowWidth: 1000,
        windowHeight: 1200,
        useCORS: true,
        backgroundColor: '#ffffff',
        scrollY: 0,
        onclone: (_document, clonedElement) => {
          clonedElement.setAttribute('data-pdf-export', 'true');
          clonedElement.style.width = `${exportWidth}px`;
          clonedElement.style.maxWidth = `${exportWidth}px`;
          clonedElement.style.margin = '0';
          clonedElement.style.padding = '24px';
          clonedElement.style.boxSizing = 'border-box';

          const rootTop = clonedElement.getBoundingClientRect().top;
          sectionRanges = Array.from(clonedElement.querySelectorAll<HTMLElement>('[data-rulebook-section]'))
            .map((section) => {
              const rect = section.getBoundingClientRect();
              return { top: rect.top - rootTop, bottom: rect.bottom - rootTop };
            });
        },
      });

      if (!canvas.width || !canvas.height) throw new Error('The Rulebook PDF rendered without content.');

      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const margin = 10;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;
      const maxSliceHeight = contentHeight * canvas.width / contentWidth;
      const scaleFactor = canvas.width / exportWidth;
      let sliceTop = 0;
      let pageNumber = 0;

      while (sliceTop < canvas.height) {
        const standardEnd = Math.min(sliceTop + maxSliceHeight, canvas.height);
        const sectionStart = sectionRanges
          .map(({ top, bottom }) => ({ top: top * scaleFactor, bottom: bottom * scaleFactor }))
          .filter(({ top, bottom }) =>
            top > sliceTop + maxSliceHeight * 0.08 &&
            top < standardEnd &&
            bottom > standardEnd &&
            bottom - top <= maxSliceHeight,
          )
          .sort((a, b) => b.top - a.top)[0]?.top;
        const sliceBottom = sectionStart ?? standardEnd;
        const sliceHeight = Math.max(1, Math.ceil(sliceBottom - sliceTop));
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;
        const context = pageCanvas.getContext('2d');
        if (!context) throw new Error('Unable to prepare a page of the Rulebook PDF.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        context.drawImage(canvas, 0, sliceTop, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

        if (pageNumber > 0) pdf.addPage();
        const imageHeight = sliceHeight * contentWidth / canvas.width;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.99), 'JPEG', margin, margin, contentWidth, imageHeight);
        sliceTop += sliceHeight;
        pageNumber += 1;
      }

      const pdfBlob = pdf.output('blob');
      if (pdfBlob.size < 1024) throw new Error('The generated Rulebook PDF is empty.');

      const downloadUrl = URL.createObjectURL(pdfBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = `baliadangi-booyah-cup-r1-rulebook-${locale}.pdf`;
      downloadLink.style.display = 'none';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
    } catch (downloadError) {
      console.error('Failed to generate the Rulebook PDF.', downloadError);
      setPdfError(true);
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    const targets = visibleSections
      .map((section) => document.getElementById(`rulebook-${section.id}`))
      .filter((element): element is HTMLElement => element !== null);
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const next = (visible.target as HTMLElement).dataset.sectionId || '';
          setActiveSection((current) => current === next ? current : next);
        }
      },
      { rootMargin: '-18% 0px -68% 0px', threshold: [0, 0.1, 0.35, 0.7] },
    );
    targets.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [visibleSections]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const next = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
        progressRef.current?.style.setProperty('--reading-progress', `${next}%`);
        progressRef.current?.setAttribute('aria-valuenow', String(Math.round(next)));
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const contentsLinks = visibleSections.map((section, index) => (
    <a
      key={section.id}
      href={`#rulebook-${section.id}`}
      aria-current={activeSection === section.id ? 'location' : undefined}
      className={activeSection === section.id ? styles.tocActive : ''}
    >
      <span>{String(index + 1).padStart(2, '0')}</span>
      {localizedText(section.title, locale)}
    </a>
  ));

  return (
    <div className={styles.printRoot} lang={locale}>
      <div
        ref={progressRef}
        className={styles.readingProgress}
        role="progressbar"
        aria-label={locale === 'bn' ? 'পড়ার অগ্রগতি' : 'Reading progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
      />
      <div ref={pageRef} className={styles.page}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>{localizedText(settings.heroTagline, locale)}</span>
            <h1 className="font-display">{localizedText(settings.heroTitle, locale)}</h1>
            <div className={styles.meta}>
              {payload && <span>{t('Version {version}', { version: payload.version })}</span>}
              {updatedDate && <span>{t('Updated {date}', { date: updatedDate })}</span>}
              {preview && <span>{locale === 'bn' ? 'প্রিভিউ' : 'Draft preview'}</span>}
            </div>
          </div>
          <div className={styles.downloadWrap}>
            <button
              type="button"
              className={styles.downloadButton}
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
            >
              <FileDown aria-hidden="true" />
              {downloadingPdf
                ? (locale === 'bn' ? 'PDF তৈরি হচ্ছে…' : 'Preparing PDF…')
                : downloadLabel}
            </button>
            <p>{pdfDownloadHint}</p>
          </div>
          {pdfError && (
            <p className={styles.error} role="alert">
              {locale === 'bn' ? 'PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।' : 'Could not generate the PDF. Please try again.'}
            </p>
          )}
        </header>

        {error && <p role="alert" className={styles.error}>{t(error)}</p>}

        <div className={styles.layout}>
          <aside className={styles.tocDesktop}>
            <h2>{contentLabel}</h2>
            <nav aria-label={contentLabel}>{contentsLinks}</nav>
          </aside>
          <details className={styles.tocMobile}>
            <summary>{contentLabel}</summary>
            <nav aria-label={contentLabel}>{contentsLinks}</nav>
          </details>

          <div className={styles.sections}>
            {visibleSections.length === 0 ? (
              <p className={styles.empty}>{t('No rules published yet.')}</p>
            ) : visibleSections.map((section, index) => (
              <section
                key={section.id}
                id={`rulebook-${section.id}`}
                data-section-id={section.id}
                data-rulebook-section
                aria-labelledby={`rulebook-title-${section.id}`}
                className={styles.section}
              >
                <header className={styles.sectionHeader}>
                  <span className={styles.sectionNumber}>{String(index + 1).padStart(2, '0')}</span>
                  <h2 id={`rulebook-title-${section.id}`}>{localizedText(section.title, locale)}</h2>
                </header>
                <div className={styles.blocks}>
                  {[...section.blocks].sort((a, b) => a.order - b.order).map((block) => (
                    <BlockView key={block.id} block={block} locale={locale} scoring={safeScoring} />
                  ))}
                </div>
              </section>
            ))}
            {localizedText(settings.footerNote, locale) && (
              <footer className={styles.footerNote}>
                <p>{localizedText(settings.footerNote, locale)}</p>
              </footer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
