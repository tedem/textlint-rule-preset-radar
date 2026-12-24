// The checks behind the rules, as plain functions. Each reads one block of text, such as a
// paragraph or a heading, and returns what is wrong in it.
import { britishProblem, commaProblem, nameProblem, numberProblem } from '@tedem/commitlint-plugin-radar';
import * as defaults from './defaults.js';
import { hasInnerClause, isPhrase, isThird, isTurkishSentence, mainVerb, tokensOf } from './grammar.js';
import { patternOf } from './pattern.js';
import { QUOTATION, sentencesOf } from './text.js';

/** @typedef {import('../types/index.js').Block} Block */
/** @typedef {import('../types/index.js').Facts} Facts */
/** @typedef {import('../types/index.js').Finding} Finding */
/** @typedef {import('./grammar.js').Token} Token */

const { radar } = defaults;

/** @param {string} text */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @param {string} word */
const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** Whether some place in a block has a masked character. @param {Block} block @param {number} from @param {number} to */
const touches = ({ masked }, from, to) => masked.slice(from, to).includes(true);

/**
 * What stands at a place, as a reader sees it: with its code and quotations, and without the marks
 * of Markdown.
 *
 * @param {Block} block @param {number} from @param {number} to
 */
const shown = ({ node, starts, ends }, from, to) =>
  starts
    .slice(from, to)
    .map((start, index) => node.raw.slice(start - node.range[0], (ends[from + index] ?? start) - node.range[0]))
    .join('')
    .replace(/\s*\n\s*/g, ' ');

/**
 * Builds a list from its defaults and the options of a rule, as radar does.
 *
 * @param {string[]} fallback @param {{ add?: string[], remove?: string[] }} options @param {string[]} [replace]
 */
const listOf = (fallback, { add = [], remove = [] }, replace) =>
  [...(replace ?? fallback), ...add].filter((item) => !remove.includes(item));

/** Months are shortened in commit messages only. @param {string} text */
const wholeMonth = (text) =>
  text.replace(
    /\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)t?\b\.?/,
    (_, short) => MONTHS.find((month) => month.startsWith(short)) ?? short,
  );

const MONTHS = 'January February March April May June July August September October November December'.split(' ');

/** What is counted in thousands: a word that radar knows, or people and money. */
const COUNTED = `(?:${[...radar.COUNTED, 'people', 'downloads', 'stars', 'visitors', 'customers', 'members', 'bytes', 'rows', 'dollars'].join('|')})`;

const UNIT = `(?:${defaults.UNITS.join('|')})`;

/** @param {string} kind @returns {{ pattern: RegExp, write: (found: string, options?: object) => string }} */
const fromRadar = (kind) => /** @type {any} */ (radar.STYLE)[kind];

/**
 * The kinds of the writing style, in the order in which they are read: Of two that find the same
 * place, the first one counts.
 *
 * @type {Record<import('../types/index.js').StyleKind, { pattern: RegExp, write: (found: string, options?: any) => string }>}
 */
export const STYLE = {
  timeRanges: fromRadar('timeRanges'),
  noon: fromRadar('noon'),
  times: fromRadar('times'),
  minutes: fromRadar('minutes'),
  days: {
    pattern: fromRadar('days').pattern,
    write: (found) => wholeMonth(fromRadar('days').write(found, { dates: false })),
  },
  years: {
    pattern: fromRadar('years').pattern,
    write: (found) => wholeMonth(fromRadar('years').write(found)),
  },
  // A commit message shortens a month with a day. A document never shortens one.
  months: {
    pattern: /\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?(?=\s\d{1,2}\b|\s\d{4}\b)/g,
    write: wholeMonth,
  },
  decades: fromRadar('decades'),
  ordinals: fromRadar('ordinals'),
  millions: fromRadar('millions'),
  // Four figures may be a year, so they count only where no year can be meant.
  thousands: {
    pattern: new RegExp(
      String.raw`(?<![\w.,:/#$-])(?:\d{5,}|[3-9]\d{3}|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:\s\d{3})+)(?=\s${COUNTED}\b)`,
      'g',
    ),
    write: (found) => found.replace(/\D/g, '').replace(/\B(?=(?:\d{3})+$)/g, ','),
  },
  decimals: {
    pattern: new RegExp(String.raw`(?<![\w.,:/#-])\d+,\d{1,2}(?=\s?(?:%|${UNIT}\b))`, 'g'),
    write: (found) => found.replace(',', '.'),
  },
  // Radar reads "5 percent". This also reads "five percent".
  percentages: {
    pattern: new RegExp(String.raw`${fromRadar('percentages').pattern.source}|(?<![\w-]|\b(?:and|or|hundred)\s)(?:${radar.NUMBERS.join('|')})\sper\s?cent\b`, 'gi'),
    write: (found) => {
      const number = radar.NUMBERS.indexOf(found.split(/\s/)[0]?.toLowerCase() ?? '');

      return number < 0 ? fromRadar('percentages').write(found) : `${number}%`;
    },
  },
  abbreviations: fromRadar('abbreviations'),
  // "The API's response" is a possessive. In front of "are", it can only be a plural.
  plurals: {
    pattern: /\b[A-Z]{2,}['’]s(?=\s(?:are|were|have)\b)/g,
    write: (found) => found.replace(/['’]/, ''),
  },
  examples: fromRadar('examples'),
  explanations: fromRadar('explanations'),
  ok: fromRadar('ok'),
  contractions: fromRadar('contractions'),
  unusualContractions: fromRadar('unusualContractions'),
  // Between figures, an em dash is meant as a range: "pages 3—5".
  ranges: {
    pattern: new RegExp(fromRadar('ranges').pattern.source.replace('–', '[–—]'), 'g'),
    write: (found) => found.replace(/\s?[–—]\s?/, '-'),
  },
  dashes: fromRadar('dashes'),
  ellipses: fromRadar('ellipses'),
  quotes: fromRadar('quotes'),
};

/**
 * Finds the smallest change that turns one text into another.
 *
 * @param {string} found @param {string} right @param {number} from
 * @returns {{ from: number, to: number, text: string }}
 */
function smallest(found, right, from) {
  let start = 0;
  let end = 0;

  while (start < Math.min(found.length, right.length) && found[start] === right[start]) {
    start += 1;
  }

  while (end < Math.min(found.length, right.length) - start && found.at(-1 - end) === right.at(-1 - end)) {
    end += 1;
  }

  return { from: from + start, to: from + found.length - end, text: right.slice(start, right.length - end) };
}

/** Kinds that take the period of an abbreviation away: "3 p.m.", "the U.S." */
const ABBREVIATED = ['timeRanges', 'noon', 'times', 'abbreviations'];

/** Words in front of a verb, so that "okay" is one: "to okay it". */
const VERB_COMES = /\b(?:to|please|will|can|must|should|never|not|I|you|we|they|['’]ll|['’]d)\s+$/i;

/**
 * Tells whether a correction leaves a right sentence, whatever the writer meant. Where it may not,
 * the problem is only reported.
 *
 * @param {string} kind @param {string} found @param {string} before The sentence up to it. @param {string} after The rest of the block.
 */
function isCertain(kind, found, before, after) {
  const opens = before.trim() === '';

  switch (kind) {
    case 'examples':
      // Some words need a comma behind it, and some don't: "for example, today", "for example
      // `a.js`". Only code that stands alone shows which of the two it is.
      return !/[.!?]\s*$/.test(before) && /^\s*(?:$|[,:]|`[^`]*`(?:\s*$|[,.;:)]|\s(?:or|and|for|to|in|from)\s))/.test(after);
    case 'explanations':
      return /^\s*$/.test(after) || (/^\s*[\w`"“]/.test(after) && (opens || /[,;:(—]\s*$/.test(before)));
    case 'ok':
      return !VERB_COMES.test(before) && !/^\s(?:it|this|that|them|the)\b/.test(after);
    case 'contractions':
      return !/^\s(?:only|just|merely|even)\b/.test(after);
    case 'unusualContractions':
      // "There'd" stands for "there would" and for "there had".
      return !/['’]d$/.test(found);
    case 'days':
    case 'ordinals':
      return !/^the\s/i.test(found);
    case 'years':
      return !/\b(?:the|a|an|our|its|this|that)\s$/i.test(before);
    case 'decades':
      // "The 1990's best film" may be a possessive.
      return /^(?:$|[,.;:!?)]|\s(?:and|or|to|was|were|had|when|in|on)\b)/.test(after);
    case 'millions':
      return !/\d,\d{3},\d{3}/.test(before + after);
    case 'thousands':
      // Only figures without a sign are plain: "3.000" may be a decimal.
      return /^\d+$/.test(found);
    case 'decimals':
      return false;
    case 'ellipses':
      return !/^\./.test(after);
    default:
      return true;
  }
}

/**
 * Finds typographic apostrophes and quotation marks. The words between two of them are exact and
 * stay as they are.
 *
 * @param {Block} block @returns {Finding[]}
 */
function markProblems(block) {
  const { plain, marks } = block;
  // With a straight mark inside, a corrected quotation would end too early.
  const nested = [...plain.matchAll(QUOTATION)].filter(({ 0: found }) => found.slice(1, -1).includes('"'));

  return marks.map((at) => {
    const mark = plain.charAt(at);
    const right = STYLE.quotes.write(mark);
    // A mark alone is hard to find in the text, so the word around it is shown too.
    const from = at - (/\S*$/.exec(plain.slice(0, at))?.[0].length ?? 0);
    const to = at + (/^\S*/.exec(plain.slice(at))?.[0].length ?? 0);
    const isNested = nested.some(({ 0: found, index }) => at === index || at === index + found.length - 1);

    return {
      kind: 'quotes',
      from: at,
      to: at + 1,
      message: `write ${right} (${right === "'" ? 'U+0027' : 'U+0022'}), not ${mark}: ${shown(block, from, to)}`,
      ...(isNested ? {} : { fix: { from: at, to: at + 1, text: right } }),
    };
  });
}

/**
 * Finds what isn't in the writing style: times, dates, abbreviations, dashes, and so on. Only the
 * marks of `quotes` are the same in every language. All other kinds read English.
 *
 * @param {Block} block
 * @param {Partial<Record<import('../types/index.js').StyleKind, unknown>>} [options]
 * @returns {Finding[]}
 */
export function styleProblems(block, options = {}) {
  /** @type {Finding[]} */
  const findings = [];
  const kinds = /** @type {import('../types/index.js').StyleKind[]} */ (Object.keys(STYLE)).filter(
    (kind) => options[kind] !== false && (kind === 'quotes' || block.language === 'en'),
  );

  for (const kind of kinds) {
    if (kind === 'quotes') {
      findings.push(...markProblems(block).filter(({ from, to }) => !findings.some((other) => other.from < to && from < other.to)));
      continue;
    }

    const { pattern, write } = STYLE[kind];

    for (const { 0: found, index } of block.text.matchAll(pattern)) {
      const to = index + found.length;
      const start = sentencesOf(block.text.slice(0, index + 1)).at(-1)?.from ?? 0;
      const before = block.text.slice(start, index);
      const after = block.text.slice(to);
      const plain = write(found, { minutes: options.minutes !== false, noon: options.noon !== false });
      // "It opens at 3 p.m." ends with a period of its own.
      const isLast = ABBREVIATED.includes(kind) && found.endsWith('.') && !plain.endsWith('.');
      const ends = isLast && before.trim() !== '' && /^["”)]*\s*$/.test(after);
      // In front of a capital, it may end the sentence or not: "the U.S. The", "the U.S. Army".
      const mayEnd = isLast && !ends && /^["”)]*\s+["“(]?\p{Lu}/u.test(after);
      // "That is" always takes a comma: "the default branch, that is, `main`".
      const right = kind === 'explanations' && /^\s*[\w`"“]/.test(after) ? `${plain},` : ends ? `${plain}.` : plain;
      // A dash may touch code or a quotation. Everything else has to stand outside of them.
      const at = kind === 'dashes' ? index + found.indexOf('—') : index;

      // "The Okay Bar" is a name. At the start of a sentence, "Okay" is only a word.
      const isPlaceName = kind === 'ok' && /^O[a-z]/.test(found) && /[\p{L}\p{N},]\s+$/u.test(block.text.slice(0, index));

      // "Five percent of them left" stays, since no sentence starts with a figure.
      const opensInWords = kind === 'percentages' && before.trim() === '' && /^\p{L}/u.test(found) && after.trim() !== '';

      if (isPlaceName || opensInWords || right === found || touches(block, at, kind === 'dashes' ? at + 1 : to) || findings.some((other) => other.from < to && index < other.to)) {
        continue;
      }

      const written = shown(block, index, to);
      const said = kind === 'dashes' ? written.replace('—', ' — ').replace(/ {2,}/g, ' ').trim() : right;

      findings.push({
        kind,
        from: index,
        to,
        message: `write "${said}", not "${written}"`,
        ...(!mayEnd && isCertain(kind, found, before, after) ? { fix: smallest(found, right, index) } : {}),
      });
    }
  }

  return findings;
}

/**
 * Finds British spellings.
 *
 * @param {Block} block @param {import('../types/index.js').AmericanEnglishOptions} [options]
 * @returns {Finding[]}
 */
export function britishProblems(block, options = {}) {
  /** @type {Finding[]} */
  const findings = [];

  for (const pattern of [...(options.patterns ?? radar.BRITISH), ...(options.add ?? [])].map(patternOf)) {
    for (const { 0: found, index } of block.text.matchAll(new RegExp(pattern.source, 'gi'))) {
      const problem = found && !touches(block, index, index + found.length) ? britishProblem(found, { patterns: [pattern] }) : null;
      const right = /: "([^"]+)", not "/.exec(problem ?? '')?.[1];

      // "The analyses" is the plural of "analysis".
      if (problem && !/^(?:analy|paraly|cataly)ses$/i.test(found)) {
        findings.push({
          from: index,
          to: index + found.length,
          message: problem,
          // With a capital, it may be a name: "Ministry of Defence".
          ...(right && found === found.toLowerCase() ? { fix: { from: index, to: index + found.length, text: right } } : {}),
        });
      }
    }
  }

  return findings;
}

/**
 * Finds names that aren't spelled as their makers do.
 *
 * @param {Block} block @param {import('../types/index.js').NamesSpelledByMakersOptions} [options]
 * @returns {Finding[]}
 */
export function nameProblems(block, options = {}) {
  /** @type {Map<string, string | null>} */
  const seen = new Map();
  const ordinary = new Set(defaults.ORDINARY_NAMES.map((name) => name.toLowerCase()));

  // Only a word that stands alone is a name. "package.json" and "url-loader" are something else.
  return [...block.text.matchAll(/(?<![\w./@:$#=&?+-])[A-Za-z][A-Za-z\d]*(?![\w/@=(+-]|\.\w|:\w)/g)].flatMap(({ 0: word, index }) => {
    // The name of a parameter often stands alone, or in front of its type: "**url** `string`".
    const isAlone = word === word.toLowerCase() && index === 0 && /^\s*(?:`|$)/.test(block.text.slice(word.length));

    // "`server: nginx` (not cloudflare)" speaks of what the code says.
    const isValue = word === word.toLowerCase() && /`\s\((?:not|or)\s$/.test(block.text.slice(0, index));

    if (ordinary.has(word) || isAlone || isValue || touches(block, index, index + word.length)) {
      return [];
    }

    if (!seen.has(word)) {
      seen.set(word, nameProblem(word, options));
    }

    const problem = seen.get(word);
    const right = /^write "([^"]+)"/.exec(problem ?? '')?.[1];

    return problem && right
      ? [{ from: index, to: index + word.length, message: problem, fix: { from: index, to: index + word.length, text: right } }]
      : [];
  });
}

/**
 * Finds the words in a sentence that a problem of radar names at its end: `not "a and b"`.
 *
 * @param {Block} block @param {{ from: number, to: number }} sentence @param {string} problem
 */
function placeOf(block, { from, to }, problem) {
  const words = / not "(.+)"$/.exec(problem)?.[1] ?? '';
  const match = new RegExp(escape(words).replace(/ /g, '\\s+')).exec(block.text.slice(from, to));

  return match && words ? { from: from + match.index, to: from + match.index + match[0].length } : { from, to };
}

/** Words behind a comma that go on with the sentence, besides those that radar knows. */
const GOES_ON = /^(?:never|not|such|including|namely|usually|often|only|also|even|especially|plus|too|using|e\.g|i\.e)\b/i;

/** Pairs that are no items: "10 and above", "two or more". */
const FIXED_PAIR = /\s(?:and|or)\s(?:above|below|up|later|newer|older|earlier|more|less|fewer|over|under|so|higher|lower|greater|not|vice)\b/i;

/**
 * Whether both halves around a comma have the same preposition, so that the second one leaves out
 * its verb: "the page goes to one place, progress and errors to another".
 *
 * @param {string} before @param {string} after
 */
function leavesOutVerb(before, after) {
  const word = /^\s(\w+)\s/.exec(after)?.[1] ?? '';

  return defaults.PREPOSITIONS.includes(word) && new RegExp(String.raw`\s${word}\s`).test(before) && mainVerb(tokensOf(before.split(/[:;]\s/).at(-1) ?? '')) !== null;
}

/** What may follow the comma behind the last item. Anything else is one more item. */
const LIST_IS_OVER = new Set([...defaults.RELATIVES, ...defaults.PREPOSITIONS, ...defaults.PRONOUNS, ...defaults.PRONOUN_VERBS, ...defaults.AUXILIARIES, ...defaults.DETERMINERS, 'and', 'or', 'but', 'as', 'then']);

/** @param {Token[]} tokens */
const endsWithVerb = (tokens) => mainVerb(tokens)?.at === tokens.length - 1;

/**
 * Tells whether what radar takes for the last two items of a list is something else. A document has
 * longer sentences than a commit message, with more that stands between two commas.
 *
 * @param {string} before @param {string} found @param {string} after
 */
function isNoList(before, found, after) {
  const first = tokensOf(found)[0]?.lower ?? '';
  const commas = (before.match(/,(?=\s)/g) ?? []).length;

  return (
    GOES_ON.test(found) ||
    // "The page arrives, heading and all"
    /\sand all$/.test(found) ||
    // "`a`, the client and server builds and `b`": The last "and" stands further on.
    /^[^,.;:!?()]*\s(?:and|or)\s/.test(after) ||
    // "Steps, pages and posts, photos": The list goes on.
    (commas > 1 && /^[^.;:!?()]*?,\s/.test(after) && !LIST_IS_OVER.has(tokensOf(after.slice(after.indexOf(',') + 1))[0]?.lower ?? '') && !/^[^,]*,\s\w+(?:ing|ed)\b/.test(after)) ||
    // "They are read as they are, loose or in an archive"
    (!defaults.PREPOSITIONS.includes(first) && defaults.PREPOSITIONS.includes(/\s(?:and|or)\s(\w+)/.exec(found)?.[1] ?? '')) ||
    (commas === 1 && leavesOutVerb(before, after)) ||
    // "The policy (`legal/`, Turkish and English)": The words describe the code.
    (commas === 1 && /[`"”],\s+$/.test(before) && !/[`"“]/.test(found) && /\([`"“][^`"“”]*[`"”],\s+$/.test(before)) ||
    FIXED_PAIR.test(found) ||
    defaults.AUXILIARIES.includes(first) ||
    isThird(first) ||
    /(?:\b(?:e\.g\.|i\.e\.|for example|that is|for instance)),\s*$/i.test(before) ||
    // "If it fails, stop here and return": An order follows the clause.
    (commas === 1 && radar.OPENERS.includes(tokensOf(before)[0]?.lower ?? '')) ||
    // "It's Enquirer, the most powerful and flexible library": This explains one thing.
    (commas === 1 && /^(?:the|a|an|your|its|our)\s/i.test(found) && /^\s+[\w.]/.test(after)) ||
    // "The language of the text, `en` or `tr`": Two pieces of code explain the words before them.
    (commas === 1 && /^[`"“][^`"“”]*[`"”]\s(?:and|or)\s[`"“]/.test(found) && !/[`"”],\s+$/.test(before)) ||
    // "It reads the file, minimizing file and path operations": This says how, and lists nothing.
    (commas === 1 && /(?:ing|ed)$/.test(first) && tokensOf(found).length > 3) ||
    // With one comma in front and one behind, it's an insertion: "each bot, a and b included, signs".
    (commas === 1 && /^(?:[^.;:!?()]|\.(?=\S))*,\s/.test(after)) ||
    // What stands before the only comma is a clause that ends with its verb: "the page loads, menu
    // and header stay". Behind an object, it's a list: "it checks code, tables and pictures".
    (commas === 1 && endsWithVerb(tokensOf(before.replace(/,\s*$/, ''))))
  );
}

/**
 * Finds lists that have no comma before their last "and" or "or".
 *
 * @param {Block} block @returns {Finding[]}
 */
export function commaProblems(block) {
  return sentencesOf(block.text).flatMap((sentence) => {
    const problem = commaProblem(block.text.slice(sentence.from, sentence.to));

    if (!problem) {
      return [];
    }

    const place = placeOf(block, sentence, problem);

    // "Common option types, boolean and value": A heading may explain itself behind a comma.
    if (block.type === 'Header' && /^[^,]*\s[^,]*\s[^,]*,\s+$/.test(block.text.slice(sentence.from, place.from))) {
      return [];
    }

    if (isNoList(block.text.slice(sentence.from, place.from), block.text.slice(place.from, place.to), block.text.slice(place.to, sentence.to))) {
      return [];
    }

    const word = /before the last "(\w+)"/.exec(problem)?.[1] ?? 'and';
    const before = shown(block, place.from, place.to);
    const right = before.replace(new RegExp(String.raw`\s+(?=${word}\s(?!.*\s${word}\s))`, 'i'), ', ');

    return [{ ...place, message: `put a comma before the last "${word}" of a list: Write "${right}", not "${before}"` }];
  });
}

/**
 * Finds numbers that should be words, and words that should be figures.
 *
 * @param {Block} block @param {import('../types/index.js').NumbersInWordsOptions} [options]
 * @returns {Finding[]}
 */
export function numberProblems(block, options = {}) {
  return sentencesOf(block.text).flatMap((sentence) => {
    const text = block.text.slice(sentence.from, sentence.to);
    const problem = numberProblem(text, options);

    if (problem) {
      return [{ ...placeOf(block, sentence, problem), message: problem }];
    }

    // Radar knows a figure behind the imperatives of commit messages: "add 5 files". A document
    // also says "it returns 5 files" and "it found 5 errors".
    if (/\d{2}|\d[.,:]\d|\d[-–]\d/.test(text)) {
      return [];
    }

    return [...text.matchAll(/(?<=(?:^|\s)([a-z]+)\s)\d\s[a-z]+/g)].flatMap(({ 0: found, 1: verb = '', index }) => {
      const other = isThird(verb) || /^(?:found|got|took|made|wrote|sent|gave|read|held|\w{2,}ed)$/.test(verb) ? numberProblem(found, options) : null;
      // Here the figure doesn't open the sentence, so its word takes no capital.
      const said = other?.replace(/: "(\w)/, (start) => start.toLowerCase());

      return said ? [{ from: sentence.from + index, to: sentence.from + index + found.length, message: said }] : [];
    });
  });
}

/** Whether a word in lowercase is a name, so that it may open a sentence. @param {import('../types/index.js').LowercaseNamesOptions} options */
function namesIn(options) {
  const names = new Set(listOf(defaults.LOWERCASE_NAMES, options, options.names));

  return (/** @type {string} */ word) => names.has(word.replace(/['’]\p{L}+$/u, ''));
}

/**
 * Finds the wrong case behind a colon: a lowercase letter before a full sentence, or a capital
 * before a list or a phrase.
 *
 * @param {Block} block @param {import('../types/index.js').CapitalAfterColonOptions} [options] @param {Facts} [facts]
 * @returns {Finding[]}
 */
export function colonProblems(block, options = {}, facts) {
  const isName = namesIn(options);

  return sentencesOf(block.text).flatMap(({ from, to }) =>
    [...block.text.slice(from, to).matchAll(/:\s+/g)].flatMap(({ 0: colon, index }) => {
      const at = from + index + colon.length;
      // "(filter: all traffic)": What stands in brackets ends with them.
      const open = block.text.slice(from, at).replace(/\([^()]*\)/g, '').includes('(');
      const close = open ? block.text.slice(at, to).replace(/\([^()]*\)/g, (inner) => ' '.repeat(inner.length)).indexOf(')') : -1;
      const stop = close < 0 ? to : at + close;
      const word = /^\p{L}[\p{L}'’]*(?=[\s,;:!?)]|\.(?:\s|$)|$)/u.exec(block.text.slice(at, stop))?.[0];

      // Code, a quotation, a figure, and a name with a sign in it are right as they are.
      if (word === undefined || touches(block, at - colon.length, at + word.length)) {
        return [];
      }

      const rest = block.text.slice(at, stop);
      const tokens = tokensOf(rest, block.masked.slice(at, stop));
      const place = { from: at, to: at + word.length };

      if (word === word.toLowerCase()) {
        const verb = block.language === 'tr' ? null : mainVerb(tokens, isName);
        const isOrder = verb?.at === 0 && !verb.sure;
        const before = block.text.slice(from, at - colon.length);

        // "It has to act: change the code" and "`add`: replace the list" go on with what stands
        // before the colon, and so does "Goal: join the parts". They aren't orders.
        if (isOrder && (/\b(?:goal|aim|purpose|task|job|idea|plan)$/i.test(before) || /\bto\s+\w+/.test(before) || /^(?:`[^`]*`|[\s,]|and|or)+$/.test(before))) {
          return [];
        }

        const isSentence =
          block.language === 'tr' ? isTurkishSentence(rest) : verb !== null && !(word === 'that' && tokens[1]?.lower === 'is');

        if (!isSentence || isName(word)) {
          return [];
        }

        const right = block.language === 'tr' ? word.charAt(0).toLocaleUpperCase('tr') + word.slice(1) : capital(word);

        return [
          {
            ...place,
            kind: 'sentences',
            message: `start a full sentence after a colon with a capital letter: "${right}", not "${word}"`,
            ...(verb?.sure ? { fix: { ...place, text: right } } : {}),
          },
        ];
      }

      const lower = word.toLowerCase();
      const others = tokens.slice(1);

      if (
        block.language === 'tr' ||
        // "Part 1: The server" is a title, in a heading and in a link to it.
        block.type === 'Header' ||
        block.links.some((link) => link.from <= from + index && at < link.to) ||
        open ||
        word.slice(1) !== lower.slice(1) ||
        others.length === 0 ||
        !isOrdinary(lower, facts) ||
        facts?.names.has(word) ||
        // A capital further on shows a title, a name, or words from the screen.
        others.some(({ word: other, masked }) => !masked && /^\p{Lu}/u.test(other)) ||
        !isPhrase([{ word: lower, lower, index: 0, masked: false }, ...others]) ||
        mainVerb([{ word: lower, lower, index: 0, masked: false }, ...others]) !== null
      ) {
        return [];
      }

      return [
        {
          ...place,
          kind: 'phrases',
          message: `start a list or a phrase after a colon with a lowercase letter: "${lower}", not "${word}"`,
        },
      ];
    }),
  );
}

const SMALL = new Set(defaults.SMALL_WORDS);
const HEADINGS = new Set([...defaults.HEADING_WORDS, ...radar.COUNTED, ...radar.COUNTED.map((word) => word.replace(/s$/, '')), ...defaults.VERBS]);
const TURKISH_HEADINGS = new Set(defaults.TURKISH_HEADING_WORDS);

/** Whether a word is part of the language, not a name. @param {string} word In lowercase. @param {Facts} [facts] */
const isOrdinary = (word, facts) => SMALL.has(word) || HEADINGS.has(word) || defaults.DETERMINERS.includes(word) || facts?.lower.has(word) === true;

/**
 * Finds headings in title case, and headings that start in lowercase.
 *
 * @param {Block} block @param {import('../types/index.js').HeadingCapitalsOptions} [options] @param {Facts} [facts]
 * @returns {Finding[]}
 */
export function headingProblems(block, options = {}, facts) {
  if (block.type !== 'Header') {
    return [];
  }

  const turkish = block.language === 'tr';
  const names = new Set([...radar.NAMES, ...defaults.HEADING_NAMES, ...(options.names ?? [])].flatMap((name) => name.split(/\s+/)));
  /** @param {string} word */
  const small = (word) => (turkish ? word.toLocaleLowerCase('tr') : word.toLowerCase());
  /** @param {string} word */
  const isOwn = (word) => (turkish ? TURKISH_HEADINGS.has(small(word)) || facts?.lower.has(small(word)) === true : isOrdinary(small(word), facts));
  /** @type {Finding[]} */
  const findings = [];
  /** @type {Token[]} */
  const wrong = [];
  const tokens = tokensOf(block.text, block.masked);
  let opens = true;

  tokens.forEach((token, index) => {
    const { word, masked } = token;

    if (!/^[\p{L}\d`"“$]/u.test(word)) {
      // What follows a comma, a bracket, or an apostrophe goes on.
      opens ||= /[:.!?—–/|"“(•·-]/.test(word);
      return;
    }

    if (/^\d/.test(word) && opens) {
      return;
    }

    const first = opens;
    opens = false;

    if (masked || names.has(word) || !/^\p{L}[\p{L}'’]*$/u.test(word)) {
      return;
    }

    if (first) {
      if (index === 0 && tokens.length > 1 && !turkish && (SMALL.has(word) || defaults.HEADING_WORDS.includes(word)) && /^\p{Ll}+$/u.test(tokens[1]?.word ?? '')) {
        findings.push({
          kind: 'lowercase',
          from: token.index,
          to: token.index + word.length,
          message: `start a heading with a capital letter: "${capital(word)}", not "${word}"`,
        });
      }

      return;
    }

    if (/^\p{Lu}[\p{Ll}'’]+$/u.test(word) && isOwn(word) && !isPartOfName(tokens, index, isOwn, names) && (SMALL.has(small(word)) || !facts?.names.has(word))) {
      wrong.push(token);
    }
  });

  const [one] = wrong;
  const last = wrong.at(-1);

  if (one && last) {
    let right = block.text;

    for (const { index, word } of wrong) {
      right = right.slice(0, index) + small(word) + right.slice(index + word.length);
    }

    const to = last.index + last.word.length;
    findings.push({
      kind: 'titleCase',
      from: one.index,
      to,
      message: `write headings in sentence case: "${right.slice(one.index, to)}", not "${shown(block, one.index, to)}"`,
    });
  }

  return findings;
}

/** @param {Token | undefined} token */
const isWordAt = (token) => token !== undefined && /^[\p{L}\d`]/u.test(token.word);

/**
 * Whether a word with a capital stands beside a name and may belong to it: "Actions" in "GitHub
 * Actions".
 *
 * @param {Token[]} tokens @param {number} index @param {(word: string) => boolean} isOwn @param {Set<string>} names
 */
function isPartOfName(tokens, index, isOwn, names) {
  const isName = (/** @type {Token | undefined} */ token) =>
    token !== undefined &&
    !token.masked &&
    /^\p{L}/u.test(token.word) &&
    (names.has(token.word) || (/\p{Lu}/u.test(token.word) && !isOwn(token.word)));
  const word = tokens[index]?.lower ?? '';

  // A small word is part of a name only between two capitals of one: "Bank of America".
  return SMALL.has(word) ? isName(tokens[index - 1]) && isName(tokens[index + 1]) : isName(tokens[index - 1]) || isName(tokens[index + 1]);
}

/**
 * Finds list items that are a full sentence without a period, or something shorter with one.
 *
 * @param {Block} block @param {import('../types/index.js').LowercaseNamesOptions} [options]
 * @returns {Finding[]}
 */
export function itemProblems(block, options = {}) {
  const text = block.text.trimEnd();

  // A link or a word behind the last sentence is no part of it: "It returns a number. [Source](...)".
  if (!block.item || /,?\s(?:and|or)$/.test(text) || /[.!?]["”)]*\s+\S{1,20}$/.test(text) || /[:?!…]["”)]*$|\.\.\.$/.test(text) || text.includes('\n')) {
    return [];
  }

  // An item that is nothing but a link, as in a table of contents, repeats a heading or a title.
  if (block.links.some(({ from, to }) => text.slice(0, from).trim() === '' && to >= text.length)) {
    return [];
  }

  const sentences = sentencesOf(text);
  const last = sentences.at(-1);

  if (!last) {
    return [];
  }

  // A label, or the word that an item explains, comes before the text itself.
  const label = sentences.length === 1 ? (/^[^:.]{1,80}:\s+/.exec(text)?.[0].length ?? 0) : 0;
  const from = last.from + label;

  // "which one fits: The author knows": An item that starts in lowercase is a phrase as a whole.
  if (/^\p{Ll}/u.test(text) && !block.masked[0] && label > 0) {
    return [];
  }

  const words = tokensOf(text.slice(from), block.masked.slice(from));
  const place = { from: text.length - 1, to: text.length };
  const isName = namesIn(options);

  if (/\.["”)]*$/.test(text)) {
    const short = words.filter(({ word }) => /[\p{L}\d`]/u.test(word)).length;

    // What starts in lowercase may be the end of a sentence that runs through the whole list.
    return sentences.length === 1 && label === 0 && !/^\p{Ll}/u.test(text) && !isThird(words[0]?.lower ?? '') && short <= 8 && !/\b(?:etc|a\.m|p\.m|Inc|Ltd|Jr|Sr)\.$/.test(text) && /[\p{L}\d]\.$/u.test(text) && !words.every(({ masked, word }) => masked || !/^[\p{L}\d]/u.test(word)) && isPhrase(words) && mainVerb(words, isName) === null
      ? [{ ...place, kind: 'phrases', message: `leave out the period after a list item that is no full sentence: "${shown(block, 0, text.length)}"` }]
      : [];
  }

  if (!/[\p{L}\p{N}`)"”'’%]$/u.test(text) || /[.!?]["”]$/.test(block.plain.trimEnd()) || /^\p{Ll}/u.test(text.slice(from)) && label > 0) {
    return [];
  }

  // Of an order, only one with an object is sure: "Restart the server".
  return mainVerb(words, isName) !== null && !words.some(({ word }) => word === '→')
    ? [{ ...place, kind: 'sentences', message: `end a list item that is a full sentence with a period: "${shown(block, from, text.length).split(' ').slice(-4).join(' ')}."` }]
    : [];
}

/**
 * Finds sentences that start with a figure. A year may stand there.
 *
 * @param {Block} block @returns {Finding[]}
 */
export function figureProblems(block) {
  if (block.type !== 'Paragraph') {
    return [];
  }

  return sentencesOf(block.text).flatMap(({ from, to }) => {
    const text = block.text.slice(from, to);
    const found = /^\$?\d{1,3}(?:,?\d{3})*%?(?=\s\p{Ll})/u.exec(text)?.[0];

    if (!found || /^(?:1\d|20|21)\d\d$/.test(found) || touches(block, from, from + found.length)) {
      return [];
    }

    return /[.!?:]["”)]*$/.test(text) && mainVerb(tokensOf(text, block.masked.slice(from, to))) !== null
      ? [{ from, to: from + found.length, message: `don't start a sentence with a figure: Reword it, or write "${found}" in words` }]
      : [];
  });
}

/** Words that tie both halves of a sentence to what comes before them: "when a and b". */
const TIES = /\b(?:if|when|while|because|since|that|which|who|whose|where|whether|so|unless|until|although|though|once|before|after|than|both|either|neither|between|how|what|why|let|lets|make|makes|sure|as)\b/i;

/**
 * Finds two full sentences that are joined by "and", "but", or "or" without a comma.
 *
 * @param {Block} block @param {import('../types/index.js').JoinedSentencesOptions} [options]
 * @returns {Finding[]}
 */
export function joinProblems(block, options = {}) {
  const short = options.short ?? 4;

  return sentencesOf(block.text).flatMap(({ from, to }) => {
    const tokens = tokensOf(block.text.slice(from, to), block.masked.slice(from, to));

    return tokens.flatMap((token, at) => {
      if (token.masked || !/^(?:and|but|or)$/.test(token.word) || !isWordAt(tokens[at - 1])) {
        return [];
      }

      const opened = tokens.slice(0, at).findLastIndex(({ word }) => /^[;:(—]$/.test(word)) + 1;
      // "When it fails, the page stays and the menu closes": What counts comes behind the comma.
      const comma = radar.OPENERS.includes(tokens[opened]?.lower ?? '') ? tokens.slice(0, at).findLastIndex(({ word }) => word === ',') : -1;
      const left = tokens.slice(Math.max(opened, comma + 1), at);
      const right = tokens.slice(at + 1);
      const end = right.findIndex(({ word }) => /^[,;:()—.!?]$/.test(word));
      const second = end < 0 ? right : right.slice(0, end);

      // "When it's closed, and the page has loaded and": Both still belong to "when".
      const verb = left.some(({ word }) => word === ',') || /^(?:and|or|but)$/.test(left[0]?.lower ?? '') ? null : mainVerb(left);

      if (verb && left.some(({ word, masked }, index) => (index === 0 || index >= verb.at) && !masked && TIES.test(word))) {
        return [];
      }

      const other = mainVerb(second);

      if (
        !verb ||
        !other ||
        // An order behind "and" goes with the subject before it: "open the menu and click the name".
        other.at === 0 && !defaults.PRONOUN_VERBS.includes(second[0]?.lower ?? '') ||
        !/^(?:it|he|she|we|you|they|there|this|the|a|an|your|its|their|our|each|every|nobody|everyone|nothing|everything|it's|you're|they're|we're|there's)$/.test(second[0]?.lower ?? '') ||
        second[0]?.masked ||
        hasInnerClause(left.slice(verb.at + 1)) ||
        (left.length <= short && second.length <= short)
      ) {
        return [];
      }

      const start = from + (left.at(-1)?.index ?? 0);
      const next = from + (second[0]?.index ?? 0) + (second[0]?.word.length ?? 0);

      return [
        {
          from: start,
          to: next,
          message: `put a comma between two full sentences: Write "${shown(block, start, from + token.index).trimEnd()}, ${shown(block, from + token.index, next)}", not "${shown(block, start, next)}"`,
        },
      ];
    });
  });
}

/** What is quoted as it is typed or read, so that a period or comma inside would change it. */
const LITERAL = /[`<>{}=$\\]|^--?\w|^[\w./-]*\/[\w./-]*[.,]$|^[\w-]{2,}\.\w{2,5}[.,]$|^\S*_\S*$/;

/**
 * Finds quotation marks that are wrong whatever is quoted: what someone says with the period
 * outside, exact text with it inside, and single marks where double ones belong.
 *
 * @param {Block} block @returns {Finding[]}
 */
export function quoteProblems(block) {
  const { plain } = block;
  /** @type {Finding[]} */
  const findings = [];
  /** Whether the character at a place is code, or in italics. @param {number} at */
  const isCode = (at) => plain[at] === '`';

  // He said, "Click Send".
  for (const { 0: found, 1: before = '', 2: mark = '', index } of plain.matchAll(
    new RegExp(String.raw`(\b(?:${defaults.SPEECH.join('|')}),\s)["“][^"“”\n]*[^"“”\n.,!?]["”]([.,])`, 'gi'),
  )) {
    const quoted = found.slice(before.length, -1);

    if (LITERAL.test(quoted.slice(1, -1))) {
      continue;
    }

    const to = index + found.length;
    findings.push({
      kind: 'punctuation',
      from: to - 2,
      to,
      message: `put the ${mark === '.' ? 'period' : 'comma'} inside the quotation marks: '${quoted.slice(-12, -1)}${mark}${quoted.slice(-1)}', not '${quoted.slice(-12)}${mark}'`,
    });
  }

  // Open the file "README.md."
  for (const { 0: found, 1: quoted = '', index } of plain.matchAll(/["“]([^"“”\n]*[.,])["”]/g)) {
    if (!/\.\.\.$/.test(quoted) && LITERAL.test(quoted) && !/\s/.test(quoted)) {
      const mark = quoted.slice(-1);
      findings.push({
        kind: 'exact',
        from: index,
        to: index + found.length,
        message: `put the ${mark === '.' ? 'period' : 'comma'} outside the quotation marks, so that the quoted text stays exact: '"${quoted.slice(0, -1)}"${mark}', not '${found}'`,
      });
    }
  }

  // Click 'Send'.
  for (const { 0: found, 1: quoted = '', index } of block.text.matchAll(/(?<=^|[\s(])['‘](\p{L}[^'‘’"“”\n]*?[\p{L}\d.,!?])['’](?=[\s.,;:!?)]|$)/gu)) {
    if (quoted.length > 1 && !isCode(index) && !touches(block, index, index + found.length)) {
      findings.push({
        kind: 'double',
        from: index,
        to: index + found.length,
        message: `write double quotation marks: "${quoted}", not ${found}`,
      });
    }
  }

  return findings;
}

/**
 * Finds the possessive of a name in "s" that has only an apostrophe. A plural ("the Joneses' house",
 * "the users' files") is right that way, so only one that can't be a plural is found.
 *
 * @param {Block} block @returns {Finding[]}
 */
export function possessiveProblems(block) {
  return [...block.text.matchAll(/(\S+\s)(\p{Lu}[\p{L}]*\p{Ll}s)['’](?=\s\p{L})/gu)].flatMap(({ 0: found, 1: before = '', 2: name = '', index }) => {
    const from = index + before.length;
    const word = before.trim().toLowerCase();

    return touches(block, from, index + found.length) ||
      defaults.DETERMINERS.includes(word) ||
      /[.!?:]$/.test(word) ||
      // "The American Beatles' album": The article may stand further in front.
      /^\p{Lu}/u.test(before) ||
      /['‘]/.test(before) ||
      block.text.slice(0, from).split(/['‘’]/).length > 1 && /(?:^|\s)['‘]/.test(block.text.slice(0, from))
      ? []
      : [{ from, to: index + found.length, message: `write the possessive of a name with an apostrophe and an "s": "${name}'s", not "${found.slice(before.length)}"` }];
  });
}

/**
 * Finds a comma before "ve" or "veya" in a Turkish text.
 *
 * @param {Block} block @returns {Finding[]}
 */
export function turkishProblems(block) {
  return [...block.text.matchAll(/,(\s+)(ve|veya)(?=\s)/g)].flatMap(({ 0: found, 2: word = '', index }) => {
    const start = sentencesOf(block.text.slice(0, index)).at(-1)?.from ?? 0;
    const parts = block.text.slice(start, index).split(/,\s/);
    // In "it starts them on demand, 8 at most, and", the comma closes what the first one opened.
    const isSure = parts.length === 1 || parts.every((part) => /^\D+$/.test(part) && part.trim().split(/\s+/).length <= 2);

    return touches(block, index, index + found.length)
      ? []
      : [
          {
            from: index,
            to: index + found.length,
            message: `leave out the comma before "${word}": Turkish has none there`,
            ...(isSure ? { fix: { from: index, to: index + 1, text: '' } } : {}),
          },
        ];
  });
}
