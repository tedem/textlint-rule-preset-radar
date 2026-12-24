// Runs the rules through textlint's own kernel, as the command and Solo do.
import { TextlintKernel } from '@textlint/kernel';
import markdown from '@textlint/textlint-plugin-markdown';
import text from '@textlint/textlint-plugin-text';
// @ts-expect-error: The package brings no types.
import comments from 'textlint-filter-rule-comments';
import { rules, rulesConfig } from '../src/index.js';

const kernel = new TextlintKernel();

/** Modules in the older format may keep their export under "default". @param {any} module */
const exportOf = (module) => module.default ?? module;

/**
 * @typedef {object} Setup
 * @property {string} [path]
 * @property {Partial<Record<import('../types/index.js').RuleName, any>>} [options] Only these rules run. Unless set, all rules run.
 */

/** @param {Setup} setup */
const settings = ({ path = 'text.md', options = rulesConfig }) => ({
  filePath: path,
  ext: /\.txt$/.test(path) ? '.txt' : '.md',
  plugins: [
    { pluginId: 'markdown', plugin: exportOf(markdown) },
    { pluginId: 'text', plugin: exportOf(text) },
  ],
  filterRules: [{ ruleId: 'comments', rule: exportOf(comments) }],
  rules: Object.entries(options).map(([name, given]) => ({
    ruleId: name,
    rule: rules[/** @type {import('../types/index.js').RuleName} */ (name)],
    options: given,
  })),
});

/** @param {string} source @param {Setup} [setup] */
export const lint = async (source, setup = {}) => (await kernel.lintText(source, settings(setup))).messages;

/** @param {string} source @param {Setup} [setup] */
export const fix = async (source, setup = {}) => (await kernel.fixText(source, settings(setup))).output;

/** The messages of one rule. @param {string} name @param {string} source @param {object} [options] @param {string} [path] */
export const found = async (name, source, options = {}, path) =>
  (await lint(source, { path, options: { [name]: options } })).map(({ message }) => message);
