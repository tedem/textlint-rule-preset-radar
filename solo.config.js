// Solo checks the commits of this project. CONTRIBUTING.md explains the rules.
// All settings: https://github.com/tedem/solo#configure
import { defineConfig } from '@tedem/solo';

export default defineConfig({
  commitMessage: {
    style: 'strict',
    rules: {
      // What each kind of file is here. The app is what the package brings to a project.
      'type-fits-files': [
        2,
        'always',
        {
          app: ['src/**', 'types/**'],
          tests: ['test/**'],
          docs: ['**/*.md', '.github/assets/**'],
          build: ['package.json', 'package-lock.json', 'tsconfig.json'],
          ci: ['.github/workflows/**'],
          server: false,
        },
      ],
    },
  },
  secrets: true,
  conflicts: true,
  debug: true,
  todos: true,
  whitespace: true,
  fileNames: true,
  fileSize: '5 MB',
  lockfile: true,
  author: true,
  // Only plain mistakes. The tests hold the texts to the writing style with the preset itself, which
  // knows that the wrong examples in the README are wrong on purpose.
  text: { style: 'basic' },
  branch: { words: 5 },
  // Straight to main is fine; its history stays.
  protect: { direct: true },
  history: true,
  tags: { name: true, keep: true, commit: true, verify: true },
  release: { verbs: true },
  agents: { limits: true },
  // Before each push.
  prePush: ['npm run types:check', 'npm test'],
});
