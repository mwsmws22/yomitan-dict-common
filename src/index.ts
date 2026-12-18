/** Public surface of @mwsmws22/yomitan-dict-common. */
export * from './yomichan-dict-builder/src/index.js';
export * from './theme.js';
export * from './cssLint.js';
export * from './leakLint.js';
export * from './corpus.js';
export * from './git.js';
export * from './verify.js';

// Yomitan types used by builder repos when constructing rows and indexes.
export type {
  DictionaryTermBankV3,
  DetailedDefinition,
  StructuredContent,
  StructuredContentData,
  StructuredContentNode,
  StructuredContentStyle,
  TermInformation,
} from './yomichan-dict-builder/src/types/yomitan/termbank.js';
export type { DictionaryIndexType } from './yomichan-dict-builder/src/types/yomitan/dictionaryindex.js';
export type { TagOption } from './yomichan-dict-builder/src/types/yomitan/tagbank.js';
export type {
  DictionaryOptions,
  DictionaryStats,
} from './yomichan-dict-builder/src/types/dictionary.js';
