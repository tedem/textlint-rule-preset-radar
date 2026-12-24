import { describe, expect, test } from 'vitest';
import { fix, found, lint } from './lint.js';

/**
 * Checks a list of texts against one rule.
 *
 * @param {string} name @param {{ wrong?: Record<string, string | RegExp>, right?: string[], options?: object, path?: string }} texts What is wrong comes with a part of its message.
 */
function check(name, { wrong = {}, right = [], options = {}, path }) {
  test.each(Object.entries(wrong))('finds: %s', async (source, message) => {
    expect((await found(name, source, options, path)).join('\n')).toMatch(message);
  });

  test.each(right)('passes: %s', async (source) => {
    expect(await found(name, source, options, path)).toEqual([]);
  });
}

describe('capital-after-colon', () => {
  check('capital-after-colon', {
    wrong: {
      '**When you update:** two checks may stop what passed before.': 'start a full sentence after a colon with a capital letter: "Two", not "two"',
      '- **Simple output:** a check that passes prints one line.': '"A", not "a"',
      'Note: the server restarts.': '"The", not "the"',
      'It reads the file: this says how it works.': '"This", not "this"',
      '**Releases stay tidy:** the first commit, releases, new versions, reverts, and breaking changes each have a rule of their own.':
        '"The", not "the"',
      'Comments show no italics: titles and words go in quotation marks.': '"Titles", not "titles"',
      '- No: go on.': '"Go", not "go"',
      'The value (note: the server restarts) stays.': '"The", not "the"',
      "**Why:** it's easier to read.": '"It\'s", not "it\'s"',
      'In `load()`: the cache is empty.': '"The", not "the"',
      '**Tests:** the tests pass and the project runs at every commit.': '"The", not "the"',
      '- **Restart:** stop the server first.': '"Stop", not "stop"',
      '| Topic | Text |\n| --- | --- |\n| Colon | Note: the server restarts. |': '"The", not "the"',
      'It needs two things: A key and a name.': 'start a list or a phrase after a colon with a lowercase letter: "a", not "A"',
    },
    right: [
      '**Fixed:** bug fixes',
      'Solo looks for plain mistakes: repeated words in English, such as "the the", and broken characters.',
      'Note: The server restarts.',
      'It needs two things: a key and a name.',
      'Run this: `npm install`',
      'The page says: "the server restarts".',
      'See: https://example.com/the-page',
      'It starts at 3:00 PM.',
      'It needs these:\n\n- a key\n- a name',
      '**Few dependencies:** npm installs only what is needed.',
      '- **Name:** one to five words that say what the work is',
      '**Files:** `a.js` holds the rules.',
      'The project the owner names: a small one.',
      '- `names`: more names that keep their capitals',
      'Goal: join the parts of a path.',
      'Behind an object: This says how, and lists nothing.',
      'It has one source: this test page of the project.',
      '[Part 1: The server](#part-1-the-server)',
      '## Part 1: The server',
      'Open the settings (filter: All types), and click it.',
      'It arrives there: the site exactly as visitors get it with the proxy off.',
      'The form: inline validation only after a field is left.',
      'The list: applied filters always visible above the results.',
      'It checks three things: the first commit, new versions, and changes that are breaking.',
      '- **Renewal:** certbot renews it in time.',
    ],
  });

  test('takes more names that may open a sentence in lowercase', async () => {
    const source = 'Note: esbuildx is fast.';

    expect(await found('capital-after-colon', source)).toHaveLength(1);
    expect(await found('capital-after-colon', source, { add: ['esbuildx'] })).toEqual([]);
  });

  test('switches off one of its kinds', async () => {
    expect(await found('capital-after-colon', 'Note: the server restarts.', { sentences: false })).toEqual([]);
    expect(await found('capital-after-colon', 'It needs two things: A key and a name.', { phrases: false })).toEqual([]);
  });
});

describe('joined-sentences', () => {
  check('joined-sentences', {
    wrong: {
      'The page loads fast and the menu works on phones.': 'put a comma between two full sentences: Write "fast, and the", not "fast and the"',
      'The server restarts but the page is still there for a while.': '"restarts, but the", not "restarts but the"',
      'You can change the name or it is taken from the file.': '"name, or it", not "name or it"',
    },
    right: [
      'The page loads fast, and the menu works on phones.',
      'It loads and it works.',
      'The page loads the menu and the footer.',
      'When the page loads and the menu is open, nothing moves.',
      'It shows what changed and the reason for it.',
      'Open the menu and click the name.',
    ],
  });

  test('takes the length of a very short sentence', async () => {
    expect(await found('joined-sentences', 'It loads and it works.', { short: 1 })).toHaveLength(1);
  });
});

describe('serial-comma', () => {
  check('serial-comma', {
    wrong: {
      'It checks code, tables and pictures.': 'put a comma before the last "and" of a list: Write "tables, and pictures", not "tables and pictures"',
      'Do it when the proxy is down, misbehaves or has to go.': 'Write "misbehaves, or has", not "misbehaves or has"',
    },
    right: [
      'It checks code, tables, and pictures.',
      'It checks tables and pictures.',
      'Use figures for large numbers, such as 10 and above.',
      'It takes the language of the texts, `en` or `tr`.',
      'It reads the file, minimizing file and path operations.',
      'The JSON goes to one place, progress and errors to another.',
      '- **Output**: the JSON goes to stdout, progress and errors to stderr.',
      'The files are read as they are, loose or in an archive.',
      'The page arrives rendered, heading and all.',
      'It runs the setup, the migrations, the client and server builds and the cache.',
      'It needs steps, pages with icons and counts, photos.',
      'The policy (`legal/`, Turkish and English) names it.',
      'Read [Reputation, feedback and trust in online platforms](https://example.com/trust).',
      '# Common option types, boolean and value',
    ],
  });
});

describe('quotation-marks', () => {
  check('quotation-marks', {
    wrong: {
      'He said, "It is done".': 'put the period inside the quotation marks',
      'Open the file "README.md."': 'put the period outside the quotation marks, so that the quoted text stays exact',
      "Click 'Send' first.": 'write double quotation marks: "Send", not \'Send\'',
    },
    right: [
      'He called it "done."',
      'He said, "Click \'Send\' first."',
      'The page says "No results".',
      'Open the file "README.md".',
      "The users' files and James's file stay.",
      "It's from the '90s, and it isn't new.",
      "Use `'single'` in code.",
    ],
  });
});

describe('possessives', () => {
  check('possessives', {
    wrong: { "This is James' file.": 'write the possessive of a name with an apostrophe and an "s": "James\'s", not "James\'"' },
    right: ["This is James's file.", "The users' files stay.", "These are the Joneses' files."],
  });
});

describe('list-item-periods', () => {
  check('list-item-periods', {
    wrong: {
      '- The server restarts by itself': 'end a list item that is a full sentence with a period',
      '- Restart the server': 'end a list item that is a full sentence with a period',
      '- Node 26 or later.': 'leave out the period after a list item that is no full sentence',
      '- A file with JSON or YAML syntax.': 'leave out the period after a list item that is no full sentence',
    },
    right: [
      '- Restart the server.',
      '- Node 26 or later',
      '- `npm test`: the tests, with Vitest',
      '- Do you know the name?',
      '- Press Enter in the window.',
      '- Crash the server.',
      '- [Register the extension](#register-the-extension)',
      '- The servers crash.',
      '- The build broke.',
      '- [The empty room problem](https://example.com/room).',
      '- a key, and\n- a name.',
      '- **Name:** a short one',
      'The server restarts by itself',
    ],
  });
});

describe('figure-at-start', () => {
  check('figure-at-start', {
    wrong: { '12 files are changed.': 'don\'t start a sentence with a figure: Reword it, or write "12" in words' },
    right: ['Twelve files are changed.', '2026 was a good year.', '1. The first step is short.', '# 12 files are changed'],
  });
});

describe('heading-capitals', () => {
  check('heading-capitals', {
    wrong: {
      '# Getting Started With the Package': 'write headings in sentence case: "started with the package", not "Started With the Package"',
      '# how to install it': 'start a heading with a capital letter: "How", not "how"',
      '# Restore iPhone From a Backup': '"from", not "From"',
    },
    right: [
      '# Restore iPhone from a backup',
      '# Getting started',
      '# Use with GitHub Actions',
      '# npm',
      '# Visual Studio Code',
      '# Colon: A capital or not',
      '# `Options` of the rules',
    ],
  });

  test('takes names that keep their capitals', async () => {
    expect(await found('heading-capitals', '# Open the Guide')).toHaveLength(1);
    expect(await found('heading-capitals', '# Open the Guide', { names: ['Guide'] })).toEqual([]);
  });
});

describe('numbers-in-words', () => {
  check('numbers-in-words', {
    wrong: {
      'It found 5 errors.': 'write zero through nine in words: "five errors", not "5 errors"',
      'It returns 5 files.': '"five files", not "5 files"',
      'It has twelve pages.': '"12 pages"',
    },
    right: [
      'It found zero errors.',
      'It has nine pages.',
      'It has 12 pages.',
      'It takes five minutes.',
      'It takes 30 days.',
      'It takes 5 ms.',
      'It changed 3 of 12 files.',
      'Twelve files changed.',
      'It takes 5 MB, costs $5, and is 5 years old.',
      'See step 3.',
    ],
  });

  test('reads only one of the two directions if asked', async () => {
    expect(await found('numbers-in-words', 'It found 5 errors.', { words: false })).toEqual([]);
    expect(await found('numbers-in-words', 'It has twelve pages.', { figures: false })).toEqual([]);
  });
});

describe('writing-style', () => {
  check('writing-style', {
    wrong: {
      'It runs from 10:00 AM - 2:00 PM.': '10:00 AM to 2:00 PM',
      'It runs at 12:00 AM.': 'midnight',
      'It starts at 3:00 p.m. today.': '3:00 PM',
      'It starts at 3 PM.': '3:00 PM',
      'It came out on 23 December 2026.': 'December 23, 2026',
      'On December 23, 2026 we released it.': 'December 23, 2026,',
      'It came out on Dec 23, 2026.': 'write "December", not "Dec"',
      "It's from the 1990's.": '1990s',
      'It is the 1st file.': 'first',
      'It is the tenth file.': '10th',
      'It has 3,000,000 users.': '3 million',
      'It has 12000 users.': 'write "12,000", not "12000"',
      'It takes 3,14 MB.': 'write "3.14", not "3,14"',
      'It grew by five percent.': '5%',
      'It works in the U.S. too.': 'US',
      "The API's are ready.": 'write "APIs", not "API\'s"',
      'Take a file, e.g. this one.': 'for example',
      'The default branch, i.e. this one.': 'that is',
      'The check is okay.': 'OK',
      'It does not work.': "doesn't",
      "It should've worked.": 'should have',
      'The site—and its admin—is live.': 'site — and',
      'See pages 10–20.': '10-20',
      'See pages 3—5.': '3-5',
      'Loading…': 'write "...", not "…"',
    },
    right: [
      'It runs from 10:00 AM to 2:00 PM.',
      'The job runs at midnight.',
      'It starts at 3:00 PM or 3:30 PM.',
      'It came out on December 23, 2026.',
      'On December 23, 2026, we released it.',
      "It's from the 21st century, the 1990s, or the '90s.",
      'It is the first, ninth, 10th, or 21st file.',
      'It has 3 million users.',
      'It takes 3.14 MB and reads 1,000 files.',
      'It grew by 25%.',
      'It works in the US with other APIs.',
      'Take a file, for example `README.md`.',
      'The default branch, that is, `main`.',
      'The check is OK.',
      'We met in the Okay Bar.',
      "It doesn't work, and it's old.",
      'You MUST NOT push it.',
      'The site — and its admin — is live.',
      'See pages 10-20.',
      'Loading...',
      'It writes `Dec 23` and `e.g.` there.',
      'Five percent of the users left.',
    ],
  });

  test('reports each kind at its own level', async () => {
    const [message] = await lint('The check is okay.', { options: { 'writing-style': { ok: 'info' } } });

    expect(message?.severity).toBe(3);
  });

  test('takes exceptions for one kind', async () => {
    expect(await found('writing-style', 'Loading… is there.', { ellipses: { ignore: ['Loading…'] } })).toEqual([]);
    expect(await found('writing-style', 'Loading… and so on…', { ellipses: { ignore: ['Loading…'] } })).toHaveLength(1);
  });
});

describe('the marks of `quotes`', () => {
  check('writing-style', {
    wrong: {
      'It doesn’t work.': "write ' (U+0027), not ’: doesn’t",
      'It doesn´t work.': "write ' (U+0027), not ´: doesn´t",
      'Click “Send” now.': 'write " (U+0022), not “: “Send”\nwrite " (U+0022), not ”: “Send”',
      'Click „Send“ now.': 'not „: „Send“\nwrite " (U+0022), not “: „Send“',
      'Click «Send» now.': 'not «: «Send»\nwrite " (U+0022), not »: «Send»',
      'Click “`send`” now.': 'not “: “`send`”',
      '- It’s here': 'It’s',
      '# It’s here': 'It’s',
      '| It’s here |\n| --- |\n| Text |': 'It’s',
      'Sunucu İstanbul’da çalışıyor ve bu yeterli.': 'İstanbul’da',
      'Das ist nicht der „Server“ und die Datei ist nicht da.': '„Server“',
    },
    right: [
      'It doesn\'t work. Click "Send" now.',
      'Replace `’`, `“`, and `«`.',
      'The page says "it’s “here”".',
      'He read *It’s here* again.',
      '> It’s here.',
      '```\nit’s “here”\n```',
      'See https://example.com/it’s for more.',
    ],
  });

  test('leave the words between them alone', async () => {
    for (const [open, close] of ['“”', '„“', '„”', '«»']) {
      expect(await found('writing-style', `The page says ${open}it’s okay…${close} there.`)).toHaveLength(2);
      expect(await found('writing-style', `The page says ${open}it’s okay…${close} there.`, { quotes: false })).toEqual([]);
    }
  });

  test('are the only part that reads other languages', async () => {
    const source = 'Bu dosya e.g. 3 p.m. için, sunucu ise İstanbul’da…';

    expect(await found('writing-style', source, { language: 'tr' })).toHaveLength(1);
    expect(await found('writing-style', source, { language: 'de' })).toHaveLength(1);
  });

  test('take a level and exceptions of their own', async () => {
    const [message] = await lint('It’s here.', { options: { 'writing-style': { quotes: 'warning' } } });

    expect(message?.severity).toBe(1);
    expect(await found('writing-style', 'L’Atelier is here.', { quotes: { ignore: ['L’Atelier'] } })).toEqual([]);
  });

  test('are read in plain text', async () => {
    expect(await found('writing-style', 'It’s `it’s` here.', {}, 'notes.txt')).toHaveLength(1);
  });

  test.each([
    ['It doesn’t work.', "It doesn't work."],
    ['Click “Send” or „Save“ or «Open».', 'Click "Send" or "Save" or "Open".'],
    ['The page says “it’s okay…” there.', 'The page says "it’s okay…" there.'],
    ['Click **“Send”** now.', 'Click **"Send"** now.'],
    ['It should’ve worked.', 'It should have worked.'],
    ['İstanbul’da “Gönder” düğmesine bas ve bekle.', "İstanbul'da \"Gönder\" düğmesine bas ve bekle."],
  ])('are corrected: %s', async (wrong, right) => {
    expect(await fix(wrong, { options: { 'writing-style': {} } })).toBe(right);
  });

  test('are left to a person where a straight one stands between them', async () => {
    const source = 'The page says “click "Send" now” there.';

    expect(await found('writing-style', source)).toHaveLength(2);
    expect(await fix(source, { options: { 'writing-style': {} } })).toBe(source);
  });
});

describe('american-english', () => {
  check('american-english', {
    wrong: {
      'It changes the colour.': 'write American English: "color", not "colour"',
      'The behaviour stays.': '"behavior", not "behaviour"',
    },
    right: ['The analyses are done.', 'It changes the color.', 'It reads `colour`.', 'The page says "colour".'],
  });

  test('takes more spellings, also as a regular expression in a string', async () => {
    expect(await found('american-english', 'It stands amongst them.', { patterns: ['amongst'] })).toHaveLength(1);
    expect(await found('american-english', 'It stands amongst them.', { patterns: ['/among(?:st)/'] })).toHaveLength(1);
  });
});

describe('names-spelled-by-makers', () => {
  check('names-spelled-by-makers', {
    wrong: { 'It runs on Github and Typescript.': 'write "GitHub", not "Github"' },
    right: ['It shows `server: nginx` (not cloudflare).', 'It runs on GitHub.', 'Open github.com or `github`.', 'Read the composer of the song.'],
  });

  test('takes more names', async () => {
    expect(await found('names-spelled-by-makers', 'It runs on Flarumx.', { add: ['FlarumX'] })).toHaveLength(1);
  });
});

describe('Turkish', () => {
  check('turkish-comma', {
    wrong: { 'Bu dosya adları, sayıları, ve tarihleri okur.': 'leave out the comma before "ve"' },
    right: ['Bu dosya adları, sayıları ve tarihleri okur.', 'It reads names, numbers, and dates.'],
  });

  test('reads the colon and the headings, and nothing that is for English only', async () => {
    const source = '# Nasıl Kurulur ve Kullanılır\n\nBu bir not: sunucu her gece yeniden başlatılıyor.\n\nŞunlar gerekir: bir ad ve bir anahtar.\n\nDosya 5 sayfa, 3 tablo ve 2 resim içeriyor.\n';

    expect((await lint(source)).map(({ ruleId, line }) => `${ruleId} ${line}`)).toEqual(['capital-after-colon 3']);
  });

  test('knows the language from the name of the file, from its front matter, and from an option', async () => {
    const source = 'Test, ve deneme.';

    expect(await found('turkish-comma', source, {}, 'README.tr.md')).toHaveLength(1);
    expect(await found('turkish-comma', `---\nlang: tr\n---\n\n${source}`)).toHaveLength(1);
    expect(await found('turkish-comma', source, { language: 'tr' })).toHaveLength(1);
  });

  test('tells a sentence behind a colon from a list', async () => {
    const lines = [
      'Satıcı üç yoldan birini seçer: kabul (teklifin fiyatı alıcının fiyatı olur), reddet (fiyat kalır) ya da kendi fiyatını verir.',
      'Anlaşmaya varan: bu taleplerin yüzdesi. %50 altında kalan kategori kırmızı görünür.',
      'Panel şunları gösterir: kullanıcılar, ekipler ve yöneticilerin işlem kaydı.',
      'Komut sorar: satıştan önceki bütün kararlar (hukuk metinleri, sızma testi).',
      'Adres değişmez: iyzico’nun bildirimi oradan geçer.',
    ];

    expect(await found('capital-after-colon', lines.join('\n\n'), { language: 'tr' })).toEqual([]);
    expect(await found('capital-after-colon', 'Site kapanmaz: kayıtlar aynı yere baktığı sürece eski site açılır.', { language: 'tr' })).toHaveLength(1);
  });

  test('leaves other languages alone', async () => {
    expect(await lint('# Die Seite\n\nDas ist nicht der Server und die Datei ist nicht da: es ist ein Fehler.\n')).toEqual([]);
  });
});

describe('what no rule reads', () => {
  test.each([
    '```\nnote: the colour is okay…\n```',
    '    note: the colour is okay…',
    '> Note: the colour is okay…',
    '<p>Note: the colour is okay…</p>',
    '---\ntitle: the colour is okay…\n---',
    '`note: the colour is okay…`',
    '[Read it](https://example.com/colour "e.g.")',
    'See https://example.com/colour/okay.',
    '| Fails | Passes |\n| --- | --- |\n| the colour is okay | the color is OK |',
  ])('%s', async (source) => {
    expect(await lint(source)).toEqual([]);
  });
});

describe('plain text', () => {
  test('puts the lines of a paragraph together', async () => {
    const [message] = await lint('Note: the server\nrestarts.\n\nIt works.\n', { path: 'notes.txt' });

    expect(message).toMatchObject({ ruleId: 'capital-after-colon', line: 1, column: 7 });
  });
});

describe('options that all rules have', () => {
  test('severity and ignore', async () => {
    const [message] = await lint('The colour stays.', { options: { 'american-english': { severity: 'warning' } } });

    expect(message?.severity).toBe(1);
    expect(await found('american-english', 'The colour stays.', { ignore: ['colour'] })).toEqual([]);
    expect(await found('american-english', 'The colour stays.', { ignore: ['/colou?r/'] })).toEqual([]);
    expect(await found('american-english', 'The colour stays.', { ignore: [/colou?r/] })).toEqual([]);
  });

  test('a mistake in the options is an error', async () => {
    await expect(lint('Text.', { options: { 'writing-style': { oks: false } } })).rejects.toThrow('has no option "oks"');
    await expect(lint('Text.', { options: { 'writing-style': { ok: 'off' } } })).rejects.toThrow('The level is');
  });

  test('comments in the text switch a rule off', async () => {
    expect(await lint('<!-- textlint-disable american-english -->\n\nThe colour stays.\n\n<!-- textlint-enable -->\n')).toEqual([]);
  });
});

describe('corrections', () => {
  test('changes what is certain', async () => {
    const source = 'It does not work on Github, e.g., on Dec 23, 2026. The colour is okay…\n\nNote: it is old.\n';

    expect(await fix(source)).toBe("It doesn't work on GitHub, for example, on December 23, 2026. The color is OK...\n\nNote: It is old.\n");
  });

  test('leaves guesses to a person', async () => {
    const source = 'It checks code, tables and pictures.\n\nNote: the server restarts.\n\n# Getting Started\n';

    expect(await fix(source)).toBe(source);
  });

  test.each([
    ['It opens at 3 p.m.', 'It opens at 3:00 PM.'],
    ['It works in the U.S.', 'It works in the US.'],
    ['The default branch, i.e. `main`, stays.', 'The default branch, that is, `main`, stays.'],
    ['Take a file (e.g. `a.md`).', 'Take a file (for example `a.md`).'],
    ['See pages 3—5.', 'See pages 3-5.'],
  ])('leaves a right sentence: %s', async (wrong, right) => {
    expect(await fix(wrong)).toBe(right);
  });

  test.each([
    'It opens, e.g. today.',
    'It works in the U.S. The rest follows.',
    'It opens at 3 p.m. The rest follows.',
    'The hook i.e. the plugins.',
    "There'd been a mistake.",
    'Please okay this.',
    'It has 1,5 MB.',
    'It took 3.000 hours.',
    'It is not only fast.',
    "The 1990's best film.",
    'The December 23, 2026 release is out.',
  ])('reports, and leaves the correction to a person: %s', async (source) => {
    expect(await lint(source)).not.toEqual([]);
    expect(await fix(source)).toBe(source);
  });

  test('keeps a comma in Turkish that may close an insertion', async () => {
    const source = 'Sunucu işçileri istek geldikçe başlatır, en fazla 8 tane, ve boşta kalınca durdurur.';

    expect(await found('turkish-comma', source, {}, 'a.tr.md')).toHaveLength(1);
    expect(await fix(source, { path: 'a.tr.md' })).toBe(source);
  });

  test('keeps the marks of Markdown', async () => {
    expect(await fix('It does **not** work.')).toBe('It does **not** work.');
    expect(await fix('A [colour](https://example.com/colour) and `colour`.')).toBe('A [color](https://example.com/colour) and `colour`.');
  });

  test('breaks no link', async () => {
    expect(await fix('# The behaviour of Github\n')).toBe('# The behaviour of GitHub\n');
    expect(await fix('On [Github] and [Github][].\n\n[Github]: https://github.com\n')).toBe('On [Github] and [Github][].\n\n[Github]: https://github.com\n');
    expect(await fix('On [Github][1].\n\n[1]: https://github.com\n')).toBe('On [GitHub][1].\n\n[1]: https://github.com\n');
  });

  test('finds nothing more in what it changed', async () => {
    const once = await fix('It came out on December 23, 2026 at 3 p.m. in the U.S. and it is okay.');

    expect(await fix(once)).toBe(once);
  });
});
