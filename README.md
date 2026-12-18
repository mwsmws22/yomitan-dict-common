# yomitan-dict-common

Shared toolkit for the mwsmws22 Yomitan dictionary builders
(`jawikt-dict-builder`, `spje3-dict-builder-v2`).

Exports:

- the vendored `yomichan-dict-builder` library (`Dictionary`, `TermEntry`,
  `KanjiEntry`, `DictionaryIndex` and its Yomitan types);
- `accentTokens()` + `ACCENTS` (`orange` `#e0531f`, `green` `#1f8a4c`) for the
  shared `data-sc-*` stylesheet token block;
- `lintCss()` — generic role ↔ selector bijection and stylesheet-contract lint;
- `findLeaks()`, `lintRows()`, `lintZip()` — rendered term-bank leak lint;
- corpus helpers (`normaliseJson`, `normaliseRender`, `unifiedDiff`,
  `listCaseSlugs`);
- `guardExpected()` — maker/checker corpus-freeze guard;
- verify helpers (`checkBudgets`, `runGates`, `formatTable`, subprocess
  runners).

Consumed as a pinned git dependency:

```json
"@mwsmws22/yomitan-dict-common": "github:mwsmws22/yomitan-dict-common#<sha>"
```

`npm install` runs the package's `prepare` build (`tsc` → `dist/`).
