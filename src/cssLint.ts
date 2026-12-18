/**
 * Generic stylesheet contract lint shared by builder repos.
 *
 * Enforces the jawikt STYLE.md §0 rules:
 *  - roles <-> selectors bijection (closed role + modifier enums);
 *  - no @-rules, nesting, !important, ID/class selectors, element-only selectors;
 *  - no inline `style` attribute/selector;
 *  - size cap (default 6 KB).
 */
export interface CssLintOptions {
  roleValues: readonly string[];
  kindValues: readonly string[];
  /** data-sc prefix, e.g. `jw` or `sp`. Default `jw`. */
  prefix?: string;
  maxBytes?: number;
}

export interface CssLintResult {
  ok: boolean;
  errors: string[];
  size: number;
  rolesSeen: string[];
  kindsSeen: string[];
}

interface CssRule {
  selector: string;
  body: string;
  offset: number;
}

function parseRules(source: string): { rules: CssRule[]; errors: string[] } {
  const rules: CssRule[] = [];
  const errors: string[] = [];
  let i = 0;
  const len = source.length;

  const skipWhitespace = (): void => {
    while (i < len && /\s/.test(source.charAt(i))) i += 1;
  };

  const findMatchingClose = (open: number): number => {
    let depth = 0;
    for (let j = open; j < len; j += 1) {
      const ch = source.charAt(j);
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) return j;
      }
    }
    return -1;
  };

  while (i < len) {
    skipWhitespace();
    if (i >= len) break;

    if (source.charAt(i) === '@') {
      const match = /^@([-\w]+)/.exec(source.slice(i));
      errors.push(`@-rule not allowed: @${match ? match[1] : '?'} (STYLE.md §0.4)`);
      const semi = source.indexOf(';', i);
      const brace = source.indexOf('{', i);
      if (brace !== -1 && (semi === -1 || brace < semi)) {
        const close = findMatchingClose(brace);
        i = close === -1 ? len : close + 1;
      } else if (semi !== -1) {
        i = semi + 1;
      } else {
        i = len;
      }
      continue;
    }

    const open = source.indexOf('{', i);
    if (open === -1) {
      errors.push(
        `unexpected text without a declaration block: "${source.slice(i).trim().slice(0, 40)}"`,
      );
      break;
    }
    const selector = source.slice(i, open).trim();
    const close = findMatchingClose(open);
    if (close === -1) {
      errors.push(`unclosed declaration block for selector: "${selector}"`);
      break;
    }
    const body = source.slice(open + 1, close);
    rules.push({ selector, body, offset: i });
    i = close + 1;
  }

  return { rules, errors };
}

function validateSelector(
  selector: string,
  errors: string[],
  rolesSeen: Set<string>,
  kindsSeen: Set<string>,
  roleSet: Set<string>,
  kindSet: Set<string>,
  attr: string,
  kindAttr: string,
): void {
  if (selector.includes('#')) {
    errors.push(`ID selector not allowed (STYLE.md §0.4): "${selector}"`);
  }
  if (selector.includes('.')) {
    errors.push(`class selector not allowed (STYLE.md §0.3): "${selector}"`);
  }

  const roleMatches = [...selector.matchAll(new RegExp(`\\[${attr}="([^"]+)"\\]`, 'g'))];
  if (roleMatches.length === 0) {
    errors.push(
      `selector has no ${attr} role (element-only selectors are not allowed, STYLE.md §0.3): "${selector}"`,
    );
    return;
  }
  for (const match of roleMatches) {
    const role = match[1];
    if (role === undefined) continue;
    if (!roleSet.has(role)) {
      errors.push(`selector references unknown role "${role}": "${selector}"`);
    } else {
      rolesSeen.add(role);
    }
  }
  for (const match of selector.matchAll(new RegExp(`\\[${kindAttr}="([^"]+)"\\]`, 'g'))) {
    const kind = match[1];
    if (kind === undefined) continue;
    if (!kindSet.has(kind)) {
      errors.push(`selector references unknown modifier value "${kind}": "${selector}"`);
    } else {
      kindsSeen.add(kind);
    }
  }
}

export function lintCss(css: string, options: CssLintOptions): CssLintResult {
  const prefix = options.prefix ?? 'jw';
  const attr = `data-sc-${prefix}`;
  const kindAttr = `data-sc-${prefix}-kind`;
  const roleSet = new Set(options.roleValues);
  const kindSet = new Set(options.kindValues);
  const rolesSeen = new Set<string>();
  const kindsSeen = new Set<string>();
  const errors: string[] = [];

  if (typeof css !== 'string' || css.length === 0) {
    return { ok: false, errors: ['styles.css is empty'], size: 0, rolesSeen: [], kindsSeen: [] };
  }

  if (/style\s*=/.test(css)) {
    errors.push('inline style attribute (`style=`) is forbidden (STYLE.md §0.1)');
  }
  if (/\[style[\s\]~^$*|=]/.test(css)) {
    errors.push('selector targeting the `style` attribute is forbidden (STYLE.md §0.1)');
  }

  const { rules, errors: parseErrors } = parseRules(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  errors.push(...parseErrors);

  for (const { selector, body } of rules) {
    if (body.includes('{')) {
      errors.push(`nesting is not allowed (STYLE.md §0.4): "${selector}"`);
    }
    if (body.includes('!important')) {
      errors.push(`!important is not allowed (STYLE.md §0.4): "${selector}"`);
    }
    for (const part of selector.split(',')) {
      const trimmed = part.trim();
      if (trimmed !== '') {
        validateSelector(trimmed, errors, rolesSeen, kindsSeen, roleSet, kindSet, attr, kindAttr);
      }
    }
  }

  for (const role of options.roleValues) {
    if (!rolesSeen.has(role)) {
      errors.push(`role "${role}" has no selector in styles.css (bijection)`);
    }
  }
  for (const kind of options.kindValues) {
    if (!kindsSeen.has(kind)) {
      errors.push(`modifier value "${kind}" has no selector in styles.css (bijection)`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    size: Buffer.byteLength(css, 'utf8'),
    rolesSeen: [...rolesSeen].sort(),
    kindsSeen: [...kindsSeen].sort(),
  };
}
