/**
 * Verify-gate helpers shared by builder repos: budget checking, subprocess
 * execution and compact PASS/FAIL tables.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const VERIFY_MAX_LINES = 40;

export interface BudgetRow {
  code: string;
  max: number;
  count: number;
  hard: number;
  soft: number;
}

export interface BudgetCheckResult {
  ok: boolean;
  budgets: number;
  rows: BudgetRow[];
  errors: string[];
}

export function countJsonlLines(filePath: string): number {
  if (!fs.existsSync(filePath)) return 0;
  const text = fs.readFileSync(filePath, 'utf8');
  let count = 0;
  for (const line of text.split('\n')) {
    if (line.trim() !== '') count += 1;
  }
  return count;
}

/** Compare every `budgets/<CODE>.json` against `out/{quarantine,warnings}/<CODE>.jsonl`. */
export function checkBudgets(root: string, outDir: string): BudgetCheckResult {
  const budgetsDir = path.join(root, 'budgets');
  const errors: string[] = [];
  const rows: BudgetRow[] = [];
  if (!fs.existsSync(budgetsDir)) return { ok: true, budgets: 0, rows, errors };

  const files = fs
    .readdirSync(budgetsDir)
    .filter((name) => name.endsWith('.json'))
    .sort();
  for (const file of files) {
    const code = file.slice(0, -'.json'.length);
    let max: number;
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(path.join(budgetsDir, file), 'utf8'));
      if (
        parsed === null ||
        typeof parsed !== 'object' ||
        typeof (parsed as { max?: unknown }).max !== 'number' ||
        !Number.isInteger((parsed as { max: number }).max) ||
        (parsed as { max: number }).max < 0
      ) {
        errors.push(`budgets/${file}: max must be a non-negative integer`);
        continue;
      }
      max = (parsed as { max: number }).max;
    } catch (error) {
      errors.push(
        `budgets/${file}: invalid JSON (${error instanceof Error ? error.message : String(error)})`,
      );
      continue;
    }
    const hard = countJsonlLines(path.join(outDir, 'quarantine', `${code}.jsonl`));
    const soft = countJsonlLines(path.join(outDir, 'warnings', `${code}.jsonl`));
    const count = hard + soft;
    rows.push({ code, max, count, hard, soft });
    if (count > max) errors.push(`${code}: ${count} > budget max ${max}`);
  }
  return { ok: errors.length === 0, budgets: files.length, rows, errors };
}

export function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function firstLine(text: string): string {
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed !== '') return trimmed;
  }
  return '';
}

export function shorten(text: string, maxChars: number): string {
  const flat = firstLine(text).replace(/\s+/g, ' ');
  if (flat.length <= maxChars) return flat;
  return `${flat.slice(0, maxChars - 1)}…`;
}

export interface ProcessResult {
  ok: boolean;
  elapsedMs: number;
  output: string;
  error?: Error;
}

export function runProcess(
  command: string,
  args: readonly string[],
  cwd: string,
): ProcessResult {
  const started = process.hrtime.bigint();
  const result = spawnSync(command, [...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
  const ok = result.error === undefined && result.status === 0;
  const out: ProcessResult = { ok, elapsedMs, output };
  if (result.error !== undefined) out.error = result.error;
  return out;
}

export function runNpm(
  root: string,
  script: string,
  extraArgs: readonly string[] = [],
): ProcessResult {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const args = ['run', '--silent', script];
  if (extraArgs.length > 0) args.push('--', ...extraArgs);
  return runProcess(npm, args, root);
}

export interface VerifyRow {
  gate: string;
  status: string;
  time: string;
  detail: string;
}

export function formatTable(rows: readonly VerifyRow[]): string[] {
  const gateWidth = Math.max('gate'.length, ...rows.map((row) => row.gate.length));
  const statusWidth = Math.max('status'.length, ...rows.map((row) => row.status.length));
  const timeWidth = Math.max('time'.length, ...rows.map((row) => row.time.length));
  const lines = [
    `${'gate'.padEnd(gateWidth)}  ${'status'.padEnd(statusWidth)}  ${'time'.padEnd(timeWidth)}  detail`,
  ];
  for (const row of rows) {
    lines.push(
      `${row.gate.padEnd(gateWidth)}  ${row.status.padEnd(statusWidth)}  ${row.time.padEnd(timeWidth)}  ${row.detail}`,
    );
  }
  return lines;
}

export interface GateSpec {
  gate: string;
  npmScript: string;
  args?: readonly string[];
  passDetail?: string;
}

export interface RunGatesResult {
  ok: boolean;
  rows: VerifyRow[];
  lines: string[];
}

export function runGates(root: string, gates: readonly GateSpec[]): RunGatesResult {
  const rows: VerifyRow[] = [];
  let ok = true;
  for (const gate of gates) {
    const result = runNpm(root, gate.npmScript, gate.args ?? []);
    if (!result.ok) ok = false;
    const detail = result.ok
      ? (gate.passDetail ?? 'ok')
      : result.error !== undefined
        ? shorten(String(result.error), 90)
        : (shorten(result.output, 90) || 'failed');
    rows.push({
      gate: gate.gate,
      status: result.ok ? 'PASS' : 'FAIL',
      time: formatDuration(result.elapsedMs),
      detail,
    });
  }
  const lines = formatTable(rows);
  return { ok, rows, lines };
}
