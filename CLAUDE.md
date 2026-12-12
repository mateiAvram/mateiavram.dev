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
- Hero scene: three.js + React Three Fiber 9, GSAP ScrollTrigger + Lenis for scroll.
- Lint: ESLint with Next's config, typescript-eslint `strictTypeChecked` and
  `stylisticTypeChecked`, and `eslint-config-prettier` last. Format: Prettier, default options.

## Version pins (deliberate)

- **TypeScript `~6.0`**: `typescript-eslint` and `eslint-config-next` support TypeScript
  below 6.1 only. Move to 7 once both support it.
- **ESLint `^9`**: `eslint-plugin-react`, `eslint-plugin-import` and `eslint-plugin-jsx-a11y`
  (inside `eslint-config-next`) declare support up to ESLint 9 only, even though
  `create-next-app` installs ESLint 10. Move to 10 once they do.

## Commands

- `npm run check`: format check, lint, type check, shader check, tests with coverage report, build.
  Run before every commit. Locally the build can fail on the Claude Code sandbox's placeholder files
  in this folder (`.claude/`, `.mcp.json`); run it on a fresh clone in `$TMPDIR` instead.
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
- **No coverage minimum (deliberate project decision, 2026-12-12; deviates from the general test
  principles):** tests cover what a visitor sees and does (controls, text, notes), not the rendered
  WebGL image. The coverage report is still printed. Revisit when the scene settles.
- No screenshot tests: the scene is checked by eye and with offline renders (`tools/render/`).
- Mutation score is reported, not enforced; handle surviving mutants one by one.

## Hero scene (`src/features/hero/`)

- Two render passes (`scene-canvas.tsx`): the scene shader (`shaders/scene-shader.ts`) renders at
  the quality level's `renderScale` into an off-screen target; the composite shader
  (`shaders/composite-shader.ts`) scales it up and draws the photon ring at full resolution, only
  where the scene's alpha (sky mask) is 1. Keep both shaders' camera maths identical.
- The black hole is art-directed: traced as seen from `SCENE.virtualDistance` and magnified by
  `SCENE.magnification` (`scene-config.ts`), so the ring hugs the shadow while it fills the sky.
  The planet and lake in the scene shader are a placeholder until the terrain step.
- Quality: the visitor picks Low/Medium/High (`quality-control.tsx`); saved in `localStorage`
  (`hero-quality`); `?q=` sets the starting level. No automatic switching (user's decision).
- No WebGL2: a short status note instead of the scene. No still-image fallback yet (decide later).
- `npm run check:shaders` (`scripts/check-shaders.mts`) compiles every shader with
  `glslangValidator` as GLSL ES 3.0 with three.js's prefix; add new shaders to its list.
  `--out <dir>` writes the sources for `tools/render/render.py`, which mirrors `scene-config.ts`
  and `quality.ts` (update it when those change).

## GitHub and CI

- Branches: work branches from `dev` → PR into `dev` (squash) → PR `dev` → `main` (merge
  commit, `dev` is kept). Never push to `dev` or `main` directly; a ruleset enforces it.
- Required checks on every PR: `check` (`.github/workflows/ci.yml`, same steps as
  `npm run check`; it installs `glslang-tools` for the shader check), `codeql (javascript-typescript)`, `codeql (actions)` and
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
