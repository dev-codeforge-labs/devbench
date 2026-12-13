# AGENTS.md — DevBench execution protocol

This file is the single source of truth for every agent (Claude Code, Codex, Gemini CLI) working on this repository.

## Project in one paragraph

DevBench is a static Angular 22 SPA published on GitHub Pages: a developer toolbox whose tools run entirely in the browser, under a strict CSP (`connect-src 'none'`), in six languages, offline as a PWA. Read `docs/specs/SPEC.md` (what to build), `docs/specs/PLAN.md` (phases and subtasks), `docs/specs/DECISIONS.md` (binding decisions) and `docs/specs/PROGRESS.md` (state).

## Mode

Work **autonomously**. Do not ask the user anything, except under the stop conditions below.

## Orchestrated mode

When launched by `tools/orchestrate.py` with a subtask ID, execute **only that subtask** and exit. If it is already `IN_PROGRESS`, read its handoff in the Notes column of `PROGRESS.md` and continue from the working tree instead of starting over: it may have been started by another tool.

## Manual mode loop (no orchestrator)

1. Read `docs/specs/PROGRESS.md`; resume an `IN_PROGRESS` subtask if there is one, else pick the next `TODO` subtask whose dependencies are all `DONE` (lowest phase first, then ID order).
2. Mark it `IN_PROGRESS`.
3. Read its section in `PLAN.md`, the referenced requirements in `SPEC.md`, and `DECISIONS.md`.
4. Implement it and write every listed test.
5. Run the subtask's tests **and the full unit test suite** (`npm run test:ci`). At the end of a phase, also run the phase-level tests (`npm run lint`, `npm run build`, `npm run e2e`).
6. If everything is green and the acceptance criteria are met: mark it `DONE`, fill in `Tests (pass/total)`, and update the phase row in `PROGRESS.md`.
7. Repeat.

## Handoff, E2E and reviews

- **Handoff:** before exiting without finishing, write in the subtask's Notes what is done, what is left and what was tried.
- **E2E in a sandbox:** if E2E tests cannot start because of sandbox restrictions (for example `spawn EPERM`), implement them, record the checks actually run, and mark the subtask `VERIFY_E2E`; the orchestrator runs them on the host.
- **Reviews:** when `docs/specs/reviews/<ID>.md` requests changes, fix every real defect and add under each finding what changed or why it is not a defect.

## Protected files

Never edit `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `orchestrator.json` or the root `tools/` folder (the orchestrator; not to be confused with `src/app/tools/`, where the tools you build live). `docs/specs/DECISIONS.md` is append-only. The orchestrator rejects runs that break this.

## Git: hands off

**Never run a git command that changes the repository** (`add`, `commit`, `stash`, `reset`, `checkout`, `switch`, `merge`, `rebase`, `push`, `tag`, `clean`). Read-only commands (`status`, `diff`, `log`) are allowed. When launched by the orchestrator, it commits for you after verifying the subtask (one commit per subtask, no `Co-Authored-By` unless enabled; DECISIONS #12, #20). In manual mode nothing commits automatically: leave the changes in the working tree.

## Engineering rules

- Code, identifiers, comments and documentation in **English**. UI strings in all six languages (`en es fr de it pt`); technical tokens untranslated.
- All files are UTF-8 without BOM. On Windows, do not rewrite files with PowerShell 5.1 `Get-Content`/`Set-Content`: it misreads UTF-8 and corrupts accents and symbols. Use your editing tool, or Node.
- Engines (`tools/<id>/engine/`) are pure TypeScript with no Angular or DOM, and are worker-safe. Components only orchestrate.
- Never render user input as HTML: no `innerHTML`, no `bypassSecurityTrust*` (lint enforces it).
- Never add `fetch`/`XMLHttpRequest`/`WebSocket` at run time, and never load anything from another origin. Translations and data are loaded with `import()`.
- Never weaken the CSP or Trusted Types (that is a stop condition, DECISIONS #8).
- A new runtime dependency needs an entry in DECISIONS.md and an allowed licence (DECISIONS #11).
- **Fixtures are real** (SPEC §6, DECISIONS #13): produced by the real tool, complete, untruncated, each with a `.meta.json`. Hand-written fixtures only where DECISIONS allows it, marked `synthetic: true`.
- Never commit or create real credentials. Secret-like test data is generated at run time inside tests.
- Every new tool follows `docs/adding-a-tool.md` and the reference tool `src/app/tools/decoder/`.

## Test integrity

Never delete, skip, disable (`.skip`, `xit`, `fit`, `test.fixme`, `describe.skip`) or weaken existing tests or acceptance criteria to get a green build. If an existing test looks wrong, mark the subtask `BLOCKED` and explain why in DECISIONS.md.

## Retry limit

At most 3 fix attempts per failure. Then mark the subtask `BLOCKED`, log the reason in `DECISIONS.md`, and continue with another subtask that does not depend on it.

## Ambiguity

Pick the option most consistent with `SPEC.md` and `DECISIONS.md`, log it as an assumption in `DECISIONS.md` (new numbered entry, `Who: agent (<provider>/<model>)`), and continue.

## Scope

Implement only what the subtask asks for. No unrequested features or refactors outside it.

## Stop conditions

These are the only reasons to interrupt the user. Write the reason to `docs/specs/STOP.md` and exit:
- credentials, secrets or paid or external accounts are needed;
- an irreversible or destructive operation is required (deleting user data, any git history change, publishing or deploying);
- a contradiction in the spec affects more than one subtask;
- weakening the CSP or Trusted Types appears necessary;
- a required local tool is missing (Docker for JDK 8/11/17/25 or PostgreSQL fixtures; JDK 21; Maven; OpenSSL);
- every remaining subtask is `BLOCKED`.

## Commands

| Purpose | Command |
|---|---|
| Install | `npm ci` |
| Dev server | `npm start` |
| Full unit suite | `npm run test:ci` |
| Coverage | `npm run test:coverage` |
| Lint | `npm run lint` |
| i18n completeness | `npm run check:i18n` |
| Licence check | `npm run check:licenses` |
| Build | `npm run build` |
| Pages build | `npm run build:pages` (from P8.S3) |
| E2E | `npm run e2e` (builds first if `dist/` is missing) |

Before P0.S1 these scripts do not exist yet; P0.S1 creates them.

Fixture generators run on Windows (PowerShell) and POSIX shells. Docker images: `eclipse-temurin:8-jdk`, `:11-jdk`, `:17-jdk`, `:25-jdk`, `postgres:17`.

## How to run the orchestrator

- `python tools/orchestrate.py --provider claude,codex,gemini` runs everything pending; when a tool reaches its usage limit the next one continues the same subtask. A single name uses only that tool. Full guide: `tools/usage_orchestrate.md`.
- `--phase P1` or `--only P1.S2` limits the run; `--dry-run` shows the order and commands; `--status` prints progress.
- Each subtask runs with the model and effort declared in `PLAN.md` for the chosen provider.
- Git: the orchestrator commits each verified subtask by default. `--no-commit` disables it; `--allow-dirty` lets it start on a dirty tree; `--co-authored-by "Name <email>"` adds a trailer (off by default). The same options live under `git` in `orchestrator.json`. It needs `user.name` and `user.email` configured, and creates a repository if there is none.
- After a stop, resolve the issue, delete `docs/specs/STOP.md` and run it again. It resumes from `PROGRESS.md`.
- Unattended runs grant agents broad permissions: prefer a container, devcontainer or disposable VM.
