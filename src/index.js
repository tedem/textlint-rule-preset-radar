// The preset for textlint. Its rules read documents, such as Markdown and plain text. The README
// explains each rule and its options.
import {
  britishProblems,
  colonProblems,
  commaProblems,
  figureProblems,
  headingProblems,
  itemProblems,
  joinProblems,
  nameProblems,
  numberProblems,
  possessiveProblems,
  quoteProblems,
  STYLE,
  styleProblems,
  turkishProblems,
} from './checks.js';
import { LEVELS } from './defaults.js';
import { ruleOf } from './rule.js';

const LISTS = ['names', 'add', 'remove'];

/** @type {import('../types/index.js').Preset['rules']} */
export const rules = {
  'writing-style': ruleOf('writing-style', styleProblems, {
    kinds: Object.keys(STYLE),
    languages: ['en', 'tr', 'other'],
  }),
  'american-english': ruleOf('american-english', britishProblems, { options: ['patterns', 'add'] }),
  'names-spelled-by-makers': ruleOf('names-spelled-by-makers', nameProblems, { options: [...LISTS, 'aliases'] }),
  'serial-comma': ruleOf('serial-comma', commaProblems),
  'numbers-in-words': ruleOf('numbers-in-words', numberProblems, {
    options: ['words', 'figures', 'things', 'add', 'remove'],
  }),
  'capital-after-colon': ruleOf('capital-after-colon', colonProblems, {
    kinds: ['sentences', 'phrases'],
    languages: ['en', 'tr'],
    options: LISTS,
  }),
  'joined-sentences': ruleOf('joined-sentences', joinProblems, { options: ['short'] }),
  'quotation-marks': ruleOf('quotation-marks', quoteProblems, { kinds: ['punctuation', 'exact', 'double'] }),
  possessives: ruleOf('possessives', possessiveProblems),
  'list-item-periods': ruleOf('list-item-periods', itemProblems, { kinds: ['sentences', 'phrases'], options: LISTS }),
  'figure-at-start': ruleOf('figure-at-start', figureProblems),
  'heading-capitals': ruleOf('heading-capitals', headingProblems, {
    kinds: ['titleCase', 'lowercase'],
    languages: ['en', 'tr'],
    options: ['names'],
  }),
  'turkish-comma': ruleOf('turkish-comma', turkishProblems, { languages: ['tr'] }),
};

/** @type {import('../types/index.js').Preset['rulesConfig']} */
export const rulesConfig = /** @type {any} */ (
  Object.fromEntries(Object.entries(LEVELS).map(([name, severity]) => [name, { severity }]))
);

export * as defaults from './defaults.js';

export default { rules, rulesConfig };
