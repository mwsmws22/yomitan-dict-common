import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACCENTS, accentTokens } from '../src/theme.js';
import { lintCss } from '../src/cssLint.js';
import { findLeaks, lintRows } from '../src/leakLint.js';
import { normaliseJson, assertSlug, unifiedDiff } from '../src/corpus.js';

void describe('theme', () => {
  void it('emits the parameterised token block', () => {
    const css = accentTokens({ prefix: 'sp', accent: ACCENTS.green });
    assert.match(css, /\[data-sc-sp="entry"\]/);
    assert.match(css, /--sp-accent:color-mix\(in srgb,#1f8a4c 78%/);
    assert.match(css, /--sp-hair-w:calc\(1em \/ var\(--font-size-no-units,14\)\)/);
  });
});

void describe('cssLint', () => {
  const roles = ['entry', 'gloss'] as const;
  const kinds = ['word'] as const;

  void it('accepts a bijective stylesheet', () => {
    const css =
      '[data-sc-x="entry"]{color:red;}[data-sc-x="entry"][data-sc-x-kind="word"]{}' +
      '[data-sc-x="gloss"]{display:inline;}';
    const result = lintCss(css, { roleValues: roles, kindValues: kinds, prefix: 'x' });
    assert.equal(result.ok, true, result.errors.join('; '));
  });

  void it('rejects @media, !important, class selectors and missing roles', () => {
    const css = '@media screen{} .foo{color:red !important;} [data-sc-x="entry"]{color:red;}';
    const result = lintCss(css, { roleValues: roles, kindValues: kinds, prefix: 'x' });
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes('@-rule')));
    assert.ok(result.errors.some((e) => e.includes('class selector')));
    assert.ok(result.errors.some((e) => e.includes('!important')));
    assert.ok(result.errors.some((e) => e.includes('gloss')));
  });
});

void describe('leakLint', () => {
  void it('finds markup and url leaks', () => {
    assert.deepEqual(
      findLeaks('a {{b}} https://x.test <b>c</b>').map((h) => h.kind),
      ['template', 'template', 'url', 'html-tag', 'html-tag'],
    );
  });

  void it('skips allowed href values', () => {
    const result = lintRows(
      [['term', 'reading', '', '', 1, [['x', { tag: 'a', href: 'https://ok.test/' }]]]],
      { allowedHref: (h) => h === 'https://ok.test/' },
    );
    assert.equal(result.totalOccurrences, 0);
  });
});

void describe('corpus helpers', () => {
  void it('validates slugs and normalises JSON', () => {
    assert.doesNotThrow(() => assertSlug('ai-no-ko'));
    assert.throws(() => assertSlug('../bad'));
    assert.equal(normaliseJson('{"a":1}'), '{\n  "a": 1\n}\n');
  });

  void it('reports equal and unequal texts', () => {
    assert.equal(unifiedDiff('c', 'a\n', 'a\n').equal, true);
    assert.equal(unifiedDiff('c', 'a\n', 'b\n').equal, false);
  });
});
