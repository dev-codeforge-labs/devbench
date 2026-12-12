# DevBench — Plan

## Model matrix

Single source of truth: every subtask's `models` block is derived from this table by its `tier`. If the table changes, regenerate all `models` blocks.

| Tier | Use for | Claude Code | Codex | Gemini CLI |
|---|---|---|---|---|
| T1 | Architecture, security, parsers of complex real-world formats, concurrency (workers), cross-cutting core | `claude-opus-5-5` | `gpt-6.2-astra` | `gemini-3.1-pro-preview` |
| T2 | Standard tools: engine + UI following the established patterns | `claude-sonnet-5-5` | `gpt-6.2-sol` | `gemini-3.8-flash` |
| T3 | Boilerplate, config, fixtures from an existing generator pattern, docs | `claude-haiku-5-5` | `gpt-6-luna` | `gemini-3.5-flash` |

| Effort | Claude Code (`--effort`) | Codex (`model_reasoning_effort`) | Gemini CLI |
|---|---|---|---|
| low | low | low | set in Gemini settings (no per-run flag) |
| medium | medium | medium | ″ |
| high | high | high | ″ |
| max | max | high (xhigh if supported) | ″ |

## Conventions for every subtask

- Engines (`tools/<id>/engine/`) are pure TypeScript: no Angular imports, no DOM, so they can run in workers. UI components only orchestrate.
- Every tool ships: `tool.ts` (`ToolDefinition` plus detector), engine, component, `i18n/{en,es,fr,de,it,pt}.json`, unit tests, and one Playwright smoke spec `e2e/tools/<id>.spec.ts` (load route, run on a fixture, check the main result, axe scan, privacy badge green).
- Test names below are `file › test name`. Spec files sit next to the code (`*.spec.ts`).
- "Full suite" means `npm run test:ci`. Lint is `npm run lint`.
- Fixtures follow SPEC §6 (real, complete, with `.meta.json`).

## Phases overview

| Phase | Goal |
|---|---|
| P0 | Scaffolding: workspace, strict CSP verified in a real browser, test harness, CI, fixture toolkit |
| P1 | Core platform: registry, i18n, theme, UI kit, workers, shareable state, paste detection, palette, PWA, privacy badge |
| P2 | Everyday tools: decoder, JWT, JSON/YAML, hashes, UUID, time, cron, diff, Java escaping |
| P3 | Runtime diagnostics: thread dumps, stack traces, secret detector |
| P4 | Build and configuration: dependency trees, Spring config, javax→jakarta |
| P5 | JVM internals: GC logs, JVM flags, class and JAR inspector |
| P6 | Security and operations: certificates, keys and CSR, CIDR, HTTP headers and CSP |
| P7 | Data and workflow: SQL plans, Hibernate logs, curl converter, chaining, history |
| P8 | Release: accessibility and i18n audit, performance, documentation and publishing |


---

## P0 — Scaffolding

**Goal:** a buildable Angular 22 workspace in which unit tests, lint, E2E, licence check and CI all run, and the strict CSP is proven to work in real browsers.

**Exit criteria:** `npm run test:ci`, `npm run lint`, `npm run build` and `npm run e2e` are green on a clean clone; the built app renders styled, with zero CSP violations, in Chromium and Firefox.

**Phase-level tests:** `e2e/smoke/csp.spec.ts` (styles applied, zero `securitypolicyviolation` events, zero cross-origin requests) on Chromium and Firefox.

```mermaid
graph TD
  P0.S1 --> P0.S2
  P0.S1 --> P0.S3
  P0.S1 --> P0.S4
```

P0.S3 and P0.S4 can run in parallel after P0.S1; P0.S2 too.

#### P0.S1 — Angular workspace and unit-test harness

```yaml
id: P0.S1
requirements: [NFR-7, NFR-9]
depends_on: []
parallelizable_with: []
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** create the Angular 22.3 application `devbench` at the repository root, with the unit-test harness, lint and formatting.

**Scope:** in: `ng new` (standalone, zoneless, SCSS, strict, no SSR), Angular Material 22 + CDK installed (no theming yet), Vitest via `@angular/build:unit-test` with coverage, angular-eslint flat config, Prettier, `.editorconfig`, `.gitignore` (including `.orchestrator/`), npm scripts from SPEC §5 (`check:i18n` and `check:licenses` start as stubs that print "not implemented yet" and exit 0; P1.S2 and P0.S3 replace them), `engines` field, `README.md` stub. Out: CSP, theming, routes.

**Implementation notes:** run `npx -y @angular/cli@22.3 new devbench --directory . --standalone --zoneless --style=scss --ssr=false --skip-git --strict`, without overwriting the existing `docs/`, `tools/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `orchestrator.json`. Add ESLint rules: `no-restricted-properties` for `innerHTML`/`outerHTML`, `no-restricted-syntax` for `bypassSecurityTrust*`, `@angular-eslint/template/no-inline-styles` off. Add `src/app/core/version.ts` exporting the version from `package.json`. Coverage thresholds: `src/app/**/engine/**` lines ≥ 85 % (it starts empty, so configure it to apply once files exist).

**Tests:**
- `app.component.spec.ts › should create the app` — the root component renders.
- `version.spec.ts › should expose the package version` — version matches `package.json`.

**Acceptance criteria:**
- [ ] `npm ci && npm run test:ci && npm run lint && npm run build` succeed.
- [ ] A test component that uses `innerHTML` makes lint fail (checked, then removed).
- [ ] No git command that changes the repository was run by the agent.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P0.S2 — Strict CSP, Trusted Types and E2E harness

```yaml
id: P0.S2
requirements: [NFR-1, NFR-2, NFR-4, NFR-6]
depends_on: [P0.S1]
parallelizable_with: [P0.S3, P0.S4]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** prove that the production build runs under the NFR-1 CSP in real browsers, and set up Playwright.

**Scope:** in: CSP `<meta>` in `src/index.html`; `optimization.styles.inlineCritical: false` in production; self-hosted fonts (Roboto Flex or the system stack, and a Material Symbols subset in `src/assets/fonts`); Trusted Types policy `devbench-worker`; Playwright (Chromium and Firefox) serving `dist/devbench/browser` with a static server (`npx http-server` or a tiny Node script, port 4300); `@axe-core/playwright`; `e2e/fixtures/privacy.ts` helper that records `securitypolicyviolation` events and every request whose origin differs from the server. Out: the badge UI (P1.S10).

**Implementation notes:** build with `--base-href ./`. The helper attaches via `page.addInitScript` and must count violations raised **before** Angular boots. If a Trusted Types violation comes from Angular itself, fix it with the documented policy names; never drop `require-trusted-types-for` (a stop condition, DECISIONS #8). Record any CSP adjustment in DECISIONS.md.

**Tests:**
- `e2e/smoke/csp.spec.ts › renders with styles applied` — the computed `font-family` and background of `body` come from the app stylesheet, not browser defaults.
- `e2e/smoke/csp.spec.ts › has zero CSP violations` — Chromium and Firefox.
- `e2e/smoke/csp.spec.ts › makes no cross-origin requests`.
- `e2e/smoke/a11y.spec.ts › home has no serious axe violations`.
- `src/csp-meta.spec.ts › CSP meta contains connect-src none and trusted types` — reads the file and checks each NFR-1 directive.

**Acceptance criteria:**
- [ ] `npm run build && npm run e2e` is green in both browsers.
- [ ] Temporarily adding an inline `<script>` to `index.html` makes the violation test fail (checked, then reverted).
- [ ] No request to any font or CDN host.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P0.S3 — CI, Pages deployment and licence check

```yaml
id: P0.S3
requirements: [NFR-2]
depends_on: [P0.S1]
parallelizable_with: [P0.S2, P0.S4]
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** GitHub Actions workflows and the licence gate.

**Scope:** in: `.github/workflows/ci.yml` (on push and PR: `npm ci`, lint, `test:ci`, `check:licenses`, build, Playwright with browser install, upload of the report); `.github/workflows/pages.yml` (on push to `main` and manual dispatch: build with `--base-href ./`, copy `index.html` to `404.html`, add `.nojekyll`, `actions/upload-pages-artifact`, `actions/deploy-pages`); `scripts/check-licenses.mjs` that walks the production dependency tree (`npm ls --omit=dev --all --json` plus each `package.json` licence) and fails on any licence outside the DECISIONS #11 allow-list. Out: pushing anything, or enabling Pages in the repository settings (the user does both).

**Tests:**
- `scripts/check-licenses.spec.ts › accepts MIT Apache-2.0 BSD ISC 0BSD` — the pure function `isAllowed(license)`.
- `scripts/check-licenses.spec.ts › rejects GPL and unknown` — including SPDX expressions `(MIT OR GPL-3.0)` → allowed, `GPL-3.0` → rejected.
- smoke: `npm run check:licenses` exits 0 on the current tree.

**Acceptance criteria:**
- [ ] Both workflow YAMLs pass `npx --yes action-validator` (or are checked with `js-yaml` load plus a schema-shape test).
- [ ] Workflows pin actions to major versions and set `permissions` minimally (`pages: write`, `id-token: write` only in `pages.yml`).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P0.S4 — Fixture toolkit

```yaml
id: P0.S4
requirements: [NFR-7]
depends_on: [P0.S1]
parallelizable_with: [P0.S2, P0.S3]
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** conventions and helpers for real fixtures (SPEC §6).

**Scope:** in: `fixtures/README.md` (layout, `.meta.json` schema: `command`, `tool`, `toolVersion`, `producedAt`, `synthetic`), `fixtures/generators/README.md`, a test helper `src/testing/fixtures.ts` with `loadFixture(path): string` and `loadFixtureBytes(path): Uint8Array` (reads from disk in Vitest/Node), and a validation test that every fixture has a valid meta file. One sample fixture: the output of `java -version` produced by `fixtures/generators/java-version.ps1`, to exercise the pipeline.

**Tests:**
- `src/testing/fixtures.spec.ts › loads text and bytes fixtures`.
- `src/testing/fixtures-meta.spec.ts › every fixture has a valid meta file` — fails if a file under `fixtures/` (except `generators/` and READMEs) lacks a `.meta.json`.

**Acceptance criteria:**
- [ ] The sample fixture is real output (no editing) and its meta file records the JDK version.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

---

## P1 — Core platform

**Goal:** everything a tool needs, built and tested once: registry and routing, i18n, theme, UI kit, workers, shareable state, paste detection, command palette, PWA and privacy badge. A demo tool (`echo`, removed in P2.S1) exercises the contract.

**Exit criteria:** a new tool can be added with one folder plus one registry line; all core services have unit tests; the E2E suite covers navigation, language switching, palette, paste detection, offline mode and the badge.

**Phase-level tests:** `npm run e2e` with `e2e/core/*.spec.ts`.

```mermaid
graph TD
  P1.S1 --> P1.S2
  P1.S1 --> P1.S3
  P1.S2 --> P1.S4
  P1.S3 --> P1.S4
  P1.S1 --> P1.S5
  P1.S4 --> P1.S6
  P1.S4 --> P1.S7
  P1.S4 --> P1.S8
  P1.S4 --> P1.S9
  P1.S4 --> P1.S10
```

Parallel groups: {P1.S2, P1.S3, P1.S5}; then {P1.S6, P1.S7, P1.S8, P1.S9, P1.S10}.

#### P1.S1 — Tool registry, routing and catalogue

```yaml
id: P1.S1
requirements: [FR-1, NFR-9]
depends_on: [P0.S1, P0.S2]
parallelizable_with: []
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** implement the `ToolDefinition` contract (SPEC §4.2), the registry, hash routing and the home catalogue.

**Scope:** in: `core/registry/{tool-definition.ts,tools.ts,tool-registry.service.ts}`; `provideRouter(routes, withHashLocation(), withComponentInputBinding())`; route `tools/:id` with a resolver that lazy-loads `loadComponent`; `pages/home` (category sections, card grid, search box filtering by keywords and by translated title); `pages/not-found`; the demo tool `tools/echo` (echoes its input, with a detector for the literal prefix `echo:`). Search uses plain strings for now (i18n arrives in P1.S2). Out: styling beyond basic layout.

**Implementation notes:** the registry validates at startup (dev mode): unique IDs, kebab-case, non-empty keywords, and `accepts`/`produces` from `PayloadKind`. Registry tests use a test registry token so they do not depend on the real tools.

**Tests:**
- `tool-registry.service.spec.ts › rejects duplicate ids`.
- `tool-registry.service.spec.ts › rejects non kebab-case ids`.
- `tool-registry.service.spec.ts › groups tools by category in declared order`.
- `tool-registry.service.spec.ts › search matches keywords case and accent insensitively`.
- `app.routes.spec.ts › unknown tool id routes to not-found`.
- `e2e/core/navigation.spec.ts › deep link #/tools/echo loads the tool after a full reload`.
- `e2e/core/navigation.spec.ts › each tool is a separate lazy chunk` — the echo component's chunk is not requested on the home page.

**Acceptance criteria:**
- [ ] Adding a tool requires only `tools/<id>/` and one line in `tools.ts` (documented in `docs/adding-a-tool.md`).
- [ ] Browser back/forward works between the home page and tools.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S2 — Internationalisation (six languages)

```yaml
id: P1.S2
requirements: [FR-2, NFR-5]
depends_on: [P1.S1]
parallelizable_with: [P1.S3, P1.S5]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** Transloco with bundled translations, browser detection, selector and completeness checks (DECISIONS #4, #5).

**Scope:** in: `core/i18n/` (languages `en es fr de it pt`, `detectLanguage(navigatorLanguages, stored)`, Transloco loader built on `import()`, tool scopes from `ToolDefinition.loadTranslations`, a `LocaleService` that exposes the active `Intl` locale), a language selector in the toolbar, `src/i18n/*.json` for the global keys, `scripts/check-i18n.mjs` plus `npm run check:i18n`, and an `<html lang>` update on change. Out: translating tools that do not exist yet.

**Tests:**
- `detect-language.spec.ts › picks first supported primary subtag` — `['pt-BR','en']` → `pt`; `['zh-CN','de-AT']` → `de`.
- `detect-language.spec.ts › falls back to en` — `['zh','ja']` → `en`; empty → `en`.
- `detect-language.spec.ts › stored choice wins over the browser`.
- `i18n-completeness.spec.ts › every language has exactly the keys of en` — for global and every tool scope, found by glob.
- `i18n-completeness.spec.ts › no empty translation values`.
- `e2e/core/i18n.spec.ts › Spanish browser locale loads Spanish UI` (Playwright `locale: 'es-ES'`).
- `e2e/core/i18n.spec.ts › switching language keeps the tool input`.

**Acceptance criteria:**
- [ ] No `fetch`/XHR is used to load translations; the privacy E2E helper still records zero requests.
- [ ] `npm run check:i18n` fails when one key is removed from `fr.json` (checked, then reverted).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S3 — Application shell and themes

```yaml
id: P1.S3
requirements: [FR-3, NFR-4]
depends_on: [P1.S1]
parallelizable_with: [P1.S2, P1.S5]
tier: T2
effort: low
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** Material 3 theming (light, dark, system) and the shell layout.

**Scope:** in: `core/theme/theme.service.ts` (persisted mode, follows `prefers-color-scheme` when set to system), Material 3 theme SCSS for both schemes, a shell with a toolbar (logo, search entry, language selector slot, theme toggle, privacy badge slot), a collapsible side navigation with the categories, a skip-to-content link, and `pages/settings` (theme, language, and a placeholder for history). Out: the badge logic (P1.S10).

**Tests:**
- `theme.service.spec.ts › applies the dark class when mode is dark`.
- `theme.service.spec.ts › system mode follows media query changes`.
- `theme.service.spec.ts › persists the choice`.
- `e2e/core/theme.spec.ts › axe passes in light and dark themes` — on the home and settings pages.

**Acceptance criteria:**
- [ ] No flash of the wrong theme on reload: an inline-free bootstrap reads the stored mode before first paint, through a tiny external `theme-init.js` loaded from `'self'`.
- [ ] The layout works at 768 px wide.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S4 — Shared UI kit

```yaml
id: P1.S4
requirements: [FR-7, NFR-3, NFR-4]
depends_on: [P1.S2, P1.S3]
parallelizable_with: []
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** reusable components that every tool uses.

**Scope:** in: `shared/code-editor` (CodeMirror 6, lazy-loaded through `import()`; signal input/output for `value`; `language` input in `json|yaml|sql|java|properties|xml|text`; read-only mode; line wrapping; theme following the app; must work under the CSP and Trusted Types), `shared/file-drop` (drag-and-drop plus picker; emits `File`; size limit from FR-7, with an error message), `shared/copy-button`, `shared/download-button` (Blob plus object URL), `shared/result-table` (CDK table with sort, filter and virtual scroll for more than 1,000 rows), `shared/charts/{line-chart,bar-chart}` (SVG, accessible with `<title>` and a data-table fallback), `shared/tool-page` layout (header, input pane, output pane, options panel, actions), and `shared/severity-chip` (info/warn/error).

**Implementation notes:** the CodeMirror chunk must not be part of the initial bundle; check it with `ng build --stats-json` in a test script.

**Tests:**
- `code-editor.component.spec.ts › emits value changes`.
- `code-editor.component.spec.ts › respects readonly`.
- `file-drop.component.spec.ts › rejects files over the limit with a translated message`.
- `result-table.component.spec.ts › sorts and filters rows`.
- `line-chart.component.spec.ts › renders accessible title and fallback table`.
- `scripts/bundle-budget.spec.ts › codemirror is not in the initial chunk` — parses `stats.json` from a build fixture produced in the test.
- `e2e/core/editor.spec.ts › editor works under CSP with zero violations`.

**Acceptance criteria:**
- [ ] Angular `budgets` configured: initial ≤ 350 kB gzip (error), `anyComponentStyle` ≤ 8 kB.
- [ ] Every component is keyboard operable and labelled.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S5 — Web Worker infrastructure

```yaml
id: P1.S5
requirements: [FR-7, NFR-3]
depends_on: [P1.S1]
parallelizable_with: [P1.S2, P1.S3]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** typed, cancellable workers with progress, plus file reading helpers.

**Scope:** in: `core/worker/` with a protocol (`{id, type:'run'|'cancel', payload}` → `{id, type:'progress'|'result'|'error', ...}`), `WorkerClient<TReq,TRes>` (Promise API, `AbortSignal`, progress callback, transferables, a timeout option), a `defineWorkerHandler(handler)` helper for worker files, `runEngine(input, {worker, inlineThreshold: 256*1024})` that runs inline below the threshold and in the worker above it, and `readFileChunks(file, chunkSize)` / `readFileText(file, {signal})`. A demo `echo.worker.ts` doubles as the test target. Out: tool-specific workers.

**Implementation notes:** workers are created with `new Worker(new URL('./x.worker', import.meta.url), {type:'module'})` so the Angular builder bundles them. Error objects are serialised (name, message, stack). Cancellation terminates the worker if it does not acknowledge within 500 ms, and a new one is created next time.

**Tests:**
- `worker-client.spec.ts › resolves results by request id` (fake worker port).
- `worker-client.spec.ts › reports progress in order`.
- `worker-client.spec.ts › abort rejects with AbortError and terminates an unresponsive worker`.
- `worker-client.spec.ts › serialises errors from the handler`.
- `run-engine.spec.ts › runs inline below the threshold and in the worker above it`.
- `read-file.spec.ts › reads in chunks and honours abort`.
- `e2e/core/worker.spec.ts › 50 MB input does not block the main thread` — long tasks measured with a `PerformanceObserver('longtask')` in Chromium, all < 200 ms.

**Acceptance criteria:**
- [ ] Workers load under the CSP (`worker-src 'self'`) with zero violations.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S6 — Shareable state in the URL hash

```yaml
id: P1.S6
requirements: [FR-6]
depends_on: [P1.S4]
parallelizable_with: [P1.S7, P1.S8, P1.S9, P1.S10]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** encode and decode tool state in `?s=` inside the hash, with safety checks.

**Scope:** in: `core/state/state-codec.ts` (version prefix `1.`; JSON → UTF-8 → `CompressionStream('deflate-raw')` → base64url, and the reverse; 32 KB limit), `ToolStateService` (tools register `getState()`/`setState()` through an injection API; it restores state from the route on load), a "Share link" action in `tool-page`, and a warning dialog when the tool is `sensitive` or when a `SecretScanner` hook reports findings. The hook is an interface with a no-op default until P3.S6 provides the real scanner. Out: secret rules.

**Tests:**
- `state-codec.spec.ts › round-trips unicode and large json`.
- `state-codec.spec.ts › rejects unknown versions and corrupt input with a typed error`.
- `state-codec.spec.ts › refuses payloads over 32 KB`.
- `tool-state.service.spec.ts › restores state from route query on load`.
- `share-dialog.spec.ts › warns for sensitive tools and for scanner findings`.
- `e2e/core/share.spec.ts › opening a shared link restores the echo tool input`.

**Acceptance criteria:**
- [ ] The state never appears in the path or in the search part of the URL (only after `#`).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S7 — Paste detection

```yaml
id: P1.S7
requirements: [FR-5]
depends_on: [P1.S4]
parallelizable_with: [P1.S6, P1.S8, P1.S9, P1.S10]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** the home paste box that routes any input to the right tools.

**Scope:** in: `core/detection/detection.service.ts` (runs every registered `detect` on the first 64 KB, protects against exceptions and slow detectors, ranks by confidence then by registry order, and returns at most 5), a paste box on the home page plus a global `paste` handler on the home page (ignored when focus is in another input), and a suggestion list with translated reasons. Opening a suggestion passes the input through an in-memory `PendingInputService` (not the URL). Out: real detectors (each tool adds its own).

**Tests:**
- `detection.service.spec.ts › ranks by confidence then registry order`.
- `detection.service.spec.ts › isolates throwing detectors`.
- `detection.service.spec.ts › only passes the first 64 KB`.
- `detection.service.spec.ts › warns in dev mode when a detector takes more than 5 ms`.
- `pending-input.service.spec.ts › consumes input once`.
- `e2e/core/paste.spec.ts › pasting echo: text suggests and opens the echo tool with the input`.

**Acceptance criteria:**
- [ ] `docs/adding-a-tool.md` documents the detector rules (pure, fast, no dependencies).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S8 — Command palette

```yaml
id: P1.S8
requirements: [FR-4, NFR-4]
depends_on: [P1.S4]
parallelizable_with: [P1.S6, P1.S7, P1.S9, P1.S10]
tier: T2
effort: low
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** `Ctrl/Cmd+K` palette over tools and actions.

**Scope:** in: `core/palette/` (CDK overlay dialog, fuzzy scorer, actions registry with built-in actions: switch theme, change language, go home, open settings, open privacy). Searches translated titles and keywords, with keyboard navigation and ARIA combobox semantics. Out: history actions (added in P7.S5).

**Tests:**
- `fuzzy.spec.ts › scores consecutive and word-start matches higher`.
- `fuzzy.spec.ts › is accent insensitive` — `"conversion"` matches `"Conversión"`.
- `palette.component.spec.ts › arrow keys and enter run the selected item`.
- `e2e/core/palette.spec.ts › ctrl+k opens, typing echo and enter navigates`.

**Acceptance criteria:**
- [ ] Focus returns to the previously focused element when the palette closes.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S9 — PWA and offline mode

```yaml
id: P1.S9
requirements: [FR-8, NFR-8]
depends_on: [P1.S4]
parallelizable_with: [P1.S6, P1.S7, P1.S8, P1.S10]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** installable PWA that works offline.

**Scope:** in: `@angular/service-worker` with `ngsw-config.json` (prefetch the app shell, lazy-cache all JS chunks, i18n chunks, fonts and `assets/data`), `manifest.webmanifest`, generated icons (192 and 512 px, plus maskable), and an update banner (`SwUpdate.versionUpdates` → "Reload to update"). Registration works with `--base-href ./`. Out: push notifications.

**Tests:**
- `update-banner.component.spec.ts › shows on VERSION_READY and reloads on click`.
- `ngsw-config.spec.ts › prefetches index and lazily caches every js chunk`.
- `e2e/core/offline.spec.ts › after first load, offline reload still runs a tool` (Chromium; `context.setOffline(true)`).

**Acceptance criteria:**
- [ ] The service worker introduces zero CSP violations.
- [ ] The manifest passes the Chromium installability check (`page.evaluate` against the manifest fields, or a Lighthouse PWA audit if available).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P1.S10 — Privacy badge and privacy page

```yaml
id: P1.S10
requirements: [FR-11, NFR-1]
depends_on: [P1.S4]
parallelizable_with: [P1.S6, P1.S7, P1.S8, P1.S9]
tier: T2
effort: low
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** a visible, verifiable "Offline · 0 requests" badge.

**Scope:** in: `core/privacy/privacy-monitor.service.ts` (listens to `securitypolicyviolation`; uses a `PerformanceObserver` on `resource` entries with buffered entries and counts origins other than `location.origin`; exposes signals), a toolbar badge (green or red, tooltip with counts, link to `pages/privacy`), and a privacy page (translated) that explains the CSP, shows the live policy read from the `<meta>`, and says how to verify it with DevTools. Out: anything else.

**Tests:**
- `privacy-monitor.service.spec.ts › counts violations`.
- `privacy-monitor.service.spec.ts › counts only cross-origin resources`.
- `privacy-badge.component.spec.ts › turns red when any counter is above zero`.
- `e2e/core/privacy.spec.ts › badge is green on every registered tool route` — loops over the registry.

**Acceptance criteria:**
- [ ] The privacy page text is complete in all six languages.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).


---

## P2 — Everyday tools

**Goal:** the high-frequency tools that make DevBench worth keeping in a pinned tab. P2.S1 also sets the reference pattern for every later tool.

**Exit criteria:** all nine tools are registered, translated and detected from the paste box; E2E smoke specs pass.

**Phase-level tests:** `npm run e2e` (including `e2e/tools/*.spec.ts` for P2 tools and `e2e/core/paste-routing.spec.ts`, which checks that the P2 sample inputs land on the right tool first).

```mermaid
graph TD
  P2.S1 --> P2.S2
  P2.S1 --> P2.S3
  P2.S1 --> P2.S4
  P2.S1 --> P2.S5
  P2.S1 --> P2.S6
  P2.S6 --> P2.S7
  P2.S3 --> P2.S8
  P2.S1 --> P2.S9
```

After P2.S1: {P2.S2, P2.S3, P2.S4, P2.S5, P2.S6, P2.S9} can run in parallel; P2.S7 needs P2.S6 (shared time-zone utilities); P2.S8 needs P2.S3 (shared JSON/YAML parsing).

#### P2.S1 — Universal decoder (reference tool)

```yaml
id: P2.S1
requirements: [FR-20, FR-5, NFR-9]
depends_on: [P1.S5, P1.S6, P1.S7, P1.S8, P1.S9, P1.S10]
parallelizable_with: []
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** the layered decoder, built as the reference implementation of a tool; remove the demo `echo` tool.

**Scope:** in: `tools/decoder/engine/` with one `Codec` per layer (`detect(bytes|text) → confidence`, `decode`), covering Base64 (standard, URL-safe, with or without padding), hex, percent-encoding, HTML entities (named and numeric), `\uXXXX`/`\xNN` escapes, JSON-escaped strings, gzip/zlib/deflate-raw (`DecompressionStream`), JWT (split only; links to P2.S2), Unix timestamps (links to P2.S6), UUID/ULID (links to P2.S5) and PEM (summary only). Plus `decodeChain(input, {maxDepth: 8, forced?, skipped?})`, which returns the steps. UI: a step list (layer name, preview, "decode as…" override, "stop here"), the final output with a CodeMirror viewer, and binary output shown as a hex dump with a download. Detector: high confidence for Base64 or hex that decodes to valid UTF-8 or gzip magic. Remove `tools/echo` and update the E2E tests that used it to use `decoder`.

**Implementation notes:** pure engine; binary data flows as `Uint8Array`, and text is decoded with a fatal `TextDecoder` to tell text from binary. Write `docs/adding-a-tool.md` § "Reference tool" pointing at this folder.

**Tests:**
- `codecs/base64.spec.ts › decodes standard and url-safe, with and without padding`.
- `codecs/base64.spec.ts › does not claim plain english words` — `"Hello"` has confidence < 0.3.
- `codecs/compression.spec.ts › inflates gzip, zlib and raw deflate`.
- `codecs/html-entities.spec.ts › decodes named and numeric entities`.
- `decode-chain.spec.ts › base64(gzip(json)) yields three steps ending in json`.
- `decode-chain.spec.ts › stops at maxDepth and on non-progress`.
- `decode-chain.spec.ts › honours forced and skipped layers`.
- `decoder.detector.spec.ts › detects base64 json with high confidence`.
- `e2e/tools/decoder.spec.ts › decodes the layered sample and passes axe`.

**Acceptance criteria:**
- [ ] No route or test still references `echo`.
- [ ] Translations complete (the completeness test covers the new scope).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S2 — JWT inspector

```yaml
id: P2.S2
requirements: [FR-21]
depends_on: [P2.S1]
parallelizable_with: [P2.S3, P2.S4, P2.S5, P2.S6, P2.S9]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** decode, explain, lint and optionally verify JWTs.

**Scope:** in: engine `parseJwt` (JWS compact; for JWE, show the header only, with a notice), claim descriptions (registered claims, plus common OIDC claims such as `azp`, `scope`, `roles`, `groups` and `tid`), times as absolute and relative in the UI locale, and lint rules (`alg:none`, HS with a secret < 32 bytes, missing `exp`, lifetime > 24 h, `nbf` in the future, `kid` with a path traversal pattern, `jku`/`x5u` present). `verifyJwt(token, key)` with an HMAC secret (text or Base64), a PEM (SPKI or certificate) or a JWK/JWKS (chosen by `kid`) through WebCrypto, for HS256/384/512, RS256/384/512, PS256/384/512, ES256/384/512 (JOSE raw signature ↔ DER) and EdDSA. The tool is `sensitive: true`. Detector: three Base64url segments with a JSON header.

**Tests:**
- `parse-jwt.spec.ts › parses RFC 7519 example token`.
- `lint.spec.ts › flags alg none, short HS secret, missing exp, long lifetime`.
- `verify.spec.ts › verifies RFC 7515 A.1 HS256 example`.
- `verify.spec.ts › verifies RS256 and ES256 tokens generated in-test with WebCrypto`.
- `verify.spec.ts › picks key by kid from a JWKS`.
- `verify.spec.ts › rejects a tampered payload`.
- `e2e/tools/jwt.spec.ts › shows expired badge for an expired token`.

**Acceptance criteria:**
- [ ] The token is never added to the share link unless the user confirms the sensitive warning.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S3 — JSON and YAML workbench

```yaml
id: P2.S3
requirements: [FR-28]
depends_on: [P2.S1]
parallelizable_with: [P2.S2, P2.S4, P2.S5, P2.S6, P2.S9]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** format, minify, validate, sort, convert and query JSON and YAML.

**Scope:** in: `tools/json-yaml/engine/` with `parseJsonStrict` (error line, column and message, plus a hint for the common mistakes: trailing comma, single quotes, comments, BOM), format (indent 2/4/tab), minify, recursive key sort, JSON ↔ YAML through `js-yaml` (`JSON_SCHEMA` to avoid YAML 1.1 surprises; warns about `yes`/`no`/`on`/`off` and octal-looking values), and a JSONPath subset (`$`, `.key`, `['key']`, `[n]`, `[*]`, `..key`, `[?(@.k=='v')]`) evaluated in-house. Export the shared `parseAny(text): {format, value}` used by the diff (P2.S8) and Spring config (P4.S4). Large inputs go through the worker. Detector: JSON object or array that parses, or YAML with `key: value` lines.

**Tests:**
- `parse-json-strict.spec.ts › reports line and column of a trailing comma`.
- `parse-json-strict.spec.ts › strips BOM with a warning`.
- `sort-keys.spec.ts › sorts nested keys and keeps array order`.
- `convert.spec.ts › json to yaml and back is lossless for plain data`.
- `convert.spec.ts › warns on yaml 1.1 booleans and octal-looking strings`.
- `jsonpath.spec.ts › supports the documented subset` (one case per operator).
- `e2e/tools/json-yaml.spec.ts › formats, converts and shows an error position`.

**Acceptance criteria:**
- [ ] A 20 MB JSON file is formatted without long tasks over 200 ms (worker path).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S4 — Hashes and checksums

```yaml
id: P2.S4
requirements: [FR-22]
depends_on: [P2.S1]
parallelizable_with: [P2.S2, P2.S3, P2.S5, P2.S6, P2.S9]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** text and file hashing, HMAC and comparison.

**Scope:** in: engine with WebCrypto SHA-1/256/384/512 and HMAC; pure-TypeScript incremental MD5 and CRC32 (also used for streaming); incremental SHA through chunked processing (WebCrypto is not incremental, so files above 256 MB are refused for SHA, or an incremental SHA-256 in pure TypeScript is implemented, which is the preferred option); file hashing in the worker with progress; output in hex (lower or upper case) and Base64; a compare field that is constant-time in spirit and highlights the match; MD5 and SHA-1 shown with "not for security" chips.

**Tests:**
- `md5.spec.ts › RFC 1321 test suite`.
- `crc32.spec.ts › standard check value 0xCBF43926 for "123456789"`.
- `sha256-incremental.spec.ts › FIPS 180-4 vectors and matches WebCrypto on random chunks`.
- `hmac.spec.ts › RFC 4231 test cases 1-4`.
- `e2e/tools/hash.spec.ts › hashes a dropped file and matches the expected value`.

**Acceptance criteria:**
- [ ] Hashing a 100 MB file shows progress and can be cancelled.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S5 — UUID and ULID

```yaml
id: P2.S5
requirements: [FR-23]
depends_on: [P2.S1]
parallelizable_with: [P2.S2, P2.S3, P2.S4, P2.S6, P2.S9]
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** generate and decode UUIDs and ULIDs.

**Scope:** in: engine to generate v4 (`crypto.randomUUID`), v7 (RFC 9562, monotonic within a millisecond) and ULID (Crockford Base32, monotonic); to decode version, variant and timestamp (v1, v6, v7, ULID), plus the node and clock sequence for v1; formatting options (upper case, no hyphens, braces, URN); bulk generation (1 to 10,000) with copy and download. Detector: the canonical UUID regex, or a 26-character Crockford string.

**Tests:**
- `uuid.spec.ts › v7 embeds the given timestamp and sets version and variant bits`.
- `uuid.spec.ts › v7 is monotonic within the same millisecond`.
- `uuid.spec.ts › decodes RFC 9562 appendix examples for v1, v6 and v7`.
- `ulid.spec.ts › encodes and decodes timestamp and randomness` (spec examples).
- `e2e/tools/uuid.spec.ts › generates 1000 unique v7 ids`.

**Acceptance criteria:**
- [ ] Decoding a v4 shows "no timestamp" rather than a bogus date.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S6 — Time and durations

```yaml
id: P2.S6
requirements: [FR-24]
depends_on: [P2.S1]
parallelizable_with: [P2.S2, P2.S3, P2.S4, P2.S5, P2.S9]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** timestamps, zones, differences and durations.

**Scope:** in: `shared/time/` utilities (zoned date-time arithmetic over `Intl.DateTimeFormat` offsets; resolution of DST gaps and overlaps with Java's `ZonedDateTime` semantics: a gap moves forward, an overlap takes the earlier offset), epoch magnitude auto-detection (s/ms/µs/ns), parsing of ISO 8601 (with offset or `Z`), RFC 1123 and common log formats (`dd/MMM/yyyy:HH:mm:ss Z`), a multi-zone view (user-pinned zones persisted), the difference between two instants, and ISO 8601 durations ↔ human ↔ Java `Duration.toString()` (`PT1H30M`) and `Period` (`P1Y2M`). Detector: a 10/13/16/19-digit number within a plausible range, or an ISO date.

**Tests:**
- `epoch.spec.ts › detects seconds, millis, micros and nanos by magnitude`.
- `zoned.spec.ts › Europe/Madrid 2026-03-29 02:30 resolves to 03:30 +02:00 (gap)`.
- `zoned.spec.ts › Europe/Madrid 2026-10-25 02:30 picks the earlier offset (overlap)`.
- `duration.spec.ts › parses and formats PT1H30M, P1DT2H, PT0.5S, negative durations`.
- `duration.spec.ts › Java Duration.toString compatibility table` (cases verified once against a real JDK and stored as a fixture with meta).
- `e2e/tools/time.spec.ts › converts an epoch to three zones`.

**Acceptance criteria:**
- [ ] Output is formatted in the active UI locale through `Intl`.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S7 — Cron (Unix, Quartz, Spring)

```yaml
id: P2.S7
requirements: [FR-25]
depends_on: [P2.S6]
parallelizable_with: [P2.S8]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a correct cron engine for three dialects, with explanation and next runs.

**Scope:** in: engine with per-dialect parsers producing an AST (fields, ranges, steps, lists, names `JAN-DEC`/`MON-SUN`, `?`, `L`, `L-n`, `LW`, `W`, `#`; Spring macros `@yearly @monthly @weekly @daily @midnight @hourly`), validation with positioned errors, `nextRuns(ast, from, zone, n)` (DST-aware, with the shared time utilities), an explanation generator using translatable templates (no string concatenation of fragments across languages), and conversion between dialects with a list of unconvertible features. Dialect semantics: in Unix, day-of-month and day-of-week are ORed when both are restricted; Quartz requires `?` in one of them and numbers days of the week 1–7 from SUN; Spring uses 0–7 with SUN as 0 or 7 and ANDs the day fields (verify this against the Spring `CronExpression` source of the latest Spring Framework release and record the finding in DECISIONS.md). Detector: 5–7 whitespace-separated fields matching the cron alphabet, or a macro.

**Implementation notes:** generate a reference fixture of next runs with a small Java program (`fixtures/generators/cron/`) that uses Spring's `CronExpression` (download `spring-context` through a minimal Maven POM in the generator) and Quartz's `CronExpression` (the `quartz` artifact) for about 40 expressions × 2 zones, then compare the engine's output to it.

**Tests:**
- `parse.spec.ts › rejects ? in unix and requires it in quartz day fields`.
- `parse.spec.ts › reports error position for out-of-range values`.
- `next-runs.spec.ts › matches Spring CronExpression reference fixture`.
- `next-runs.spec.ts › matches Quartz CronExpression reference fixture`.
- `next-runs.spec.ts › unix dom/dow OR semantics` (`0 0 13 * 5`).
- `next-runs.spec.ts › skips nonexistent DST times in Europe/Madrid`.
- `convert.spec.ts › unix to quartz and spring, flags unconvertible L in unix target`.
- `explain.spec.ts › explanations exist for every dialect feature in all six languages`.
- `e2e/tools/cron.spec.ts › shows next five runs for a Quartz expression`.

**Acceptance criteria:**
- [ ] The reference fixtures were produced by real Spring and Quartz (meta lists their versions).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S8 — Text, JSON and YAML diff

```yaml
id: P2.S8
requirements: [FR-26]
depends_on: [P2.S3]
parallelizable_with: [P2.S7]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** line, character and semantic diff.

**Scope:** in: engine over `diff` (jsdiff): line diff with character-level refinement of changed lines; options to ignore whitespace, case and blank lines; unified diff export with configurable context; semantic diff for JSON/YAML (through `parseAny`) that reports added, removed and changed paths and ignores key order, with array matching by index (and optionally by a user-given key field). UI: side-by-side and inline views with synchronised scrolling, next/previous change navigation, and swap sides. Large inputs go through the worker.

**Tests:**
- `text-diff.spec.ts › refines changed lines to character ranges`.
- `text-diff.spec.ts › ignore whitespace option`.
- `unified.spec.ts › output applies cleanly with jsdiff applyPatch`.
- `semantic-diff.spec.ts › reordered keys produce no changes`.
- `semantic-diff.spec.ts › array items matched by key field`.
- `e2e/tools/diff.spec.ts › navigates between changes`.

**Acceptance criteria:**
- [ ] Two 5 MB files diff without freezing the UI.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P2.S9 — Java string escaping

```yaml
id: P2.S9
requirements: [FR-27]
depends_on: [P2.S1]
parallelizable_with: [P2.S2, P2.S3, P2.S4, P2.S5, P2.S6]
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** text ↔ Java literal, text block, Unicode escapes and `.properties` value escaping.

**Scope:** in: engine `toJavaLiteral` (escapes `\ " \n \r \t \b \f`, control characters as `\uXXXX`, optional escaping of non-ASCII), `fromJavaLiteral` (including octal escapes and `\s`), `toTextBlock` (the incidental-whitespace rules of JLS 3.10.6: escapes `"""` sequences and trailing spaces with `\s`, and joins lines with `\<newline>` when asked), `fromTextBlock`, `toUnicodeEscapes`/`fromUnicodeEscapes` (surrogate pairs), and `.properties` value escape/unescape (`\:`, `\=`, `\#`, leading spaces). Shared with P4.S4.

**Implementation notes:** build a JDK 21 reference fixture with a generator that compiles a class containing the test literals and prints them with `javap -constants`, or prints them at run time.

**Tests:**
- `java-literal.spec.ts › round-trips control chars, quotes, backslashes and emoji`.
- `text-block.spec.ts › matches the javac reference fixture`.
- `unicode-escapes.spec.ts › surrogate pairs encode as two escapes`.
- `properties-escape.spec.ts › escapes separators and leading whitespace`.
- `e2e/tools/java-escape.spec.ts › converts to a text block`.

**Acceptance criteria:**
- [ ] The reference fixture was produced by a real JDK (meta records the version).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

---

## P3 — Runtime diagnostics

**Goal:** the headline Java tools: thread dumps, stack traces and the secret detector (which also hardens sharing).

**Exit criteria:** analyzers pass on real fixtures from JDK 8, 11, 17, 21 and 25; the secret scanner is wired into the share dialog.

**Phase-level tests:** `npm run e2e`, including `e2e/tools/thread-dump.spec.ts`, `stack-trace.spec.ts`, `secrets.spec.ts` and `e2e/core/share-secrets.spec.ts`.

```mermaid
graph TD
  P3.S1 --> P3.S2
  P3.S2 --> P3.S3
  P3.S3 --> P3.S4
  P3.S1 --> P3.S5
  P3.S6
```

P3.S1 and P3.S6 can start in parallel. P3.S5 can run in parallel with P3.S2–P3.S4.

#### P3.S1 — Thread dump and stack trace fixtures

```yaml
id: P3.S1
requirements: [FR-30, FR-31, NFR-7]
depends_on: [P0.S4]
parallelizable_with: [P3.S6]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** real dumps and traces from several JDKs.

**Scope:** in: `fixtures/generators/threads/` with Java programs: a deadlock (two threads and `synchronized`), a `ReentrantLock` deadlock, a pool of busy workers, threads parked on a `BlockingQueue`, a thread stuck in a loop (for the multi-dump comparison), and virtual threads pinned or mounted (JDK 21+). A script runs them on the local JDK 21 and on `eclipse-temurin:8, 11, 17, 25` in Docker, captures `jstack -l`, `jcmd <pid> Thread.print -l` and (JDK 21+) `jcmd <pid> Thread.dump_to_file -format=json`, and takes three dumps 2 s apart for the comparison scenario. Stack traces: a program that throws nested exceptions (`Caused by` three levels deep, `Suppressed` through try-with-resources, `... n more`, a custom exception with a multi-line message), and a log file from a small Spring Boot app (generated by a Maven project in the generator folder) that contains 200+ repeated exceptions plus a few distinct ones. Out: parsers.

**Tests:**
- `src/testing/fixtures-meta.spec.ts` (existing) passes with the new fixtures.
- `fixtures-threads.spec.ts › every JDK dump contains the expected deadlock banner` — raw string checks only, to prove the fixtures are complete (`Found one Java-level deadlock` where the JVM reports it).

**Acceptance criteria:**
- [ ] Fixtures for JDK 8, 11, 17, 21 and 25 exist; none is edited or truncated.
- [ ] If Docker is not available, write STOP.md (DECISIONS #16).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P3.S2 — Thread dump parser

```yaml
id: P3.S2
requirements: [FR-30]
depends_on: [P3.S1, P2.S1]
parallelizable_with: [P3.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a robust model built from text and JSON dumps.

**Scope:** in: `tools/thread-dump/engine/model.ts` (`ThreadDump {timestamp, jvmInfo, threads[], jvmDeadlocks[], smr?}`; `ThreadInfo {name, id, nid, tid, daemon, priority, state, cpuMs?, elapsedS?, virtual, carrier?, frames[], locks: {held[], waitingOn?, parkingFor?, ownableSynchronizers[]}}`); a text parser (header lines from every JDK version, `- locked`, `- waiting to lock`, `- waiting on`, `- parking to wait for`, `Locked ownable synchronizers`, the JNI global refs footer, the JVM deadlock section) and a JSON parser. Splitting of several concatenated dumps in one file (for example, a `catalina.out` with three dumps). Lines that cannot be classified are collected in `unparsed[]` rather than being dropped silently.

**Tests:**
- `parse-text.spec.ts › parses every fixture from JDK 8, 11, 17, 21 and 25 with zero unparsed lines` (parameterised).
- `parse-text.spec.ts › extracts held and awaited monitors of the deadlock fixture`.
- `parse-text.spec.ts › parses ownable synchronizers for ReentrantLock`.
- `parse-json.spec.ts › parses JDK 21 json including virtual threads`.
- `split.spec.ts › splits three concatenated dumps`.
- `parse-text.spec.ts › JVM-reported deadlock section is captured`.

**Acceptance criteria:**
- [ ] The parser is pure and runs in a worker; a 30 MB dump parses in under 3 s on the CI runner.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P3.S3 — Thread dump analysis

```yaml
id: P3.S3
requirements: [FR-30]
depends_on: [P3.S2]
parallelizable_with: [P3.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** the insights: grouping, lock graph, deadlocks, hot locks, multi-dump comparison.

**Scope:** in: `engine/analysis/` with state summary; grouping by identical stack (with a normalised option that ignores line numbers and lambda/proxy suffixes); pool grouping by thread-name pattern (`pool-N-thread-M`, `http-nio-8080-exec-N`, `ForkJoinPool...worker-N`, Hikari, Kafka, Netty, Tomcat), with configurable patterns; a lock graph (owner → waiters, from monitors and ownable synchronizers); deadlock detection through cycle search in the wait-for graph (compared with the JVM-reported list); hot locks (top waiters per lock); idle-versus-busy heuristics (threads parked in known pool idle frames are idle); and a multi-dump comparison: threads present in every dump with the same top N frames and a state other than idle are flagged as "possibly stuck", with the per-thread CPU delta when `cpu=` is present.

**Tests:**
- `group.spec.ts › groups identical stacks and normalises line numbers optionally`.
- `pools.spec.ts › recognises tomcat, forkjoin, hikari and generic pools`.
- `deadlock.spec.ts › finds the synchronized deadlock cycle in every JDK fixture`.
- `deadlock.spec.ts › finds the ReentrantLock deadlock via ownable synchronizers`.
- `hot-locks.spec.ts › ranks locks by waiter count`.
- `compare.spec.ts › flags the looping thread as stuck across three dumps and not the idle pool`.

**Acceptance criteria:**
- [ ] Detected deadlocks match the JVM's own report in every fixture that has one.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P3.S4 — Thread dump UI

```yaml
id: P3.S4
requirements: [FR-30, FR-5, FR-7]
depends_on: [P3.S3]
parallelizable_with: [P3.S5]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** the analyzer interface.

**Scope:** in: input by paste or one or more dropped files (each file can contain several dumps); a worker pipeline; tabs for Summary (state chart, warnings such as deadlocks and stuck threads, top hot locks), Groups (identical stacks with counts, expandable), Threads (virtualised table with filters on state, pool, daemon and text, and a detail pane with the stack and highlighted lock lines), Locks (graph rendered as an SVG layered layout; deadlock cycles in red; click to focus a thread) and Compare (when there are 2+ dumps: a timeline of states per thread). Detector: `Full thread dump` header or the JSON keys `threadDump`/`threadContainers`. Sharing: `sensitive: true`, since dumps can contain hostnames and paths.

**Tests:**
- `thread-dump.component.spec.ts › shows deadlock warning for the deadlock fixture`.
- `thread-table.component.spec.ts › filters by state and pool`.
- `lock-graph.component.spec.ts › renders cycle edges with the deadlock class`.
- `thread-dump.detector.spec.ts › detects text and json dumps, not stack traces`.
- `e2e/tools/thread-dump.spec.ts › drop three dumps, compare tab lists the stuck thread`.

**Acceptance criteria:**
- [ ] A 30 MB dump keeps the UI responsive (no long task over 200 ms).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P3.S5 — Stack trace analyzer

```yaml
id: P3.S5
requirements: [FR-31, FR-5]
depends_on: [P3.S1, P2.S1]
parallelizable_with: [P3.S2, P3.S3, P3.S4]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** readable stack traces, and exception grouping across a whole log.

**Scope:** in: engine to parse an exception (class, message with multiple lines, frames with module/classloader prefixes such as `app//` and `java.base@21/`, `Caused by`, `Suppressed` with indentation, `... n more` expanded from the enclosing trace, and `[CIRCULAR REFERENCE]`); a cause chain ordered root first; a frame classifier (user packages from a user-set prefix list or auto-guessed as the most frequent non-framework root package; framework defaults for `java.`, `jdk.`, `sun.`, `org.springframework.`, `org.apache.catalina.`, `org.hibernate.`, CGLIB/`$$`, `jdk.proxy`, reflection); collapsing of consecutive framework frames into "n framework frames"; log mode, which extracts every trace from mixed log lines (Logback, Log4j2 and JUL default patterns), groups them by signature (exception class plus the first N user frames), and shows count, first and last timestamp. Detector: a line starting `at ` after a line looking like `pkg.Exception: msg`, or `Caused by:`.

**Tests:**
- `parse.spec.ts › parses nested causes, suppressed and expands ... n more` (real fixture).
- `parse.spec.ts › handles module prefixes and multi-line messages`.
- `classify.spec.ts › auto-guesses the user package from the Spring log fixture`.
- `collapse.spec.ts › collapses consecutive framework frames only`.
- `log-mode.spec.ts › groups the 200+ exceptions of the Spring log fixture into the expected signatures`.
- `e2e/tools/stack-trace.spec.ts › root cause shown first with user frames highlighted`.

**Acceptance criteria:**
- [ ] A 1 MB log processes in under 1 s in the worker.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P3.S6 — Secret detector and redactor

```yaml
id: P3.S6
requirements: [FR-42, FR-6]
depends_on: [P2.S1]
parallelizable_with: [P3.S1, P3.S2, P3.S3, P3.S4, P3.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a secret scanner used as a tool and as the share-link guard.

**Scope:** in: `core/secrets/` engine with rules (id, title key, severity, regex, optional validator such as a checksum or entropy check, and the keyword proximity needed): AWS access key ID and secret, GCP API key and service-account JSON `private_key`, Azure storage connection string and SAS, GitHub (`ghp_`, `gho_`, `ghs_`, `github_pat_`), GitLab `glpat-`, Slack tokens and webhooks, Stripe `sk_live_`/`rk_live_`, JWT, PEM private key blocks, `scheme://user:pass@host`, JDBC URLs with `password=`, `password|passwd|pwd|secret|token|api[_-]?key` assignments in properties, YAML, JSON and env files, and generic high-entropy values (Shannon entropy over a threshold, length ≥ 20) next to key-like names. Allow-list for obvious placeholders (`changeme`, `${...}`, `<redacted>`, `xxx`). Redaction strategies: full mask, keep the first and last 4 characters, or replace with a rule name. A `secrets` tool UI (findings list with line and column, severity filter, redacted output with copy and download). It implements the P1.S6 `SecretScanner` hook so that share links warn on findings. Test data: generate **fake** secrets in tests with valid formats; never commit real credentials. Mark the fixture files so that GitHub push protection does not flag them (prefer runtime generation inside the tests over files).

**Tests:**
- `rules.spec.ts › each rule detects its positive samples and none of the negatives` (table-driven).
- `entropy.spec.ts › flags high-entropy value near api_key and ignores UUIDs and hashes in lockfiles`.
- `allowlist.spec.ts › ignores placeholders and Spring placeholders`.
- `redact.spec.ts › keeps first and last four`.
- `share-guard.spec.ts › share dialog lists findings from the real scanner`.
- `e2e/tools/secrets.spec.ts › redacts a planted AWS key in a properties file`.
- `e2e/core/share-secrets.spec.ts › sharing a state that contains a token shows the warning`.

**Acceptance criteria:**
- [ ] No string matching a real-looking live secret is present in the repository (the scanner run on `src/` and `fixtures/` in a test reports only allow-listed test markers).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).


---

## P4 — Build and configuration

**Goal:** dependency-tree analysis, Spring configuration tooling and the javax→jakarta helper.

**Exit criteria:** conflict detection matches Maven's own `omitted for conflict` notes on the real fixtures; Spring deprecation data is generated from the official jars.

**Phase-level tests:** `npm run e2e`, including `e2e/tools/dependencies.spec.ts`, `spring-config.spec.ts` and `jakarta.spec.ts`.

```mermaid
graph TD
  P4.S1 --> P4.S2
  P4.S2 --> P4.S3
  P4.S4 --> P4.S5
  P4.S6
```

Parallel groups: {P4.S1, P4.S4, P4.S6}; then {P4.S2, P4.S5}.

#### P4.S1 — Dependency tree fixtures

```yaml
id: P4.S1
requirements: [FR-32, NFR-7]
depends_on: [P0.S4]
parallelizable_with: [P4.S4, P4.S6]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** real Maven and Gradle outputs.

**Scope:** in: `fixtures/generators/deps/` with (a) a single-module Spring Boot 3 POM with deliberate conflicts (for example, two Jackson versions via an explicit older dependency, and Guava through two paths); (b) a three-module reactor build; (c) a legacy Java 8 POM (Spring 4/5, Hibernate 5); and (d) a Gradle project (Kotlin DSL, wrapper 8.x or later, downloaded by the wrapper) with similar conflicts. Capture `mvn dependency:tree` (default, `-Dverbose`, and `-DoutputType=text` only), `mvn dependency:list`, `mvn -pl` multi-module output including the reactor log lines, and `gradlew dependencies --configuration runtimeClasspath` plus the full `dependencies`. Keep the full console output, including `[INFO]` prefixes and the download noise, as one fixture variant, and the `-q` output as another.

**Tests:**
- `fixtures-deps.spec.ts › every maven fixture contains at least one "omitted for conflict" note in verbose mode`.
- `fixtures-deps.spec.ts › gradle fixture contains "->" and "(*)" markers`.

**Acceptance criteria:**
- [ ] The generators run offline after the first dependency download and record the Maven and Gradle versions.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P4.S2 — Dependency tree parser

```yaml
id: P4.S2
requirements: [FR-32]
depends_on: [P4.S1, P2.S1]
parallelizable_with: [P4.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a unified dependency model from Maven and Gradle output.

**Scope:** in: `tools/dependencies/engine/` with a model (`Module {gav, children: DepNode[]}`, `DepNode {groupId, artifactId, type, classifier?, version, requestedVersion?, scope|configuration, optional, omitted?: {reason: 'duplicate'|'conflict'|'cycle', winner?}, managedFrom?, children}`); a Maven tree parser (`+-`, `\-`, `|`, the `[INFO]`/`[WARNING]` prefixes stripped, verbose annotations such as `(… - omitted for conflict with X)`, `(… - omitted for duplicate)`, `version managed from`, and `scope updated from`); a Maven list parser; a Gradle parser (`+---`, `\---`, `|`, `a:b:1.0 -> 2.0`, `a:b -> 2.0` without a requested version, `(*)`, `(c)`, `(n)`, `FAILED`, and one section per configuration); and multi-module splitting from reactor headers (`--- maven-dependency-plugin:...:tree (default-cli) @ module ---`).

**Tests:**
- `maven-tree.spec.ts › parses every maven fixture into modules with the expected node counts` (counts computed independently from the `dependency:list` fixture).
- `maven-tree.spec.ts › reads verbose conflict and duplicate annotations`.
- `maven-tree.spec.ts › handles classifier and type coordinates (a:b:jar:tests:1.0:test)`.
- `gradle-tree.spec.ts › parses version arrows, (*) and per-configuration sections`.
- `multi-module.spec.ts › splits the reactor fixture into three modules`.

**Acceptance criteria:**
- [ ] Zero unparsed tree lines on all fixtures.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P4.S3 — Dependency analysis and UI

```yaml
id: P4.S3
requirements: [FR-32, FR-5]
depends_on: [P4.S2]
parallelizable_with: [P4.S5]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** conflicts, "why is X here?", statistics and the tree UI.

**Scope:** in: analysis with a conflict list (artifact → requested versions with their paths, the winning version, whether the winner is lower than a requested version, which is the classic "nearest wins downgrade" risk); duplicates; the paths from the root to any artifact; statistics per scope or configuration and per groupId; and search. Non-verbose Maven trees infer conflicts by comparing with the `dependency:list` result when both are supplied (otherwise only the winners are known, and the UI says so). UI: a tree (CDK tree with virtual scroll), filters for scope and configuration, conflict badges, a "why" panel and export of the conflicts as Markdown. Detector: `+- group:artifact:` / `+--- group:artifact:` patterns or `[INFO] --- maven-dependency-plugin`.

**Tests:**
- `conflicts.spec.ts › conflict winners match the "omitted for conflict" notes in every verbose fixture`.
- `conflicts.spec.ts › flags a downgrade when the winner is lower than a requested version`.
- `why.spec.ts › returns all paths to guava in the fixture`.
- `stats.spec.ts › counts per scope`.
- `dependencies.detector.spec.ts › detects maven and gradle trees`.
- `e2e/tools/dependencies.spec.ts › shows the jackson conflict and its paths`.

**Acceptance criteria:**
- [ ] The Markdown export lists each conflict with its winning version and paths.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P4.S4 — Spring configuration: parse, compare, convert

```yaml
id: P4.S4
requirements: [FR-33]
depends_on: [P2.S3, P2.S9, P3.S6]
parallelizable_with: [P4.S1, P4.S6]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a faithful model of Spring properties across files and profiles.

**Scope:** in: a `.properties` parser following `java.util.Properties.load` exactly (`=`, `:` or whitespace separators, `\` line continuations, `!` and `#` comments, escapes, Unicode, and duplicate keys where the last wins, with a warning); YAML through `js-yaml` with multi-document support, `spring.config.activate.on-profile` and the legacy `spring.profiles` key, flattened to dotted keys with list indices `[0]`; relaxed-binding canonical form (kebab case, lower case, environment-variable form `SPRING_DATASOURCE_URL` ↔ `spring.datasource.url`, and the `[0]` ↔ `_0_` list form); a compare view for N inputs (files or profiles) with columns per input, rows per canonical key, and differences highlighted (missing, different, same); effective configuration for a chosen profile list (the order of profile documents within a file, then profile-specific files override the base file), with an explanation of the full Spring Boot precedence order as documentation (not computed for sources DevBench cannot see); `${key:default}` placeholder resolution with cycle detection; conversion between properties and YAML (with list and map handling and comment loss warned); and secret masking through `core/secrets`. Detector: several `a.b.c=value` lines or YAML with `spring:`/`server:` roots.

**Tests:**
- `properties-parser.spec.ts › matches java.util.Properties on a reference fixture` (generator: a JDK program that loads tricky `.properties` files and dumps the key/value pairs as JSON).
- `yaml-flatten.spec.ts › flattens multi-document profiles and lists`.
- `relaxed-binding.spec.ts › equates env, kebab, camel and list index forms`.
- `effective.spec.ts › profile documents override base in declared order`.
- `placeholders.spec.ts › resolves defaults and reports cycles`.
- `convert.spec.ts › properties to yaml and back keeps all keys and values`.
- `e2e/tools/spring-config.spec.ts › compares dev and prod and masks the password`.

**Acceptance criteria:**
- [ ] The properties parser agrees with the JDK on 100 % of the reference fixture.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P4.S5 — Spring Boot property metadata (deprecations)

```yaml
id: P4.S5
requirements: [FR-33]
depends_on: [P4.S4]
parallelizable_with: [P4.S2, P4.S3]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** flag deprecated or renamed properties from generated official metadata (DECISIONS #14).

**Scope:** in: `scripts/generate-spring-metadata.mjs` (downloads the jars listed in DECISIONS #14 for the latest patch of 2.7, 3.0–3.5 and the latest 4.x from `repo1.maven.org` through `https`, unzips them with `fflate`, merges `spring-configuration-metadata.json` and `additional-spring-configuration-metadata.json`, and keeps only the properties with `deprecation` plus the set of known property names, compressed by prefix grouping). Output: `src/assets/data/spring-properties.json` with a `generatedAt` date and the source versions, loaded at run time through `import()` of a JSON module (no `fetch`). Rules: unknown keys (with a "did you mean" through Levenshtein distance among known keys sharing the prefix), deprecated keys with the replacement and the level (`warning`/`error`), and the version where the deprecation started when it can be inferred by comparing versions. A Spring Boot target-version selector in the UI.

**Tests:**
- `generate-spring-metadata.spec.ts › merges additional metadata and keeps deprecations` (on two tiny metadata JSON samples taken from a real jar and stored as fixtures with meta).
- `deprecations.spec.ts › flags server.max-http-header-size as replaced by server.max-http-request-header-size for 3.x` (verify the exact pair in the generated data while implementing; if the pair differs, use another real pair from the data and log it).
- `unknown-keys.spec.ts › suggests the closest known key`.
- smoke: `node scripts/generate-spring-metadata.mjs --check` validates the committed JSON schema without network access.

**Acceptance criteria:**
- [ ] The generated JSON is ≤ 400 kB gzip and is not in the initial bundle.
- [ ] The run-time code never uses the network.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P4.S6 — javax → jakarta helper

```yaml
id: P4.S6
requirements: [FR-34]
depends_on: [P2.S1]
parallelizable_with: [P4.S1, P4.S4]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** a safe namespace migration for source, imports and build files.

**Scope:** in: a mapping table in `engine/mappings.ts` (Jakarta EE 9+ packages: `servlet`, `persistence`, `validation`, `annotation` with the exceptions that stay in the JDK, `ws.rs`, `inject`, `enterprise`, `ejb`, `faces`, `jms`, `mail`, `transaction`, `xml.bind`, `xml.ws`, `json`, `json.bind`, `websocket`, `security.enterprise`, `batch`, `resource`, `el`, `interceptor`, `decorator`, `activation`) with an explicit **never-rename** list (`javax.sql`, `javax.crypto`, `javax.naming`, `javax.net`, `javax.security.auth`, `javax.management`, `javax.xml.parsers`, `javax.xml.transform`, `javax.xml.stream`, `javax.xml.xpath`, `javax.script`, `javax.swing`, `javax.imageio`, `javax.annotation.processing`, `javax.lang.model`, `javax.tools`, `javax.transaction.xa`); Maven coordinate mapping (e.g. `javax.servlet:javax.servlet-api` → `jakarta.servlet:jakarta.servlet-api` with a suggested version line per Jakarta EE 10 and 11); XML descriptors (`web.xml`, `persistence.xml`, `beans.xml` namespaces and schema locations); a rewrite engine that touches only imports, fully qualified names in code (strings and comments are reported but not rewritten unless the user enables it) and descriptors; a report with counts per package and warnings (for example, `javax.annotation.processing` was kept). UI: input editor, rewritten output with a diff toggle (reusing P2.S8), and the report. Detector: `import javax.` lines from the migratable packages or `<artifactId>javax.servlet-api`.

**Implementation notes:** verify the mapping against the Jakarta EE 10 and 11 specifications pages and the Eclipse Transformer default rules (fetch them during development); record the source URLs in a comment at the top of `mappings.ts`.

**Tests:**
- `rewrite.spec.ts › rewrites servlet and persistence imports`.
- `rewrite.spec.ts › never rewrites javax.sql, javax.crypto, javax.naming, javax.transaction.xa`.
- `rewrite.spec.ts › reports but does not rewrite string literals by default`.
- `pom.spec.ts › maps servlet-api coordinates and suggests the EE 10 version`.
- `descriptors.spec.ts › updates web.xml namespace and schemaLocation`.
- `e2e/tools/jakarta.spec.ts › rewrites a sample servlet and shows the report`.

**Acceptance criteria:**
- [ ] Every entry of the never-rename list has a test.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

---

## P5 — JVM internals

**Goal:** GC logs, JVM flags, and the class and JAR inspector.

**Exit criteria:** GC parsers pass on real JDK 8, 11, 17, 21 and 25 logs; class versions are correct for every `--release` target.

**Phase-level tests:** `npm run e2e`, including `e2e/tools/gc-log.spec.ts`, `jvm-flags.spec.ts` and `class-inspector.spec.ts`.

```mermaid
graph TD
  P5.S1 --> P5.S2
  P5.S2 --> P5.S3
  P5.S1 --> P5.S5
  P5.S5 --> P5.S6
  P5.S4
```

Parallel groups: {P5.S1, P5.S4}; then {P5.S2, P5.S5}; then {P5.S3, P5.S6}.

#### P5.S1 — GC log and class file fixtures

```yaml
id: P5.S1
requirements: [FR-35, FR-37, NFR-7]
depends_on: [P0.S4, P3.S1]
parallelizable_with: [P5.S4]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** real GC logs from every collector and JDK, plus real class files and JARs.

**Scope:** in: `fixtures/generators/gc/` with an allocation-heavy Java program (a mix of short-lived and long-lived objects, humongous arrays, and an optional run that ends in a Full GC); runs on JDK 8 in Docker with `-XX:+PrintGCDetails -XX:+PrintGCDateStamps -XX:+PrintGCTimeStamps -XX:+PrintTenuringDistribution` for G1, Parallel and CMS; and on JDK 11, 17, 21 and 25 with `-Xlog:gc*:file=...:time,uptime,level,tags` for G1, Parallel, Serial, ZGC (non-generational where it still exists, and generational on 21+) and Shenandoah (where the image supports it). Also the default-decorations variant (`-Xlog:gc`) on JDK 21. `fixtures/generators/classes/`: compile a small class set (with records, sealed interfaces, enums, a nested class, lambdas, and `module-info`) with `--release 8, 11, 17, 21`; build a plain JAR, a multi-release JAR, a signed JAR (`jarsigner` with a throw-away keystore created by the script), and a Spring Boot fat JAR (from the P3.S1 Spring Boot generator project).

**Tests:**
- `fixtures-gc.spec.ts › each expected collector/JDK combination exists` (a list in the test).
- `fixtures-classes.spec.ts › class files start with CAFEBABE and jars are valid zips`.

**Acceptance criteria:**
- [ ] A collector that a JDK image does not support is recorded in its meta file as skipped, not faked.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P5.S2 — GC log parser

```yaml
id: P5.S2
requirements: [FR-35]
depends_on: [P5.S1, P2.S1]
parallelizable_with: [P5.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** a normalised event stream from unified and legacy logs.

**Scope:** in: `tools/gc-log/engine/` with a model (`GcEvent {uptimeMs, timestamp?, gcId?, kind: 'young'|'mixed'|'full'|'concurrent-phase'|'remark'|'cleanup'|'zgc-cycle'|..., cause, pauseMs?, durationMs?, heapBeforeKb?, heapAfterKb?, heapTotalKb?, regions?: {...}, metaspace?: {...}, userCpu?, sysCpu?, realSec?}`); decorator detection for unified logging (`[time][uptime][level][tags]` in any combination and order present); per-collector line grammars for G1, Parallel, Serial, ZGC (cycle-based, with pause markers and generational young/old cycles), Shenandoah and CMS; the JDK 8 legacy formats including multi-line G1 events, `[Times: ...]` and `PrintTenuringDistribution` blocks; and the JVM header (version, heap settings, CPU count where logged). Unknown GC-tag lines go to `unparsed[]`.

**Tests:**
- `unified.spec.ts › parses every unified fixture with zero unparsed gc lines` (parameterised).
- `legacy.spec.ts › parses JDK 8 G1, Parallel and CMS fixtures with zero unparsed lines`.
- `unified.spec.ts › detects decorators in any order`.
- `zgc.spec.ts › extracts pause markers and cycle durations for generational ZGC`.
- `events.spec.ts › heap before/after/total extracted for young and full pauses`.

**Acceptance criteria:**
- [ ] A 200 MB log parses in the worker with progress, in under 15 s on the CI runner.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P5.S3 — GC analysis and UI

```yaml
id: P5.S3
requirements: [FR-35, FR-5, FR-7]
depends_on: [P5.S2]
parallelizable_with: [P5.S6]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** the analysis and charts.

**Scope:** in: pause statistics (count, total, mean, p50/p95/p99/max, by kind); throughput = 1 − pause time / elapsed time; allocation rate (from heap-after to the next heap-before) and promotion rate where it can be derived; warnings (any Full GC with its cause, `to-space exhausted`/evacuation failure, humongous allocations, pauses above a user-set target, metaspace growth across GCs, `System.gc()` causes, very high GC frequency); charts (heap before and after over time, pause duration over time, pause histogram) built on the `shared/charts` components and decimated for large logs; and a summary card exportable as Markdown. Detector: unified `[gc` tags or legacy `[GC (`/`[Full GC (` lines.

**Tests:**
- `stats.spec.ts › percentiles on a known event list`.
- `throughput.spec.ts › computed from the G1 JDK 21 fixture within tolerance` (expected values computed independently in the test from the raw events).
- `warnings.spec.ts › flags the Full GC run and humongous allocations`.
- `decimate.spec.ts › keeps extremes when downsampling`.
- `e2e/tools/gc-log.spec.ts › drop the G1 log, see the pause chart and a warning`.

**Acceptance criteria:**
- [ ] Charts stay interactive with 100,000 events (decimation applied).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P5.S4 — JVM flags calculator and linter

```yaml
id: P5.S4
requirements: [FR-36]
depends_on: [P2.S1]
parallelizable_with: [P5.S1, P5.S2, P5.S5]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** sizing recommendations and a command-line linter.

**Scope:** in: data file `engine/flags-data.ts` with about 120 common flags, each with a description key, a category, its type, and the JDK versions where it was introduced, deprecated, obsoleted and expired (from the JEPs and release notes; verify each removal while implementing and cite the JEP or JDK bug ID in a comment). Sourcing: the agent may run `java -XX:+UnlockDiagnosticVMOptions -XX:+PrintFlagsFinal -version` on the local JDK 21 and in Docker images 8, 11, 17 and 25 to build a fixture of the existing flags per version, which validates the data. Calculator: inputs are container memory, CPU limit, Java version, GC (auto/G1/ZGC/Parallel/Serial), workload type (web/batch/low-latency) and thread count; outputs are `-XX:MaxRAMPercentage` (or `-Xmx`), metaspace, `MaxDirectMemorySize`, `-Xss` budgeting, `ActiveProcessorCount` when needed, a memory budget breakdown (heap, metaspace, code cache, threads, direct memory, native overhead), and warnings such as a container below 512 MB or JDK 8 builds before 8u191 that lack container support. Linter: tokenise a pasted command line (`java …` or `JAVA_OPTS`), explain each flag, and flag removed, deprecated, duplicated and conflicting flags (`-Xmx` together with `MaxRAMPercentage`, two GC selections, `-XX:+UseConcMarkSweepGC` on 14+).

**Tests:**
- `flags-data.spec.ts › every flag marked as existing in version N appears in the PrintFlagsFinal fixture for N` (and the reverse, for the curated subset).
- `lint.spec.ts › flags CMS as removed on 17 and deprecated on 11`.
- `lint.spec.ts › detects conflicting gc selections and xmx with ram percentage`.
- `calculator.spec.ts › 2 GiB container web workload yields a heap within the expected bounds and a budget summing to the limit`.
- `tokenize.spec.ts › handles quotes and -D properties with spaces`.
- `e2e/tools/jvm-flags.spec.ts › lint a legacy command line for Java 21`.

**Acceptance criteria:**
- [ ] Every removal or deprecation version has a source reference in the data file.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P5.S5 — Class file parser

```yaml
id: P5.S5
requirements: [FR-37]
depends_on: [P5.S1, P2.S1]
parallelizable_with: [P5.S2, P5.S4]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** parse `.class` files per JVMS chapter 4.

**Scope:** in: `tools/class-inspector/engine/class-file.ts` (a `DataView` reader; constant pool with every tag up to `CONSTANT_Package`/`Module`, including the double slot for long and double; access flags per element kind; fields and methods with descriptors decoded to Java-like signatures; attributes: `SourceFile`, `Signature`, `Record`, `PermittedSubclasses`, `NestHost`/`NestMembers`, `InnerClasses`, `EnclosingMethod`, `Module` (requires/exports/opens/uses/provides), `MethodParameters`, `RuntimeVisibleAnnotations` (type names only), `BootstrapMethods` (count), `Deprecated`; unknown attributes are kept as name plus length); version mapping (major 45 → 1.1 … 69 → 25, plus anything newer as `Java ${major - 44}`), with `minor = 0xFFFF` meaning preview features. Errors are robust: truncated or invalid input yields a typed error with an offset.

**Tests:**
- `class-file.spec.ts › maps --release 8, 11, 17, 21 fixtures to 52, 55, 61, 65`.
- `class-file.spec.ts › decodes record components and permitted subclasses`.
- `class-file.spec.ts › parses module-info requires and exports`.
- `class-file.spec.ts › decodes method descriptors to readable signatures`.
- `class-file.spec.ts › truncated file gives an offset error, not a crash`.
- `class-file.spec.ts › output matches javap -v on the fixtures for this/super/interfaces/flags` (`javap` output saved as a fixture by the generator).

**Acceptance criteria:**
- [ ] Zero crashes when fuzzing with 1,000 random truncations and bit flips of the fixtures (the test seeds a deterministic PRNG).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P5.S6 — JAR inspector and class UI

```yaml
id: P5.S6
requirements: [FR-37, FR-7]
depends_on: [P5.S5]
parallelizable_with: [P5.S3]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** the archive analysis and the class and JAR tool UI.

**Scope:** in: unzip in the worker with `fflate` (streaming for large archives); `MANIFEST.MF` parsing (72-byte line continuations, main and per-entry sections); `Multi-Release` handling (`META-INF/versions/N`); minimum and maximum class versions with a histogram; `module-info` and `Automatic-Module-Name`; signed-JAR detection (`.SF`, `.RSA`, `.EC`, `.DSA` files; signature verification is out of scope); Spring Boot fat-JAR layout (`BOOT-INF/classes`, `BOOT-INF/lib/*.jar` recursed one level) and WAR layout (`WEB-INF/lib`); duplicate classes across several dropped JARs (same FQCN, with a "different bytes" flag by CRC); and package split detection. UI: drop one or more `.class`/`.jar`/`.war` files; a tree of entries; a class detail pane (from P5.S5); summary cards; duplicates table. Binary inputs (`accepts: ['binary']`); no paste detector (binary), though files with the `CAFEBABE` magic are routed from the global file drop.

**Tests:**
- `manifest.spec.ts › parses continuation lines and per-entry sections`.
- `jar.spec.ts › multi-release jar reports versioned entries`.
- `jar.spec.ts › signed jar detected`.
- `jar.spec.ts › fat jar nested libraries listed with their class version ranges`.
- `duplicates.spec.ts › same class in two jars with different bytes flagged`.
- `e2e/tools/class-inspector.spec.ts › drop the fat jar and see the nested libraries`.

**Acceptance criteria:**
- [ ] A 150 MB fat JAR is analysed in the worker with progress and cancellation.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).


---

## P6 — Security and operations

**Goal:** certificates, key and CSR generation, CIDR, and the HTTP header and CSP analyzer.

**Exit criteria:** certificate chains from OpenSSL fixtures verify; a generated CSR passes `openssl req -verify`.

**Phase-level tests:** `npm run e2e`, including `e2e/tools/certificates.spec.ts`, `keys.spec.ts`, `cidr.spec.ts` and `headers.spec.ts`.

```mermaid
graph TD
  P6.S1 --> P6.S2
  P6.S2 --> P6.S3
  P6.S4
  P6.S5
```

Parallel groups: {P6.S1, P6.S4, P6.S5}; then P6.S2; then P6.S3.

#### P6.S1 — Certificate fixtures

```yaml
id: P6.S1
requirements: [FR-40, FR-41, NFR-7]
depends_on: [P0.S4]
parallelizable_with: [P6.S4, P6.S5]
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** a complete certificate test set produced by OpenSSL.

**Scope:** in: `fixtures/generators/certs/generate.ps1` (and an equivalent `.sh`) using OpenSSL to create a root CA → intermediate → leaf chain (RSA 2048 leaf, EC P-256 intermediate, RSA 4096 root), an Ed25519 leaf, a leaf with many SANs (DNS, IP, email, URI), an expired certificate, a not-yet-valid one, a SHA-1-signed one (with `-sigopt` or the legacy provider as needed), an RSA 1024 one, and a leaf without SAN; exports PEM, DER, a PKCS#7 bundle, and PKCS#12 with AES-256 (`-keypbe AES-256-CBC -certpbe AES-256-CBC`) and with the legacy algorithms (`-legacy`), using passwords stored in the meta file (test-only, documented as such); and CSRs for comparison. Dates are fixed with `-not_before`/`-not_after` where the OpenSSL version supports it (otherwise the meta file records the actual dates, and the tests use them).

**Tests:**
- `fixtures-certs.spec.ts › all expected files exist with meta`.
- `fixtures-certs.spec.ts › PEM files contain the expected BEGIN markers`.

**Acceptance criteria:**
- [ ] The OpenSSL version is recorded; private keys are clearly test keys under `fixtures/certs/` and contain no real identities.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P6.S2 — Certificate inspector

```yaml
id: P6.S2
requirements: [FR-40, FR-5]
depends_on: [P6.S1, P2.S1]
parallelizable_with: [P6.S4, P6.S5]
tier: T1
effort: high
models:
  claude-code: claude-opus-5-5
  codex: gpt-6.2-astra
  gemini: gemini-3.1-pro-preview
```

**Goal:** parse, explain and verify certificates locally.

**Scope:** in: engine over `pkijs`/`asn1js` for input detection (one or more PEM blocks, DER by sniffing, PKCS#7 `.p7b`, PKCS#12 with a password); certificate details (version, serial in hex, subject and issuer RDNs in RFC 4514 form, validity with a remaining-time badge, public key algorithm and size or curve, signature algorithm, extensions decoded: SAN, Key Usage, Extended Key Usage, Basic Constraints, SKI/AKI, CRL Distribution Points, AIA, Certificate Policies, and unknown OIDs shown raw); SHA-1 and SHA-256 fingerprints; chain building (by AKI/SKI and then by issuer DN), ordering and signature verification of each link through WebCrypto (RSA PKCS#1 v1.5, RSA-PSS, ECDSA; Ed25519 where supported, otherwise "not verifiable in this browser"); warnings from FR-40; and "matches private key" when a key is supplied (comparing public keys). PKCS#12 with legacy algorithms (RC2, 3DES) needs in-house decryption if `pkijs` does not support it: implement RC2-CBC and use 3DES through a minimal pure-TypeScript DES, or show an explicit "legacy PKCS#12 not supported" message. Decide this during the task, log it in DECISIONS.md, and test either outcome. The tool is `sensitive: true`. Detector: `-----BEGIN CERTIFICATE-----`, `PKCS7` or `ENCRYPTED PRIVATE KEY` markers.

**Tests:**
- `parse.spec.ts › decodes subject, issuer, SAN and key usage of the multi-SAN fixture`.
- `chain.spec.ts › orders a shuffled chain and verifies every link`.
- `chain.spec.ts › tampered signature fails verification`.
- `pkcs12.spec.ts › opens the AES-256 PKCS#12 with its password and rejects a wrong password`.
- `pkcs12.spec.ts › legacy PKCS#12 behaves as decided in DECISIONS`.
- `warnings.spec.ts › expired, not-yet-valid, SHA-1, RSA-1024 and no-SAN fixtures each raise their warning`.
- `fingerprints.spec.ts › match openssl x509 -fingerprint output stored in meta`.
- `e2e/tools/certificates.spec.ts › paste the chain, see it ordered and verified`.

**Acceptance criteria:**
- [ ] No password or private key is stored in history or the URL.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P6.S3 — Key and CSR generator

```yaml
id: P6.S3
requirements: [FR-41]
depends_on: [P6.S2]
parallelizable_with: []
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** generate key pairs and CSRs locally.

**Scope:** in: WebCrypto key generation (RSA 2048/3072/4096 with `RSASSA-PKCS1-v1_5` or PSS; ECDSA P-256/P-384; Ed25519 when `crypto.subtle.generateKey({name:'Ed25519'})` succeeds, otherwise the option is disabled with an explanation); PEM export (PKCS#8 private key, SPKI public key, and optionally an encrypted PKCS#8 with PBES2/AES-256 and a passphrase); a CSR builder through `pkijs` (subject fields, SAN entries of DNS, IP and email types, optional key usage and EKU extension requests) signed with the generated key; and a JWK export. UI with strong warnings: the key exists only in this tab; nothing is persisted; the tool is `sensitive: true` and never offered for sharing.

**Tests:**
- `generate.spec.ts › generates RSA and EC keys and exports PKCS#8 and SPKI PEM`.
- `csr.spec.ts › CSR parses back with pkijs and carries the SAN extension request`.
- `csr.spec.ts › CSR signature verifies with the embedded public key`.
- `encrypted-pkcs8.spec.ts › round-trips with the passphrase`.
- interop: `scripts/verify-csr.spec.ts › openssl req -verify accepts generated CSRs` (runs OpenSSL when it is on `PATH`; on CI install it, or mark it as a phase-level check; never silently skip: if OpenSSL is missing, the test fails with a clear message).
- `e2e/tools/keys.spec.ts › generate EC key and CSR, download both`.

**Acceptance criteria:**
- [ ] The share action is absent from this tool.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P6.S4 — CIDR calculator

```yaml
id: P6.S4
requirements: [FR-43, FR-5]
depends_on: [P2.S1]
parallelizable_with: [P6.S1, P6.S2, P6.S5]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** IPv4 and IPv6 subnet arithmetic with cloud reservations.

**Scope:** in: engine on `bigint` for both families: parsing (IPv4 dotted, IPv6 with `::` compression and embedded IPv4, zone IDs rejected with a message), canonical output (RFC 5952), network, broadcast (IPv4), mask, wildcard, first and last usable host, host count (RFC 3021 `/31` and `/32`; RFC 6164 `/127`), contains, overlap, split into N or by a target prefix, list summarisation (aggregation of a list into a minimal set of CIDRs), subtraction (a block minus sub-blocks), and classification (private RFC 1918, CGNAT 100.64/10, loopback, link-local, ULA `fc00::/7`, documentation ranges, multicast). Cloud view: usable addresses after reservations for AWS (first four and the last), Azure (first four and the last) and GCP (network, gateway, second-to-last and broadcast), with links to the providers' documentation pages in the i18n text (no fetches). UI: a calculator, a subnet planner (split with a table and copy as CSV/Markdown) and an overlap checker for a pasted list.

**Tests:**
- `ipv4.spec.ts › 10.0.0.0/8 details and /31 /32 semantics`.
- `ipv6.spec.ts › canonical form per RFC 5952 examples`.
- `ipv6.spec.ts › /127 has two usable addresses per RFC 6164`.
- `split.spec.ts › split /16 into 4 and by /20`.
- `summarise.spec.ts › aggregates adjacent blocks and removes contained ones`.
- `cloud.spec.ts › AWS /28 yields 11 usable addresses, Azure 11, GCP 12`.
- `e2e/tools/cidr.spec.ts › plan a VPC split and copy the table`.

**Acceptance criteria:**
- [ ] Detector recognises IPv4 and IPv6 CIDR strings and lists of them.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P6.S5 — HTTP header and CSP analyzer

```yaml
id: P6.S5
requirements: [FR-44, FR-5]
depends_on: [P2.S1]
parallelizable_with: [P6.S1, P6.S2, P6.S4]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** grade security headers and explain CSP.

**Scope:** in: a raw header parser (status line optional; multiple `Set-Cookie`; folded lines; also accepts the "Copy response headers" output of Chrome and Firefox DevTools); rules with severity, explanation key and fix suggestion for HSTS (`max-age` ≥ 1 year, `includeSubDomains`, `preload` requirements), CSP (presence, `Content-Security-Policy-Report-Only` treated as not enforced), X-Frame-Options vs CSP `frame-ancestors`, X-Content-Type-Options, Referrer-Policy, Permissions-Policy (syntax), COOP/COEP/CORP, CORS headers (`*` with credentials), cache headers on sensitive responses, information-leak headers (`Server` with a version, `X-Powered-By`), and cookies (`Secure`, `HttpOnly`, `SameSite`, the `__Host-` prefix rules); a CSP parser (directives, sources, keywords, nonces and hashes, fallbacks through `default-src`) with warnings for `unsafe-inline` (and the note that it is ignored when a nonce or hash is present in CSP3), `unsafe-eval`, `*` or `https:` scheme sources, missing `object-src`/`base-uri`/`frame-ancestors`/`form-action`, `strict-dynamic` semantics, and deprecated directives (`block-all-mixed-content`, `plugin-types`, `report-uri` vs `report-to`); and an overall grade A–F computed from weighted rules (documented in the UI). Detector: several `Name: value` lines including at least one known response header.

**Tests:**
- `headers-parser.spec.ts › parses multiple Set-Cookie and folded lines`.
- `csp.spec.ts › default-src fallback per directive`.
- `csp.spec.ts › unsafe-inline ignored note when a nonce is present`.
- `rules.spec.ts › HSTS short max-age and missing includeSubDomains`.
- `rules.spec.ts › cookie __Host- prefix requires Secure, Path=/ and no Domain`.
- `grade.spec.ts › DevBench's own CSP gets an A (minus the meta-tag limitations explained)`.
- `e2e/tools/headers.spec.ts › paste headers, see grade and fixes`.

**Acceptance criteria:**
- [ ] Every warning has a translated explanation and a fix in all six languages.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

---

## P7 — Data and workflow

**Goal:** SQL plans, Hibernate logs, curl conversion, tool chaining and local history.

**Exit criteria:** all tools registered; chaining works end to end across at least three tools; history respects the opt-in rule.

**Phase-level tests:** `npm run e2e`, including `e2e/tools/sql-plan.spec.ts`, `hibernate-log.spec.ts`, `curl.spec.ts`, `e2e/core/chaining.spec.ts` and `history.spec.ts`.

```mermaid
graph TD
  P7.S1
  P7.S2
  P7.S3
  P7.S4 --> P7.S5
```

Parallel groups: {P7.S1, P7.S2, P7.S3, P7.S4}; then P7.S5.

#### P7.S1 — SQL execution plan viewer

```yaml
id: P7.S1
requirements: [FR-38, FR-5]
depends_on: [P2.S1, P0.S4]
parallelizable_with: [P7.S2, P7.S3, P7.S4]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** readable PostgreSQL and Oracle plans with hotspots.

**Scope:** in: fixtures: `fixtures/generators/sql/` starts `postgres:17` in Docker, loads a small schema with generated data (100k+ rows, with skewed distributions to provoke estimate errors), and captures `EXPLAIN`, `EXPLAIN (ANALYZE, BUFFERS)`, `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` for about 10 queries (joins of each type, sort, aggregate, CTE, subplan, parallel workers, index-only scans); Oracle fixtures are synthetic per DECISIONS #15 (`DBMS_XPLAN.DISPLAY` and `DISPLAY_CURSOR` with `ALLSTATS LAST`, including the predicate information section). Engine: a Postgres text parser (indentation tree, `->`, costs, actual time and rows and loops, buffers, `Workers Planned/Launched`, `InitPlan`/`SubPlan`), a JSON parser, and an Oracle table parser (Id with `*`, Operation indentation, Name, Rows/E-Rows/A-Rows, Cost, Time, predicates by Id); analysis of exclusive (self) time = total × loops − children (with the parallel-worker caveat explained), the top N nodes by self time or cost, seq/full scans on large estimated row counts, and estimate vs actual ratio > 10× or < 0.1×. UI: a collapsible tree with bars for self-time share, a node detail pane, and a list of issues. SQL text formatted with `sql-formatter` when provided. Detector: `QUERY PLAN`, `->  Seq Scan`, `Plan hash value`, or JSON with a `Plan` key.

**Tests:**
- `pg-text.spec.ts › parses every Postgres text fixture into a tree matching the JSON fixture of the same query` (node types and actual rows equal).
- `pg-json.spec.ts › parses parallel workers and subplans`.
- `oracle.spec.ts › parses DISPLAY_CURSOR ALLSTATS LAST with predicates`.
- `self-time.spec.ts › self time sums to the root total within rounding for non-parallel plans`.
- `issues.spec.ts › flags the skewed-estimate query`.
- `e2e/tools/sql-plan.spec.ts › paste an ANALYZE plan and see the slowest node`.

**Acceptance criteria:**
- [ ] If Docker is not available when generating fixtures, write STOP.md.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P7.S2 — Hibernate SQL log formatter

```yaml
id: P7.S2
requirements: [FR-39, FR-5]
depends_on: [P2.S1, P0.S4]
parallelizable_with: [P7.S1, P7.S3, P7.S4]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** inline bound parameters and spot repeated statements.

**Scope:** in: fixtures from `fixtures/generators/hibernate/`: two tiny Maven apps (Hibernate 5.6 and the latest 6.x/7.x line, with H2 in memory) that run inserts, selects with joins, a lazy-loading N+1 loop, and batch updates, logging with `org.hibernate.SQL=DEBUG` plus the version-specific binder category at `TRACE`; one more run wrapped in p6spy and one with datasource-proxy (`SLF4JQueryLoggingListener`). Engine: log-line parsers for each format (Logback default pattern prefix tolerant), statement and parameter association (by thread and order, including batches), parameter rendering per JDBC type (strings and dates quoted with escaping, numbers and booleans as they are, `null`, binary as `X'..'` truncated), formatting through `sql-formatter`, and grouping by normalised statement with counts and an N+1 hint (the same statement repeated more than 10 times with different parameters within a short window). UI: input editor, list of executed statements with inlined SQL and copy, and a groups table. Detector: `org.hibernate.SQL`, `binding parameter`, `p6spy` or `Query:[` patterns.

**Tests:**
- `parse-h5.spec.ts › associates BasicBinder parameters with their statement`.
- `parse-h6.spec.ts › parses jdbc.bind lines including batch`.
- `p6spy.spec.ts › parses p6spy statement lines`.
- `datasource-proxy.spec.ts › parses Query and Params arrays`.
- `render.spec.ts › quotes and escapes strings and timestamps per type`.
- `n-plus-one.spec.ts › flags the lazy-loading loop in the fixture`.
- `e2e/tools/hibernate-log.spec.ts › shows inlined SQL for the Hibernate 6 fixture`.

**Acceptance criteria:**
- [ ] Every fixture parses with zero unassociated parameters.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P7.S3 — curl converter

```yaml
id: P7.S3
requirements: [FR-45, FR-5]
depends_on: [P2.S1]
parallelizable_with: [P7.S1, P7.S2, P7.S4]
tier: T2
effort: high
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** curl ↔ fetch and Java HTTP clients.

**Scope:** in: tokenisers for POSIX shell (single and double quotes, `$'...'`, backslash continuations), Windows `cmd` (`^` escapes and continuations, as in Chrome's "Copy as cURL (cmd)") and PowerShell (backtick continuations, `curl.exe`); a curl option model covering `-X`, `-H`, `-d`/`--data`/`--data-raw`/`--data-binary`/`--data-urlencode`, `--json`, `-F` (fields and `@file` noted as a placeholder), `-u`, `-b`, `-A`, `-e`, `-k`, `-L`, `--compressed`, `-G`, `--url`, `-I`, and `--max-time`; unsupported options are listed in the UI; generators for `fetch` (JS), Java 11+ `HttpClient` (with a body publisher and headers), Spring `RestTemplate`, `WebClient`, and `RestClient` (Spring 6.1+), each as a compilable snippet with imports; and the reverse conversion from a `fetch(...)` call (from DevTools "Copy as fetch") to curl. Authorization and cookies are handled as secrets: masked in the preview unless the user reveals them; the tool is `sensitive: true`. Detector: a line starting with `curl ` or `curl.exe `, or `fetch("http`.

**Implementation notes:** add a dev-time compile check: `fixtures/generators/curl-compile/` is a Maven project with `spring-web` and `spring-webflux` dependencies, and the test writes the generated snippets for a corpus of about 20 curl commands into classes and runs `mvn -q -o compile` (offline once the dependencies are cached; the first run may download).

**Tests:**
- `tokenize.spec.ts › posix, cmd and powershell copies of the same Chrome request yield identical models`.
- `options.spec.ts › data-urlencode, -G and --json semantics`.
- `generate-fetch.spec.ts › snapshot for the corpus`.
- `generate-java.spec.ts › generated HttpClient, RestTemplate, WebClient and RestClient compile` (Maven compile check).
- `reverse.spec.ts › fetch to curl round trip keeps method, headers and body`.
- `e2e/tools/curl.spec.ts › paste Chrome cmd curl and copy the RestClient code`.

**Acceptance criteria:**
- [ ] Generated Java compiles with JDK 21 for every corpus entry.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P7.S4 — Tool chaining ("Send to…")

```yaml
id: P7.S4
requirements: [FR-10]
depends_on: [P2.S1, P2.S3, P2.S8]
parallelizable_with: [P7.S1, P7.S2, P7.S3]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** hand outputs from one tool to another in memory.

**Scope:** in: `core/chaining/` with a `ChainService` that computes compatible targets from `produces` → `accepts` (`text` is accepted by every text tool; specific kinds rank first); a `Send to…` menu component added to `tool-page` outputs; a handoff through `PendingInputService` (P1.S7), plus an optional "Compare in diff" that fills both sides of P2.S8 when invoked twice; and a back-navigation breadcrumb showing the chain. Update every existing tool's `produces` and output actions to use the menu.

**Tests:**
- `chain.service.spec.ts › specific kinds rank above text targets`.
- `chain.service.spec.ts › sensitive outputs are handed over in memory and never touch the URL`.
- `send-to-menu.component.spec.ts › lists compatible tools by translated title`.
- `e2e/core/chaining.spec.ts › decoder → json-yaml → diff chain works`.

**Acceptance criteria:**
- [ ] Every tool with a text output has the menu (checked by a registry test that inspects the components' metadata or a manifest).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P7.S5 — Local history (opt-in)

```yaml
id: P7.S5
requirements: [FR-9, FR-4]
depends_on: [P7.S4]
parallelizable_with: []
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** opt-in persistence of recent inputs in IndexedDB.

**Scope:** in: `core/history/` (a small IndexedDB wrapper, database `devbench`, store `history` with an index on `toolId`, entries `{id, toolId, createdAt, title, state}`; a cap per tool, default 20 and maximum 100, evicting the oldest first); settings (global enable flag, off by default; a per-tool toggle for sensitive tools, off by default; cap); a history panel inside each tool (restore, delete, clear the tool); a settings page section (clear all, export JSON, import JSON with schema validation); and palette actions "Clear history" and "Open history". Saving happens through the `ToolStateService` on a user action (run, or on blur with a debounce), never on every keystroke.

**Tests:**
- `history.store.spec.ts › nothing is written while disabled` (`fake-indexeddb`).
- `history.store.spec.ts › caps per tool evicting oldest`.
- `history.store.spec.ts › sensitive tools are excluded unless enabled per tool`.
- `export-import.spec.ts › round-trip and rejects an invalid schema`.
- `e2e/core/history.spec.ts › enable, run a tool, reload, restore from history; disable clears nothing until clear is pressed`.

**Acceptance criteria:**
- [ ] With history disabled, IndexedDB has no `devbench` database after using every tool (E2E check).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

---

## P8 — Release

**Goal:** audit and polish, then publish on GitHub Pages.

**Exit criteria:** every route passes axe in both themes; budgets hold; documentation complete; the Pages workflow produces a working site (the user pushes and enables Pages).

**Phase-level tests:** `npm run e2e` (full), `npm run check:i18n`, `npm run check:licenses`, `npm run build` with budgets.

```mermaid
graph TD
  P8.S1 --> P8.S3
  P8.S2 --> P8.S3
```

P8.S1 and P8.S2 can run in parallel.

#### P8.S1 — Accessibility and i18n audit

```yaml
id: P8.S1
requirements: [NFR-4, NFR-5, FR-2]
depends_on: [P7.S5, P7.S1, P7.S2, P7.S3, P6.S3, P6.S4, P6.S5, P5.S3, P5.S4, P5.S6, P4.S3, P4.S5, P4.S6, P3.S4, P3.S5, P2.S7]
parallelizable_with: [P8.S2]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** zero serious accessibility issues and a translation quality pass.

**Scope:** in: `e2e/audit/a11y.spec.ts` looping over every registry route in both themes, with each tool loaded with its sample input (an `example` per tool, added if any is missing, behind a "Load example" button that every tool must have); keyboard-only walkthroughs for the five most complex tools; a translation review (consistent terminology glossary in `docs/i18n-glossary.md`, no English leftovers in non-English files, except technical tokens listed in an allow-list file); and `Intl` formatting checks for numbers and dates in all locales.

**Tests:**
- `e2e/audit/a11y.spec.ts › every route has no serious or critical axe violations in light and dark`.
- `i18n-leftovers.spec.ts › non-English files contain no value identical to English except allow-listed tokens`.
- `examples.spec.ts › every registered tool provides a load-example action`.

**Acceptance criteria:**
- [ ] The glossary covers at least 40 recurring terms across the six languages.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P8.S2 — Performance and large-input audit

```yaml
id: P8.S2
requirements: [NFR-3, FR-7, NFR-8]
depends_on: [P7.S5, P7.S1, P7.S2, P7.S3, P6.S3, P6.S4, P6.S5, P5.S3, P5.S4, P5.S6, P4.S3, P4.S5, P4.S6, P3.S4, P3.S5, P2.S7]
parallelizable_with: [P8.S1]
tier: T2
effort: medium
models:
  claude-code: claude-sonnet-5-5
  codex: gpt-6.2-sol
  gemini: gemini-3.8-flash
```

**Goal:** budgets, lazy loading and large-file behaviour verified across the app.

**Scope:** in: a bundle report (`scripts/bundle-report.mjs` from `stats.json`: the initial size, and each tool chunk's size against NFR-3, failing over budget); a check that no tool's chunk is in the initial bundle; `e2e/audit/large-inputs.spec.ts` (50 MB log for the stack-trace tool, a 30 MB thread dump, a 200 MB GC log generated by repeating a fixture in the test, a 150 MB JAR: each verifies progress, cancel, no long task over 200 ms, and memory that does not grow unbounded after closing the tool, checked through `performance.measureUserAgentSpecificMemory` where available, otherwise skipped with a logged reason); and an offline full-route walk after the service worker installs.

**Tests:**
- `scripts/bundle-report.spec.ts › fails when a chunk exceeds the budget` (synthetic stats).
- `e2e/audit/large-inputs.spec.ts` (as described).
- `e2e/audit/offline-all.spec.ts › every route works offline after warm-up`.

**Acceptance criteria:**
- [ ] The NFR-3 budgets are met, or each exception is justified in DECISIONS.md with a stop for the user's approval if the initial bundle exceeds 350 kB gzip.

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).

#### P8.S3 — Documentation and publishing readiness

```yaml
id: P8.S3
requirements: [NFR-9, NFR-1, FR-11]
depends_on: [P8.S1, P8.S2]
parallelizable_with: []
tier: T3
effort: low
models:
  claude-code: claude-haiku-5-5
  codex: gpt-6-luna
  gemini: gemini-3.5-flash
```

**Goal:** documentation and a ready-to-push repository.

**Scope:** in: `README.md` (what it is, the privacy model and how to verify it, the tool list with screenshots generated by Playwright into `docs/screenshots/`, running locally, and deploying to GitHub Pages: create the repository, push, Settings → Pages → Source: GitHub Actions); `docs/adding-a-tool.md` finalised; `CONTRIBUTING.md`; `LICENSE` (MIT, DECISIONS #18); `SECURITY.md` (how to report, and the threat model summary); `CHANGELOG.md` starting at `1.0.0`; and the version bumped to `1.0.0`. A final `npm run build` produces `dist/devbench/browser` with `404.html` and `.nojekyll` as the Pages workflow does (script `npm run build:pages`). Out: pushing, creating the repository, or enabling Pages (the user does those).

**Tests:**
- `docs-links.spec.ts › every relative link in README and docs resolves to an existing file`.
- `screenshots.spec.ts` (Playwright) › generates one screenshot per tool in light theme.
- smoke: `npm run build:pages` output contains `index.html`, `404.html`, `.nojekyll`, `ngsw.json` and `manifest.webmanifest`.

**Acceptance criteria:**
- [ ] README explains every step the user must do manually (repository, push, Pages settings).

**Definition of done:**
- [ ] All tests listed above pass.
- [ ] The full unit test suite of the whole project passes (no regressions).
- [ ] Build (`npm run build`), lint (`npm run lint`) and `npm run check:i18n` pass.
- [ ] Acceptance criteria met.
- [ ] PROGRESS.md updated. No git command that changes the repository was run by the agent: the orchestrator commits (DECISIONS #12, #20).
