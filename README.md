# mateiavram.dev

The personal portfolio website of Matei Avram, software engineer.

Built with Next.js (App Router), React, TypeScript and Tailwind CSS.

## Requirements

- Node.js 26 (the version is pinned in `.nvmrc`; with nvm, run `nvm use`)
- npm

## Getting started

```bash
nvm use
npm install
npm run dev
```

Then open http://localhost:3000.

## Commands

| Command                 | What it does                                                     |
| ----------------------- | ---------------------------------------------------------------- |
| `npm run dev`           | Starts the development server with live reload                   |
| `npm run build`         | Builds the site for production                                   |
| `npm start`             | Serves the production build                                      |
| `npm test`              | Runs the tests once                                              |
| `npm run test:watch`    | Runs the tests on every change                                   |
| `npm run test:coverage` | Runs the tests and fails below the coverage minimums             |
| `npm run mutate`        | Mutation testing: plants small bugs and reports which survive    |
| `npm run lint`          | Checks the code with ESLint                                      |
| `npm run typecheck`     | Generates Next.js route types and checks types with TypeScript   |
| `npm run format`        | Formats all files with Prettier                                  |
| `npm run format:check`  | Checks formatting without changing files                         |
| `npm run check`         | Everything before a commit: format, lint, types, coverage, build |

## Project structure

```
src/app/            pages and layouts (Next.js App Router); tests sit next to the file they test
public/             static files served as-is
vitest.config.mts   test runner and coverage minimums
stryker.config.json mutation testing
```

The mutation report is written to `reports/mutation/mutation.html`.

## Workflow

1. Branch from `dev`, e.g. `feat/projects-section`.
2. Open a pull request into `dev`. CI, CodeQL and dependency review must pass.
3. Squash-merge into `dev`; the branch is deleted automatically.
4. To release, open a pull request from `dev` into `main` and merge it with a merge commit.

`main` and `dev` only accept changes through pull requests with passing checks.
