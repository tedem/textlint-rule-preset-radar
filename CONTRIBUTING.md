# Contributing

The [shared contributing rules](https://github.com/tedem/.github/blob/main/CONTRIBUTING.md) hold here: signing, commit messages, writing style, types, branches, pull requests, and releases. This file adds only what this package needs.

## Setup

You need [Node.js](https://nodejs.org) 22.22.1 or newer to work on this package, since [Solo](https://github.com/tedem/solo) needs it.

```bash
npm install
```

`npm install` also sets up the Git hooks, which run Solo with the settings in `solo.config.js`:

- **pre-commit:** runs the quick checks, such as secrets, conflict markers, debug leftovers, the lock file, and plain mistakes in the texts.
- **commit-msg:** checks the message.
- **pre-push:** looks at the commits and the version tags of the push, then runs the type check and the tests.

To run the type check and the tests by hand:

- `npm test`: the tests, with Vitest. They also check `README.md` and `CONTRIBUTING.md` with the preset itself.
- `npm run types:check`: the type check of the JSDoc in `src/` and the types in `types/`

A new rule or option comes with tests in `test/`, its types in `types/`, and its section in `README.md`. A new rule also gets its default level in `src/defaults.js`.

## Where a correction belongs

Names, verbs, counted things, British spellings, and most patterns of the writing style come from [`@tedem/commitlint-plugin-radar`](https://github.com/tedem/commitlint-plugin-radar). A mistake in one of them is corrected there, so that it's right for commit messages too. Only what documents alone need is in `src/defaults.js` here.

## False alarms

A false alarm costs more than a miss. A change to a rule is tried on real texts first, such as the READMEs in `node_modules`, and each finding is read. A guess is a warning, and a correction is offered only where it's certain.

## Choosing the type

The shared rules decide. Here, "whoever uses the project" is someone whose texts the rules check:

- A new rule, option, or word in a default list is `feat`: A rule reports or passes something it didn't before.
- A rule that passed a text it should report, or reported one it should pass, is `fix`. So is a default that was wrong.
- A removed or renamed rule or option is breaking, since a config has to change for it.

## Releases

The release commit changes only the `version` in `package.json` and `package-lock.json`. The package on npm is published by the owner from the tagged commit; `prepublishOnly` runs the type check and the tests first:

```bash
npm publish
```
