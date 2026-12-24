import type { RuleName, Severity } from './index.js';

export const LEVELS: Readonly<Record<RuleName, Severity>>;
export const ORDINARY_NAMES: string[];
export const LOWERCASE_NAMES: string[];
export const DETERMINERS: string[];
export const SINGULAR: string[];
export const PRONOUNS: string[];
export const PRONOUN_VERBS: string[];
export const AUXILIARIES: string[];
export const RELATIVES: string[];
export const PREPOSITIONS: string[];
export const ADVERBS: string[];
export const AMBIGUOUS_VERBS: string[];
export const VERBS: string[];
export const PAST_VERBS: string[];
export const SHORT_ORDERS: string[];
export const SMALL_WORDS: string[];
export const HEADING_WORDS: string[];
export const HEADING_NAMES: string[];
export const TURKISH_HEADING_WORDS: string[];
export const UNITS: string[];
export const SPEECH: string[];
/** The lists of radar, which the rules share with it. */
export { defaults as radar } from '@tedem/commitlint-plugin-radar';
