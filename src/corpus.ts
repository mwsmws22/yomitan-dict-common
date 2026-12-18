/**
 * Corpus fixture helpers shared by builder repos.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function assertSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`invalid slug: ${JSON.stringify(slug)} (must match ${SLUG_RE.source})`);
  }
}

export function listCaseSlugs(corpusDir: string): string[] {
  if (!fs.existsSync(corpusDir)) return [];
  return fs
    .readdirSync(corpusDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** Normalise JSON text to 2-space pretty JSON with a trailing newline. */
export function normaliseJson(text: string): string {
  return `${JSON.stringify(JSON.parse(text), null, 2)}\n`;
}

/** Normalise rendered HTML for comparison (trim trailing whitespace per line). */
export function normaliseRender(text: string): string {
  return `${text
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()}\n`;
}

export interface DiffResult {
  equal: boolean;
  diff: string;
}

export function unifiedDiff(label: string, expectedText: string, liveText: string): DiffResult {
  if (expectedText === liveText) return { equal: true, diff: '' };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `${label}-`));
  const expectedFile = path.join(tmp, 'expected');
  const liveFile = path.join(tmp, 'live');
  fs.writeFileSync(expectedFile, expectedText, 'utf8');
  fs.writeFileSync(liveFile, liveText, 'utf8');
  const result = spawnSync('diff', ['-u', expectedFile, liveFile], { encoding: 'utf8' });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (result.error !== undefined) throw result.error;
  return { equal: false, diff: result.stdout.trimEnd() };
}
