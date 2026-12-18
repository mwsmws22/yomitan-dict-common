/**
 * Shared visual theme tokens for mwsmws22 Yomitan dictionaries.
 *
 * The stylesheet contract keeps colours in Yomitan CSS variables so light and
 * dark themes both work. A builder repo picks an accent hex and a data-sc
 * prefix (`jw` for jawikt, `sp` for spje3) and emits the same token block.
 */
export const ACCENTS = {
  orange: '#e0531f',
  green: '#1f8a4c',
} as const;

export type AccentName = keyof typeof ACCENTS;

export interface ThemeOptions {
  /** data-sc prefix, e.g. `jw` or `sp` (selectors use `[data-sc-<prefix>="…"]`). */
  prefix: string;
  /** Accent hex, e.g. `#1f8a4c`. */
  accent: string;
}

/**
 * The root token block for a themed entry role. Mirrors jawikt's
 * `[data-sc-jw="entry"]` token declarations with the prefix and accent
 * parameterised.
 */
export function accentTokens({ prefix, accent }: ThemeOptions): string {
  return (
    `[data-sc-${prefix}="entry"]{` +
    `--${prefix}-fg:var(--text-color,#222);` +
    `--${prefix}-accent:color-mix(in srgb,${accent} 78%,var(--${prefix}-fg));` +
    `--${prefix}-accent-soft:color-mix(in srgb,${accent} 22%,transparent);` +
    `--${prefix}-accent-hair:color-mix(in srgb,${accent} 40%,transparent);` +
    `--${prefix}-muted:color-mix(in srgb,var(--${prefix}-fg) 62%,transparent);` +
    `--${prefix}-hair:color-mix(in srgb,var(--${prefix}-fg) 18%,transparent);` +
    `--${prefix}-hair-w:calc(1em / var(--font-size-no-units,14));` +
    `}`
  );
}
