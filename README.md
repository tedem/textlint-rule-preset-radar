# @tedem/textlint-rule-preset-radar

![radar catches what is off in the writing of a document: a page with one orange word on a teal radar screen, and a label that turns "colour" into "color"](.github/assets/social-preview.png)

**radar reads your documents and tells you what is off in the writing.** It checks Markdown and plain text for one writing style: American English, the serial comma, a capital letter after a colon only where a full sentence follows, headings in sentence case, and dates and numbers written one way.

```text
README.md
  1:11  warning  write headings in sentence case: "started", not "Started"
  3:7   warning  start a full sentence after a colon with a capital letter: "The", not "the"
  5:4   ✓ error  write "doesn't", not "does not"
  5:27  ✓ error  write "GitHub", not "Github": Names keep their makers' spelling
```

- **Every rule is a switch,** and so is every part of a rule.
- **A certain mistake is an error, and a guess only warns.** When a rule can't tell, it says nothing.
- **Only what is certain gets corrected** by `textlint --fix`. The rest is yours to change.
- **It's a preset for [textlint](https://textlint.org/),** the linter for prose, so it works beside the rules you already have.

Its sibling, [`@tedem/commitlint-plugin-radar`](https://github.com/tedem/commitlint-plugin-radar), checks commit messages for the same style. Both share their lists of names, spellings, and patterns, so a word that is corrected in one place is right in both.

## Install

```bash
npm install --save-dev textlint @tedem/textlint-rule-preset-radar
```

It needs Node.js 22.12 or newer and textlint 15 or newer, and it's ESM only.

## Use

Name the preset in `.textlintrc.json`:

```json
{
  "rules": {
    "@tedem/preset-radar": true
  }
}
```

Then check your texts, and let textlint correct what is certain:

```bash
npx textlint README.md "docs/**/*.md"
npx textlint --fix README.md
```

textlint reads `.md` and `.txt` files by itself. It exits with an error only when a rule reports one. Warnings alone let a check pass.

Where a correction could leave a wrong sentence, the rule only reports the problem: "3 p.m." in front of a capital letter may end a sentence or not. A correction never breaks a link either: In a heading, whose words make its address, `--fix` changes only capitals.

### Turn rules on and off

`false` turns a rule off, and an object sets its options. This list has every rule with its default level. Copy the lines you want to change:

```json
{
  "rules": {
    "@tedem/preset-radar": {
      "writing-style": { "severity": "error" },
      "american-english": { "severity": "error" },
      "names-spelled-by-makers": { "severity": "error" },
      "turkish-comma": { "severity": "error" },
      "capital-after-colon": { "severity": "warning" },
      "joined-sentences": { "severity": "warning" },
      "serial-comma": { "severity": "warning" },
      "quotation-marks": { "severity": "warning" },
      "possessives": { "severity": "warning" },
      "list-item-periods": { "severity": "warning" },
      "heading-capitals": { "severity": "warning" },
      "numbers-in-words": { "severity": "warning" },
      "figure-at-start": { "severity": "warning" }
    }
  }
}
```

A rule you don't name keeps its defaults. These options work in every rule:

- `severity`: `"error"`, `"warning"`, or `"info"`
- `ignore`: text to leave alone. A string matches whole words, in any case, and a string between slashes is a regular expression: `["Colour Lovers", "/v\\d+/"]`
- `language`: the language of the texts, `"en"` or `"tr"`. Unless set, each file shows it ([Languages](#languages)).

Some rules have parts with names of their own, such as `contractions`. A part takes `false`, a level, or an object with `severity` and `ignore`:

```json
{
  "rules": {
    "@tedem/preset-radar": {
      "writing-style": {
        "contractions": false,
        "ranges": "warning",
        "ellipses": { "ignore": ["Loading…"] }
      }
    }
  }
}
```

A name that a rule doesn't know stops the check with an error, so a typing mistake doesn't go unnoticed.

### Skip a place

textlint's own comments work, with [`textlint-filter-rule-comments`](https://www.npmjs.com/package/textlint-filter-rule-comments):

```bash
npm install --save-dev textlint-filter-rule-comments
```

```json
{
  "filters": {
    "comments": true
  },
  "rules": {
    "@tedem/preset-radar": true
  }
}
```

The name of a rule is at the end of each problem, such as `@tedem/radar/american-english`:

```md
<!-- textlint-disable @tedem/radar/american-english -->

The colour of the old logo stays.

<!-- textlint-enable @tedem/radar/american-english -->
```

### What is left alone

- code, in backticks or in a block
- web addresses, where a link leads, and a text that is also the name of its address, such as `[Github][]`
- block quotes, which are someone else's words
- text in quotation marks, which is exact. Only `quotation-marks` and the `quotes` part of `writing-style` look at the marks themselves.
- words in italics, which are titles or words spoken of as words
- names in bold in the middle of a sentence, such as that of a button
- HTML and front matter
- the column of a table that shows what not to write. Its head says "Fails", "Wrong", "Not this", "Avoid", "Bad", "Incorrect", or "Instead of".
- the title of a page in a link to another site, and what comes after the colon in a title such as "Part 1: The server"

## Rules

![Five examples, each with its problem marked and the same text put right. Capital after a colon: "Note: it restarts." becomes "Note: It restarts." Serial comma: "Red, green and blue" becomes "Red, green, and blue". Headings like sentences: "Getting Started" becomes "Getting started". Dates in full: "Dec 23, 2026" becomes "December 23, 2026". Small numbers in words: "It found 5 errors." becomes "It found five errors."](.github/assets/rules.png)

### `capital-after-colon`

**Why:** The first letter tells the reader what comes: a sentence of its own, or a part of this one.

| Fails | Passes |
| --- | --- |
| Note: the server restarts. | Note: The server restarts. |
| **Simple output:** a check that passes prints one line. | **Simple output:** A check that passes prints one line. |
| It needs two things: A key and a name. | It needs two things: a key and a name. |

The rule looks for a verb and its subject, or for an order such as "restart the server". Labels in bold and text behind inline code are read too. Code, a quotation, a figure, or a name such as npm may follow a colon as it is.

Parts:

- `sentences`: a full sentence that starts in lowercase
- `phrases`: a list or a phrase that starts with a capital letter. It reports only what is made of words it knows, so it misses many.

Options:

- `add`: names that may open a sentence in lowercase, added to those it knows: `{ "add": ["esbuildx"] }`
- `remove`: names taken out of them
- `names`: replaces them

### `joined-sentences`

**Why:** A comma shows where one sentence ends and the next begins.

| Fails | Passes |
| --- | --- |
| The page loads fast and the menu works on phones. | The page loads fast, and the menu works on phones. |

Two very short sentences need no comma: "It loads and it works."

Options:

- `short`: the most words that a very short sentence has. Default: `4`.

### `serial-comma`

**Why:** The comma before the last _and_ shows where one item ends and the next begins.

| Fails | Passes |
| --- | --- |
| It checks code, tables and pictures. | It checks code, tables, and pictures. |

### `quotation-marks`

**Why:** What someone says and what is typed follow different rules, and the marks show which of the two it is.

| Part | Fails | Passes |
| --- | --- | --- |
| `punctuation` | He said, "It is done". | He said, "It is done." |
| `exact` | Open the file "README.md." | Open the file "README.md". |
| `double` | Click 'Send' first. | Click "Send" first. |

Whether other quoted words are speech or a text from the screen, only the writer knows. So both `He called it "done."` and `The page says "No results".` pass.

### `possessives`

**Why:** With an apostrophe alone, a name looks like a plural.

| Fails | Passes |
| --- | --- |
| This is James' file. | This is James's file. |

A plural keeps its form: "the users' files".

### `list-item-periods`

**Why:** A list reads evenly when sentences end like sentences and short items don't.

| Part | Fails | Passes |
| --- | --- | --- |
| `sentences` | - The server restarts by itself | - The server restarts by itself. |
| `phrases` | - Node 26 or later. | - Node 26 or later |

The options `add`, `remove`, and `names` are those of [`capital-after-colon`](#capital-after-colon).

### `heading-capitals`

**Why:** Headings in sentence case read like the text below them, and names stand out.

| Part | Fails | Passes |
| --- | --- | --- |
| `titleCase` | Getting Started With the Package | Getting started with the package |
| `lowercase` | how to install it | How to install it |

A capital letter may belong to a name, so the rule reports only words that it knows as ordinary ones, or that the same file writes in lowercase elsewhere. Names such as GitHub Actions keep their capitals.

Options:

- `names`: more names that keep their capitals: `{ "names": ["Guide"] }`

### `numbers-in-words`

**Why:** Small numbers read more easily as words, and large ones as figures.

| Fails | Passes |
| --- | --- |
| It found 5 errors. | It found five errors. |
| It has twelve pages. | It has 12 pages. |

The rule reads a number only before a thing it knows, such as _files_, _pages_, or _minutes_. Measurements, ages, money, versions, and steps keep their figures. So does a sentence with another figure of 10 or above: "3 of 12 files".

Options:

- `words`: `false` lets zero through nine be in figures.
- `figures`: `false` lets 10 and above be in words.
- `add`: things added to those it knows, in the plural: `{ "add": ["invoices"] }`
- `remove`: things taken out of them
- `things`: replaces them

### `figure-at-start`

**Why:** A sentence starts with a capital letter, and a figure has none.

| Fails | Passes |
| --- | --- |
| 12 files are changed. | Twelve files are changed. |

A year may stand there: "2026 was a good year."

### `writing-style`

**Why:** When times, dates, and abbreviations are written one way everywhere, a text reads as if one person wrote it.

| Part | Fails | Passes |
| --- | --- | --- |
| `times` | 3:30 p.m., 3:30pm | 3:30 PM |
| `minutes` | 3 PM | 3:00 PM |
| `timeRanges` | 10:00 AM-2:00 PM | 10:00 AM to 2:00 PM |
| `noon` | 12:00 PM, 12:00 AM | noon, midnight |
| `days` | 23 December | December 23 |
| `months` | Dec 23, 2026 | December 23, 2026 |
| `years` | On December 23, 2026 it opened | On December 23, 2026, it opened |
| `decades` | 1990's | 1990s |
| `ordinals` | 3rd, twelfth | third, 12th |
| `millions` | 3,000,000 | 3 million |
| `thousands` | 12000 files | 12,000 files |
| `decimals` | 3,14 MB | 3.14 MB |
| `percentages` | 25 percent, five percent | 25%, 5% |
| `abbreviations` | U.S. | US |
| `plurals` | The API's are ready | The APIs are ready |
| `examples` | e.g. | for example |
| `explanations` | i.e. | that is |
| `ok` | okay | OK |
| `contractions` | does not, cannot | doesn't, can't |
| `unusualContractions` | should've, there'd | should have, there would |
| `dashes` | one—two | one — two |
| `ranges` | 10–20 | 10-20 |
| `ellipses` | … | ... |
| `quotes` | don’t, “Send” | don't, "Send" |

The parts have the names that they have in `@tedem/commitlint-plugin-radar`. One of them differs: A commit message shortens a month, and a document never does. A word in capitals, as in "MUST NOT", is stressed on purpose and passes.

`quotes` wants the straight marks of the keyboard, `'` (U+0027) and `"` (U+0022). It reads texts in every language, and all other parts read English only. The words between two typographic marks are exact and stay as they are. To let such marks pass, turn it off: `{ "quotes": false }`.

### `american-english`

**Why:** With one spelling everywhere, a search finds everything.

| Fails | Passes |
| --- | --- |
| It changes the colour. | It changes the color. |

Options:

- `add`: more spellings to refuse, as words or regular expressions: `{ "add": ["amongst"] }`
- `patterns`: replaces the British spellings

A project that writes British English turns this rule off.

### `names-spelled-by-makers`

**Why:** A name that is written one way everywhere is easier to search for, and it's the way its maker chose.

| Fails | Passes |
| --- | --- |
| It runs on Github. | It runs on GitHub. |

Options:

- `add`: names added to the list, spelled the right way: `{ "add": ["VALORANT"] }`
- `remove`: names taken out of it
- `names`: replaces the list
- `aliases`: other ways people write a name, and the name they mean: `{ "aliases": { "postgres": "PostgreSQL" } }`

### `turkish-comma`

**Why:** Turkish has no comma before _ve_ or _veya_.

| Fails | Passes |
| --- | --- |
| Adları, sayıları, ve tarihleri okur. | Adları, sayıları ve tarihleri okur. |

It reads Turkish texts only.

## Languages

The rules are for American English. A Turkish text gets four checks: `turkish-comma`, `heading-capitals`, the `sentences` part of `capital-after-colon`, and the `quotes` part of `writing-style`. Texts in other languages get only `quotes`, and so do paragraphs in another language inside an English text.

The language of a file comes from the first of these that is there:

1. the option `language`
2. `lang` or `language` in its front matter
3. its name or folder, such as `README.tr.md` or `docs/tr/`
4. its words

An option counts for one rule, so a folder is better told apart by its name.

## Use in code

The preset works with [`@textlint/kernel`](https://www.npmjs.com/package/@textlint/kernel) too. There, each rule is passed with its options:

```js
import { TextlintKernel } from '@textlint/kernel';
import markdown from '@textlint/textlint-plugin-markdown';
import { rules, rulesConfig } from '@tedem/textlint-rule-preset-radar';

const kernel = new TextlintKernel();
const { messages } = await kernel.lintText('Note: the server restarts.', {
  ext: '.md',
  filePath: 'README.md',
  plugins: [{ pluginId: 'markdown', plugin: markdown.default ?? markdown }],
  rules: Object.entries(rules).map(([ruleId, rule]) => ({ ruleId, rule, options: rulesConfig[ruleId] })),
});
```

In JavaScript, `ignore` and the lists of spellings take regular expressions as they are. The default lists are exported as `defaults`, and every option has a TypeScript type.

## What stays with the writer

The rules read words. What needs an understanding of the text, they leave to you:

- whether a word in quotation marks is speech or a text from the screen, unless the words around it show it
- which words are spoken of as words and belong in italics
- whether italics and bold are used rarely, and for the right things
- whether the name of a button, a menu, or a setting is in bold
- whether the title of a book or an article is written as one
- where a text calls for title case, such as a formal article
- whether plain text shows titles and words in quotation marks, since it has no italics
- whether `API's` is a possessive or a plural, except before a verb such as _are_
- whether a word they don't know is a name, a verb, or a noun, so some sentences and headings pass that shouldn't
- in Turkish, everything but the [four checks](#languages) it gets

The [shared contributing rules](https://github.com/tedem/.github/blob/main/CONTRIBUTING.md) show the whole style.

## License

[MIT](LICENSE)
