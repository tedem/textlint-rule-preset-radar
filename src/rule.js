// Makes rules for textlint out of the checks: options, levels, exceptions, and corrections.
import { LEVELS } from './defaults.js';
import { patternOf } from './pattern.js';
import { readDocument } from './text.js';

/** @typedef {import('../types/index.js').Block} Block */
/** @typedef {import('../types/index.js').Finding} Finding */
/** @typedef {import('../types/index.js').RuleName} RuleName */
/** @typedef {import('../types/index.js').Pattern} Pattern */

/** The levels as textlint counts them. */
const SEVERITY = { info: 3, warning: 1, error: 2 };

/**
 * Tells whether what is found touches something that an `ignore` option names.
 *
 * @param {Block} block @param {Finding} finding @param {Pattern[]} ignore
 */
const isIgnored = (block, { from, to }, ignore) =>
  ignore.some((pattern) =>
    [...block.plain.matchAll(patternOf(pattern))].some(({ 0: found, index }) => found !== '' && index < to && from < index + found.length),
  );

/** @param {string} rule @param {unknown} level @returns {number} */
function severityOf(rule, level) {
  if (typeof level !== 'string' || !Object.hasOwn(SEVERITY, level)) {
    throw new Error(`${rule}: The level is "info", "warning", or "error", not ${JSON.stringify(level)}`);
  }

  return SEVERITY[/** @type {keyof typeof SEVERITY} */ (level)];
}

/**
 * Makes a rule for textlint.
 *
 * @param {RuleName} name
 * @param {(block: Block, options: any, facts: import('../types/index.js').Facts) => Finding[]} check
 * @param {{ kinds?: readonly string[], languages?: readonly string[], options?: readonly string[] }} [about] The parts of the rule with a switch of their own, the languages it reads, and the names of its other options.
 * @returns {import('../types/index.js').TextlintRule}
 */
export function ruleOf(name, check, { kinds = [], languages = ['en'], options: more = [] } = {}) {
  const known = ['severity', 'ignore', 'language', ...kinds, ...more];

  /** @type {import('../types/index.js').TextlintReporter} */
  const reporter = (context, given = {}) => {
    const options = /** @type {Record<string, any>} */ (typeof given === 'object' ? given : {});
    const unknown = Object.keys(options).find((key) => !known.includes(key));

    if (unknown !== undefined) {
      throw new Error(`${name} has no option "${unknown}" (known: ${known.join(', ')})`);
    }

    const level = severityOf(name, options.severity ?? LEVELS[name]);

    // The level of each kind is known before any text is read, so that a mistake in it shows at once.
    const levels = Object.fromEntries(
      kinds.map((kind) => {
        const own = options[kind];
        const chosen = typeof own === 'object' && own !== null ? own.severity : own;

        return [kind, chosen === undefined || typeof chosen === 'boolean' ? level : severityOf(`${name}, ${kind}`, chosen)];
      }),
    );

    return {
      [context.Syntax.Document](document) {
        const { blocks, facts } = readDocument(document, context.getFilePath() ?? '', options.language);

        for (const block of blocks.filter(({ language }) => languages.includes(language))) {
          for (const finding of check(block, options, facts)) {
            const own = finding.kind ? options[finding.kind] : undefined;
            const ignore = [...(options.ignore ?? []), ...(own?.ignore ?? [])];

            if (own !== false && !isIgnored(block, finding, ignore)) {
              report(context, block, finding, finding.kind ? (levels[finding.kind] ?? level) : level);
            }
          }
        }
      },
    };
  };

  return { linter: reporter, fixer: reporter };
}

/**
 * @param {import('../types/index.js').TextlintContext} context @param {Block} block @param {Finding} finding @param {number} severity
 */
function report(context, block, { from, to, message, fix }, severity) {
  const { type, node, starts, ends, text } = block;
  const [start] = node.range;
  /** @param {number} at */
  const startOf = (at) => (at < starts.length ? (starts[at] ?? 0) : (ends.at(-1) ?? 0)) - start;
  /** @param {number} at */
  const endOf = (at) => (ends[at - 1] ?? starts[0] ?? 0) - start;
  let correction;

  if (fix) {
    const range = /** @type {[number, number]} */ (fix.from === fix.to ? [startOf(fix.from), startOf(fix.from)] : [startOf(fix.from), endOf(fix.to)]);
    const written = context.getSource(node).slice(...range);

    // Marks of Markdown between the words would get lost, so such a place is left to a person.
    // Links to a heading are made of its words, in lowercase, so only a capital may change there.
    const breaksLinks = type === 'Header' && written.toLowerCase() !== fix.text.toLowerCase();

    if (!breaksLinks && written.replace(/\s+/g, ' ') === text.slice(fix.from, fix.to)) {
      correction = context.fixer.replaceTextRange(range, fix.text);
    }
  }

  context.report(node, {
    message,
    severity,
    padding: context.locator.range([startOf(from), endOf(to)]),
    ...(correction ? { fix: correction } : {}),
  });
}
