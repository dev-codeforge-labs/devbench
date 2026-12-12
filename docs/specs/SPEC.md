# DevBench — Specification

## 1. Overview

DevBench is a static, single-page developer toolbox published on GitHub Pages. Every tool runs **entirely in the browser**: no backend, no telemetry, no network calls after the app has loaded. It targets Java architects and backend/DevOps developers who cannot paste production data (thread dumps, tokens, certificates, configs) into third-party websites.

Goals:
- One bookmarkable tab for everyday utilities (decoding, hashing, time, cron, diff).
- Diagnostic tools with real depth for Java (thread dumps, stack traces, GC logs, dependency trees, Spring config, class files).
- Verifiable privacy: a strict Content Security Policy that blocks outbound connections, and a UI badge that proves it.
- Works offline as an installable PWA, in six languages.

### Out of scope
- Any server component, account, sync or cloud storage.
- Calling external APIs at runtime (Maven Central, CVE feeds, etc.). Reference data is generated at development time and shipped as static JSON.
- Visual designers (Docker Compose, Kubernetes, Terraform, agent workflows), cost estimators and hand-maintained compatibility matrices (see DECISIONS #3).
- Heap dump (`.hprof`) analysis.
- Mobile-first layouts: it must be usable on a tablet, but the target is desktop.

## 2. Functional requirements

Acceptance notes are summaries; the subtasks in PLAN.md carry the exact criteria.

### 2.1 Platform

| ID | Requirement | Acceptance notes |
|---|---|---|
| FR-1 | **Catalogue and routing.** Home page with tools grouped by category, free-text search, and one lazily loaded route per tool (`#/tools/<id>`). Unknown routes show a not-found page with search. | Every tool is reachable by URL; each tool's code is in its own lazy chunk. |
| FR-2 | **Internationalisation.** UI in English, Spanish, French, German, Italian and Portuguese. On first load, the language is taken from `navigator.languages` (first supported match by primary subtag); otherwise English. A selector changes the language at runtime and the choice persists in `localStorage`. | A missing key in any language fails the unit test suite. |
| FR-3 | **Themes.** Light, dark and system themes, persisted. | Both themes meet WCAG 2.2 AA contrast. |
| FR-4 | **Command palette.** `Ctrl+K` / `Cmd+K` opens a fuzzy search over tools and global actions (theme, language, clear history). | Fully keyboard operable. |
| FR-5 | **Paste detection.** A paste box on the home page (and `Ctrl+V` on the home page) runs every tool's detectors on the input and lists the matching tools ranked by confidence, with the reason. Opening a suggestion carries the input into the tool. | A JWT, a thread dump, a PEM certificate, a cron expression, a `dependency:tree`, a stack trace and a CIDR are each detected as their tool first. |
| FR-6 | **Shareable state.** A tool can encode its input and options into the URL hash (`#/tools/<id>?s=<deflate-raw + base64url>`). Before creating a link, the secret detector (FR-42) scans the state; if it finds anything, or the tool is marked sensitive, a warning dialog is shown. Links over 32 KB are refused with an explanation. | Round-trip encode/decode restores identical state. |
| FR-7 | **Files and workers.** Any tool that accepts text accepts files by drag-and-drop or picker. Parsing of inputs above 256 KB runs in a Web Worker, with progress and cancellation. Hard limit of 200 MB per file. | A 50 MB log does not freeze the UI (main-thread long tasks < 200 ms). |
| FR-8 | **Offline PWA.** Installable, with all tools available offline after the first visit. A banner offers to reload when a new version is available. | E2E: going offline after the first load still runs a tool. |
| FR-9 | **Local history (opt-in).** Disabled by default. When enabled, stores the last N inputs per tool in IndexedDB (default 20, maximum 100). Sensitive tools are excluded unless enabled per tool. Includes clear all, and export/import as JSON. | Nothing is written to IndexedDB while history is disabled. |
| FR-10 | **Tool chaining.** Tools declare what kind of input they accept and what kind of output they produce. A "Send to…" menu on outputs lists compatible tools and hands the payload over in memory (never through the URL). | Example: universal decoder → JSON formatter → diff. |
| FR-11 | **Privacy proof.** A badge in the toolbar shows "Offline · 0 requests". It counts `securitypolicyviolation` events and cross-origin resource entries (`PerformanceObserver`) and turns red if either is non-zero. A privacy page explains the CSP and how to verify it. | E2E: badge stays green across all tool routes. |

### 2.2 Everyday tools

| ID | Tool | Acceptance notes |
|---|---|---|
| FR-20 | **Universal decoder.** Recursively detects and decodes layers: Base64/Base64url, hex, URL encoding, HTML entities, Unicode escapes, JSON-escaped strings, gzip/deflate inside Base64, JWT, Unix timestamps, UUID/ULID, PEM (summary, with a link to the certificate tool). Shows each layer as a step; the user can force or skip a step. | Decodes `base64(gzip(json))` in three visible steps. |
| FR-21 | **JWT inspector.** Header and payload, registered claims explained, `exp`/`nbf`/`iat` shown as absolute and relative times, warnings (`alg: none`, HS with a short secret, missing `exp`, long lifetime). Optional signature check with an HMAC secret, PEM or JWK (HS/RS/PS/ES/EdDSA) through WebCrypto. | RFC 7515/7519 example tokens verify. |
| FR-22 | **Hash and checksum.** MD5, SHA-1, SHA-256/384/512, CRC32, and HMAC variants, over text (UTF-8) or files (streamed in a worker). Hex and Base64 output; compare against an expected value. | Matches the RFC 1321 and FIPS 180-4 test vectors. |
| FR-23 | **UUID and ULID.** Generate v4, v7 and ULID (bulk, with formatting options); decode any UUID (version, variant, embedded timestamp for v1/v6/v7) and any ULID. | Decoded v7 timestamp is correct to the millisecond. |
| FR-24 | **Time.** Epoch in s/ms/µs/ns, auto-detected by magnitude; ISO 8601; any IANA zone via `Intl`; difference between two instants; ISO 8601 durations and Java `Duration.toString()` format, both directions. | DST transitions handled (e.g. Europe/Madrid, last Sunday of March). |
| FR-25 | **Cron.** Unix (5 fields), Quartz (6–7 fields with `? L W #`), Spring `@Scheduled` (6 fields plus `@daily` style macros, `L`, `W`, `#`). Validate, explain in the UI language, show the next N runs in a chosen zone, and convert between dialects where possible (flagging what cannot be converted). | Day-of-month and day-of-week OR semantics are correct per dialect. |
| FR-26 | **Diff.** Text diff (line and character level, ignore whitespace and case options), semantic JSON/YAML diff ignoring key order, side-by-side and unified views, unified-diff export. | Reordered JSON keys produce no differences. |
| FR-27 | **Java string escaping.** Text ↔ Java string literal, ↔ text block (`"""`), Unicode escapes (`\uXXXX`) ↔ text, and `.properties` value escaping. | Round trips are lossless, including surrogate pairs. |
| FR-28 | **JSON and YAML.** Format, minify, validate with error line and column, sort keys, convert JSON ↔ YAML, and extract with a JSONPath subset. | Invalid JSON reports the exact position. |

### 2.3 Java and Spring diagnostics

| ID | Tool | Acceptance notes |
|---|---|---|
| FR-30 | **Thread dump analyzer.** Parses HotSpot `jstack`/`jcmd Thread.print` output (JDK 8–25) and the JDK 21+ JSON format (`jcmd Thread.dump_to_file -format=json`), including virtual threads. Summary by state; grouping of threads with identical stacks; lock graph showing which thread holds what and who waits; deadlock detection (including JVM-reported deadlocks); hot locks; daemon and pool grouping by name pattern. Comparing 2–10 dumps flags threads stuck on the same frame across dumps. | Detects the deadlock in the real deadlock fixture. |
| FR-31 | **Stack trace analyzer.** Parses Java stack traces with `Caused by`, `Suppressed` and `... n more`; shows the cause chain root first; collapses framework frames (configurable package prefixes, with defaults for Spring, Tomcat, Hibernate, JDK reflection and proxies); highlights the user's packages; extracts and groups repeated exceptions from a whole log by signature. | A 1 MB log with 200 exceptions groups them correctly. |
| FR-32 | **Dependency tree analyzer.** Parses `mvn dependency:tree` (default and verbose output, multi-module), `mvn dependency:list`, and `gradle dependencies` (with `->`, `(*)`, `(c)`, `(n)`). Shows the tree with search, scope and configuration filters, version conflicts with the winning version, omitted duplicates, "why is X here?" paths, and per-scope statistics. | Conflicts in the real fixtures match Maven's own `omitted for conflict` notes. |
| FR-33 | **Spring configuration.** Parses `.properties` (full Java Properties syntax) and YAML (multi-document, `spring.config.activate.on-profile`). Normalises keys with relaxed binding, compares N files or profiles side by side, converts properties ↔ YAML, resolves `${key:default}` placeholders, masks secrets (FR-42), explains the external configuration precedence, and flags deprecated or renamed Spring Boot properties using metadata generated from the official Spring Boot jars. | `server.servlet.context-path` and `SERVER_SERVLET_CONTEXTPATH` are recognised as the same key. |
| FR-34 | **javax → jakarta helper.** Input: Java source, imports, `pom.xml` or `web.xml`/`persistence.xml`. Output: rewritten text plus a report of the changed packages and Maven coordinates, and the `javax.*` packages that must **not** change (`javax.sql`, `javax.crypto`, `javax.naming`, etc.). | Never rewrites JDK `javax` packages. |
| FR-35 | **GC log analyzer.** Parses JDK 9+ unified logging (`-Xlog:gc*`) for G1, ZGC (including generational), Shenandoah, Parallel and Serial, and the JDK 8 legacy formats (`-XX:+PrintGCDetails` for G1, Parallel and CMS). Reports pause statistics (p50/p95/p99/max), throughput, allocation and promotion rates, a heap before/after chart, and warnings (Full GC, to-space exhausted, humongous allocations, long pauses, metaspace growth). | Real fixtures from JDK 8 and 21 parse with zero unknown lines in the GC tags. |
| FR-36 | **JVM flags.** Calculator: from container memory, CPU count, Java version and GC choice, recommends heap, metaspace, `MaxRAMPercentage`, direct memory and thread stack settings with an explanation. Linter: paste a command line and get each flag explained, with warnings for removed, deprecated or conflicting flags for the selected Java version. | `-XX:+UseConcMarkSweepGC` is flagged as removed on Java 14+. |
| FR-37 | **Class and JAR inspector.** `.class`: magic, major/minor version mapped to the Java release, access flags, this/super/interfaces, fields and methods with descriptors, `module-info`, record, sealed and nest attributes. `.jar`/`.war`: `MANIFEST.MF`, multi-release layout, minimum and maximum class versions, `module-info`, signed entries, Spring Boot fat-jar nested libraries, and duplicate classes across several dropped JARs. | Reports the correct version for classes compiled with `--release 8/11/17/21`. |
| FR-38 | **SQL plan viewer.** PostgreSQL `EXPLAIN` (text and JSON, with `ANALYZE`/`BUFFERS`) and Oracle `DBMS_XPLAN.DISPLAY*` text. Tree view; the costliest and slowest nodes; sequential and full scans; estimated vs actual row mismatches above a threshold. | Each node's self time is computed correctly from `ANALYZE` output. |
| FR-39 | **Hibernate SQL logs.** Takes Hibernate 5 (`BasicBinder`) and 6 (`org.hibernate.orm.jdbc.bind`), p6spy and datasource-proxy logs; inlines bound parameters into the SQL; formats it; groups identical statements (N+1 hint). | Parameters typed as VARCHAR/TIMESTAMP are quoted correctly. |

### 2.4 Security and operations

| ID | Tool | Acceptance notes |
|---|---|---|
| FR-40 | **Certificate inspector.** PEM (one or many), DER, PKCS#7 and PKCS#12 (with a password, decrypted locally; legacy RC2/3DES and AES variants). Subject, issuer, SAN, validity, key type and size, signature algorithm, key usage, extensions, SHA-1/SHA-256 fingerprints. Builds and orders a chain from the given certificates and verifies each signature in it. Warnings for expired or not yet valid certificates, SHA-1 signatures, RSA keys under 2048 bits, and missing SAN. | The chain from the real fixtures verifies; tampered input fails. |
| FR-41 | **Key and CSR generator.** RSA (2048/3072/4096), EC (P-256/P-384) and Ed25519 where the browser supports it, through WebCrypto. Exports PEM (PKCS#8, SPKI) and a CSR with subject and SAN. Private keys stay in memory and are never written to history or the URL. | The generated CSR parses with `openssl req -verify`. |
| FR-42 | **Secret detector and redactor.** Rule-based detection of AWS, GCP, Azure, GitHub, GitLab, Slack and Stripe keys, JWTs, private key blocks, passwords in URLs and JDBC strings, `password=`-style assignments, and high-entropy strings next to key-like names. Shows findings with severity and redacts with configurable masks. Also used by FR-6 and FR-33. | No findings in the clean fixtures; every planted secret found. |
| FR-43 | **CIDR calculator.** IPv4 and IPv6 (BigInt): network, broadcast, mask, wildcard, host range and count; contains and overlap checks; split into N subnets or by prefix; list summarisation; addresses reserved per subnet in AWS (5), Azure (5) and GCP (4). | `/31` and `/32` (and IPv6 `/127`) follow RFC 3021/6164. |
| FR-44 | **HTTP header and CSP analyzer.** Paste raw response headers: grades HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP/COEP/CORP and `Set-Cookie` flags. Parses CSP directives and warns about `unsafe-inline`, `unsafe-eval`, wildcards, missing `object-src`/`base-uri`/`frame-ancestors`, and explains `strict-dynamic` and nonces. | Each warning explains the risk and suggests a fix. |
| FR-45 | **curl converter.** Parses `curl` command lines (POSIX shell, Windows `cmd` and PowerShell quoting; `-X -H -d --data-raw --data-binary -F -u -b -k -L --compressed`, and the rest flagged as unsupported). Generates `fetch`, Java 11+ `HttpClient`, Spring `RestTemplate`, `WebClient` and `RestClient`, and converts `fetch` back to `curl`. | Generated Java compiles in a JDK 21 compile test. |

## 3. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | **Privacy.** No runtime network request beyond the app's own static files. CSP (in a `<meta>` tag): `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; require-trusted-types-for 'script'; trusted-types angular angular#bundler devbench-worker`. Service-worker fetches are governed by the SW's own context and are not affected by the page's `connect-src` (DECISIONS #6). No analytics, fonts or CDNs from third parties. |
| NFR-2 | **Security.** User input is never interpolated as HTML (no `innerHTML` and no `bypassSecurityTrust*`), and ESLint forbids both. Dependencies under MIT, Apache-2.0, BSD-2/3-Clause, ISC or 0BSD only, enforced in CI. |
| NFR-3 | **Performance.** Initial JS ≤ 350 kB gzip; each tool chunk ≤ 250 kB gzip (CodeMirror is shared and lazy). Home interactive in < 2 s on a mid-range laptop. FR-7 thresholds for large inputs. |
| NFR-4 | **Accessibility.** WCAG 2.2 AA; axe finds zero serious or critical violations on every route, in both themes; full keyboard operation. |
| NFR-5 | **i18n completeness.** All six languages complete. Dates and numbers formatted with `Intl` in the active locale. Technical tokens (flags, class names, headers) are never translated. |
| NFR-6 | **Browsers.** Latest two versions of Chrome, Edge, Firefox and Safari. E2E runs on Chromium and Firefox. Features without support (such as Ed25519 in some browsers) degrade with a message. |
| NFR-7 | **Testability.** All parsing and analysis logic lives in framework-free TypeScript engines (`engine/`), unit-tested with Vitest. Parsers are tested on **real, untruncated tool output** (see §6). Coverage of `engine/` ≥ 85 % lines. |
| NFR-8 | **Offline.** Fully functional offline after the first load (FR-8). |
| NFR-9 | **Maintainability.** Adding a tool means adding one folder and one registry entry; no edits to core code (§4.2). |

## 4. Architecture

### 4.1 Overview

```
GitHub Pages (static) ──► index.html + CSP meta ──► Angular 22 SPA (zoneless, standalone)
                                                     ├── core/     registry, i18n, theme, state codec, workers, history, privacy
                                                     ├── shared/   UI kit (code editor, file drop, copy, result tables, charts)
                                                     └── tools/<id>/  one lazy chunk per tool
                                                           ├── engine/   pure TS (parsers, analysis), worker-safe
                                                           ├── *.worker.ts (optional)
                                                           ├── i18n/<lang>.json (tool-scoped keys)
                                                           └── <id>.component.ts (UI)
```

### 4.2 Tool contract

```ts
export interface ToolDefinition {
  id: string;                       // kebab-case, also the route segment
  category: 'everyday' | 'java' | 'security' | 'data';
  icon: string;                     // Material Symbols name (self-hosted font)
  keywords: string[];               // English search keywords (titles are searched in every language)
  sensitive: boolean;               // excluded from history and URL sharing by default
  accepts: PayloadKind[];           // for chaining (FR-10) and paste routing
  produces: PayloadKind[];
  detect?: (input: string) => Detection | null;   // must be pure, synchronous and < 5 ms for 64 KB
  loadComponent: () => Promise<Type<unknown>>;
  loadTranslations: (lang: Lang) => Promise<Record<string, unknown>>;  // via import(), never fetch
}
export type PayloadKind = 'text' | 'json' | 'yaml' | 'jwt' | 'pem' | 'thread-dump' | 'stack-trace'
  | 'dependency-tree' | 'gc-log' | 'properties' | 'sql' | 'curl' | 'binary';
export interface Detection { toolId: string; confidence: number /* 0..1 */; reasonKey: string; }
```

Each tool exports its `ToolDefinition` from `tools/<id>/tool.ts`. `core/registry/tools.ts` is the single list that imports them. Detectors are imported eagerly, so they must be tiny and dependency-free. Everything else loads lazily.

### 4.3 Folder layout

```
devbench/
├── src/
│   ├── index.html                  # CSP meta, no inline script
│   ├── app/
│   │   ├── core/{registry,i18n,theme,state,worker,history,privacy,palette,detection,chaining}/
│   │   ├── shared/{code-editor,file-drop,copy-button,result-table,charts,dialogs}/
│   │   ├── pages/{home,not-found,privacy,settings}/
│   │   └── tools/<id>/...
│   ├── assets/{fonts,icons,data}/   # data/: generated JSON (e.g. spring-deprecations.json)
│   └── i18n/<lang>.json             # global keys
├── fixtures/                        # real tool outputs, committed (see §6)
│   └── generators/                  # scripts that produce them
├── scripts/                         # dev-time scripts (license check, data generation, i18n check)
├── e2e/                             # Playwright specs
├── tools/orchestrate.py
└── .github/workflows/{ci.yml,pages.yml}
```

### 4.4 Key mechanisms
- **Routing:** `withHashLocation()`; route `tools/:id` resolved from the registry; query `s` holds shared state.
- **State codec:** `JSON → UTF-8 → CompressionStream('deflate-raw') → base64url`, with a version prefix (`1.`).
- **Workers:** `WorkerClient<TReq, TRes>` over typed `postMessage` with request IDs, progress events, `AbortSignal` cancellation and transferable buffers. Workers import only `engine/` code.
- **i18n:** Transloco with an inline loader that calls `import('../../i18n/${lang}.json')`, plus tool-scoped scopes loaded by `loadTranslations`. `scripts/check-i18n.mjs` and a Vitest test compare key sets across the six languages.
- **Editor:** CodeMirror 6, lazy, wrapped in `shared/code-editor` (signals in and out, read-only mode, language modes for JSON, YAML, SQL, Java, properties and plain text).
- **Charts:** small in-house SVG components (line and bar), with no chart library.

## 5. Stack and commands

| Item | Version / choice |
|---|---|
| Node.js | 26.x (engines `>=24`) |
| Angular / CLI / Material / CDK | 22.3.x (standalone, zoneless, signals, strict templates) |
| i18n | `@jsverse/transloco` 8.x |
| Unit tests | Vitest via `@angular/build:unit-test` (jsdom), `@vitest/coverage-v8` |
| E2E | Playwright (Chromium, Firefox), `@axe-core/playwright` |
| Lint / format | `angular-eslint`, ESLint flat config, Prettier |
| Libraries | `@codemirror/*`, `js-yaml`, `diff` (jsdiff), `pkijs` + `asn1js`, `fflate`, `sql-formatter` |
| CI/CD | GitHub Actions: `ci.yml` (lint, unit, build, E2E, license check), `pages.yml` (deploy `dist/devbench/browser` to Pages on `main`) |

Commands (from the project root):

| Purpose | Command |
|---|---|
| Install | `npm ci` |
| Dev server | `npm start` (`ng serve`) |
| Unit tests (full suite) | `npm run test:ci` → `ng test --watch=false` |
| Coverage | `npm run test:coverage` |
| Lint | `npm run lint` |
| i18n completeness | `npm run check:i18n` |
| License check | `npm run check:licenses` |
| Production build | `npm run build` → `ng build --base-href ./` |
| E2E | `npm run e2e` → `playwright test` (serves `dist/` with a static server) |

## 6. Test data policy

Parsers are tested against **real, complete output of the real tools**. Never hand-write or truncate a fixture when the real tool can produce it.
- Each fixture under `fixtures/<tool>/` has a sibling `.meta.json` with the command, tool version and date it was produced with.
- Generators live in `fixtures/generators/` (Java programs, shell or PowerShell scripts, Docker commands) and are re-runnable.
- Available locally: JDK 21 (`java`, `jstack`, `jcmd`), Maven 3.9, OpenSSL, Docker and the `psql` client. Gradle comes through the Gradle wrapper. JDK 8 and PostgreSQL run in Docker containers (`eclipse-temurin:8`, `postgres:17`).
- Hand-written fixtures are allowed only where real generation is impractical (Oracle `DBMS_XPLAN`, see DECISIONS #15). They are marked `"synthetic": true` in their meta file, and they follow the documented format exactly.

## 7. Overridden defaults

- **No Java/Maven:** this is a front-end-only project. Maven and the JDK are used only to generate fixtures.
- **Commits by the orchestrator only:** agents never run git commands that change the repository. `tools/orchestrate.py` commits each verified subtask by default; no `Co-Authored-By` trailer unless enabled (DECISIONS #12, #20).
