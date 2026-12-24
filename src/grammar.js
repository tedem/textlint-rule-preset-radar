// Tells whether some words are a full sentence. There is no dictionary behind it, only lists of the
// words that show it, so it answers "yes" only where they do. In every other case it says that it
// doesn't know, and the rules stay silent.
import * as defaults from './defaults.js';

/** @typedef {{ word: string, lower: string, index: number, masked: boolean }} Token */

/** @param {string[]} words */
const set = (words) => new Set(words);

const DETERMINERS = set(defaults.DETERMINERS);
const SINGULAR = set(defaults.SINGULAR);
const PRONOUNS = set(defaults.PRONOUNS);
const PRONOUN_VERBS = set(defaults.PRONOUN_VERBS);
const AUXILIARIES = set(defaults.AUXILIARIES);
const RELATIVES = set(defaults.RELATIVES);
const PREPOSITIONS = set(defaults.PREPOSITIONS);
const ADVERBS = set(defaults.ADVERBS);
const VERBS = set(defaults.VERBS);
const AMBIGUOUS = set(defaults.AMBIGUOUS_VERBS);

/** Words that stand before a noun, or for one: "this file", "this says how". */
const POINTERS = set(['this', 'that', 'these', 'those']);

const CONJUNCTIONS = set(['and', 'or', 'but', 'nor']);

/** Determiners that an object starts with: "run the tests". */
const OBJECTS = set('the a an this these your its their our my each every all any it them'.split(' '));

/** Words that open a clause behind a verb: "it shows where", "it moves to". */
const OBJECT_CLAUSES = set('what how where when why whether that if to into'.split(' '));

/** Numbers in words, which may stand for the things they count: "all four change". */
const NUMBER_WORDS = set('two three four five six seven eight nine ten both'.split(' '));

/** Pronouns that go with a verb without an "s". */
const PLURAL_PRONOUNS = set(['we', 'you', 'they', 'i']);

/** @param {string} verb @returns {string} "tries" for "try" */
const third = (verb) =>
  /[^aeiou]y$/.test(verb) ? verb.replace(/y$/, 'ies') : /(?:s|x|z|ch|sh|o)$/.test(verb) ? `${verb}es` : `${verb}s`;

/** The verbs in the third person, and whether they may be a plural noun too. */
const THIRD = new Map(defaults.VERBS.map((verb) => [third(verb), AMBIGUOUS.has(verb)]));

/** Whether a word may be a verb in the third person. @param {string} word */
export const isThird = (word) => THIRD.has(word);

/**
 * Splits a text into words and signs. Code, a quotation, and a word in italics are masked.
 *
 * @param {string} text
 * @param {boolean[]} [masked]
 * @returns {Token[]}
 */
export const tokensOf = (text, masked = []) =>
  [...text.matchAll(/`[^`]*`|"[^"]*"|“[^”]*”|\$?\d[\d.,:]*\d%?|\$?\d%?|[\p{L}\d_][\p{L}\d_'’]*(?:[-/.@][\p{L}\d_'’]+)*|[^\s\p{L}\d]/gu)].map(
    ({ 0: word, index }) => ({
      word,
      lower: word.toLowerCase().replaceAll('’', "'"),
      index,
      masked: /^[`"“]./.test(word) || masked[index] === true,
    }),
  );

/** @param {Token | undefined} token */
const isWord = (token) => token !== undefined && (token.masked || /^[\p{L}\d$_]/u.test(token.word));

/** @param {Token | undefined} token */
const isNumber = (token) => token !== undefined && !token.masked && /^\$?\d/.test(token.word);

/** @param {Token | undefined} token @param {Set<string>} words */
const isOne = (token, words) => token !== undefined && !token.masked && words.has(token.lower);

/** Whether a sentence goes on with an object or the like behind a verb. @param {Token | undefined} token */
const isAfterVerb = (token) =>
  token !== undefined &&
  (isOne(token, OBJECT_CLAUSES) || (!token.masked && /[a-z]{3}ly$/.test(token.lower)) || isOne(token, DETERMINERS) || isOne(token, ADVERBS) || isOne(token, OBJECTS) || isOne(token, PRONOUNS) || isNumber(token) || /^[`"“]/.test(token.word));

/**
 * Finds the verb of the main clause.
 *
 * @param {Token[]} tokens The words of one sentence.
 * @param {(word: string) => boolean} [isName] Whether a word in lowercase is a name.
 * @returns {{ at: number, sure: boolean } | null} The place of the verb, or null when none is found. `sure` is for a pronoun and its verb side by side.
 */
export function mainVerb(tokens, isName = () => false) {
  let start = 0;

  while (isOne(tokens[start], ADVERBS) && !isOne(tokens[start], set(['never']))) {
    start += 1;
  }

  const first = tokens[start];
  const second = tokens[start + 1];
  const third = tokens[start + 2];

  if (!first || !isWord(first)) {
    return null;
  }

  // "When it fails, the server restarts": What counts comes behind the comma.
  if (
    (isOne(first, RELATIVES) && !['what', 'how', 'why', 'that', 'which', 'who', 'whose', 'whom', 'whether', 'so'].includes(first.lower)) ||
    (isOne(first, PREPOSITIONS) && !(first.lower === 'like'))
  ) {
    for (let comma = start + 1; comma < tokens.length; comma += 1) {
      const opener = tokens[comma + 1];
      const goesOn = tokens[comma]?.word !== ',' || isOne(opener, RELATIVES) || isOne(opener, PREPOSITIONS) || isOne(opener, CONJUNCTIONS);
      const rest = goesOn ? null : mainVerb(tokens.slice(comma + 1), isName);

      if (rest) {
        return { at: rest.at + comma + 1, sure: false };
      }
    }

    return null;
  }

  // "Would it cause trouble?"
  if (tokens.at(-1)?.word === '?' && (isOne(first, AUXILIARIES) || isOne(first, RELATIVES))) {
    return tokens.some((token) => isOne(token, AUXILIARIES)) ? { at: start, sure: false } : null;
  }

  if (isOne(first, PRONOUN_VERBS)) {
    return { at: start, sure: true };
  }

  // "Don't use it", "never push": an order that says no.
  if ((isOne(first, set(["don't", 'never', 'please', 'always'])) || (first.lower === 'do' && second?.lower === 'not')) && !first.masked) {
    const verb = first.lower === 'do' ? third : second;

    return isOne(verb, VERBS) && (first.lower === "don't" || first.lower === 'do' || isOne(tokens[tokens.indexOf(/** @type {Token} */ (verb)) + 1], OBJECTS))
      ? { at: start + 1, sure: first.lower === "don't" }
      : null;
  }

  // "No: go on."
  if (!first.masked && defaults.SHORT_ORDERS.includes(`${first.lower} ${second?.lower}`) && (!third || !isWord(third))) {
    return { at: start, sure: false };
  }

  const listed = verbBehindList(tokens, start);

  if (listed !== null) {
    return { at: listed, sure: false };
  }

  // An order: "restart the server".
  if (isOne(first, VERBS) && !isName(first.lower)) {
    const object = isOne(second, OBJECTS) || (/^`/.test(second?.word ?? '') && (!AMBIGUOUS.has(first.lower) || ['run', 'use', 'set', 'see', 'call', 'open'].includes(first.lower)));
    const known = object && !['like', 'mean'].includes(first.lower);

    if (known) {
      return { at: start, sure: false };
    }
  }

  if (isOne(first, PRONOUNS)) {
    let next = start + 1;

    while (isOne(tokens[next], ADVERBS)) {
      next += 1;
    }

    const token = tokens[next];
    const fits = PLURAL_PRONOUNS.has(first.lower) ? VERBS : new Set(THIRD.keys());

    if (isOne(token, AUXILIARIES) || (first.lower !== 'there' && isOne(token, fits))) {
      return { at: next, sure: true };
    }

    // "Everything the tool prints", "nobody who asks": The verb comes later, if at all.
    if (first.lower === 'there' || PLURAL_PRONOUNS.has(first.lower)) {
      return null;
    }
  } else if (
    first.masked
      ? !/^[`"“]/.test(first.word) || !isOne(second, AUXILIARIES)
      : !isOne(first, DETERMINERS) && !isNumber(first) && (isName(first.lower) || isOne(first, RELATIVES) || isOne(first, AUXILIARIES) || /(?:ing|[^e]ed)$/.test(first.lower))
  ) {
    return null;
  }

  return verbBehind(tokens, start);
}

/**
 * Finds the verb behind a list: "the first commit, releases, and breaking changes each have a rule".
 * The list has only short items, and none of them may hold a clause of its own.
 *
 * @param {Token[]} tokens @param {number} start @returns {number | null}
 */
function verbBehindList(tokens, start) {
  const end = tokens.findIndex(({ word }, index) => index > start && /^[;:.!?()—]$/.test(word));
  const part = tokens.slice(start, end < 0 ? undefined : end);
  const last = part.findIndex(({ word }, index) => word === 'and' && part[index - 1]?.word === ',');
  const verb = part.findIndex((token, index) => index > last + 1 && isOne(token, set(['are', 'have', 'were', 'need', 'do', "aren't", "don't", "haven't"])));

  if (last < 0 || verb < 0 || verb - last > 5 || part.slice(0, last).filter(({ word }) => word === ',').length < 2) {
    return null;
  }

  const items = part.slice(0, verb);
  const isPlain = items.every(
    (token, index) =>
      !isOne(token, RELATIVES) && !isOne(token, AUXILIARIES) && !isOne(token, PRONOUNS) && !isOne(token, PREPOSITIONS) && !(index > last + 1 && isOne(token, DETERMINERS) && !['each', 'all', 'both'].includes(token.lower)),
  );
  const isShort = items.reduce((length, { word }) => (length < 0 ? length : word === ',' ? 0 : length >= 5 ? -1 : length + 1), 0) >= 0;

  return isPlain && isShort ? start + verb : null;
}

/**
 * Finds the verb behind a subject that has several words, such as "a check that passes".
 *
 * @param {Token[]} tokens
 * @param {number} start
 * @returns {{ at: number, sure: boolean } | null}
 */
function verbBehind(tokens, start) {
  const open = tokens[start];
  const hasOpener = isOne(open, DETERMINERS) || isOne(open, PRONOUNS);
  const isSingular = isOne(open, SINGULAR) || isOne(open, PRONOUNS);
  /** How many clauses inside the subject still wait for their verb: "the file *the tool writes*". */
  let waiting = 0;
  /** Whether the word before may be the noun that a verb belongs to. */
  let noun = open?.masked === true || !hasOpener || isOne(open, PRONOUNS) || isOne(open, POINTERS);
  /** Whether the verb of a clause inside the subject stands right before. */
  let behindVerb = false;
  /** Whether the subject has only its own words so far, and no "of the types" behind them. */
  let isBare = true;
  /** Whether "and" stands in the subject, which makes it a plural. */
  let joined = false;
  /** Whether the noun before is a plural. */
  let plural = !isSingular && (/[^s'’]s$/.test(open?.lower ?? '') || ['these', 'those'].includes(open?.lower ?? ''));

  for (let at = start + 1; at < tokens.length; at += 1) {
    const token = /** @type {Token} */ (tokens[at]);
    const next = tokens[at + 1];
    const { lower } = token;
    const isObject = behindVerb;
    behindVerb = false;

    if (token.word === '(') {
      const end = tokens.findIndex(({ word }, index) => index > at && word === ')');

      if (end < 0) {
        return null;
      }

      at = end;
      continue;
    }

    if (!isWord(token) || (!token.masked && ['but', 'nor'].includes(lower))) {
      return null;
    }

    if (token.masked || isNumber(token)) {
      noun = true;
      plural = false;
      continue;
    }

    if (lower === 'and' || lower === 'or') {
      // "Added and removed", "the name and which one": This is a list, not one subject.
      // Without an article, only "products and tools are" is sure enough.
      if (isOne(next, RELATIVES) || (!hasOpener && !(at === start + 1 && (isOne(tokens[at + 2], AUXILIARIES) || (isOne(tokens[at + 2], VERBS) && /[^s'’]s$/.test(next?.lower ?? '')))))) {
        return null;
      }

      noun = false;
      joined ||= lower === 'and';
      continue;
    }

    // "The rules below use these names"
    if (isOne(token, ADVERBS) || (['below', 'above'].includes(lower) && noun && (isOne(next, VERBS) || isOne(next, AUXILIARIES)))) {
      continue;
    }

    if (AUXILIARIES.has(lower)) {
      // "to do", "a must"
      if (tokens[at - 1]?.lower === 'to' || (!noun && waiting === 0)) {
        return null;
      }

      if (waiting === 0) {
        return { at, sure: false };
      }

      waiting -= 1;
      noun = false;

      // The verb of the clause inside goes with it: "a file that may be".
      while (isOne(tokens[at + 1], ADVERBS) || isOne(tokens[at + 1], VERBS) || ['be', 'been', 'have'].includes(tokens[at + 1]?.lower ?? '')) {
        at += 1;
      }

      noun = true;
      behindVerb = true;
      continue;
    }

    if (RELATIVES.has(lower)) {
      if (lower === 'so') {
        return null;
      }

      waiting += 1;
      noun = true;
      plural = true;
      continue;
    }

    const isThird = THIRD.has(lower) && noun;
    const isBase = VERBS.has(lower) && noun && (plural || (joined && !AMBIGUOUS.has(lower)));

    if (isThird || isBase) {
      const ambiguous = isThird ? THIRD.get(lower) : AMBIGUOUS.has(lower);
      const counts = !isOne(next, AUXILIARIES) && (
        waiting > 0 ||
        !ambiguous ||
        isAfterVerb(next) ||
        // "The tag never changes", "the checks pass, and"
        isOne(tokens[at - 1], ADVERBS) ||
        // Behind "a", only one thing is meant, so what ends in "s" is its verb: "a phrase starts in".
        (isThird && isSingular && isBare && !joined && (!isWord(next) || isOne(next, PREPOSITIONS) || isOne(next, CONJUNCTIONS))) ||
        // "The server restarts."
        (isThird && at === start + 2 && next?.word === '.') ||
        (isBase && !isWord(next)) ||
        (isBase && (isOne(next, PREPOSITIONS) || isOne(next, CONJUNCTIONS)))
      );
      // A singular subject goes with "restarts", and a plural one with "restart".
      const agrees = waiting > 0 || (isThird ? !plural : true);

      if (counts && agrees) {
        if (waiting === 0) {
          // "Titles and words go in quotation marks"
          const isJoined = joined && isBase && !ambiguous && isOne(next, PREPOSITIONS);

          return hasOpener || isJoined || isAfterVerb(next) ? { at, sure: false } : null;
        }

        waiting -= 1;
        noun = true;
        plural = false;
        behindVerb = true;
        continue;
      }
    }

    // "Exactly as visitors get it", "only after a field is left": These may open a clause.
    if (['as', 'after', 'before', 'than'].includes(lower)) {
      waiting += 1;
      noun = true;
      plural = true;
      continue;
    }

    if (PREPOSITIONS.has(lower)) {
      // "to add" isn't the verb of the sentence.
      if (lower === 'to' && isOne(next, VERBS)) {
        at += 1;
      }

      isBare = false;
      noun = false;
      continue;
    }

    // "The later one wins"
    if (lower === 'one' && (!noun || isObject || !isWord(next))) {
      noun = true;
      plural = false;
      continue;
    }

    if (DETERMINERS.has(lower) || PRONOUNS.has(lower)) {
      // "The project the owner names": A second subject stands in a clause of its own.
      if (noun && !isObject && (at > start + 1 || isOne(open, PRONOUNS))) {
        waiting += 1;
      }

      isBare = false;
      noun = PRONOUNS.has(lower) || NUMBER_WORDS.has(lower);
      plural = PLURAL_PRONOUNS.has(lower) || NUMBER_WORDS.has(lower);
      continue;
    }

    noun = true;
    plural = /[^s'’]s$/.test(lower);
  }

  return null;
}

const PAST = set(defaults.PAST_VERBS);

/** Words of headings that also give an order, or that only stand before one: "first press Enter". */
const NOT_OPENERS = set('author bug demo error first index issue last license next note process question questions quick reference screenshot status theme then tool value version'.split(' '));
const KNOWN_NOUNS = set(defaults.HEADING_WORDS.filter((word) => !NOT_OPENERS.has(word) && !VERBS.has(word)));
const NAMES = new Set([...defaults.HEADING_NAMES, ...defaults.radar.NAMES]);

/**
 * Whether a word may open a phrase and can't be an order. No list has every verb ("press Enter"),
 * so a word that isn't known is no such word.
 *
 * @param {Token | undefined} token
 */
const opensPhrase = (token) =>
  token !== undefined &&
  (token.masked ||
    isNumber(token) ||
    NAMES.has(token.word) ||
    isOne(token, DETERMINERS) ||
    isOne(token, PREPOSITIONS) ||
    (isOne(token, KNOWN_NOUNS) && !isOne(token, VERBS)) ||
    // "Seconds", "returns", "consistency"
    (!token.masked && !isOne(token, VERBS) && /(?:[^su]s|ncy|ity|ness)$/.test(token.lower)));

/**
 * Tells whether nothing in some words may be a verb, so that they can't be a full sentence.
 *
 * @param {Token[]} tokens
 */
export function isPhrase(tokens) {
  const words = tokens.filter(isWord);

  return (
    words.length > 0 &&
    opensPhrase(words[0]) &&
    words.every((token, index) => {
      if (token.masked || isNumber(token)) {
        return true;
      }

      const { lower } = token;
      const before = words[index - 1];
      // Behind "a", "of", or an "and", there is no verb: "a name", "of use".
      const isNoun = before !== undefined && ((isOne(before, DETERMINERS) && before.lower !== 'that') || (isOne(before, PREPOSITIONS) && before.lower !== 'to'));

      // Any word with an "s" may be a verb that no list has: "the intent drives versions". At the
      // end, it's a plural, unless an article shows that one thing is meant.
      const next = tokens[tokens.indexOf(token) + 1];
      const isPlural =
        before === undefined || isNoun || isNumber(before) || /^(?:and|or)$/.test(before.lower) || (!isWord(next) && !isOne(words[0], DETERMINERS));

      return (
        !(/[^s'’]s$/.test(lower) && !isPlural) &&
        // "The servers crash": Behind a plural, any word may be its verb.
        !(/[^s'’]s$/.test(before?.lower ?? '') && !/s$/.test(lower) && !THIRD.has(before?.lower ?? '') && !PREPOSITIONS.has(lower) && !CONJUNCTIONS.has(lower)) &&
        !AUXILIARIES.has(lower) &&
        !PAST.has(lower) &&
        !PRONOUNS.has(lower) &&
        !PRONOUN_VERBS.has(lower) &&
        !RELATIVES.has(lower) &&
        !/(?:n't|'s|'re|'ll|'ve)$/.test(lower) &&
        (isNoun || !(VERBS.has(lower) || THIRD.get(lower) === false || /(?:ed|ing)$/.test(lower)))
      );
    })
  );
}

/** The verbs that may stand in a sentence besides its main one. @param {Token[]} tokens */
export const hasInnerClause = (tokens) =>
  tokens.some((token) => isOne(token, RELATIVES) || isOne(token, AUXILIARIES) || isOne(token, PRONOUN_VERBS) || (isOne(token, PRONOUNS) && token.lower !== 'it' && token.lower !== 'you' && token.lower !== 'everything') || (!token.masked && THIRD.get(token.lower) === false));

/** Ends of Turkish verbs that close a full sentence: "çalışır", "gerekir", "eklendi". */
const TURKISH_VERB =
  /(?:[ıiuü]yor|[aeıiuü]r|(?:m[ae])z|[dt][ıiuü]r|(?:[^t\s]d|[çfhkpsşt]t)[ıiuü]|[ae]ca[kğ]|[ae]ce[kğ]|m[ae]l[ıi]|m[ıiuü]ş)(?:l[ae]r|[ıiuü]m|s[ıiuü]n(?:[ıiuü]z)?|k|(?:y)?[ıiuü]z)?$/;

/** Turkish words that look like such a verb, or that end a phrase. */
const TURKISH_NOUN = /^(?:.*l[ae]r|kadar|bir|her|diğer|değer|karar|hazır|yazar|duyuru|kenar|sınır|satır|yer|biçim|kendi|şimdi|yedi|haber|zarar|tekrar|ayar|anahtar|ihtiyaç|vardı|kaydı|adı|tadı|yurdu|testi|üstü|tür|şehir|bilgisayar|duvar|müdür|kültür|emir|geçmiş|etiketler)$/;

/**
 * Tells whether a Turkish text is a full sentence. Its verb stands at the end.
 *
 * @param {string} whole
 */
export function isTurkishSentence(whole) {
  // What stands in brackets has verbs of its own.
  const text = whole.replace(/\s*\([^()]*\)/g, '');

  // "Kabul (...), reddet (...) ya da ...": A list starts with one or two words that have no verb.
  const first = text.split(/[,;]\s/);
  const opener = first[0]?.match(/[\p{L}'’]+/gu) ?? [];

  if (first.length > 1 && opener.length <= 2) {
    return false;
  }

  // "Stok: ürünler, depolar ve sayım; faturalar stoğu düşer." starts with a list.
  if (text.includes(';')) {
    return false;
  }

  const words = text.match(/[\p{L}'’]+/gu) ?? [];
  const last = (words.at(-1) ?? '').toLocaleLowerCase('tr');

  return words.length >= 3 && /\.\s*$/.test(text) && last.length >= 4 && TURKISH_VERB.test(last) && !TURKISH_NOUN.test(last);
}
