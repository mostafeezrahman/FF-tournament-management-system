export interface BilingualText {
  en: string;
  bn: string;
}

export type RulebookSettingKey =
  | 'heroTagline'
  | 'heroTitle'
  | 'contentsLabel'
  | 'downloadPdfLabel'
  | 'footerNote'
  | 'pdfPrintHint';

export type RulebookSettings = Record<RulebookSettingKey, BilingualText>;

export type RulebookSeverity = 'yellow' | 'orange' | 'red';
export type RulebookAlignment = 'left' | 'center' | 'right';

export interface RulebookCell {
  text: BilingualText;
  severity?: RulebookSeverity;
}

export interface RulebookTable {
  headers: BilingualText[];
  alignments: RulebookAlignment[];
  rows: Array<{ cells: RulebookCell[] }>;
}

interface RulebookBlockBase {
  id: string;
  sectionId: string;
  order: number;
}

export type RulebookBlock =
  | (RulebookBlockBase & { type: 'paragraph'; data: { text: BilingualText } })
  | (RulebookBlockBase & { type: 'list'; data: { style: 'bullet' | 'numbered'; items: BilingualText[] } })
  | (RulebookBlockBase & { type: 'callout'; data: { variant: 'important' | 'info' | 'warning'; title?: BilingualText; text: BilingualText } })
  | (RulebookBlockBase & { type: 'formula'; data: { text: BilingualText } })
  | (RulebookBlockBase & { type: 'table'; data: { table: RulebookTable; linked: false } })
  | (RulebookBlockBase & { type: 'linkedScoring'; data: { table: RulebookTable; linked: boolean } });

export interface RulebookSection {
  id: string;
  order: number;
  visible: boolean;
  title: BilingualText;
  blocks: RulebookBlock[];
}

export interface RulebookDraft {
  settings: RulebookSettings;
  sections: RulebookSection[];
}

export interface RulebookHistoryEntry {
  version: number;
  publishedAt: string;
  publishedBy: string;
  snapshot: RulebookDraft;
}

export interface RulebookScoringMode {
  placementPoints: number[];
  killPoint: number;
  booyahBonus: number;
  penalty: number;
}

export type RulebookScoring = Record<'SOLO' | 'DUO' | 'SQUAD', RulebookScoringMode>;

export interface RulebookPublishedPayload {
  document: RulebookDraft;
  version: number;
  lastPublishedAt: string;
  scoring: RulebookScoring;
}

export interface RulebookManagerPayload {
  draft: RulebookDraft;
  history: Array<Omit<RulebookHistoryEntry, 'snapshot'>>;
  version: number;
  lastPublishedAt: string;
  scoring: RulebookScoring;
}

export const DEFAULT_RULEBOOK_SETTINGS: RulebookSettings = {
  heroTagline: { en: 'Official tournament rules', bn: 'অফিশিয়াল টুর্নামেন্টের নিয়মাবলি' },
  heroTitle: { en: 'Baliadangi BOOYAH Cup R1 — Official Rulebook', bn: 'বালিয়াডাঙ্গী বুয়াহ কাপ R1 — অফিসিয়াল রুলবুক' },
  contentsLabel: { en: 'Contents', bn: 'সূচিপত্র' },
  downloadPdfLabel: { en: 'Download PDF', bn: 'PDF ডাউনলোড' },
  footerNote: { en: '', bn: '' },
  pdfPrintHint: { en: 'Downloads directly in your selected language.', bn: 'আপনার নির্বাচিত ভাষায় সরাসরি ডাউনলোড হবে।' },
};

export function emptyRulebookDraft(): RulebookDraft {
  return {
    settings: DEFAULT_RULEBOOK_SETTINGS,
    sections: [],
  };
}
