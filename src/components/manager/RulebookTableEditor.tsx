'use client';

import { useRef } from 'react';
import type { Locale } from '@/lib/i18n';
import type { BilingualText, RulebookAlignment, RulebookSeverity, RulebookTable } from '@/lib/rulebookTypes';

interface RulebookTableEditorProps {
  table: RulebookTable;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onChange: (table: RulebookTable) => void;
}

const blankText = (): BilingualText => ({ en: '', bn: '' });

export function RulebookTableEditor({ table, locale, onLocaleChange, onChange }: RulebookTableEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  const focusCell = (row: number, column: number, targetLocale = locale) => {
    window.requestAnimationFrame(() => {
      editorRef.current
        ?.querySelector<HTMLInputElement>(`[data-rulebook-cell="${row}-${column}-${targetLocale}"]`)
        ?.focus();
    });
  };

  const updateHeader = (index: number, lang: Locale, value: string) => {
    const headers = table.headers.map((header, current) => current === index ? { ...header, [lang]: value } : header);
    onChange({ ...table, headers });
  };

  const updateAlignment = (index: number, value: RulebookAlignment) => {
    const alignments = table.alignments.map((alignment, current) => current === index ? value : alignment);
    onChange({ ...table, alignments });
  };

  const updateCell = (rowIndex: number, columnIndex: number, lang: Locale, value: string) => {
    const rows = table.rows.map((row, currentRow) => currentRow !== rowIndex ? row : {
      cells: row.cells.map((cell, currentColumn) => currentColumn !== columnIndex
        ? cell
        : { ...cell, text: { ...cell.text, [lang]: value } }),
    });
    onChange({ ...table, rows });
  };

  const updateSeverity = (rowIndex: number, columnIndex: number, severity: RulebookSeverity | '') => {
    const rows = table.rows.map((row, currentRow) => currentRow !== rowIndex ? row : {
      cells: row.cells.map((cell, currentColumn) => {
        if (currentColumn !== columnIndex) return cell;
        const next = { ...cell };
        if (severity) next.severity = severity;
        else delete next.severity;
        return next;
      }),
    });
    onChange({ ...table, rows });
  };

  const addColumn = () => {
    if (table.headers.length >= 12) return;
    onChange({
      headers: [...table.headers, { en: 'Column', bn: 'কলাম' }],
      alignments: [...table.alignments, 'left'],
      rows: table.rows.map((row) => ({ cells: [...row.cells, { text: blankText() }] })),
    });
  };

  const removeColumn = (index: number) => {
    if (table.headers.length <= 1) return;
    onChange({
      headers: table.headers.filter((_, column) => column !== index),
      alignments: table.alignments.filter((_, column) => column !== index),
      rows: table.rows.map((row) => ({ cells: row.cells.filter((_, column) => column !== index) })),
    });
  };

  const moveColumn = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= table.headers.length) return;
    const move = <T,>(items: T[]) => {
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    };
    onChange({
      headers: move(table.headers),
      alignments: move(table.alignments),
      rows: table.rows.map((row) => ({ cells: move(row.cells) })),
    });
  };

  const addRow = () => {
    if (table.rows.length >= 60) return;
    onChange({
      ...table,
      rows: [...table.rows, { cells: table.headers.map(() => ({ text: blankText() })) }],
    });
  };

  const removeRow = (index: number) => {
    onChange({ ...table, rows: table.rows.filter((_, row) => row !== index) });
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= table.rows.length) return;
    const rows = [...table.rows];
    [rows[index], rows[target]] = [rows[target], rows[index]];
    onChange({ ...table, rows });
  };

  const pasteCells = (event: React.ClipboardEvent<HTMLInputElement>, rowIndex: number, columnIndex: number, lang: Locale) => {
    const clipboard = event.clipboardData.getData('text/plain');
    if (!clipboard.includes('\t') && !clipboard.includes('\n')) return;
    event.preventDefault();
    const matrix = clipboard.replace(/\r/g, '').split('\n');
    if (matrix[matrix.length - 1] === '') matrix.pop();
    const pastedRows = matrix.map((line) => line.split('\t'));
    const rowCount = Math.min(60, Math.max(table.rows.length, rowIndex + pastedRows.length));
    const columnCount = Math.min(12, Math.max(table.headers.length, columnIndex + Math.max(...pastedRows.map((row) => row.length))));
    const headers = [...table.headers];
    const alignments = [...table.alignments];
    while (headers.length < columnCount) {
      headers.push({ en: 'Column', bn: 'কলাম' });
      alignments.push('left');
    }
    const rows = Array.from({ length: rowCount }, (_, currentRow) => ({
      cells: Array.from({ length: columnCount }, (_, currentColumn) => table.rows[currentRow]?.cells[currentColumn] || { text: blankText() }),
    }));
    pastedRows.forEach((values, rowOffset) => {
      const targetRow = rowIndex + rowOffset;
      if (targetRow >= rowCount) return;
      values.forEach((value, columnOffset) => {
        const targetColumn = columnIndex + columnOffset;
        if (targetColumn < columnCount) {
          rows[targetRow].cells[targetColumn] = {
            ...rows[targetRow].cells[targetColumn],
            text: { ...rows[targetRow].cells[targetColumn].text, [lang]: value },
          };
        }
      });
    });
    onChange({ ...table, headers, alignments, rows });
    focusCell(rowIndex, columnIndex, lang);
  };

  const handleCellKey = (event: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, columnIndex: number, lang: Locale) => {
    const lastRow = table.rows.length - 1;
    const lastColumn = table.headers.length - 1;
    let targetRow = rowIndex;
    let targetColumn = columnIndex;
    const input = event.currentTarget;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
    if (event.key === 'Tab') {
      event.preventDefault();
      const next = rowIndex * table.headers.length + columnIndex + (event.shiftKey ? -1 : 1);
      if (next < 0) return;
      if (next >= table.rows.length * table.headers.length) {
        if (!event.shiftKey && table.rows.length < 60) {
          addRow();
          targetRow = table.rows.length;
          targetColumn = 0;
        } else return;
      } else {
        targetRow = Math.floor(next / table.headers.length);
        targetColumn = next % table.headers.length;
      }
    } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (rowIndex === lastRow && table.rows.length < 60) {
        addRow();
        targetRow = table.rows.length;
      } else targetRow = Math.min(lastRow, rowIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      targetRow = Math.max(0, rowIndex - 1);
    } else if (event.key === 'ArrowLeft' && atStart) {
      event.preventDefault();
      if (columnIndex === 0 && rowIndex > 0) {
        targetRow = rowIndex - 1;
        targetColumn = lastColumn;
      } else targetColumn = Math.max(0, columnIndex - 1);
    } else if (event.key === 'ArrowRight' && atEnd) {
      event.preventDefault();
      if (columnIndex === lastColumn && rowIndex < lastRow) {
        targetRow = rowIndex + 1;
        targetColumn = 0;
      } else targetColumn = Math.min(lastColumn, columnIndex + 1);
    } else return;
    focusCell(targetRow, targetColumn, lang);
  };

  return (
    <div className="space-y-4" ref={editorRef} data-rulebook-table-editor>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-white/10 bg-black/20 p-1 md:hidden" aria-label="Cell editing language">
          {(['en', 'bn'] as const).map((lang) => (
            <button key={lang} type="button" onClick={() => onLocaleChange(lang)} aria-pressed={locale === lang}
              className={`min-h-9 rounded-md px-3 text-xs font-bold ${locale === lang ? 'bg-volt-500 text-white' : 'text-zinc-400 hover:text-white'}`}>
              {lang === 'en' ? 'EN' : 'বাংলা'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={addColumn} disabled={table.headers.length >= 12}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-40">+ Column</button>
          <button type="button" onClick={addRow} disabled={table.rows.length >= 60}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-40">+ Row</button>
        </div>
      </div>
      <div className="max-w-full overflow-x-auto rounded-xl border border-white/10">
        <table className="min-w-[760px] w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-white/[0.04]">
              <th className="w-16 border-b border-white/10 p-2 text-zinc-500">#</th>
              {table.headers.map((header, columnIndex) => (
                <th key={columnIndex} className="min-w-52 border-b border-white/10 p-2 align-top">
                  <div className="grid gap-2 md:grid-cols-2">
                    {(['en', 'bn'] as const).map((lang) => (
                      <input key={lang} value={header[lang]} onChange={(event) => updateHeader(columnIndex, lang, event.target.value)}
                        aria-label={`${lang === 'en' ? 'English' : 'বাংলা'} column ${columnIndex + 1} heading`}
                        className={`w-full rounded-md border border-white/10 bg-arena-950 px-2 py-2 font-normal text-white outline-none focus:border-volt-400 ${lang !== locale ? 'hidden md:block' : ''}`} />
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    <label className="sr-only" htmlFor={`rulebook-align-${columnIndex}`}>Column {columnIndex + 1} alignment</label>
                    <select id={`rulebook-align-${columnIndex}`} value={table.alignments[columnIndex] || 'left'}
                      onChange={(event) => updateAlignment(columnIndex, event.target.value as RulebookAlignment)}
                      className="min-h-8 flex-1 rounded-md border border-white/10 bg-arena-950 px-2 text-[11px] text-zinc-300">
                      <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                    </select>
                    <button type="button" onClick={() => moveColumn(columnIndex, -1)} disabled={columnIndex === 0} aria-label={`Move column ${columnIndex + 1} left`}
                      className="min-h-8 rounded border border-white/10 px-2 text-zinc-300 disabled:opacity-30">←</button>
                    <button type="button" onClick={() => moveColumn(columnIndex, 1)} disabled={columnIndex === table.headers.length - 1} aria-label={`Move column ${columnIndex + 1} right`}
                      className="min-h-8 rounded border border-white/10 px-2 text-zinc-300 disabled:opacity-30">→</button>
                    <button type="button" onClick={() => removeColumn(columnIndex)} disabled={table.headers.length <= 1} aria-label={`Remove column ${columnIndex + 1}`}
                      className="min-h-8 rounded border border-rose-400/20 px-2 text-rose-200 disabled:opacity-30">×</button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-white/[0.06] last:border-0">
                <th scope="row" className="p-2 align-top font-mono text-zinc-500">
                  <div>{rowIndex + 1}</div>
                  <div className="mt-2 grid gap-1">
                    <button type="button" onClick={() => moveRow(rowIndex, -1)} disabled={rowIndex === 0} aria-label={`Move row ${rowIndex + 1} up`} className="min-h-7 rounded border border-white/10 disabled:opacity-30">↑</button>
                    <button type="button" onClick={() => moveRow(rowIndex, 1)} disabled={rowIndex === table.rows.length - 1} aria-label={`Move row ${rowIndex + 1} down`} className="min-h-7 rounded border border-white/10 disabled:opacity-30">↓</button>
                    <button type="button" onClick={() => removeRow(rowIndex)} aria-label={`Remove row ${rowIndex + 1}`} className="min-h-7 rounded border border-rose-400/20 text-rose-200">×</button>
                  </div>
                </th>
                {row.cells.map((cell, columnIndex) => (
                  <td key={columnIndex} className="p-2 align-top">
                    <div className="grid gap-2 md:grid-cols-2">
                      {(['en', 'bn'] as const).map((lang) => (
                        <input
                          key={lang}
                          data-rulebook-cell={`${rowIndex}-${columnIndex}-${lang}`}
                          value={cell.text[lang]}
                          onFocus={() => onLocaleChange(lang)}
                          onChange={(event) => updateCell(rowIndex, columnIndex, lang, event.target.value)}
                          onPaste={(event) => pasteCells(event, rowIndex, columnIndex, lang)}
                          onKeyDown={(event) => handleCellKey(event, rowIndex, columnIndex, lang)}
                          aria-label={`${lang === 'en' ? 'English' : 'বাংলা'} row ${rowIndex + 1}, column ${columnIndex + 1}`}
                          className={`w-full rounded-md border border-white/10 bg-arena-950 px-2 py-2 text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400/50 ${lang !== locale ? 'hidden md:block' : ''}`}
                        />
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <label className="sr-only" htmlFor={`rulebook-severity-${rowIndex}-${columnIndex}`}>Severity badge for row {rowIndex + 1}, column {columnIndex + 1}</label>
                      <select id={`rulebook-severity-${rowIndex}-${columnIndex}`} value={cell.severity || ''}
                        onChange={(event) => updateSeverity(rowIndex, columnIndex, event.target.value as RulebookSeverity | '')}
                        className="min-h-8 w-full rounded-md border border-white/10 bg-arena-950 px-2 text-[11px] text-zinc-300">
                        <option value="">No severity badge</option><option value="yellow">Yellow</option><option value="orange">Orange</option><option value="red">Red</option>
                      </select>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-500">Paste spreadsheet cells into any cell. Tab/Enter move through cells; arrows move between cells at the input edges.</p>
    </div>
  );
}
