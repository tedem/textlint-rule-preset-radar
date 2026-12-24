// Reads the patterns that options may have.

/** @typedef {import('../types/index.js').Pattern} Pattern */

/**
 * Reads a pattern. JSON has no regular expressions, so `"/like this/i"` is one, as in other rules
 * for textlint. Any other string matches whole words.
 *
 * @param {Pattern} pattern
 */
export function patternOf(pattern) {
  if (pattern instanceof RegExp) {
    return new RegExp(pattern.source, `${pattern.flags.replace(/[gy]/g, '')}g`);
  }

  const [, source, flags = ''] = /^\/(.+)\/([imsu]*)$/s.exec(pattern) ?? [];

  return source === undefined
    ? new RegExp(String.raw`(?<!\w)${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?!\w)`, 'gi')
    : new RegExp(source, `${flags}g`);
}
