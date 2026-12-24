// Turns the syntax tree of textlint into plain blocks of text, such as a paragraph, a heading, or a
// table cell. Each character of a block knows its place in the file. What is exact is masked there,
// so that no check reads it.
import { documentLanguage, languageOf } from './language.js';
import { ORDINARY_NAMES } from './defaults.js';

/** @typedef {import('../types/index.js').Block} Block */
/** @typedef {import('../types/index.js').Facts} Facts */
/** @typedef {{ type: string, raw: string, range: readonly [number, number], value?: string, children?: Node[], ordered?: boolean, url?: string }} Node */
/** @typedef {{ text: string, plain: string, starts: number[], ends: number[], masked: boolean[], links: { from: number, to: number }[], marks: number[] }} Draft */

/** What these hold is code, an address, someone else's text, or for a program. */
const SKIPPED = new Set(['BlockQuote', 'CodeBlock', 'Html', 'HtmlBlock', 'Definition', 'yaml', 'toml', 'Yaml', 'Comment']);

/** The nodes that hold one run of text. */
const TEXTS = new Set(['Paragraph', 'Header', 'TableCell']);

/** The few entities that people write in prose. */
const ENTITIES = /** @type {Record<string, string>} */ ({
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
});

/** Finds an entity, a sign behind a backslash, a line end with the spaces around it, or one character. */
const PIECE = /&(?:amp|lt|gt|quot|apos|#39|nbsp|mdash|ndash|hellip);|\\[!-/:-@[-`{-~]|[^\S\n]*\n\s*|[\s\S]/g;

/** Finds an address on the web or of a person. */
const ADDRESS = /\b[a-z][\w+.-]*:\/\/[^\s<>`]*[^\s<>`.,;:!?)"'”]|\b(?:www\.)[^\s<>`]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;

/** Finds a call without backticks: `load(url, options)`. */
const CALL = /\b[a-z][\w.]*\([^()\n]*\)/g;

/** Finds a quotation. It ends at the end of its block at the latest. */
export const QUOTATION = /"[^"\n]*"|„[^“”\n]*[“”]|“[^”\n]*”|«[^»\n]*»/g;

/** Finds a typographic apostrophe or quotation mark. */
const TYPOGRAPHIC = /[’‘´“”„«»]/g;

/** Finds code in backticks, where the syntax tree doesn't show it, as in plain text. */
const TICKED = /`[^`\n]+`/g;

/** Finds the head of a column that shows what not to write. */
const WRONG = /^(?:fails?|wrong|not this|not|incorrect|bad|avoid|don['’]t|instead of|yanlış|böyle değil)$/i;

/** @returns {Draft} */
const draft = () => ({ text: '', plain: '', starts: [], ends: [], masked: [], links: [], marks: [] });

/**
 * Adds a character. In `text`, a masked letter or figure is an "x", or an "X" for a capital.
 *
 * @param {Draft} to @param {string} sign @param {number} start @param {number} end @param {boolean} masked
 */
function add(to, sign, start, end, masked) {
  to.plain += sign;
  to.text += masked ? sign.replace(/\p{Lu}/u, 'X').replace(/[^X\s\p{P}\p{S}]/u, 'x') : sign;
  to.starts.push(start);
  to.ends.push(end);
  to.masked.push(masked);
}

/** @param {Node} node @returns {string} */
const wordsOf = (node) => node.value ?? (node.children ?? []).map(wordsOf).join('');

/**
 * Tells whether bold text is a name on the screen, such as that of a button, or a rule word such as
 * MUST. A label opens its block or ends with a colon, and it's read like all other text.
 *
 * @param {Node} node @param {Draft} before
 */
function isName(node, before) {
  const words = wordsOf(node).trim();

  return (
    !/[.:,;!?]$/.test(words) &&
    words.split(/\s+/).length <= 6 &&
    (/^[A-Z\d]/.test(words) ? before.text.trim() !== '' : false)
  );
}

/**
 * Tells whether the text of a link is the title of a page elsewhere: "[Trust in online platforms](https://...)".
 *
 * @param {Node} node
 */
function isTitle(node) {
  const words = wordsOf(node).trim();

  return /^https?:/.test(node.url ?? '') && /^\p{Lu}/u.test(words) && !/[.!?]$/.test(words) && words.split(/\s+/).length >= 4;
}

/** @param {Node} node */
const isAddress = (node) => /^(?:[a-z][\w+.-]*:\/\/|www\.|mailto:|[\d.#§\s]+$)/i.test(wordsOf(node).trim());

/**
 * Adds what is in a node to a draft.
 *
 * @param {Node} node @param {string} source The whole file. @param {Draft} to @param {boolean} masked
 */
function read(node, source, to, masked) {
  const [start, end] = node.range;
  /** The HTML tag that is open, whose text is left alone. */
  let open = '';

  switch (node.type) {
    case 'Str':
      for (const match of source.slice(start, end).matchAll(PIECE)) {
        const [piece] = match;
        const at = start + match.index;
        const sign = ENTITIES[piece] ?? (/^\\./.test(piece) ? piece.slice(1) : /\n/.test(piece) ? ' ' : piece);
        add(to, sign, at, at + piece.length, masked);
      }
      return;
    case 'Break':
      add(to, '\n', start, end, false);
      return;
    case 'Code':
      add(to, '`', start, start + 1, true);
      add(to, 'x', start + 1, end - 1, true);
      add(to, '`', end - 1, end, true);
      return;
    case 'Image':
    case 'ImageReference':
      add(to, 'x', start, end, true);
      return;
    case 'Html':
    case 'Comment':
      if (/^<br\b/i.test(node.raw)) {
        add(to, '\n', start, end, false);
      }
      return;
    case 'footnoteReference':
    case 'FootnoteReference':
      return;
  }

  for (const child of node.children ?? []) {
    const tag = child.type === 'Html' ? /^<(\/?)([a-z][\w-]*)[^>]*?(\/?)>$/i.exec(child.raw) : null;

    if (tag && !/^(?:br|img|hr|wbr|input)$/i.test(tag[2] ?? '') && !tag[3]) {
      open = tag[1] ? (tag[2] === open ? '' : open) : open || (tag[2] ?? '');
    }

    const from = to.text.length;

    read(
      child,
      source,
      to,
      masked ||
        open !== '' ||
        child.type === 'Emphasis' ||
        child.type === 'Delete' ||
        (child.type === 'Strong' && isName(child, to)) ||
        ((child.type === 'Link' || child.type === 'LinkReference') && (isAddress(child) || isTitle(child))) ||
        // The text of "[Github][]" and "[Github]" is also the name that the address goes by.
        (child.type === 'LinkReference' && !/\]\[[^\]]+\]$/.test(child.raw)),
    );

    if (child.type === 'Link' || child.type === 'LinkReference') {
      to.links.push({ from, to: to.text.length });
    }
  }
}

/** Masks every place that a pattern finds. The marks of a quotation and of code stay. @param {Draft} to @param {RegExp} pattern @param {boolean} [marks] */
function mask(to, pattern, marks = false) {
  for (const { 0: found, index } of to.text.matchAll(pattern)) {
    const [from, end] = marks ? [index + 1, index + found.length - 1] : [index, index + found.length];

    to.text = to.text.slice(0, from) + 'x'.repeat(Math.max(end - from, 0)) + to.text.slice(Math.max(end, from));
    to.masked.fill(true, index, index + found.length);
  }
}

/** @param {Draft} to */
function finish(to) {
  mask(to, TICKED, true);
  mask(to, ADDRESS);
  mask(to, CALL);

  // The words of a quotation are exact, but the marks around it aren't, so their places are kept.
  const quotations = [...to.text.matchAll(QUOTATION)].map(({ 0: found, index }) => ({ from: index, to: index + found.length - 1 }));

  to.marks = [...to.text.matchAll(TYPOGRAPHIC)]
    .map(({ index }) => index)
    .filter((at) => !to.masked[at] && !quotations.some(({ from, to: end }) => from < at && at < end));

  mask(to, QUOTATION, true);

  return to;
}

/** Finds the marker of a list item in plain text. */
const MARKER = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+/;

/**
 * Plain text comes with one paragraph for each line. This puts the lines of a paragraph together,
 * and leaves out the ones that are indented like code.
 *
 * @param {Node[]} nodes @param {string} source
 */
function plainBlocks(nodes, source) {
  /** @type {{ node: Node, to: Draft, item: boolean }[]} */
  const blocks = [];
  let going = false;

  nodes.forEach((node, index) => {
    if (node.type !== 'Paragraph') {
      going &&= nodes[index - 1]?.type === 'Paragraph';
      return;
    }

    const marker = MARKER.exec(node.raw)?.[0] ?? '';

    if (!marker && !going && /^(?: {4}|\t)/.test(node.raw)) {
      return;
    }

    const last = blocks.at(-1);
    const inside = going && !marker && last ? last : { node, to: draft(), item: marker !== '' };

    if (inside === last) {
      add(inside.to, ' ', node.range[0] - 1, node.range[0], false);
    } else {
      blocks.push(inside);
    }

    const from = node.range[0] + (marker.length || (/^\s*/.exec(node.raw)?.[0].length ?? 0));
    read({ type: 'Str', raw: '', range: [from, node.range[1]] }, source, inside.to, false);
    going = true;
  });

  return blocks;
}

/** @param {string} word */
const isPlainWord = (word) => /^\p{L}[\p{L}'’]+$/u.test(word);

/**
 * What the whole file shows about its words: which ones it writes in lowercase, and which ones have
 * a capital in the middle of a sentence, as names do.
 *
 * @param {Block[]} blocks @returns {Facts}
 */
function factsOf(blocks) {
  /** @type {Facts} */
  const facts = { lower: new Set(), names: new Set(ORDINARY_NAMES) };

  for (const { type, text } of blocks) {
    if (type === 'Header') {
      continue;
    }

    for (const { 0: word, index } of text.matchAll(/(?<![\w./@-])[\p{L}'’]+(?![\w/@-]|\.\w)/gu)) {
      if (!isPlainWord(word)) {
        continue;
      }

      if (word === word.toLowerCase()) {
        facts.lower.add(word);
      } else if (/[\p{L}\p{N},]\s$/u.test(text.slice(Math.max(index - 2, 0), index))) {
        facts.names.add(word);
      }
    }
  }

  return facts;
}

/** @type {WeakMap<object, Map<string, { blocks: Block[], facts: Facts }>>} */
const known = new WeakMap();

/**
 * Reads the blocks of a document. All rules get the same tree, so it's read only once.
 *
 * @param {any} document The root node.
 * @param {string} path
 * @param {string} [chosen] The language, where an option names it.
 * @returns {{ blocks: Block[], facts: Facts }}
 */
export function readDocument(document, path, chosen) {
  const kept = known.get(document) ?? new Map();
  const key = chosen ?? '';
  const done = kept.get(key);

  if (done) {
    return done;
  }

  const source = /** @type {string} */ (document.raw);
  const offset = document.range[0];
  /** @type {Omit<Block, 'language'>[]} */
  const blocks = [];

  /** @param {Node} node @param {Node | null} parent */
  const visit = (node, parent) => {
    if (SKIPPED.has(node.type)) {
      return;
    }

    // The column of a table that shows what not to write is wrong on purpose.
    if (node.type === 'Table') {
      const [head, ...rows] = node.children ?? [];
      const wrong = (head?.children ?? []).map((cell) => WRONG.test(wordsOf(cell).trim()));

      head?.children?.forEach((cell) => visit(cell, head));
      rows.forEach((row) => row.children?.filter((_, index) => !wrong[index]).forEach((cell) => visit(cell, row)));
      return;
    }

    if (TEXTS.has(node.type)) {
      const to = draft();
      read(node, source, to, false);
      blocks.push({
        type: /** @type {Block['type']} */ (node.type),
        // Only the first paragraph of an item says what the item is.
        item:
          parent?.type === 'ListItem' &&
          parent.children?.[0] === node &&
          (parent.children ?? []).filter(({ type }) => type !== 'List').length === 1,
        node,
        ...finish(to),
      });
      return;
    }

    node.children?.forEach((child) => visit(child, node));
  };

  if (offset === 0) {
    const children = /** @type {Node[]} */ (document.children);

    // Only plain text has line ends between its paragraphs.
    if (children.some(({ type }) => type === 'Break')) {
      for (const { node, to, item } of plainBlocks(children, source)) {
        blocks.push({ type: 'Paragraph', item, node, ...finish(to) });
      }
    } else {
      visit(document, null);
    }
  }

  const whole = documentLanguage(path, source, blocks.map(({ text }) => text).join('\n'), chosen);
  const spoken = blocks.map((block) => ({
    ...block,
    // A text may hold a paragraph in another language.
    language: chosen || whole !== 'en' ? whole : languageOf(block.text, true),
  }));
  const result = { blocks: spoken, facts: factsOf(spoken) };

  kept.set(key, result);
  known.set(document, kept);

  return result;
}

/** Abbreviations whose period doesn't end a sentence. */
const SHORT = /(?:\b(?:e\.g|i\.e|etc|vs|cf|al|approx|Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|No|Inc|Ltd|vb|vs|örn|bkz)|(?:^|\s)\p{L}|\b[ap]\.m|\bU\.S)\.$/iu;

/**
 * Splits a text into its sentences.
 *
 * @param {string} text
 * @returns {{ from: number, to: number }[]}
 */
export function sentencesOf(text) {
  /** @type {{ from: number, to: number }[]} */
  const sentences = [];
  let from = 0;
  /** @param {number} to */
  const cut = (to) => {
    const part = text.slice(from, to);
    const start = from + (/^\s*/.exec(part)?.[0].length ?? 0);
    const end = from + part.trimEnd().length;

    if (end > start) {
      sentences.push({ from: start, to: end });
    }

    from = to;
  };

  for (const { 0: found, index } of text.matchAll(/\n|[.!?]["”')\]]*\s+(?=["“'(`%\p{Lu}\d])/gu)) {
    if (found === '\n' || found[0] !== '.' || !SHORT.test(text.slice(from, index + 1)) ) {
      cut(index + found.length);
    }
  }

  cut(text.length);

  return sentences;
}
