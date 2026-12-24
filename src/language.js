// Tells which language a text is in. Other languages than English and Turkish
// are only told apart from them.

/** @typedef {import('../types/index.js').Language} Language */

/** The languages that a file may be named after, where the name doesn't mean something else. */
const LANGUAGES =
  'ar|bg|bn|cs|da|de|el|es|et|fa|fi|fr|he|hi|hr|hu|ja|ko|lt|lv|ms|nb|nl|nn|pl|pt|ro|ru|sk|sl|sr|sv|ta|th|tr|uk|ur|vi|zh';

/** Finds the language in a path: `README.tr.md`, `README_tr-TR.md`, or `docs/tr/page.md`. */
const NAMED = new RegExp(
  String.raw`(?:^|[./_-])(?:(${LANGUAGES})(?:[-_][a-z]{2,4})?|(en[-_]gb))(?=\.\w+$|\/)|\.(id|it|no)\.\w+$`,
  'i',
);

/** Short words of other languages that English doesn't have. */
const FOREIGN =
  /^(?:und|der|das|nicht|ist|ein|eine|les|des|est|une|dans|pour|que|para|los|una|del|het|een|och|att|som|di|che|não|uma|nie|jest)$/;

/** Common Turkish words that English doesn't have. */
const TURKISH = /^(?:ve|veya|bir|bu|için|ile|olarak|gibi|daha|çok|değil|var|yok|olan|ama|ancak|sonra|önce|göre|kadar|nasıl|şu|ne|hem|ya|ise|bunu|buna|her|tüm|yeni)$/;

/** Letters that Turkish has, and its neighbors don't. */
const LETTERS = /[ğıİşŞĞ]/;

/**
 * Tells the language of a text from its words.
 *
 * @param {string} text
 * @param {boolean} [part] Whether it's only a part of an English text, which has to be clearer.
 * @returns {Language}
 */
export function languageOf(text, part = false) {
  const words = text.replace(/`[^`\n]*`|"[^"\n]*"/g, ' ').match(/[\p{L}'’]+/gu) ?? [];

  if (words.length === 0) {
    return 'en';
  }

  const turkish = words.filter((word) => LETTERS.test(word) || TURKISH.test(word.toLowerCase())).length;

  if (turkish >= (part ? 2 : 1) && turkish >= words.length * (part ? 0.25 : 0.15)) {
    return 'tr';
  }

  const letters = words.join('').replace(/['’]/g, '');
  const accented = letters.replace(/[a-z]/gi, '').length;
  const foreign = words.filter((word) => FOREIGN.test(word.toLowerCase())).length;
  const english = part
    ? accented <= letters.length * 0.1 && (foreign < 3 || foreign <= words.length * 0.1)
    : accented <= letters.length * 0.02 && (foreign < 2 || foreign <= words.length * 0.03);

  return english || (accented < 3 && foreign < 2) ? 'en' : 'other';
}

/** @param {string} name "tr-TR" @returns {Language} */
const known = (name) => (/^en(?![-_]gb)/i.test(name) ? 'en' : /^tr\b|^tr_/i.test(name) ? 'tr' : 'other');

/**
 * Tells the language of a whole file: from an option, from what the file says of itself, from its
 * name, or from its words.
 *
 * @param {string} path
 * @param {string} source
 * @param {string} text The text without code and the like.
 * @param {string} [chosen]
 * @returns {Language}
 */
export function documentLanguage(path, source, text, chosen) {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? '';
  const said = chosen ?? /^lang(?:uage)?: *["']?([\w-]+)/m.exec(front)?.[1];
  const named = NAMED.exec(path);

  return said ? known(said) : named ? known(named.slice(1).find(Boolean) ?? '') : languageOf(text);
}
