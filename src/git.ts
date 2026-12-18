/**
 * Git guards shared by builder repos (Constitution Art. 8 maker/checker).
 */
import { spawnSync } from 'node:child_process';

export interface GuardExpectedOptions {
  repoRoot: string;
  baseBranch?: string;
  expectedRe?: RegExp;
  freezePrefix?: string;
}

export interface GuardExpectedResult {
  ok: boolean;
  offenders: string[];
}

function git(cwd: string, args: readonly string[]): { status: number | null; stdout: string } {
  const result = spawnSync('git', [...args], { cwd, encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout ?? '' };
}

/**
 * Fail if any commit on the current branch (not reachable from `baseBranch`)
 * that is not titled `freeze(corpus): …` touched a corpus `expected.*` file.
 */
export function guardExpected(options: GuardExpectedOptions): GuardExpectedResult {
  const base = options.baseBranch ?? 'main';
  const expectedRe = options.expectedRe ?? /^corpus\/[^/]+\/expected\./;
  const freezePrefix = options.freezePrefix ?? 'freeze(corpus):';

  const log = git(options.repoRoot, ['log', '--format=%H%x09%s', `${base}..HEAD`]);
  if (log.status !== 0 || log.stdout.trim() === '') return { ok: true, offenders: [] };

  const offenders: string[] = [];
  for (const line of log.stdout.trim().split('\n')) {
    const tab = line.indexOf('\t');
    const hash = tab === -1 ? line : line.slice(0, tab);
    const subject = tab === -1 ? '' : line.slice(tab + 1);
    if (subject.startsWith(freezePrefix)) continue;
    const files = git(options.repoRoot, [
      'diff-tree',
      '--no-commit-id',
      '--name-only',
      '-r',
      hash,
    ]);
    if (files.status !== 0) continue;
    for (const file of files.stdout.trim().split('\n')) {
      if (expectedRe.test(file.trim())) {
        offenders.push(`${hash.slice(0, 12)} (${subject || 'untitled'}): ${file.trim()}`);
      }
    }
  }
  return { ok: offenders.length === 0, offenders };
}
