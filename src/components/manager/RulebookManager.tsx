'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Save,
  Settings,
  Trash2,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import {
  type BilingualText,
  type RulebookBlock,
  type RulebookDraft,
  type RulebookManagerPayload,
  type RulebookSection,
  type RulebookSettingKey,
  type RulebookTable,
} from '@/lib/rulebookTypes';
import { RulebookTableEditor } from './RulebookTableEditor';

type ManagerResponse = { ok: boolean; error?: string; data?: RulebookManagerPayload };

function isManagerPayload(value: unknown): value is RulebookManagerPayload {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return Boolean(
    data.draft && typeof data.draft === 'object' &&
    Array.isArray((data.draft as Record<string, unknown>).sections) &&
    data.scoring && typeof data.scoring === 'object' &&
    Array.isArray(data.history) &&
    typeof data.version === 'number' &&
    typeof data.lastPublishedAt === 'string',
  );
}

function newId(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

function emptyText(): BilingualText {
  return { en: '', bn: '' };
}

function createBlock(sectionId: string, type: RulebookBlock['type'], order: number): RulebookBlock {
  const base = { id: newId(), sectionId, order };
  if (type === 'paragraph' || type === 'formula') return { ...base, type, data: { text: emptyText() } };
  if (type === 'list') return { ...base, type, data: { style: 'bullet', items: [emptyText()] } };
  if (type === 'callout') return { ...base, type, data: { variant: 'info', text: emptyText() } };
  const table: RulebookTable = {
    headers: [{ en: 'Column', bn: 'কলাম' }],
    alignments: ['left'],
    rows: [{ cells: [{ text: emptyText() }] }],
  };
  if (type === 'linkedScoring') return { ...base, type, data: { linked: true, table } };
  return { ...base, type, data: { linked: false, table } };
}

function textMissingCount(value: BilingualText | undefined): number {
  if (!value) return 0;
  return Boolean(value.en.trim()) !== Boolean(value.bn.trim()) ? 1 : 0;
}

function blockMissingCount(block: RulebookBlock): number {
  if (block.type === 'paragraph' || block.type === 'formula') return textMissingCount(block.data.text);
  if (block.type === 'list') return block.data.items.reduce((count, item) => count + textMissingCount(item), 0);
  if (block.type === 'callout') {
    return textMissingCount(block.data.text) + (block.data.title ? textMissingCount(block.data.title) : 0);
  }
  const table = block.data.table;
  return table.headers.reduce((count, header) => count + textMissingCount(header), 0) +
    table.rows.reduce((count, row) => count + row.cells.reduce((cellCount, cell) => cellCount + textMissingCount(cell.text), 0), 0);
}

function BilingualFields({
  label,
  value,
  activeLocale,
  onLocaleChange,
  onChange,
  rows = 3,
}: {
  label: string;
  value: BilingualText;
  activeLocale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onChange: (value: BilingualText) => void;
  rows?: number;
}) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-xs font-bold text-zinc-300">{label}</legend>
      <div className="grid gap-2 md:grid-cols-2">
        {(['en', 'bn'] as const).map((lang) => (
          <label key={lang} className={`min-w-0 space-y-1 ${lang !== activeLocale ? 'hidden md:block' : ''}`}>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{lang === 'en' ? 'English' : 'বাংলা'}</span>
            <textarea
              value={value[lang]}
              rows={rows}
              onFocus={() => onLocaleChange(lang)}
              onChange={(event) => onChange({ ...value, [lang]: event.target.value })}
              className="w-full resize-y rounded-lg border border-white/10 bg-arena-950 px-3 py-2 text-sm leading-relaxed text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400/40"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function BlockEditor({
  block,
  locale,
  onLocaleChange,
  onChange,
}: {
  block: RulebookBlock;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onChange: (block: RulebookBlock) => void;
}) {
  if (block.type === 'paragraph' || block.type === 'formula') {
    return (
      <BilingualFields
        label={block.type === 'paragraph' ? 'Paragraph (use **bold** and [link](https://…) syntax)' : 'Formula box'}
        value={block.data.text}
        activeLocale={locale}
        onLocaleChange={onLocaleChange}
        onChange={(text) => onChange({ ...block, data: { text } })}
        rows={block.type === 'formula' ? 2 : 4}
      />
    );
  }
  if (block.type === 'list') {
    return (
      <div className="space-y-4">
        <label className="block space-y-1 text-xs font-semibold text-zinc-400">
          List style
          <select value={block.data.style} onChange={(event) => onChange({ ...block, data: { ...block.data, style: event.target.value as 'bullet' | 'numbered' } })}
            className="block min-h-10 w-full rounded-lg border border-white/10 bg-arena-950 px-3 text-white">
            <option value="bullet">Bullet</option><option value="numbered">Numbered</option>
          </select>
        </label>
        {block.data.items.map((item, index) => (
          <div key={index} className="rounded-lg border border-white/[0.07] bg-black/10 p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
              <span>Item {index + 1}</span>
              <button type="button" disabled={block.data.items.length <= 1}
                onClick={() => onChange({ ...block, data: { ...block.data, items: block.data.items.filter((_, itemIndex) => itemIndex !== index) } })}
                className="min-h-8 rounded border border-rose-400/20 px-2 text-rose-200 disabled:opacity-30">Remove item</button>
            </div>
            <BilingualFields label={`List item ${index + 1}`} value={item} activeLocale={locale} onLocaleChange={onLocaleChange}
              onChange={(value) => onChange({ ...block, data: { ...block.data, items: block.data.items.map((current, currentIndex) => currentIndex === index ? value : current) } })}
              rows={2} />
          </div>
        ))}
        <button type="button" disabled={block.data.items.length >= 100}
          onClick={() => onChange({ ...block, data: { ...block.data, items: [...block.data.items, emptyText()] } })}
          className="min-h-10 rounded-lg border border-white/10 px-3 text-xs font-semibold text-zinc-200 disabled:opacity-40">+ Add list item</button>
      </div>
    );
  }
  if (block.type === 'callout') {
    return (
      <div className="space-y-4">
        <label className="block space-y-1 text-xs font-semibold text-zinc-400">
          Callout variant
          <select value={block.data.variant} onChange={(event) => onChange({ ...block, data: { ...block.data, variant: event.target.value as 'important' | 'info' | 'warning' } })}
            className="block min-h-10 w-full rounded-lg border border-white/10 bg-arena-950 px-3 text-white">
            <option value="important">Important</option><option value="info">Info</option><option value="warning">Warning</option>
          </select>
        </label>
        <BilingualFields label="Callout title (optional)" value={block.data.title || emptyText()} activeLocale={locale} onLocaleChange={onLocaleChange}
          onChange={(title) => onChange({ ...block, data: { ...block.data, title } })} rows={1} />
        <BilingualFields label="Callout text" value={block.data.text} activeLocale={locale} onLocaleChange={onLocaleChange}
          onChange={(text) => onChange({ ...block, data: { ...block.data, text } })} rows={3} />
      </div>
    );
  }
  if (block.type === 'table') {
    return <RulebookTableEditor table={block.data.table} locale={locale} onLocaleChange={onLocaleChange}
      onChange={(table) => onChange({ ...block, data: { ...block.data, table } })} />;
  }
  return (
    <div className="space-y-4">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-volt-400/25 bg-volt-500/[0.06] px-4 text-sm text-zinc-200">
        <input type="checkbox" checked={block.data.linked}
          onChange={(event) => onChange({ ...block, data: { ...block.data, linked: event.target.checked } })}
          className="h-4 w-4 accent-volt-500" />
        {block.data.linked ? 'Linked to live leaderboard scoring' : 'Edit by hand'}
      </label>
      {block.data.linked ? (
        <p className="text-xs leading-relaxed text-zinc-500">The public Rulebook reads the current Solo, Duo, and Squad scoring configuration from the leaderboard.</p>
      ) : (
        <RulebookTableEditor table={block.data.table} locale={locale} onLocaleChange={onLocaleChange}
          onChange={(table) => onChange({ ...block, data: { ...block.data, table } })} />
      )}
    </div>
  );
}

export default function RulebookManager() {
  const router = useRouter();
  const [payload, setPayload] = useState<RulebookManagerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeLocale, setActiveLocale] = useState<Locale>('en');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [pageSettingsSelected, setPageSettingsSelected] = useState(false);
  const [deleteSectionId, setDeleteSectionId] = useState<string | null>(null);
  const [deleteBlockId, setDeleteBlockId] = useState<string | null>(null);
  const [publishSummaryOpen, setPublishSummaryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPayload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/manager/rulebook', { cache: 'no-store' });
      const json = await response.json() as ManagerResponse;
      if (response.status === 401) {
        router.replace('/manager/login');
        return;
      }
      if (!response.ok || !json.ok || !isManagerPayload(json.data)) {
        throw new Error(json.error || 'The Rulebook draft could not be loaded.');
      }
      setPayload(json.data);
      setSelectedSectionId(json.data.draft.sections[0]?.id || null);
      setDirty(false);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'The Rulebook draft could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Load the Rulebook only after its Control Room tab is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPayload();
  }, [loadPayload]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const updateDraft = (update: (draft: RulebookDraft) => RulebookDraft) => {
    setPayload((current) => current ? { ...current, draft: update(current.draft) } : current);
    setDirty(true);
    setNotice(null);
  };

  const postAction = async (action: string, details: Record<string, unknown>): Promise<RulebookManagerPayload> => {
    const response = await fetch('/api/manager/rulebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...details }),
    });
    const json = await response.json() as ManagerResponse;
    if (response.status === 401) {
      router.replace('/manager/login');
      throw new Error('Your organizer session expired. Please sign in again.');
    }
    if (!response.ok || !json.ok || !isManagerPayload(json.data)) {
      throw new Error(json.error || 'The Rulebook request failed.');
    }
    setPayload(json.data);
    return json.data;
  };

  const saveDraft = async () => {
    if (!payload || saving) return null;
    setSaving(true);
    setError(null);
    try {
      const next = await postAction('saveDraft', { draft: payload.draft });
      setDirty(false);
      setNotice('Draft saved.');
      return next;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The Rulebook draft could not be saved.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!payload || saving) return;
    setSaving(true);
    setError(null);
    try {
      const next = await postAction('publish', { draft: payload.draft });
      setDirty(false);
      setPublishSummaryOpen(false);
      setNotice(`Rulebook version ${next.version} published.`);
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : 'The Rulebook could not be published.');
    } finally {
      setSaving(false);
    }
  };

  const openDraftPreview = async () => {
    const previewWindow = window.open('about:blank', '_blank');
    if (!previewWindow) {
      setError('Allow pop-ups to open the Rulebook preview.');
      return;
    }
    previewWindow.opener = null;
    const saved = await saveDraft();
    if (!saved) {
      previewWindow.close();
      return;
    }
    previewWindow.location.href = '/rules?preview=1';
  };

  const sortedSections = useMemo(
    () => payload ? [...payload.draft.sections].sort((a, b) => a.order - b.order) : [],
    [payload],
  );
  const selectedSection = sortedSections.find((section) => section.id === selectedSectionId) || null;
  const visibleCount = sortedSections.filter((section) => section.visible).length;
  const blockCount = sortedSections.reduce((sum, section) => sum + section.blocks.length, 0);
  const translationWarnings = sortedSections.reduce((count, section) =>
    count + textMissingCount(section.title) + section.blocks.reduce((blockCountTotal, block) => blockCountTotal + blockMissingCount(block), 0), 0);

  const moveSection = (section: RulebookSection, direction: -1 | 1) => {
    const index = sortedSections.findIndex((item) => item.id === section.id);
    const target = index + direction;
    if (target < 0 || target >= sortedSections.length) return;
    updateDraft((draft) => {
      const sections = [...draft.sections].sort((a, b) => a.order - b.order);
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...draft, sections: sections.map((item, order) => ({ ...item, order })) };
    });
  };

  const addSection = () => {
    const section: RulebookSection = {
      id: newId(),
      order: sortedSections.length,
      visible: true,
      title: { en: 'New section', bn: 'নতুন বিভাগ' },
      blocks: [],
    };
    updateDraft((draft) => ({ ...draft, sections: [...draft.sections, section] }));
    setSelectedSectionId(section.id);
    setPageSettingsSelected(false);
  };

  const deleteSection = (id: string) => {
    updateDraft((draft) => ({ ...draft, sections: draft.sections.filter((section) => section.id !== id).map((section, index) => ({ ...section, order: index })) }));
    if (selectedSectionId === id) setSelectedSectionId(null);
    setDeleteSectionId(null);
  };

  const updateSection = (id: string, update: (section: RulebookSection) => RulebookSection) => {
    updateDraft((draft) => ({ ...draft, sections: draft.sections.map((section) => section.id === id ? update(section) : section) }));
  };

  const updateBlock = (updatedBlock: RulebookBlock) => {
    updateDraft((draft) => ({
      ...draft,
      sections: draft.sections.map((section) => section.id !== updatedBlock.sectionId
        ? section
        : { ...section, blocks: section.blocks.map((block) => block.id === updatedBlock.id ? updatedBlock : block) }),
    }));
  };

  const addBlock = (type: RulebookBlock['type']) => {
    if (!selectedSection) return;
    const block = createBlock(selectedSection.id, type, selectedSection.blocks.length);
    updateSection(selectedSection.id, (section) => ({ ...section, blocks: [...section.blocks, block] }));
  };

  const removeBlock = (id: string) => {
    if (!selectedSection) return;
    updateSection(selectedSection.id, (section) => ({ ...section, blocks: section.blocks.filter((block) => block.id !== id).map((block, order) => ({ ...block, order })) }));
    setDeleteBlockId(null);
  };

  const moveBlock = (id: string, direction: -1 | 1) => {
    if (!selectedSection) return;
    const blocks = [...selectedSection.blocks].sort((a, b) => a.order - b.order);
    const index = blocks.findIndex((block) => block.id === id);
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    updateSection(selectedSection.id, (section) => ({ ...section, blocks: blocks.map((block, order) => ({ ...block, order })) }));
  };

  const duplicateBlock = (block: RulebookBlock) => {
    const copy = structuredClone(block);
    copy.id = newId();
    copy.order = selectedSection?.blocks.length || 0;
    updateSection(block.sectionId, (section) => ({ ...section, blocks: [...section.blocks, copy] }));
  };

  const updateSettings = (key: RulebookSettingKey, value: BilingualText) => {
    updateDraft((draft) => ({ ...draft, settings: { ...draft.settings, [key]: value } }));
  };

  const restoreVersion = async (version: number) => {
    setSaving(true);
    setError(null);
    try {
      const next = await postAction('restoreVersion', { version });
      setSelectedSectionId(next.draft.sections[0]?.id || null);
      setPageSettingsSelected(false);
      setDirty(false);
      setNotice(`Version ${version} restored to the draft.`);
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : 'The selected version could not be restored.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div role="status" className="rounded-2xl border border-white/10 bg-arena-900 p-6 text-sm text-zinc-400">Loading Rulebook draft…</div>;
  if (!payload) return <div role="alert" className="rounded-2xl border border-rose-400/30 bg-rose-950/30 p-5 text-sm text-rose-100">{error || 'The Rulebook editor is unavailable.'}</div>;

  const settingFields: Array<{ key: RulebookSettingKey; label: string; rows: number }> = [
    { key: 'heroTagline', label: 'Hero tag line', rows: 2 },
    { key: 'heroTitle', label: 'Hero title', rows: 2 },
    { key: 'contentsLabel', label: 'Contents label', rows: 1 },
    { key: 'downloadPdfLabel', label: 'Download PDF label', rows: 1 },
    { key: 'footerNote', label: 'Footer note', rows: 3 },
    { key: 'pdfPrintHint', label: 'PDF download hint', rows: 2 },
  ];

  return (
    <section className="space-y-5 rounded-2xl border border-volt-500/20 bg-[#08070a] p-3 text-zinc-100 shadow-[0_18px_60px_rgba(0,0,0,0.28)] sm:p-5" aria-labelledby="rulebook-editor-title">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-volt-400/25 bg-volt-500/10 text-volt-300"><BookOpen size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-volt-300">Draft and publish</p>
            <h2 id="rulebook-editor-title" className="font-display text-xl font-bold text-white sm:text-2xl">Official Rulebook</h2>
            <p className="mt-1 text-xs text-zinc-500">Published version {payload.version || '—'}{payload.lastPublishedAt ? ` · ${new Date(payload.lastPublishedAt).toLocaleString()}` : ''}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={saveDraft} disabled={saving || !dirty}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
            <Save size={15} aria-hidden="true" /> SAVE DRAFT
          </button>
          <button type="button" onClick={openDraftPreview} disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-3 text-xs font-bold text-zinc-200 hover:bg-white/[0.06] disabled:opacity-40">
            <Eye size={15} aria-hidden="true" /> PREVIEW
          </button>
          <button type="button" onClick={() => setPublishSummaryOpen((open) => !open)} disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-rose-700 via-volt-500 to-rose-500 px-4 text-xs font-bold text-white shadow-[0_8px_24px_rgba(225,29,56,0.22)] disabled:opacity-40">
            PUBLISH
          </button>
        </div>
      </header>

      {dirty && <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">Unsaved changes — save the draft before leaving this tab.</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">{error}</p>}
      {notice && <p role="status" aria-live="polite" className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-sm text-emerald-200">{notice}</p>}

      {publishSummaryOpen && (
        <div className="rounded-xl border border-volt-400/30 bg-volt-500/[0.07] p-4" role="dialog" aria-labelledby="publish-summary-title">
          <h3 id="publish-summary-title" className="font-bold text-white">Publish summary</h3>
          <p className="mt-2 text-sm text-zinc-300">{visibleCount} visible sections · {blockCount} blocks · {translationWarnings} missing-language warning{translationWarnings === 1 ? '' : 's'}.</p>
          <p className="mt-1 text-xs text-zinc-500">Publishing increments the version and saves an immutable snapshot in history.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={publish} disabled={saving} className="min-h-10 rounded-lg bg-volt-500 px-4 text-xs font-bold text-white disabled:opacity-40">{saving ? 'Publishing…' : 'Confirm publish'}</button>
            <button type="button" onClick={() => setPublishSummaryOpen(false)} className="min-h-10 rounded-lg border border-white/10 px-4 text-xs font-semibold text-zinc-300">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[230px_minmax(330px,1fr)]">
        <aside className="min-w-0 rounded-xl border border-white/10 bg-arena-900/70 p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Sections</h3>
            <button type="button" onClick={addSection} aria-label="Add section" className="grid h-9 w-9 place-items-center rounded-lg border border-volt-400/25 bg-volt-500/10 text-volt-200 hover:bg-volt-500/20"><Plus size={16} aria-hidden="true" /></button>
          </div>
          <button type="button" onClick={() => { setPageSettingsSelected(true); setSelectedSectionId(null); }}
            aria-pressed={pageSettingsSelected}
            className={`mb-2 flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 text-left text-xs font-semibold ${pageSettingsSelected ? 'border-volt-400/30 bg-volt-500/10 text-white' : 'border-white/[0.07] text-zinc-300 hover:bg-white/[0.04]'}`}>
            <Settings size={15} aria-hidden="true" /> Page settings
          </button>
          <ol className="space-y-1.5">
            {sortedSections.map((section, index) => (
              <li key={section.id} className={`rounded-lg border p-2 ${selectedSectionId === section.id && !pageSettingsSelected ? 'border-volt-400/30 bg-volt-500/[0.08]' : 'border-white/[0.06] bg-black/10'}`}>
                <div className="flex min-w-0 items-start gap-2">
                  <button type="button" onClick={() => { setSelectedSectionId(section.id); setPageSettingsSelected(false); }}
                    aria-current={selectedSectionId === section.id && !pageSettingsSelected ? 'true' : undefined}
                    className="min-w-0 flex-1 py-1 text-left">
                    <span className="block truncate text-[10px] font-mono text-volt-300">{String(index + 1).padStart(2, '0')} · {section.visible ? 'Visible' : 'Hidden'}</span>
                    <span className="mt-1 block line-clamp-2 text-xs font-semibold text-zinc-200">{section.title.en || section.title.bn || 'Untitled section'}</span>
                  </button>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button type="button" onClick={() => moveSection(section, -1)} disabled={index === 0} aria-label={`Move section ${index + 1} up`} className="grid h-7 w-7 place-items-center rounded border border-white/10 text-zinc-400 disabled:opacity-25"><ArrowUp size={13} /></button>
                    <button type="button" onClick={() => moveSection(section, 1)} disabled={index === sortedSections.length - 1} aria-label={`Move section ${index + 1} down`} className="grid h-7 w-7 place-items-center rounded border border-white/10 text-zinc-400 disabled:opacity-25"><ArrowDown size={13} /></button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => updateSection(section.id, (current) => ({ ...current, visible: !current.visible }))}
                    className="inline-flex min-h-8 items-center gap-1 rounded border border-white/10 px-2 text-[10px] text-zinc-400">
                    {section.visible ? <Eye size={12} /> : <EyeOff size={12} />}{section.visible ? 'Hide' : 'Show'}
                  </button>
                  {deleteSectionId === section.id ? (
                    <>
                      <button type="button" onClick={() => deleteSection(section.id)} className="min-h-8 rounded border border-rose-400/30 px-2 text-[10px] font-bold text-rose-200">Confirm delete</button>
                      <button type="button" onClick={() => setDeleteSectionId(null)} className="min-h-8 rounded px-2 text-[10px] text-zinc-400">Cancel</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setDeleteSectionId(section.id)} className="inline-flex min-h-8 items-center gap-1 rounded border border-rose-400/15 px-2 text-[10px] text-rose-300"><Trash2 size={12} />Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-arena-900/70 p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-200"><FileText size={15} className="text-volt-300" />{pageSettingsSelected ? 'Page settings' : selectedSection?.title.en || selectedSection?.title.bn || 'Select a section'}</div>
            <div className="inline-flex shrink-0 rounded-lg border border-white/10 bg-black/20 p-1 md:hidden" aria-label="Editor language">
              {(['en', 'bn'] as const).map((lang) => <button key={lang} type="button" onClick={() => setActiveLocale(lang)} aria-pressed={activeLocale === lang} className={`min-h-8 rounded-md px-2.5 text-[10px] font-bold ${activeLocale === lang ? 'bg-volt-500 text-white' : 'text-zinc-400'}`}>{lang === 'en' ? 'EN' : 'বাংলা'}</button>)}
            </div>
          </div>

          {pageSettingsSelected ? (
            <div className="space-y-4 rounded-xl border border-white/10 bg-arena-900/70 p-4">
              {settingFields.map((field) => (
                <BilingualFields key={field.key} label={field.label} value={payload.draft.settings[field.key]} activeLocale={activeLocale} onLocaleChange={setActiveLocale}
                  onChange={(value) => updateSettings(field.key, value)} rows={field.rows} />
              ))}
            </div>
          ) : selectedSection ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-arena-900/70 p-4">
                <BilingualFields label="Section title" value={selectedSection.title} activeLocale={activeLocale} onLocaleChange={setActiveLocale}
                  onChange={(title) => updateSection(selectedSection.id, (section) => ({ ...section, title }))} rows={1} />
                <p className="mt-2 text-[11px] text-zinc-500">Only visible sections appear on the public page; section numbering and Contents are generated automatically.</p>
              </div>

              <div className="space-y-3">
                {[...selectedSection.blocks].sort((a, b) => a.order - b.order).map((block, index, blocks) => {
                  const missing = blockMissingCount(block);
                  return (
                    <article key={block.id} className="min-w-0 rounded-xl border border-white/10 bg-arena-900/70 p-3 sm:p-4">
                      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 place-items-center rounded-md bg-volt-500/10 font-mono text-[10px] text-volt-300">{index + 1}</span>
                          <h4 className="text-xs font-bold capitalize text-zinc-200">{block.type === 'linkedScoring' ? 'Linked scoring table' : block.type}</h4>
                          {missing > 0 && <span className="rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2 py-1 text-[9px] text-amber-200">{missing} missing translation{missing === 1 ? '' : 's'}</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button type="button" onClick={() => moveBlock(block.id, -1)} disabled={index === 0} aria-label={`Move block ${index + 1} up`} className="grid h-8 w-8 place-items-center rounded border border-white/10 text-zinc-400 disabled:opacity-25"><ArrowUp size={14} /></button>
                          <button type="button" onClick={() => moveBlock(block.id, 1)} disabled={index === blocks.length - 1} aria-label={`Move block ${index + 1} down`} className="grid h-8 w-8 place-items-center rounded border border-white/10 text-zinc-400 disabled:opacity-25"><ArrowDown size={14} /></button>
                          <button type="button" onClick={() => duplicateBlock(block)} aria-label={`Duplicate block ${index + 1}`} className="grid h-8 w-8 place-items-center rounded border border-white/10 text-zinc-400 hover:text-white"><Copy size={14} /></button>
                          {deleteBlockId === block.id ? (
                            <>
                              <button type="button" onClick={() => removeBlock(block.id)} className="min-h-8 rounded border border-rose-400/30 px-2 text-[10px] font-bold text-rose-200">Confirm delete</button>
                              <button type="button" onClick={() => setDeleteBlockId(null)} className="min-h-8 rounded px-2 text-[10px] text-zinc-400">Cancel</button>
                            </>
                          ) : (
                            <button type="button" onClick={() => setDeleteBlockId(block.id)} aria-label={`Delete block ${index + 1}`} className="grid h-8 w-8 place-items-center rounded border border-rose-400/15 text-rose-300"><Trash2 size={14} /></button>
                          )}
                        </div>
                      </header>
                      <BlockEditor block={block} locale={activeLocale} onLocaleChange={setActiveLocale} onChange={updateBlock} />
                    </article>
                  );
                })}
                <div className="rounded-xl border border-dashed border-volt-400/25 bg-volt-500/[0.035] p-3">
                  <label className="block space-y-2 text-xs font-bold text-zinc-300">
                    + Add block
                    <select defaultValue="" onChange={(event) => {
                      if (event.target.value) addBlock(event.target.value as RulebookBlock['type']);
                      event.currentTarget.value = '';
                    }} className="min-h-11 w-full rounded-lg border border-white/10 bg-arena-950 px-3 text-sm text-white">
                      <option value="" disabled>Choose a block type</option>
                      <option value="paragraph">Paragraph</option><option value="list">List</option><option value="callout">Callout box</option>
                      <option value="formula">Formula box</option><option value="table">Table</option><option value="linkedScoring">Linked scoring table</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-zinc-500">Add a section or choose Page settings to begin.</div>
          )}

          <section className="rounded-xl border border-white/10 bg-arena-900/70 p-4" aria-labelledby="rulebook-history-title">
            <h3 id="rulebook-history-title" className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-300">Version history</h3>
            {payload.history.length === 0 ? <p className="text-xs text-zinc-500">No published versions yet.</p> : (
              <ol className="space-y-2">
                {payload.history.map((entry) => (
                  <li key={entry.version} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/10 p-3">
                    <span className="text-xs text-zinc-300">Version {entry.version} · {new Date(entry.publishedAt).toLocaleString()} · {entry.publishedBy}</span>
                    <button type="button" onClick={() => restoreVersion(entry.version)} disabled={saving} className="min-h-9 rounded-lg border border-white/10 px-3 text-[10px] font-bold text-zinc-200 disabled:opacity-40">Restore this version</button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

      </div>
    </section>
  );
}
