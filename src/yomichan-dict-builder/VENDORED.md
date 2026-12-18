# Vendored: MarvNC/yomichan-dict-builder

- Upstream: <https://github.com/MarvNC/yomichan-dict-builder>
- License: MIT (see `LICENSE` in this directory)
- Vendored from commit: `69822b43d524c6d2af8fc9e4347cdf98cebd42c6` (tag `2.11.4`, 2026-05-08)
- Clone date: 2026-12-14T17:05:29Z

Source is vendored from upstream `src/` (`src/index.ts`, `src/builders/`,
`src/types/`) into this package's `src/`, keeping upstream's layout. The vendored
package is a workspace package (`"type": "module"`, `jszip@^3`).

## Local fixes (ported from `~/git/spje3-dict-builder/yomichan-dict-builder`)

1. **ESM import specifiers** — added `.js` extensions to all relative imports so
   the package typechecks and runs under `moduleResolution: NodeNext`.
2. **Unused import removed** — dropped `TagInformation` from the `tagbank` import
   in `src/index.ts` (only `DictionaryTagBankV3` and `TagOption` are used).
3. **Pretty-printed bank/index JSON** — `saveJsonToZip` and
   `DictionaryIndex.export` now use `JSON.stringify(data, null, 2)` for readable
   bank files and local `index.json`.
4. **Type tightening** — removed a duplicate `'az'` from `IsoLanguageCode`;
   made `KanjiFrequency.displayValue` required and `PitchAccentInfo.position` a
   `number` (matching Yomitan's schema); removed the `open?` property from the
   `span/div/ol/ul/li/details/summary` structured-content node.

## Local fixes required by this repo's stricter lint/TS rules

5. **`exactOptionalPropertyTypes`** — narrowed
   `DictionaryIndex.setFormat`/`setFrequencyMode`/`setSourceLanguage`/
   `setTargetLanguage` parameters to `NonNullable<…>`.
6. **`no-explicit-any`** — `saveJsonToZip` payload is now `unknown`.
7. **`prefer-const`** — `let array` → `const array` in `Dictionary.addKanji`.
8. **`no-redundant-type-constituents`** — `TagOption.category` is `string`
   (`KanjiTagCategory` is a subset of `string`); `KanjiTagCategory` stays exported
   for documentation.
9. **`require-await`/`await-thenable`** — `Dictionary.addFile`,
   `DictionaryIndex.export`, and `Dictionary.saveJsonToZip` keep their async
   signatures (upstream API is Promise-returning) and add an explicit
   `await Promise.resolve()` so they satisfy `require-await`.

Not ported: spje3 removes `DictionaryIndex.setSourceLanguage`/`setTargetLanguage`
(it builds index objects inline); upstream's setters are kept here because this
project's index needs `sourceLanguage`/`targetLanguage`.
