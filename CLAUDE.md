# mateiavram.dev

Personal portfolio website. Adds to the global and workspace CLAUDE.md.

@AGENTS.md

## Stack

- Next.js 16 (App Router, `src/` folder), React 19, TypeScript, Tailwind CSS 4. All from
  `create-next-app` 16.5 defaults: Cache Components and Partial Prefetching are on, and
  Tailwind is loaded through the `@tailwindcss/turbopack` loader in `next.config.ts` (no
  PostCSS config), as this version's docs describe.
- Node.js 26, pinned in `.nvmrc` and `engines`; npm.
- Tests: Vitest 5 + React Testing Library in jsdom; coverage with `@vitest/coverage-v8`;
  mutation testing with Stryker (`@stryker-mutator/vitest-runner`).
- Lint: ESLint with Next's config, typescript-eslint `strictTypeChecked` and
  `stylisticTypeChecked`, and `eslint-config-prettier` last. Format: Prettier, default options.

## Version pins (deliberate)

- **TypeScript `~6.0`**: `typescript-eslint` and `eslint-config-next` support TypeScript
  below 6.1 only. Move to 7 once both support it.
- **ESLint `^9`**: `eslint-plugin-react`, `eslint-plugin-import` and `eslint-plugin-jsx-a11y`
  (inside `eslint-config-next`) declare support up to ESLint 9 only, even though
  `create-next-app` installs ESLint 10. Move to 10 once they do.

## Commands

- `npm run check`: format check, lint, type check, tests with coverage, build. Run before every commit.
- `npm test`, `npm run test:coverage`, `npm run mutate`, `npm run lint`, `npm run typecheck`,
  `npm run format`: see README.

## Conventions

- Next.js docs for this exact version are in `node_modules/next/dist/docs/`; read them
  before using a Next.js API (see AGENTS.md).
- Types: strict, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `noPropertyAccessFromIndexSignature`. Unused code is caught by ESLint
  (`@typescript-eslint/no-unused-vars`), not by `tsc`, because Next's generated files in
  `.next/` have unused imports.
- `npm run typecheck` runs `next typegen` first: global types such as `LayoutProps` and
  `PageProps` come from generated route types.
- Tests: `*.test.tsx` next to the file they test, named after their case id
  (`HP1: ...`), arrange/act/assert comments. Render by role and name.
- Root layout tests render with `{ container: document }` and fake `next/font/google`
  (Google Fonts is an outside service).
- Async Server Components can't be unit-tested with Vitest; test them end-to-end
  (Playwright, not set up yet).
- Coverage minimums (in `vitest.config.mts`): 90 % lines and branches overall, 75 % lines per file.
- Mutation score is reported, not enforced; handle surviving mutants one by one.

## GitHub and CI

- Branches: work branches from `dev` → PR into `dev` (squash) → PR `dev` → `main` (merge
  commit, `dev` is kept). Never push to `dev` or `main` directly; a ruleset enforces it.
- Required checks on every PR: `check` (`.github/workflows/ci.yml`, same steps as
  `npm run check`), `codeql (javascript-typescript)`, `codeql (actions)` and
  `dependency-review`. Status-check names are referenced by the ruleset: renaming a job
  means updating the ruleset too.
- Actions are pinned to a commit SHA with the version in a comment; Dependabot updates them.
  Workflows get `contents: read` only, plus what a job needs.
- Dependabot: weekly grouped update PRs into `dev`; alerts on, automatic security-fix PRs
  off (they could only target `main`). Fix alerts through `dev`, e.g. with `/deps`.
- Secret scanning and push protection are on (GitHub, no workflow).
- Pushing from Claude Code: run a plain `git push` from the repo folder; `git -C … push`
  doesn't match the sandbox exclusion and fails without SSH keys.

## Security findings

- Sources: Dependabot alerts, CodeQL code scanning, secret scanning (all on GitHub).
  Fetch with `gh api repos/mateiAvram/mateiavram.dev/{dependabot,code-scanning,secret-scanning}/alerts?state=open`.
- Dismiss with `gh api -X PATCH …/alerts/<n>` plus the scanner's reason and a comment: why
  it doesn't affect us and when to look again. Fixes go through `/deps` or `/fix` on a branch into `dev`.
- Dismissed: Dependabot #1 and #2 (`minimatch` inside `@stryker-mutator/core`, dev-only;
  revisit when Stryker allows `minimatch` ≥ 11.0.8).
