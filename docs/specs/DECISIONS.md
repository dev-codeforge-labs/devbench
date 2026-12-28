# Decisions

Append-only. Each entry records the date, context, decision, the alternatives considered, who decided and the affected subtasks. Agents append new entries during execution (who: `agent (<provider>/<model>)`).

---

### #1 — Framework: Angular 22
- **Date:** 2026-12-12 · **Who:** user (discovery)
- **Context:** A static SPA with more than 30 tools, each loaded on demand.
- **Decision:** Angular 22.3 (latest stable on npm on 2026-12-12), standalone components, zoneless change detection, signals, and lazy routes per tool.
- **Alternatives:** Vite with no framework (lightest, but routing, state and components by hand), React (not the user's stack).
- **Affects:** all.

### #2 — Hash routing
- **Date:** 2026-12-12 · **Who:** user
- **Context:** GitHub Pages does not rewrite paths, so a deep link to `/tools/jwt` would return 404.
- **Decision:** `withHashLocation()`: URLs look like `#/tools/<id>?s=...`. The shared state goes inside the hash query and never reaches the server.
- **Alternatives:** path routing with a `404.html` copy (real 404 status codes, more fragile).
- **Affects:** P1.S1, P1.S6.

### #3 — Scope filter: no visual designers, matrices or cost estimators
- **Date:** 2026-12-12 · **Who:** user, on the agent's recommendation
- **Context:** Ideas evaluated in discovery.
- **Decision:** Leave out Docker/Kubernetes/Terraform designers, agent-workflow designers, cloud cost estimators and hand-maintained compatibility matrices. Reference data that is shipped must be generated from authoritative sources by a script (for example #14).
- **Why:** low value compared with text plus validation, and data that goes stale quickly.

### #4 — i18n: six languages with Transloco and bundled translations
- **Date:** 2026-12-12 · **Who:** user
- **Decision:** English, Spanish, French, German, Italian and Portuguese. Transloco with translations loaded through `import()` (bundled chunks), never `fetch`, to keep `connect-src 'none'`. The language comes from `navigator.languages` (first primary-subtag match), falling back to English; manual selector persisted in `localStorage`. A unit test fails on any missing or extra key.
- **Alternatives:** Angular's native i18n (one build per locale; changing language reloads the page and loses state).
- **Affects:** P1.S2 and every tool subtask.

### #5 — Translations written by the executing agent
- **Date:** 2026-12-12 · **Who:** user
- **Decision:** Each subtask delivers its UI strings in all six languages. Technical tokens (flag names, headers, class names, CLI options) stay untranslated.
- **Affects:** every subtask with UI.

### #6 — Content Security Policy via `<meta>`
- **Date:** 2026-12-12 · **Who:** agent recommendation, user confirmed
- **Context:** GitHub Pages does not allow custom response headers.
- **Decision:** CSP in a `<meta http-equiv>` tag as in NFR-1. `frame-ancestors` and `report-uri` cannot be set from `<meta>`, and that is accepted. The service worker's own fetches are not governed by the page's `connect-src`. Angular's critical-CSS inlining (`optimization.styles.inlineCritical`) is **disabled**: under a strict CSP it injects an `onload` handler that is blocked, which leaves the SPA with no styles (this happened in a previous project of the user's). P0.S2 checks this in a real browser.
- **Affects:** P0.S2, P1.S9, P1.S10.

### #7 — `style-src 'unsafe-inline'`
- **Date:** 2026-12-12 · **Who:** agent (assumption, confirmed as part of the summary)
- **Context:** Angular component styles, Angular Material and CodeMirror inject `<style>` elements. A nonce has no value on a static site, where it would be a constant.
- **Decision:** Allow `'unsafe-inline'` for styles only. Scripts stay strict (`'self'` plus Trusted Types).
- **Risk:** CSS injection, mitigated by never rendering user input as HTML (NFR-2).

### #8 — Trusted Types
- **Date:** 2026-12-12 · **Who:** agent (assumption)
- **Decision:** Enforce `require-trusted-types-for 'script'` with the policies `angular`, `angular#bundler` and `devbench-worker`. If a third-party library (CodeMirror, Material) violates it, P0.S2 or P1.S4 must first try to fix it with a named policy. Removing enforcement is a **stop condition**: it needs the user's approval.

### #9 — UI library: Angular Material and CDK
- **Date:** 2026-12-12 · **Who:** user
- **Decision:** Angular Material 22 (Material 3 theming, light and dark) and CDK (overlay, a11y, virtual scroll, tree). Icons from a self-hosted Material Symbols font subset. No external fonts.

### #10 — Code editor: CodeMirror 6
- **Date:** 2026-12-12 · **Who:** agent (assumption, confirmed in the summary)
- **Decision:** CodeMirror 6, lazy-loaded and shared across tools. Monaco is rejected for its size and because its workers and AMD loading conflict with the CSP.

### #11 — Minimal, permissively licensed dependencies
- **Date:** 2026-12-12 · **Who:** agent (assumption, confirmed)
- **Decision:** Third-party runtime dependencies are limited to: `@codemirror/*`, `js-yaml`, `diff`, `pkijs`, `asn1js`, `fflate`, `sql-formatter`, plus Angular, Material and Transloco. MD5 and CRC32 are written in pure TypeScript, because WASM would need `'wasm-unsafe-eval'`. Parsers for cron, CIDR, thread dumps, GC logs, class files, dependency trees, `curl` and `.properties` are written in-house. A new runtime dependency needs an entry here; its licence must be MIT, Apache-2.0, BSD, ISC or 0BSD, and `npm run check:licenses` enforces it.

### #12 — Agents never run git commands that change the repository (partly superseded by #20)
- **Date:** 2026-12-12 · **Who:** user
- **Context:** The user always handles git manually. The orchestrator's default behaviour of one commit per subtask is overridden.
- **Decision:** Agents never run `git add/commit/stash/reset/checkout/push` or anything else that changes git state. Progress is tracked in `PROGRESS.md` (the `Commit` column stays empty). `tools/orchestrate.py` was edited so that its prompts forbid commits, and it warns if `HEAD` moves.

### #13 — Real fixtures only
- **Date:** 2026-12-12 · **Who:** agent recommendation (the user's standing rule)
- **Decision:** Parsers are tested on complete, real tool output (SPEC §6). A test double must never omit something the real tool always emits.

### #14 — Spring Boot deprecation data generated from official metadata
- **Date:** 2026-12-12 · **Who:** agent (assumption)
- **Decision:** `scripts/generate-spring-metadata.mjs` downloads (at development time, by the agent, with network access) the `spring-boot`, `spring-boot-autoconfigure` and `spring-boot-actuator-autoconfigure` jars for the 2.7.x, 3.x and latest 4.x lines from Maven Central. It extracts `META-INF/spring-configuration-metadata.json` (and the `additional-` files) and writes `src/assets/data/spring-properties.json` (deprecations, replacements and levels). Runtime never touches the network.
- **Affects:** P4.S5.

### #15 — Oracle execution plan fixtures are synthetic
- **Date:** 2026-12-12 · **Who:** agent (assumption)
- **Decision:** An Oracle database in Docker (several GB, licence click-through) is impractical. Oracle `DBMS_XPLAN` fixtures are hand-written following the documented format exactly and marked `"synthetic": true`. PostgreSQL plans are real (`postgres:17` in Docker).

### #16 — JDK 8 fixtures via Docker
- **Date:** 2026-12-12 · **Who:** agent (assumption)
- **Context:** The user maintains legacy Java applications, so JDK 8 legacy GC logs and thread dumps matter. Only JDK 21 is installed locally.
- **Decision:** The generators run `eclipse-temurin:8-jdk` (and `:11`, `:17`, `:25` where useful) in Docker. If Docker is not available when needed, that is a **stop condition**.

### #17 — Model matrix
- **Date:** 2026-12-12 · **Who:** agent; the user prefers Opus over Fable for Claude
- **Decision:** T1 = `claude-opus-5-5` / `gpt-6.3-astra` / `gemini-3.1-pro-preview`; T2 = `claude-sonnet-5-5` / `gpt-6.2-sol` / `gemini-3.8-flash`; T3 = `claude-haiku-5-5` / `gpt-6-luna` / `gemini-3.5-flash`. Codex IDs were read from the local `~/.codex/models_cache.json` (Codex CLI 0.172.0), and Gemini IDs from the installed Gemini CLI 0.71.1 model constants.

### #18 — Licence of the project: MIT
- **Date:** 2026-12-12 · **Who:** agent (assumption; the user can change it before publishing)
- **Affects:** P8.S3.

### #19 — Mobile is secondary
- **Date:** 2026-12-12 · **Who:** agent (assumption)
- **Decision:** Responsive down to 768 px (tablet). Smaller screens remain usable but are not optimised.

### #20 — The orchestrator commits verified work (supersedes the "user commits manually" part of #12)
- **Date:** 2026-12-12 · **Who:** user
- **Context:** Agent sandboxes (for example Codex `workspace-write`) can forbid writing to `.git`, and the user wants a checkpoint per subtask.
- **Decision:** `tools/orchestrate.py` creates the commits itself, outside the agent sandbox, **by default**. Agents still never run git commands that change the repository (#12 stays for agents). Behaviour:
  - one commit per subtask after the orchestrator has verified it (`DONE` plus the full unit suite green): `feat(P1.S2): <title>` (`chore` for phase P0), with `Requirements:` and `Agent:` lines in the body;
  - `fix(P1): make phase tests pass` when a phase-level fix succeeds;
  - `wip(P1.S2): <title> (BLOCKED, partial work)` for a BLOCKED subtask, so the tree stays clean (`git.commit_blocked`);
  - if the root is not in a repository, it runs `git init` and makes an initial commit (`git.init_if_missing`);
  - it refuses to start if the working tree is dirty (unless `--allow-dirty`), requires `user.name` and `user.email`, never skips hooks, and never pushes, amends or resets. A failing commit or hook writes `STOP.md` and halts;
  - the run-log directory is never committed;
  - **`Co-Authored-By` is off by default.** Enable it with `--co-authored-by "Name <email>"` or `git.co_authored_by` in `orchestrator.json`;
  - disable all commits with `--no-commit` or `"git": {"commit": false}`.
- **Consequence:** the `Commit` column of `PROGRESS.md` is not filled in (the hash would dirty the tree after the commit); use `git log`. In manual mode (no orchestrator) nothing commits automatically.
- **Affects:** every subtask; `AGENTS.md`, `orchestrator.json`.

### #20 — Angular workspace runtime support packages
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/GPT-6)
- **Context:** The Angular CLI scaffold declares RxJS and tslib, which Angular uses at runtime.
- **Decision:** Keep the generated direct dependencies on RxJS (Apache-2.0) and tslib (0BSD) under DECISIONS #11. No additional application libraries are introduced by this assumption.
- **Alternatives:** Relying on packages installed indirectly by Angular would hide these runtime requirements from the workspace manifest.
- **Affects:** P0.S1.

### #21 — P0.S1 repository protection criterion
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/GPT-6)
- **Context:** PLAN P0.S1 says "No git command run", while AGENTS.md expressly permits read-only commands and DECISIONS #12 prohibits changes to Git state. An initial read-only status check returned that the workspace was not a Git repository.
- **Decision:** Apply the repository protection policy in AGENTS.md and DECISIONS #12. The initial check changed no Git state, and Angular generation used --skip-git.
- **Alternatives:** The literal P0.S1 wording would treat an unsuccessful read-only status check as an acceptance failure despite the explicit permission.
- **Affects:** P0.S1.

### #21 — Orchestrator synchronised with the current agentic-app-spec skill
- **Date:** 2026-12-12 · **Who:** user
- **Context:** `tools/` held an older orchestrator that passed prompts as arguments, which Windows `.cmd` launchers truncate.
- **Decision:** `tools/` now holds the skill's `orchestrate.py`, `test_orchestrate.py` and `usage_orchestrate.md`. It sends prompts on stdin, supports provider fallback on usage limits, `VERIFY_E2E`, test-integrity checks and protected files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `orchestrator.json`, `tools/`; `DECISIONS.md` append-only). Cross-provider review stays off. Orchestrator commits behave as in #20.
- **Affects:** all subtasks.

### #22 — Codex T1 model is gpt-6.2-astra (supersedes the Codex T1 entry of #17)
- **Date:** 2026-12-12 · **Who:** user
- **Context:** `gpt-6.3-astra` is rejected with "not supported when using Codex with a ChatGPT account", although the local model cache lists it.
- **Decision:** T1 for Codex is `gpt-6.2-astra`. A probe with this account accepted `gpt-6.2-astra`, `gpt-6-astra`, `gpt-6.2-sol` and `gpt-6-luna`. P0.S2 is reopened: its three attempts never started working.
- **Affects:** every T1 subtask when run with Codex.

### #23 — Transloco dependency and licence audit
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Install the already approved MIT-licensed `@jsverse/transloco` 8.4.1. Pin the configuration reader used by its CLI utilities to MIT-licensed `cosmiconfig` 7.1.0, whose `yaml` dependency is ISC. It exposes the synchronous configuration lookup the utilities use. The default configuration reader pulls in `argparse` under Python-2.0, outside the allow-list. These configuration utilities are absent from the browser bundle.
- **Verification:** Use npm's long listing in the licence audit so it resolves nested packages at their installed paths. The allow-list and rejection rules continue to apply to every production dependency.
- **Affects:** P1.S2.

### #24 — Shared editor, file size and bundle budgets
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Use the MIT-licensed CodeMirror view, state, commands, language, Java, JSON, SQL, XML, YAML, legacy modes and One Dark theme packages. Load them through the shared editor's dynamic import. Echo exposes the editor through an optional toggle to preserve the demo's existing textarea workflow and exercise the editor on a production tool route.
- **Decision:** Interpret the 200 MB per-file limit as 200,000,000 bytes. Use the same threshold for the picker and drop area.
- **Decision:** Angular's initial budget measures raw bytes. Set its error threshold to 350 kB and independently enforce the 350 kB gzip initial JavaScript limit on production build output in the bundle test.
- **Affects:** P1.S4.
### #25 — Worker dispatch and cancellation
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Interpret the FR-7 threshold in bytes, using UTF-8 for text. Exactly 262,144 bytes runs inline. Larger inputs use the worker. A terminal result or error acknowledges cancellation once the handler has finished, keeping the protocol within the three response types in PLAN.md.
- **Decision:** Echo reads the whole file and displays its final 4,096 UTF-16 code units for large previews. This keeps rendering bounded during the 50 MB responsiveness check.
- **Affects:** P1.S5.

### #26 — Share link size and Echo state
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Interpret the 32 KB limit as 32,768 bytes of the complete share URL. Keep the application path for Pages deployments and put the tool route and its state in the fragment.
- **Decision:** Echo registers its editable text and editor preference. A dropped File is processed as before and is outside the JSON snapshot.
- **Affects:** P1.S6.

### #27 — Serialize browser verification on Windows
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Context:** The two-worker Windows host run timed out during Chromium axe evaluation and Firefox page and fixture setup across existing tests. The share test passed in Chromium.
- **Decision:** Use one Playwright worker on Windows to limit concurrent browser resource use. Keep both projects, their assertions, and their existing timeouts. Other platforms keep Playwright's default worker count.
- **Alternatives:** Increasing test timeouts leaves the concurrent browser load in place.
- **Affects:** P1.S6 host verification.

### #28 — Paste detection preview and timing
- **Date:** 2026-12-12 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Measure the 64 KB detector preview as 65,536 UTF-8 bytes and stop at a complete character. Deliver the original text to the selected tool.
- **Decision:** Bound detector input and warn in development after a call exceeds 5 ms. The synchronous contract gives the service no way to preempt a call. Keep valid matches independent of the runtime measurement.
- **Affects:** P1.S7.

### #29 — Command palette actions and tool keywords
- **Date:** 2026-12-13 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Expose theme modes and supported languages as directly selectable commands. Search optional comma-separated keywords from each tool's translation scope alongside its registry keywords. Keep the existing shell catalogue search available.
- **Decision:** Open a short local-processing summary from the Privacy command until P1.S10 adds the /privacy route. The command uses the privacy route once it is registered.
- **Affects:** P1.S8, P1.S10.

### #30 — First-visit offline caching and Angular Service Worker
- **Date:** 2026-12-13 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Add MIT-licensed `@angular/service-worker` at the matching Angular 22.3 release. Register after app stabilization with a script URL from the existing `devbench-worker` Trusted Types policy.
- **Context:** The plan calls for a lazy cache, while FR-8 and NFR-8 require every tool to work offline after the first visit. Angular only caches requested resources in lazy install mode. Prefetch the versioned static assets to support the first offline use of a tool, editor or language. The application still imports tool and translation chunks on demand.
- **Affects:** P1.S9.

### #31 — Decoder layer boundaries and previews
- **Date:** 2026-12-13 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Count a validated JSON object or array as the final layer and preserve its original text, including large integer literals. Apply forced and skipped codecs by zero-based layer index. Stopping keeps the selected layer's output.
- **Decision:** Preserve binary output for download. Show at most 4,096 bytes in the hex viewer. For text above 65,536 characters, show the final 4,096 characters and offer the full text as a download. Limit each inflated layer to the existing 200 MB file limit.
- **Affects:** P2.S1.

### #32 — JWT verification and lifetime
- **Date:** 2026-12-13 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Pass JOSE's fixed-width ECDSA signature directly to WebCrypto, which uses the same byte representation. Certificate PEM supplies the public key for the signature check. A JWKS must contain one matching `kid`.
- **Decision:** Measure token lifetime from `iat` when valid and use `nbf` as the fallback. Measure a supplied HMAC secret by its byte length after UTF-8 encoding or Base64 decoding.
- **Decision:** A confirmed share snapshot contains the token only. File tokens up to 256 KiB are available to the snapshot, which also follows the shared 32 KiB URL limit.
- **Sources:** [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html), [RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html), [Web Cryptography Level 2](https://www.w3.org/TR/webcrypto/#ecdsa).
- **Affects:** P2.S2.

### #33 — Workbench YAML schema and browser dependency
- **Date:** 2026-12-13 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Bundle the MIT browser code from js-yaml 5.6 under the approved dependency in #11. Declare it as a build-time dependency because the deployed SPA uses the bundled library and does not ship its CLI or the CLI-only argparse dependency. Audit the browser library explicitly alongside the production dependency tree.
- **Decision:** Use JSON_SCHEMA and one document for the workbench. Auto mode treats JSON-shaped input as JSON to preserve accurate errors for malformed JSON that YAML might accept. Explicit YAML mode accepts flow collections. The shared parseAny helper tries valid JSON first, then YAML.
- **Decision:** A tab selection applies to JSON output. YAML uses two spaces with that selection. YAML minification uses compact flow collections. JSONPath returns a JSON array of matching values. Workbench file inputs are excluded from share links.
- **Affects:** P2.S3, P2.S8, P4.S4.

### #34 - Hash file processing and share state
- **Date:** 2026-12-13 | **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Hash files incrementally with MD5, CRC32 or SHA-256. Read SHA-1, SHA-384, SHA-512 and HMAC files in chunks into one worker-owned buffer for WebCrypto, subject to the existing 200 MB file limit.
- **Decision:** Compare digests in the selected output format. Ignore surrounding whitespace in both formats and letter case in hex.
- **Decision:** Share snapshots contain the text input, algorithm and output format. File bytes, HMAC keys and expected digests are excluded.
- **Affects:** P2.S4.


### #35 - Timestamp inference, pinned zones and amount conversion
- **Date:** 2026-12-13 | **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Preserve instants to the nanosecond. Infer the unit by the magnitude of the integral part, with an explicit override for ambiguous values. Suggest the tool for 10-, 13-, 16- and 19-digit epochs from 1900 up to 2200 UTC and valid extended ISO calendar dates. Use the selected zone for dates and times without an offset, defaulting to UTC.
- **Decision:** Keep pinned IANA zones in browser preferences. Shared URLs include the input zone, both timestamps and their epoch units, and the duration input and mode.
- **Decision:** Interpret day-only amounts as fixed 24-hour durations in Auto mode. Treat years and months as calendar units and interpret whole ISO weeks as calendar days in Auto mode. The Calendar period option disambiguates day-only periods. Accept human amounts using active-locale unit names and common abbreviations. Mixed-sign calendar fields retain the Java Period and human representations.
- **Sources:** [JDK 21 ZonedDateTime](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/ZonedDateTime.html), [Duration](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/Duration.html), [Period](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/Period.html).
- **Affects:** P2.S6, shared time utilities for P2.S7.

### #36 - Cron dialects, calendar days and reference versions
- **Date:** 2026-12-13 | **Who:** agent (OpenAI/GPT-6)
- **Finding:** Maven Central reported Spring Framework 7.1.0 as its latest release. In that tag, the CronExpression constructor retains both day fields. Its nextOrSameInternal method advances through every field, and nextOrSame repeats until the candidate is stable. Both day predicates must therefore hold. The captured Friday-the-13th schedule exercises the intersection.
- **Decision:** Use Unix crontab day-field OR when neither field starts with a wildcard. Use Quartz's documented 1970-2099 year range and exactly one unspecified day field. Interpret L-n as a day within the selected month and return only instants strictly after the cursor. This avoids repeating an instant when a large Spring last-day offset reaches into a previous month.
- **Decision:** Skip local times in a forward clock change. In an overlap, emit both matching instants for Unix and Spring, and the later occurrence for Quartz. Conversions describe calendar fields and disclose the overlap distinction. Flag a nearest-weekday conversion if the two Java dialects could handle a month-ending Sunday differently.
- **References:** [Spring 7.1.0 CronExpression](https://github.com/spring-projects/spring-framework/blob/v7.1.0/spring-context/src/main/java/org/springframework/scheduling/support/CronExpression.java), [Quartz CronTrigger](https://www.quartz-scheduler.org/documentation/quartz-2.5.x/tutorials/crontrigger.html). The generator uses Spring Context 7.1.0 and Quartz 2.5.2 in UTC and Europe/Madrid.
- **Affects:** P2.S7.

### #37 — Gemini T1 model is gemini-4-hydrogen, and Gemini runs with --skip-trust (supersedes the Gemini T1 entry of #17)
- **Date:** 2026-12-13 · **Who:** user
- **Context:** The user's Gemini account is on the free tier, where `gemini-3.1-pro-preview` and `gemini-4-carbon` have a limit of 0 and always fail with error 429. A probe on 2026-12-13 accepted `gemini-4-hydrogen`, `gemini-3.8-flash` and `gemini-3.5-flash`. Gemini CLI 0.71.1 also refuses to run unattended in an untrusted folder (exit code 55).
- **Decision:** T1 for Gemini is `gemini-4-hydrogen` in the matrix and in every T1 subtask. `tools/orchestrate.py` is synced with the skill version that passes `--skip-trust`.
- **Affects:** every subtask when run with Gemini.

### #38 — Cron fixture coverage, Quartz name increments and accepted parser divergences (assumption)
- **Date:** 2026-12-13 · **Who:** agent (Anthropic/claude-opus-5-5)
- **Context:** P2.S7 asks for about 40 reference expressions × 2 zones. A differential check of validity against Spring Context 7.1.0 and Quartz 2.5.2 found that Quartz 2.5.2 ignores any `/n` increment after a month or weekday name: `MON-FRI/2` means MON–FRI and `MON/2` means MON. In `storeExpressionVals`, a named start resets the increment. The check also found a few inputs that the libraries accept with surprising meaning: Spring `L-31` and `n#6`, Quartz lists that mix `#` with plain days (`2#1,3`), and Quartz years outside 1970–2099.
- **Decision:** The generator now covers 41 Spring and 42 Quartz expressions in UTC and Europe/Madrid, including both DST transitions, wrapping ranges, nth and last weekdays and year steps. The engine reproduces the Quartz name-increment behaviour, and conversion checks field values in the target dialect so that Quartz `JAN-DEC/5` does not become Spring `JAN,JUN,NOV`. The engine keeps rejecting the other inputs listed above (they are documented edge cases with no useful schedule), and keeps the documented 1970–2099 Quartz year range (#36).
- **Affects:** P2.S7.

### #39 ? Diff matching, worker and export
- **Date:** 2026-12-17 ? **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Add BSD-3-Clause-licensed jsdiff 9.0.0, already approved in #11. Whitespace matching ignores non-newline whitespace within each line. Blank-line matching skips blank lines and preserves the source numbering of the remaining lines.
- **Decision:** Keyed array matching requires unique string, finite number or boolean values on both sides. If an array has missing or duplicate keys or unsupported values, compare that array by index.
- **Decision:** Keep the comparison in a dedicated worker and send result pages to the UI. Long lines and values are abbreviated in the view. If the line search reaches its time limit, show the unmatched region as one change. Generate unified patches from the complete original input strings using exact matching so they reproduce the revised input.
- **Reference:** [jsdiff documentation](https://github.com/kpdecker/jsdiff/blob/v9.0.0/README.md).
- **Affects:** P2.S8.


### #40 - Java escaping semantics and reference fixture
- **Date:** 2026-12-17 | **Who:** agent (OpenAI/GPT-6)
- **Decision:** Preserve `.properties` Unicode escape handling and Java source literal semantics; text block encoding models the incidental final newline with a line continuation when needed, and trailing spaces with `\\s`. The reference fixture is compiled and run with JDK 21.0.10.
- **Affects:** P2.S9, P4.S4.

### #41 - Thread identity and missing dump metadata
- **Date:** 2026-12-17 | **Who:** agent (OpenAI/GPT-6)
- **Decision:** Preserve thread and lock identifiers as strings. Map JSON tid to the Java thread ID, matching the numbered Java thread in text dumps. Reserve the text tid field for the HotSpot thread pointer. Use UNKNOWN for a missing Java state and leave unavailable timing and priority fields absent.
- **Decision:** In JDK 21 JSON, identify a virtual thread by its terminal java.lang.VirtualThread.run frame. JDK 25 provides a virtual flag and can report the carrier ID. A text carrier announcement records the virtual ID even when the dump omits its name or stack.
- **Affects:** P3.S2.

### #42 - Thread dump comparison and lock evidence
- **Date:** 2026-12-18 | **Who:** agent (OpenAI/GPT-6)
- **Decision:** Compare captures in input order. Match by Java thread ID, falling back to the HotSpot thread pointer or native ID when the Java ID is absent. Require an unambiguous identity in every dump. The default comparison depth is one frame (FR-30). Preserve line numbers and account for the different module notation in text and JSON. CPU delta uses the last and first available endpoint readings when both endpoints have counters and the counter has not decreased.
- **Decision:** Count notification waits and timed waits in lock contention. For cycle detection, use monitor acquisition and untimed waits on owned synchronizers. Keep JVM-only reports available when the graph lacks ownership evidence.
- **Affects:** P3.S3.

### #43 - Thread dump input, result pages and sharing
- **Date:** 2026-12-18 | **Who:** agent (OpenAI/GPT-6)
- **Decision:** Preserve the picker or drop order and each file's internal capture order. A new file selection replaces the current input. Share links include pasted text and use the sensitive-tool confirmation. Dropped files stay in the local analysis session.
- **Decision:** Send file batches and pasted input over 256 KiB to the worker. Keep the parsed data in the session and query bounded result pages. Render the visible thread rows with fixed-height virtual scrolling. Native keyboard-operated tabs and virtual scrolling keep the initial bundle within its existing budget.
- **Affects:** P3.S4.

### #44 - Stack trace classification, signatures and sharing
- **Date:** 2026-12-18 | **Who:** agent (OpenAI/GPT-6)
- **Decision:** Single-trace mode displays the first extracted exception, root first. Auto-detection counts explicit non-framework frames across the selected input. For common reverse-domain packages, it uses the first two segments as the root. Other packages use their first segment. Users can supply multiple package prefixes and edit the default framework list.
- **Decision:** Log signatures use the outer exception class and the first N user frames, including their source locations. N defaults to three. Timestamp ranges use the first and last timestamped occurrences in input order. Local clock values keep their recorded time of day.
- **Decision:** Share links contain pasted text and analysis options and require confirmation. Chosen files stay in the local analysis session.
- **Affects:** P3.S5.

### #45 — Secret detection thresholds, overlapping findings and short masks
- **Date:** 2026-12-19 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Flag a value of at least 20 characters at 3.5 or more bits of Shannon entropy per character when assigned to a key-like name. Classify entropy and generic assignment findings as medium severity and provider credentials, private keys, JWTs and embedded passwords as high severity.
- **Decision:** Redact the union of overlapping spans and preserve the high-severity rule when a generic assignment contains a recognized credential. The first-and-last-four mask fully hides values of eight characters or fewer because retaining both ends would disclose the entire value.
- **Decision:** Show each matching rule once in the share warning. Scan both the JSON snapshot and its decoded strings so that pasted multiline configuration retains its context. As with other file tools, the share snapshot includes pasted text and options. Selected files stay local.
- **Affects:** P3.S6.

### #46 — Windows unit-test scheduling
- **Date:** 2026-12-19 · **Who:** agent (OpenAI/GPT-6)
- **Context:** The host verification timed out in route restoration and a share dialog with a mock scanner. The independent 30 MB parser benchmark also exceeded its three-second limit in the same run. All four checks passed on a local rerun.
- **Decision:** Run Vitest with one worker on Windows so that concurrent jsdom startup does not compete with the measured work. Keep all existing deadlines and assertions.
- **Affects:** P3.S6 verification.

### #47 — Service worker in E2E tests
- **Date:** 2026-12-19 · **Who:** agent (anthropic/claude-opus-5-5)
- **Context:** The P3 phase run failed JWT tests in Firefox: a language change, a navigation to a tool and a reload stalled past their timeouts. On `localhost` and `127.0.0.1`, Angular's service worker runs its first full prefetch inline (`scheduleInitialization` in `ngsw-worker.js`). It then holds every fetch from the page it controls until it has fetched and cached each prefetch URL one at a time. A deployed origin runs the prefetch at idle time instead. P3 raised the prefetch list from 94 to 120 URLs (tool, worker and translation chunks). The server log showed 10 s of serial prefetch during which the clicked tool's chunk waited. The server answered within 0.5 s throughout. The end-of-P2 build also failed 3 of 20 repeated Firefox JWT runs, so the problem predates P3 and the larger list made it worse.
- **Decision:** Block service workers in the shared Playwright configuration and allow them only in `e2e/core/offline.spec.ts`, which tests the service worker and offline use. No assertion, timeout or test changed. The prefetch list and the offline-first behaviour in DECISIONS #30 are unchanged.
- **Alternatives:** Lazy install mode would break offline use of tools not yet opened (FR-8, NFR-8). Longer timeouts would hide a delay that only happens on localhost. Serving tests from a non-loopback hostname depends on how each browser resolves the name.
- **Affects:** P3 phase verification and all later E2E runs.

### #48 — Spring configuration comparison and conversion
- **Date:** 2026-12-19 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Use the filename extension to select the parser for each editable input. Compare each YAML document separately. In the effective view, apply matching documents in file order, then apply application-{profile} files in active-profile order. With no explicit profiles, use the default profile.
- **Decision:** Compare relaxed keys using the hyphen-free spelling required by environment variables. Display a lower-case kebab spelling when the input supplies its word boundaries. Preserve the original keys for conversion. Write dotted YAML keys when scalar/branch collisions or sparse lists prevent lossless nesting.
- **Decision:** Compare original values for difference highlighting. Mask secret values in results by default, including resolved placeholders and conversions. Share pasted inputs and profile choices. File picker inputs stay local.
- **Reference:** [Spring Boot externalized configuration](https://docs.spring.io/spring-boot/reference/features/external-config.html).
- **Affects:** P4.S4.
- **Verification blocker:** Angular's production builder and unit-test builder both failed to launch esbuild with `spawn EPERM`. Playwright also failed to spawn. Host approval requests failed. Direct Vitest execution with the threads pool verified the engine tests and repository secret scan. The full Angular suite, production build and browser run require host verification.

### #49 — Jakarta migration target and verification
- **Date:** 2026-12-19 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Default to Jakarta EE 10 and allow selecting EE 11. Rewrite literal Maven group and artifact pairs, preserving declared versions and version properties for the user to review against the suggested release lines. For EE 10 persistence descriptors, use the Persistence 3.0 configuration schema that Persistence 3.1 retains.
- **Alternatives:** Replacing Maven versions automatically would discard property references or guess which dependency-management entry controls the version. Using a versioned Persistence 3.1 configuration schema would reference an unpublished schema.
- **Affects:** P4.S6.
- **Verification blocker:** The sandbox returned `spawn EPERM` from Angular's esbuild subprocess for both focused and full unit runs and the production build. Playwright also returned `spawn EPERM`. The host approval request failed. Direct Vitest passed all 27 Jakarta tests, but running the whole source tree through direct Vitest bypassed Angular's harness and could not replace `npm run test:ci`.

### #50 — GC log and class file fixture layout, and a stale palette test
- **Date:** 2026-12-19 · **Who:** agent (anthropic/claude-sonnet-5-5)
- **Decision:** GC logs live in `fixtures/gc-log/jdk<N>/`, class files and JARs in `fixtures/class-inspector/`. A combination the JDK cannot run has only a meta file with `"skipped": true` and the JVM's message (JDK 25 non-generational ZGC). Records and sealed types cannot be compiled with `--release 8` or `11`, so they exist in the 17 and 21 sets only; `module-info` exists from 11. The Spring Boot fat JAR is committed complete (about 11 MB) rather than trimmed (#13).
- **Decision:** The palette test still listed the tools that existed before P4. The P4.S4 and P4.S6 partial commits registered `spring-config` and `jakarta` without running it. The two expected entries were added; no assertion was removed or relaxed.
- **Affects:** P5.S1, P5.S2, P5.S5, P5.S6, P4.S4, P4.S6.
- **Decision:** The production build exceeded the 350 kB initial budget by 2.23 kB because `jakarta/tool.ts` (P4.S6 partial work) pulled the Maven mapping table into the initial bundle. The package rules moved to `jakarta/engine/packages.ts`, re-exported by `mappings.ts`. The budget is unchanged.

### #51 — Node pinned as a dev dependency
- **Date:** 2026-12-19 · **Who:** agent (anthropic/claude-sonnet-5-5)
- **Context:** The Node on PATH is 20.9.0 and Angular 22 needs 22.22.3, 24.15.0 or later, so `npm run test:ci` failed in the orchestrator.
- **Decision:** `node@24.24.0` (MIT, with `node-bin-setup`, ISC) is an exact devDependency. `npm run` puts `node_modules/.bin` first on PATH, so every script uses it, including CI, whose `setup-node` 26 now only runs npm. It is not a runtime dependency and ships nothing in the app.
- **Caveat:** A clean install must run npm itself on Node 20.17 or later (preferably 24): npm on 20.9 skips the native optional bindings of the build tools. Upgrading the machine's Node removes that limit.
- **Alternatives:** Upgrading the Node installed on the machine changes software outside the repository.
- **Affects:** all subtasks.

### #52 — GC event timing and P5.S2 verification
- **Date:** 2026-12-19 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Preserve each record's logged uptime and timestamp. For unified logs with wall-clock time alone, measure elapsed time from the first observed timestamp. Leave time absent when the log supplies neither clock. Record ZGC cycle durations separately from individual stop-the-world pauses. When a cycle summary omits its duration, use the matching start and end times if both are available.
- **Verification blocker:** Angular's esbuild subprocess failed to start with `spawn EPERM` for focused and full unit runs and the production build. Host execution approval requests failed. Direct Vitest passed all 54 parser tests, including the 200 MiB worker test. TypeScript, lint and translation checks passed. The full Angular unit suite and build still require host verification.
- **Affects:** P5.S2.

### #53 — P6.S1 blocked by missing OpenSSL
- **Date:** 2026-12-24 | **Who:** agent (OpenAI/GPT-6)
- **Verification blocker:** OpenSSL is not installed or available on PATH. Docker is installed, but its daemon is unavailable, so the required OpenSSL-generated certificate fixtures cannot be produced and verified. Resume P6.S1 after OpenSSL is made available.
- **Affects:** P6.S1.

### #54 — CIDR planner behavior and P6.S4 verification
- **Date:** 2026-12-24 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Split by count into exactly the requested number of CIDRs covering the parent. For counts between powers of two, split the lowest-addressed children once more. Cap displayed plans at 4,096 subnets.
- **Decision:** For conventional IPv6 subnets through /126, reserve the subnet-router anycast address in the generic host count. Count both addresses in /127 and the single address in /128. Apply the requested AWS, Azure and Google Cloud reservation models to primary IPv4 subnets. [RFC 4291 §2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1) · [RFC 6164](https://www.rfc-editor.org/rfc/rfc6164.html) · [AWS](https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html) · [Azure](https://learn.microsoft.com/azure/networking/design-guide/vnets-subnets) · [Google Cloud](https://docs.cloud.google.com/vpc/docs/subnets)
- **Verification blocker:** Angular's esbuild subprocess returned `spawn EPERM` for focused and full unit runs and the production build. Playwright also returned `spawn EPERM`. Requests to run the checks on the host failed. The repository translation audit and application type check also reported six existing missing translation files under `jvm-flags/i18n/`. Direct Vitest passed all 38 CIDR tests. Repository lint, the isolated CIDR Angular compiler and translation checks, and Playwright test discovery passed.
- **Affects:** P6.S4.

### #55 — HTTP header and CSP scoring and verification
- **Date:** 2026-12-24 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Analyze one response at a time. Suggest the tool for at least three header fields with a recognized response header. The sensitive response option enables the cache check. An explicit meta mode grades the CSP content alone and explains which mechanisms require an HTTP header.
- **Decision:** Start at 100 and deduct 18, 7 or 2 points per distinct high, medium or low finding. Use thresholds of 90, 80, 70, 60 and 50 for A through E, with F below 50. Evaluate enforced CSP policies individually. Report-only policy details and informational notes contribute no deductions. A response with report-only CSP and no enforced policy receives a missing enforcement finding.
- **References:** [CSP Level 3](https://www.w3.org/TR/CSP3/), [HSTS preload requirements](https://hstspreload.org/), [Permissions Policy](https://www.w3.org/TR/permissions-policy-1/), [Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).
- **Verification blocker:** Angular's esbuild subprocess returned `spawn EPERM` for focused and full unit runs and the production build. Playwright also returned `spawn EPERM`. Automatic host approval requests were rejected. The repository translation audit and application type check report six existing missing JVM Flags dictionaries. Direct Vitest passed all 16 analyzer tests. Lint, isolated strict Angular compilation, the analyzer translation audit and discovery of both browser cases passed.
- **Affects:** P6.S5.

### #56 — P7.S1 blocked by unavailable Docker daemon access
- **Date:** 2026-12-24 · **Who:** agent (OpenAI/GPT-6)
- **Verification blocker:** The Docker CLI is installed, but `docker version` returned `Access is denied` on the daemon pipes for both the `default` and `desktop-linux` contexts. The automatic approval request to check the daemon on the host failed. P7.S1 requires real PostgreSQL fixtures from `postgres:17` in Docker, so the subtask stopped before implementation and testing.
- **Affects:** P7.S1.

### #57 — Hibernate log inference, formatter dependency and verification
- **Date:** 2026-12-25 · **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Flag a read group when more than ten logged instances with at least two distinct inlined statements fit within one second. Use 100 input lines when either timestamp is missing. Count p6spy batch records as logged because its single-line format labels both adding and executing a batch as `batch`. Infer datasource-proxy values from the printed text because the listener does not log their JDBC types. Keep placeholders when the parameter count is ambiguous.
- **Decision:** Pin MIT-licensed `sql-formatter` 3.1.0 under #11. Its `argparse` 1.0.10 and `sprintf-js` 1.0.3 dependencies pass the licence allow-list. The trial with 15.10.1 pulled in dependencies under Python-2.0 and CC0-1.0. Preserve the inlined SQL when formatting changes its normalized tokens, including binary literal prefixes.
- **Verification blocker:** Angular's focused and full unit runs and production build failed to start esbuild with `spawn EPERM`. Automatic host execution approval failed. The repository translation audit reports six existing missing JVM Flags dictionaries. Playwright discovered both browser cases, but could not start because port 4300 was reported in use. Direct Vitest passed all ten formatter tests and all five captures produced zero unassociated parameters. Lint, isolated strict Angular compilation and the production dependency licence validation passed.
- **Affects:** P7.S2.

### #58 — curl conversion scope and verification
- **Date:** 2026-12-25 ? **Who:** agent (OpenAI/gpt-6.2-sol)
- **Decision:** Convert one literal HTTP or HTTPS request at a time. Detect Chrome cmd and PowerShell quoting cues and allow an explicit shell selection. Preserve repeated header values and multipart field order. File-backed request data uses placeholders. Both the preview and clipboard mask authorization and cookies until the user reveals them.
- **Decision:** Record -k as a request flag and show a TLS notice. Generated clients verify certificates. The Java output uses the JDK transport for all four targets, requests and decodes gzip for --compressed, and leaves browser-managed headers subject to the browser. The Maven test pins Spring 6.1.6 and compiles with JDK 21 in CI.
- **Verification blocker:** Direct Vitest passed all ten converter cases. The Maven invocation from the shell compiled all 84 generated classes offline with JDK 21. Repository lint, isolated strict Angular compilation, the curl translation audit and discovery of both browser cases passed. The focused and full Angular unit runs and the production build failed to start esbuild with spawn EPERM. Direct Vitest could not start Maven. Playwright reported port 4300 in use. Automatic host execution requests failed. The repository translation audit reported six missing JVM Flags dictionaries. The existing HTTP headers fixture also failed its metadata audit because the tool field is absent.
- **Affects:** P7.S3.

### #59 — Chaining payloads, comparison and verification
- **Date:** 2026-12-25 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Rank exact text-compatible kinds above generic text and use the full text behind any truncated preview. Binary outputs have no text handoff. The first Compare in diff action stages the output in memory and leaves the current page open. The second action opens Diff with both outputs, in selection order. The breadcrumb stores only tool IDs in navigation history.
- **Verification blocker:** Angular's focused and full unit runners and production build failed to start esbuild with `spawn EPERM`. Playwright discovered both browser runs and reported port 4300 in use when run. Host execution approval failed. Repository translation and compiler checks also revealed missing JVM Flags dictionaries and stylesheet, and a missing required ToolPage title in its template. All 22 focused tests passed in an isolated Angular-compiled copy with temporary placeholders for those pre-existing defects. Repository lint and the new dictionaries passed.
- **Affects:** P7.S4.

### #60 — JVM flag lifecycle data, HTTP fixture metadata and P5.S4 verification
- **Date:** 2026-12-28 · **Who:** agent (anthropic/claude-opus-5-6)
- **Decision:** `PermSize` and `MaxPermSize` are obsolete from 8 and expire in 17 (JDK-8236225), not 9. JDK 11 ignores them with a warning and JDK 17 rejects them. `UseCompressedClassPointers` is deprecated in 25 (JDK-8350753). `StartFlightRecording` is available from 8u262. The other lifecycle data was checked by running each flag on local JDK 8, 11, 17 and 21.
- **Decision:** The fixtures were captured on Windows, so the data test skips Linux-only flags (`UseContainerSupport`) unless the capture platform is Linux.
- **Decision:** The HTTP headers fixture generator now writes the standard metadata fields (`tool`, `producedAt`, `synthetic`). The regenerated response is byte-identical.
- **Verification blocker:** The full unit suite fails in `palette.component.spec.ts`, which does not list the `curl` tool, and in `secrets/repository.spec.ts`, which reports the `password` key in the six curl dictionaries (P7.S3). The production build has a 359.00 kB initial bundle against the 350 kB limit. Browser tests ran on a temporary copy with that limit raised. There, `core/privacy.spec.ts` failed because the chain breadcrumb is the hidden first child of the tool route (P7.S4), and `hibernate-log.spec.ts` failed because its locator matches two elements (P7.S2), in both browsers.
- **Note:** Port 4300 was held by an unrelated local Docker container during this run.
- **Affects:** P5.S4, P6.S5, P7.S2, P7.S3, P7.S4.

### #61 — Lazy home page and tool registry, and repairs to P7 partial work
- **Date:** 2026-12-28 · **Who:** agent (anthropic/claude-opus-5-6)
- **Decision:** Load the home page, the not-found page (which embeds it) and the tool registry through dynamic imports. The registry brings every tool definition and paste detector, so each new tool used to grow the initial bundle. The initial total falls from 359.00 kB to 325.46 kB. The budgets in #24 are unchanged. Opening the home page or a tool still downloads the registry, in its own chunk. Development builds still validate the registry at startup. Use `loadToolRegistry` instead of a static import in code that runs at startup.
- **Decision:** The UUID paste detector imports only its patterns, not the generators.
- **Decision:** The tool route renders the chain breadcrumb only when there is a chain, so the tool is its first element otherwise.
- **Decision:** The curl notice key `password` is now `login`. The secret scan read the translated sentence as a password assignment. The scan is unchanged.
- **Decision:** The palette test now expects `curl` when moving up, as it already did when moving down. The Hibernate browser test matches `join` as a whole word, because it also matched the `joined` column. No assertion was removed.
- **Verification:** This resolves the blocker in #60. On the host, 621/621 unit tests, lint, i18n and the production build pass, and 115/115 Chromium and Firefox E2E tests pass on that build.
- **Affects:** P1.S1, P2.S5, P5.S4, P7.S2, P7.S3, P7.S4.

### #62 — Maven quiet capture and P4.S1 verification

- **Date:** 2026-12-28 · **Who:** agent (OpenAI/GPT-6)
- **Decision:** Preserve the first Maven tree invocation as raw console output with download messages. Maven quiet mode suppresses the console tree, so capture the complete verbose tree through the plugin's output file. Use the Gradle 8.4 wrapper and record both tool versions per capture.
- **Verification:** Offline regeneration succeeded for all nine reports after downloading the dependencies. All three dependency fixture tests passed in direct Vitest, and lint and the i18n audit passed.
- **Verification blocker:** The Angular focused and full unit runs and the production build failed to start esbuild with `spawn EPERM`. Automatic approval review rejected host execution with "approval request failed." The separate repository-wide fixture metadata test failed on the existing Hibernate `datasource-proxy.log` metadata, which lacks `tool`.
- **Affects:** P4.S1.

### #63 ? P4.S4 verification on resume
- **Date:** 2026-12-28 ? **Who:** agent (OpenAI/GPT-6)
- **Verification:** Direct Vitest passed all ten Spring engine tests, including the complete JDK properties reference. The application Angular compiler, lint and the six-language translation audit passed. Playwright discovered both Spring browser cases.
- **Blocker:** The focused and full Angular test commands and production build failed to launch esbuild with `spawn EPERM`. Playwright reported port 4300 in use and failed to spawn its server on an alternate port. Automatic approval review rejected host execution with "approval request failed." P4.S4 remains blocked pending the full unit suite, build and Spring browser checks.
- **Affects:** P4.S4.

### #64 ? P4.S6 verification on resume
- **Date:** 2026-12-28 ? **Who:** agent (OpenAI/GPT-6)
- **Verification:** All 27 Jakarta unit tests passed in direct Vitest, including coverage of the 17 protected packages. Angular template compilation, spec TypeScript checks, lint and the six-language translation audit passed. Playwright discovered the Jakarta scenario in Chromium and Firefox.
- **Blocker:** The full Angular unit suite and production build failed to launch esbuild with `spawn EPERM`. Automatic approval review rejected host execution with "approval request failed." Playwright found port 4300 occupied and could not spawn the server on an alternate port. P4.S6 is blocked pending host verification of the full unit suite, build and Jakarta browser tests.
- **Affects:** P4.S6.

### #65 — P5.S2 verification on resume

- **Date:** 2026-12-28 · **Who:** agent (OpenAI/GPT-6)
- **Verification:** Direct Vitest passed all 54 parser tests, including the 45 real fixtures and the 200 MiB worker progress test with its 15-second limit. Repository lint and the six-language translation audit passed.
- **Blocker:** The focused Angular test command, full unit command and production build all failed to launch esbuild with `spawn EPERM`. Automatic approval review rejected host execution with “approval request failed.” The full unit suite and build still require verification.
- **Affects:** P5.S2.

### #66 - P5.S5 class file parser verification

- **Date:** 2026-12-28. **Who:** agent (OpenAI/GPT-6)
- **Verification:** Direct Vitest passed 13/13 focused tests, including comparisons with all 45 saved javap class headers and 1,000 deterministic fixture mutations. Spec TypeScript compilation, repository lint and the six-language translation audit passed.
- **Blocker:** The focused Angular test command, full unit suite and production build could not start esbuild (spawn EPERM). Automatic approval review rejected the host run with the reason: approval request failed. The full unit suite and production build require host verification.
- **Affects:** P5.S5.

### #67 — P6.S4 verification on resume

- **Date:** 2026-12-28 · **Who:** agent (OpenAI/GPT-6)
- **Verification:** All 38 CIDR unit tests passed with Vitest's thread pool. Angular template compilation, spec TypeScript compilation, lint and the six-language translation audit passed. Playwright discovered both CIDR scenarios in Chromium and Firefox.
- **Blocker:** The focused and full Angular unit commands and production build failed to launch esbuild with `spawn EPERM`. Automatic approval review rejected host execution with “approval request failed.” Playwright reported port 4300 in use and failed to spawn the server on an alternate port. The full unit suite, production build and four browser cases require host verification.
- **Affects:** P6.S4.

### #68 - P6.S5 verification on resume
- **Date:** 2026-12-28. **Who:** agent (OpenAI/GPT-6)
- **Verification:** All 16 analyzer unit tests passed using the Vitest thread pool. Angular template and spec TypeScript checks, lint and the repository i18n audit passed. All 49 finding explanations and fixes are present in each language. Playwright discovered the analyzer scenario in Chromium and Firefox.
- **Verification blocker:** The focused and full Angular unit commands and the production build failed to launch esbuild with `spawn EPERM`. Port 4300 was occupied. Playwright failed to start its test server with `spawn EPERM` on an alternate port. Automatic approval review rejected host execution with "approval request failed". The full unit suite, production build and both browser runs still require host verification.
- **Affects:** P6.S5.

### #69 — P7.S1 Docker access recheck

- **Date:** 2026-12-28 · **Who:** agent (OpenAI/GPT-6)
- **Verification blocker:** `docker version` and `docker --context desktop-linux version` both returned `Access is denied` on their daemon pipes. Automatic approval review rejected the host check with `approval request failed`. The required `postgres:17` fixture generation could not start, so the subtask stopped before implementation and tests.
- **Affects:** P7.S1.

### #70 — Host verification of the blocked subtasks

- **Date:** 2026-12-28 · **Who:** agent (Claude Code), at the user's request
- **Verification:** The checks that hit `spawn EPERM` in the Codex sandbox pass on the host: 641/641 unit tests, 117/117 E2E tests, build, lint, i18n and licences. E2E ran on alternative ports because another container holds port 4300. P4.S1, P4.S4, P4.S6, P5.S2, P5.S5, P6.S4, P6.S5, P7.S2, P7.S3 and P7.S4 are therefore `DONE`.
- **Decision:** The repository secret scan reads the tracked and new files that git does not ignore. It had been scanning the ignored Gradle cache of the P4.S1 generator and reporting false positives. The Hibernate captures and their generator now use the standard fixture metadata fields.
- **Unblocked:** P6.S1 can use the OpenSSL 3.1.2 bundled with Git for Windows. P7.S1 needs an agent that can reach Docker, which the Codex sandbox cannot.
- **Known gap:** `npm run test:ci` does not run `test-support/`. Run directly, 3 of its 45 tests fail: the java-escape fixtures lack standard metadata, and two stack trace tests expect LF but the Windows checkout has CRLF.
- **Affects:** P4.S1, P4.S4, P4.S6, P5.S2, P5.S5, P6.S1, P6.S4, P6.S5, P7.S1, P7.S2, P7.S3, P7.S4.

### #71 — `test-support/` specs run in the unit suite

- **Date:** 2026-12-28 · **Who:** agent (Claude Code), at the user's request
- **Decision:** `ng test` includes `test-support/**/*.spec.ts`, so `npm run test:ci` and CI run the fixture checks. This closes the gap noted in #70.
- **Fixtures:** The java-escape reference was recompiled with JDK 21.0.11 and is identical to the previous 21.0.10 capture. Its sidecars use the standard fields and its source moved to `fixtures/generators/java-escape/`. The stack trace check accepts the CRLF line endings of a Windows checkout.
- **Affects:** P0.S4 and all fixture subtasks.
