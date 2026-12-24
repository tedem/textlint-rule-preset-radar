// Runs the examples of the README, so that they stay true.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { rules, rulesConfig } from '../src/index.js';
import { fix, found, lint } from './lint.js';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const sections = readme
  .split(/^(?=##+ )/m)
  .map((section) => ({ name: /^### `([\w-]+)`/.exec(section)?.[1] ?? '', section }))
  .filter(({ name }) => name !== '');

test('explains every rule, and no other', () => {
  expect(sections.map(({ name }) => name).sort()).toEqual(Object.keys(rules).sort());
});

test('shows the default levels', () => {
  const [config = ''] = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map(([, json = '']) => json).filter((json) => json.includes('turkish-comma'));

  expect(JSON.parse(config).rules['@tedem/preset-radar']).toEqual(rulesConfig);
});

test('passes its own rules', async () => {
  for (const name of ['README.md', 'CONTRIBUTING.md']) {
    const source = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

    expect((await lint(source)).map(({ line, message }) => `${name}:${line} ${message}`)).toEqual([]);
  }
});

describe.each(sections)('$name', ({ name, section }) => {
  const rows = [...section.matchAll(/^\| (.+) \|$/gm)].map(([, row = '']) => row.split(' | ')).filter(([cell = '']) => !/^(?:Fails|Part|---)/.test(cell));

  test.each(rows.map((cells) => cells.slice(-2)))('%s → %s', async (wrong = '', right = '') => {
    const before = name === 'heading-capitals' ? '# ' : '';
    const language = name === 'turkish-comma' ? { language: 'tr' } : {};
    // A cell may show more than one example. A comma in a sentence is part of it.
    const list = name === 'writing-style' && !/ it opened$/.test(wrong);

    for (const example of list ? wrong.split(', ') : [wrong]) {
      // A date keeps its comma.
      if (/^2026$/.test(example)) {
        continue;
      }

      expect(await found(name, before + example, language), example).not.toEqual([]);
    }

    expect(await found(name, before + right, language), right).toEqual([]);

    // "3,14" may also be two figures, so there it's only reported.
    if (list && !/, |3,14/.test(wrong)) {
      expect(await fix(wrong, { options: { [name]: language } })).toBe(right);
    }
  });
});
