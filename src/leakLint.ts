/**
 * Leak lint shared by builder repos: scan rendered term-bank rows for markup,
 * template, URL and other source-residue leaks.
 */
import fs from 'node:fs';
import { TextWriter, Uint8ArrayReader, ZipReader } from '@zip.js/zip.js';

export interface LeakPattern {
  kind: string;
  re: RegExp;
}

export const DEFAULT_LEAK_PATTERNS: readonly LeakPattern[] = [
  { kind: 'template', re: /\{\{|\}\}/g },
  { kind: 'wikilink', re: /\[\[|\]\]/g },
  { kind: 'html-tag', re: /<\/?[A-Za-z][A-Za-z0-9]*(?:\s[^<>]*)?\/?>/g },
  { kind: 'entity', re: /&nbsp;/gi },
  { kind: 'url', re: /https?:\/\//gi },
  { kind: 'category', re: /\bCategory:/gi },
  { kind: 'latex-command', re: /\\[A-Za-z]+/g },
];

export interface LeakHit {
  kind: string;
  match: string;
  index: number;
}

export interface LeakRow {
  term: string;
  reading: string;
  kind: string;
  match: string;
  context: string;
  count: number;
}

export interface LeakResult {
  hits: LeakRow[];
  totalOccurrences: number;
  scannedStrings: number;
  rows: number;
}

export interface LintRowsOptions {
  patterns?: readonly LeakPattern[];
  /** Skip strings under this property key when they match the predicate. */
  allowedHref?: (href: string) => boolean;
}

const CONTEXT_RADIUS = 12;

function contextFor(text: string, index: number, matchLength: number): string {
  const start = Math.max(0, index - CONTEXT_RADIUS);
  const end = Math.min(text.length, index + matchLength + CONTEXT_RADIUS);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  const middle = text.slice(start, end).replace(/\s+/g, ' ');
  return `${prefix}${middle}${suffix}`;
}

export function findLeaks(
  text: string,
  patterns: readonly LeakPattern[] = DEFAULT_LEAK_PATTERNS,
): LeakHit[] {
  interface RawHit extends LeakHit {
    end: number;
    patternIndex: number;
  }
  const raw: RawHit[] = [];
  for (let patternIndex = 0; patternIndex < patterns.length; patternIndex += 1) {
    const pattern = patterns[patternIndex];
    if (pattern === undefined) continue;
    for (const match of text.matchAll(pattern.re)) {
      const value = match[0];
      const index = match.index ?? 0;
      const end = index + value.length;
      const overlaps = raw.some((hit) => index < hit.end && end > hit.index);
      if (overlaps) continue;
      raw.push({ kind: pattern.kind, match: value, index, end, patternIndex });
    }
  }
  raw.sort((a, b) => a.index - b.index || a.patternIndex - b.patternIndex);
  return raw.map((hit) => ({ kind: hit.kind, match: hit.match, index: hit.index }));
}

export function collectStrings(value: unknown, allowedHref?: (href: string) => boolean): string[] {
  const strings: string[] = [];
  const visit = (node: unknown): void => {
    if (typeof node === 'string') {
      strings.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (node !== null && typeof node === 'object') {
      for (const key of Object.keys(node)) {
        const child = (node as Record<string, unknown>)[key];
        if (key === 'href' && typeof child === 'string' && allowedHref?.(child) === true) {
          continue;
        }
        visit(child);
      }
    }
  };
  visit(value);
  return strings;
}

export function lintRows(rows: readonly unknown[], options: LintRowsOptions = {}): LeakResult {
  const patterns = options.patterns ?? DEFAULT_LEAK_PATTERNS;
  const groups = new Map<string, LeakRow>();
  let totalOccurrences = 0;
  let scannedStrings = 0;
  let rowCount = 0;

  for (const row of rows) {
    rowCount += 1;
    const tuple = Array.isArray(row) ? row : [];
    const term = typeof tuple[0] === 'string' ? tuple[0] : '';
    const reading = typeof tuple[1] === 'string' ? tuple[1] : '';
    for (const text of collectStrings(row, options.allowedHref)) {
      scannedStrings += 1;
      for (const leak of findLeaks(text, patterns)) {
        totalOccurrences += 1;
        const key = `${term}\u0000${reading}\u0000${leak.kind}\u0000${leak.match}`;
        const existing = groups.get(key);
        if (existing === undefined) {
          groups.set(key, {
            term,
            reading,
            kind: leak.kind,
            match: leak.match,
            context: contextFor(text, leak.index, leak.match.length),
            count: 1,
          });
        } else {
          existing.count += 1;
        }
      }
    }
  }

  const hits = [...groups.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.term.localeCompare(b.term) ||
      a.kind.localeCompare(b.kind) ||
      a.match.localeCompare(b.match),
  );
  return { hits, totalOccurrences, scannedStrings, rows: rowCount };
}

export async function lintZip(
  zipPath: string,
  options: LintRowsOptions = {},
): Promise<LeakResult> {
  const bytes = new Uint8Array(await fs.promises.readFile(zipPath));
  const zipReader = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false });
  try {
    const entries = await zipReader.getEntries();
    const banks = entries
      .filter((entry) => !entry.directory && /(?:^|\/)term_bank_\d+\.json$/.test(entry.filename))
      .sort((a, b) => a.filename.localeCompare(b.filename));
    if (banks.length === 0) throw new Error(`no term_bank_N.json entries found in ${zipPath}`);
    const rows: unknown[] = [];
    for (const entry of banks) {
      if (!('getData' in entry)) {
        throw new Error(`zip entry has no data: ${entry.filename}`);
      }
      const text = await entry.getData(new TextWriter());
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error(`term bank is not an array: ${entry.filename}`);
      const bank: unknown[] = parsed;
      rows.push(...bank);
    }
    return lintRows(rows, options);
  } finally {
    await zipReader.close();
  }
}
