/** A string matches whole words, `"/like this/i"` is a regular expression, and so is one itself. */
export type Pattern = string | RegExp;

export type Severity = 'info' | 'warning' | 'error';

/** What language a text is in. Of a text in another one, only the marks of `quotes` are checked. */
export type Language = 'en' | 'tr' | 'other';

/** The options that every rule has. */
export interface CommonOptions {
  /** The level of what the rule finds. */
  severity?: Severity;
  /** Text that the rule leaves alone. */
  ignore?: Pattern[];
  /** The language of the text, such as `'en'` or `'tr'`. Unless set, each file shows it. */
  language?: string;
}

/**
 * One part of a rule: `false` turns it off, a level sets its own, and an object may set exceptions
 * too.
 */
export type Switch = boolean | Severity | { severity?: Severity; ignore?: Pattern[] };

/** The parts of `writing-style`, by the names that radar gives them. */
export type StyleKind =
  | 'timeRanges'
  | 'noon'
  | 'times'
  | 'minutes'
  | 'days'
  | 'years'
  | 'months'
  | 'decades'
  | 'ordinals'
  | 'millions'
  | 'thousands'
  | 'decimals'
  | 'percentages'
  | 'abbreviations'
  | 'plurals'
  | 'examples'
  | 'explanations'
  | 'ok'
  | 'contractions'
  | 'unusualContractions'
  | 'dashes'
  | 'ranges'
  | 'ellipses'
  | 'quotes';

export type WritingStyleOptions = CommonOptions & { [K in StyleKind]?: Switch };

export interface AmericanEnglishOptions extends CommonOptions {
  /** Replaces the British spellings. */
  patterns?: Pattern[];
  /** Spellings added to them. */
  add?: Pattern[];
}

export interface NamesSpelledByMakersOptions extends CommonOptions {
  /** Replaces the names, each spelled the right way. */
  names?: string[];
  /** Names added to them. */
  add?: string[];
  /** Names taken out of them. */
  remove?: string[];
  /** Other ways people write a name, and the name they mean. */
  aliases?: Record<string, string>;
}

export interface NumbersInWordsOptions extends CommonOptions {
  /** `false` lets zero through nine be in figures. */
  words?: boolean;
  /** `false` lets 10 and above be in words. */
  figures?: boolean;
  /** Replaces the things that are counted, in the plural. */
  things?: string[];
  /** Things added to them. */
  add?: string[];
  /** Things taken out of them. */
  remove?: string[];
}

export interface LowercaseNamesOptions extends CommonOptions {
  /** Replaces the names that may open a sentence in lowercase, such as npm. */
  names?: string[];
  /** Names added to them. */
  add?: string[];
  /** Names taken out of them. */
  remove?: string[];
}

export interface CapitalAfterColonOptions extends LowercaseNamesOptions {
  /** A full sentence that starts in lowercase. */
  sentences?: Switch;
  /** A list or a phrase that starts with a capital letter. */
  phrases?: Switch;
}

export interface JoinedSentencesOptions extends CommonOptions {
  /** The most words that a very short sentence has. Two of them need no comma. Default: `4`. */
  short?: number;
}

export interface QuotationMarksOptions extends CommonOptions {
  /** What someone says, with the period or comma outside. */
  punctuation?: Switch;
  /** A file name or other code in quotation marks, with the period or comma inside. */
  exact?: Switch;
  /** Single marks where double ones belong. */
  double?: Switch;
}

export interface ListItemPeriodsOptions extends LowercaseNamesOptions {
  /** A full sentence without a period. */
  sentences?: Switch;
  /** Something shorter with one. */
  phrases?: Switch;
}

export interface HeadingCapitalsOptions extends CommonOptions {
  /** Capitals in the middle of a heading. */
  titleCase?: Switch;
  /** A heading that starts in lowercase. */
  lowercase?: Switch;
  /** Names that keep their capitals. */
  names?: string[];
}

/** The options of every rule, by the name of the rule. */
export interface RuleOptions {
  'writing-style': WritingStyleOptions;
  'american-english': AmericanEnglishOptions;
  'names-spelled-by-makers': NamesSpelledByMakersOptions;
  'serial-comma': CommonOptions;
  'numbers-in-words': NumbersInWordsOptions;
  'capital-after-colon': CapitalAfterColonOptions;
  'joined-sentences': JoinedSentencesOptions;
  'quotation-marks': QuotationMarksOptions;
  possessives: CommonOptions;
  'list-item-periods': ListItemPeriodsOptions;
  'figure-at-start': CommonOptions;
  'heading-capitals': HeadingCapitalsOptions;
  'turkish-comma': CommonOptions;
}

export type RuleName = keyof RuleOptions;

/** A run of text: a paragraph, a heading, or a cell of a table. */
export interface Block {
  type: 'Paragraph' | 'Header' | 'TableCell';
  /** Whether it's the text of a list item. */
  item: boolean;
  language: Language;
  /** The text as the rules read it: Code, quotations, and other exact text are masked. */
  text: string;
  /** The same text without the mask. */
  plain: string;
  /** Where each character starts in the file, and where it ends. */
  starts: number[];
  ends: number[];
  masked: boolean[];
  /** Where the text of each link stands. */
  links: { from: number; to: number }[];
  /** Where typographic apostrophes and quotation marks stand, except inside exact text. */
  marks: number[];
  node: { type: string; raw: string; range: readonly [number, number] };
}

/** What a whole file shows about its words. */
export interface Facts {
  /** The words that it writes in lowercase. */
  lower: Set<string>;
  /** The words that have a capital in the middle of a sentence. */
  names: Set<string>;
}

/** Something that a check finds, with its place in the text of the block. */
export interface Finding {
  kind?: string;
  from: number;
  to: number;
  message: string;
  /** The correction, only where it is certain. */
  fix?: { from: number; to: number; text: string };
}

/** What the rules use of the context that textlint gives them. */
export interface TextlintContext {
  Syntax: { Document: string } & Record<string, string>;
  getFilePath(): string | undefined;
  getSource(node?: any): string;
  report(node: any, error: any): void;
  locator: { range(range: readonly [number, number]): any };
  fixer: { replaceTextRange(range: readonly [number, number], text: string): any };
}

export type TextlintReporter = (context: any, options?: any) => Record<string, (node: any) => void>;

export interface TextlintRule {
  linter: TextlintReporter;
  fixer: TextlintReporter;
}

export interface Preset {
  rules: Record<RuleName, TextlintRule>;
  rulesConfig: { [K in RuleName]: RuleOptions[K] };
}

declare const preset: Preset;
export default preset;
export const rules: Preset['rules'];
export const rulesConfig: Preset['rulesConfig'];

export * as defaults from './defaults.js';
