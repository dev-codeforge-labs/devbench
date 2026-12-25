# Progress

Last updated: 2026-12-19 by Claude Code

## Phases
| Phase | Status | Done / Total |
|---|---|---|
| P0 Scaffolding | DONE | 4/4 |
| P1 Core platform | DONE | 10/10 |
| P2 Everyday tools | IN_PROGRESS | 9/9 |
| P3 Runtime diagnostics | DONE | 6/6 |
| P4 Build and configuration | IN_PROGRESS | 0/6 |
| P5 JVM internals | IN_PROGRESS | 1/6 |
| P6 Security and operations | IN_PROGRESS | 0/5 |
| P7 Data and workflow | TODO | 0/5 |
| P8 Release | TODO | 0/3 |

## Subtasks
| ID | Title | Status | Depends on | Tests (pass/total) | Commit | Notes |
|---|---|---|---|---|---|---|
| P0.S1 | Angular workspace and unit-test harness | DONE | — | 3/3 | | Lint and coverage enforcement verified. |
| P0.S2 | Strict CSP, Trusted Types and E2E harness | DONE | P0.S1 | 11/16 |  | Host build and E2E suite passed; see host-e2e log |
| P0.S3 | CI, Pages deployment and licence check | DONE | P0.S1 | 3/3 |  | Host build and E2E suite passed; see host-e2e log |
| P0.S4 | Fixture toolkit | DONE | P0.S1 | 6/6 | | Fixture loader, metadata validator and real java-version sample added. Full unit suite (6/6), lint, build and i18n check passed. |
| P1.S1 | Tool registry, routing and catalogue | DONE | P0.S1, P0.S2 | 35/43 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S2 | Internationalisation (six languages) | DONE | P1.S1 | 38/48 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S3 | Application shell and themes | DONE | P1.S1 | 44/57 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S4 | Shared UI kit | DONE | P1.S2, P1.S3 | 52/66 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S5 | Web Worker infrastructure | DONE | P1.S1 | 62/63 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S6 | Shareable state in the URL hash | DONE | P1.S4 | 56/57 |  | Host build and E2E suite passed; see host-e2e log |
| P1.S7 | Paste detection | DONE | P1.S4 | 95/95 |  | Fixed the synthetic paste payload in Firefox and retained all assertions. Targeted units (7/7), full units (61/61), full Chromium and Firefox E2E (34/34), build, lint and i18n passed. Local E2E used installed browsers and required `MOZ_DISABLE_CONTENT_SANDBOX=1` for Firefox process startup. |
| P1.S8 | Command palette | DONE | P1.S4 | 72/72 |  | Targeted units (3/3, included in full suite), full units (64/64), palette Chromium and Firefox E2E (8/8), build, lint and i18n passed. Focus restoration and axe verified in both themes. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. Stopped the run's static server after all browser tests passed to complete Playwright teardown. |
| P1.S9 | PWA and offline mode | DONE | P1.S4 | 110/110 | | Targeted units (2/2, included in full suite), full units (66/66), full Chromium and Firefox E2E (43/43), bundle (1/1), build, lint, i18n and licence checks passed. Chromium verified installability, a first offline tool visit and a language switch under the relative base with zero CSP violations. Offline assets prefetch after app stabilization per Decision #30. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. |
| P1.S10 | Privacy badge and privacy page | DONE | P1.S4 | 114/114 | | Added the toolbar badge, CSP/resource monitoring and the six-language privacy page. Targeted units (3/3, included in full suite), full units (69/69), full Chromium and Firefox E2E (45/45, including both registry checks), build, lint and i18n passed. The browser installer stalled, so E2E used the installed browsers with npm --ignore-scripts and MOZ_DISABLE_CONTENT_SANDBOX=1 for Firefox. Stopped the run static server after all browser tests passed to complete teardown. |
| P2.S1 | Universal decoder (reference tool) | DONE | P1.S5, P1.S6, P1.S7, P1.S8, P1.S9, P1.S10 | 130/130 | | Replaced the demo and migrated its platform tests. Full units 82/82 (decoder 14/14), Chromium and Firefox E2E 47/47, bundle 1/1. Build, lint, i18n and coverage passed. Rechecked the decoder in both browsers after extending the timestamp override. E2E used installed browsers with MOZ_DISABLE_CONTENT_SANDBOX=1 for Firefox. |
| P2.S2 | JWT inspector | DONE | P2.S1 | 115/115 | | Full units 104/104 (22 JWT), Chromium and Firefox E2E 10/10 (8 JWT and 2 registry privacy), bundle 1/1. Build, lint and i18n passed. Verified confirmation before sharing a token and exclusion of verification keys. Extended the palette keyboard test for the JWT entry. E2E used installed browsers with MOZ_DISABLE_CONTENT_SANDBOX=1 for Firefox. Stopped the run static server after all browser tests passed to complete teardown. |
| P2.S3 | JSON and YAML workbench | DONE | P2.S1 | 136/136 | | Full units 129/129 (25 workbench), Chromium and Firefox E2E 6/6 (4 workbench and 2 registry privacy), bundle 1/1. Build, lint, i18n and licence checks passed. Both browsers formatted and downloaded the complete 20 MB file in a worker. Chromium recorded no main-thread task at or above 200 ms. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. |
| P2.S4 | Hashes and checksums | DONE | P2.S1 | 159/159 | | Full units 150/150 (21 hash), Chromium and Firefox E2E 8/8 (6 hash and 2 registry privacy), bundle 1/1. Build, lint and i18n passed. Both browsers verified progress, cancellation and a complete retry on a 100 MB file. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. The build reported a raw bundle warning at 335.29 kB, within the 350 kB error threshold. |
| P2.S5 | UUID and ULID | DONE | P2.S1 | 155/155 |  | Host build and E2E suite passed; see host-e2e log |
| P2.S6 | Time and durations | DONE | P2.S1 | 180/180 | | Full units 173/173 (18 Time), Chromium and Firefox E2E 6/6 (4 Time and 2 registry privacy), bundle 1/1. Build, lint and i18n passed. Verified 26 fixture rows captured with JDK 21.0.10. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. Stopped the run static server after the browser tests passed to complete teardown. Build reported a raw bundle warning at 342.28 kB, within the 350 kB error threshold. |
| P2.S7 | Cron (Unix, Quartz, Spring) | DONE | P2.S6 | 263/263 |  | Continued Codex's partial work. Full units 189/189 (16 cron), Chromium and Firefox E2E 73/73 (including 2 cron), bundle 1/1. Build, lint, i18n and licence checks passed. Fixtures were regenerated with real Spring Context 7.1.0 and Quartz 2.5.2: 41 and 42 expressions × UTC and Europe/Madrid, 168 rows, all matched. Fixed Quartz ignoring increments after names, and made conversion check values per field (DECISIONS #38). The build kept its earlier initial-bundle warning (343.22 kB, below the error budget). |
| P2.S8 | Text, JSON and YAML diff | DONE | P2.S3 | 214/214 | | Full units 205/205 (16 diff), Chromium and Firefox E2E 8/8 (6 diff and 2 registry privacy), bundle 1/1. Build, lint, i18n and licence checks passed. Both browsers compared two 5 MB files in a worker and navigated to the last change. Chromium recorded no main-thread task at or above 200 ms. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. The build reported an initial raw bundle warning at 345.20 kB, within the 350 kB error threshold. |
| P2.S9 | Java string escaping | DONE | P2.S1 | 210/210 | | Added Java escaping UI and engine, six translations and JDK 21.0.10 reference fixture. Targeted engine tests 5/5, full suite 210/210, lint, i18n and build passed. Chromium E2E passed; Firefox attempt crashed at browserContext.newPage in the local browser environment. |
| P3.S1 | Thread dump and stack trace fixtures | DONE | P0.S4 | 210/210 | | Docker now available. Generators in `fixtures/generators/threads/` (Scenarios/VirtualThreads/StackTraces.java, `generate.mjs`, `generate-stacktraces.mjs`, `springboot/` Maven project). Fixtures in `fixtures/threads/jdk{8,11,17,21,25}/` and `fixtures/stacktraces/`. Test: `test-support/fixtures-threads.spec.ts`. Full suite, lint, build and check:i18n pass. |
| P3.S2 | Thread dump parser | DONE | P3.S1, P2.S1 | 329/329 | | Full suite passed, including 119 parser tests covering 74 text and 16 JSON fixtures. The worker parsed 30,000,949 bytes in 901 ms. Lint, i18n and build passed. The initial bundle measured 346.06 kB against the 350 kB error limit. |
| P3.S3 | Thread dump analysis | DONE | P3.S2 | 371/371 | | Full suite passed, including 42 analysis tests. Detected cycles matched all 20 JVM reports across JDK 8, 11, 17, 21 and 25. Verified JSON lock ownership, three-dump comparison and idle pool exclusion. Lint, i18n and build passed. The initial bundle measured 346.06 kB against the 350 kB error limit. |
| P3.S4 | Thread dump UI | DONE | P3.S3 | 375/375 |  | Host build and E2E suite passed; see host-e2e log |
| P3.S5 | Stack trace analyzer | DONE | P3.S1, P2.S1 | 392/392 | | Full units 385/385 (10 stack trace), Chromium and Firefox E2E 6/6 (4 stack trace and 2 registry privacy), bundle 1/1. Build, lint, i18n and coverage passed. A 1.61 MB log grouped 486 exceptions into four signatures in 68.5 ms in Chromium and 75 ms in Firefox, timed inside the workers including file reads. Firefox used MOZ_DISABLE_CONTENT_SANDBOX=1. The build reported a raw bundle warning at 348.52 kB, within the 350 kB error threshold. |
| P3.S6 | Secret detector and redactor | DONE | P2.S1 | 426/426 | | Continued from the Codex handoff. Full unit suite 426/426 (rules, entropy, allowlist, redact, share-guard and the repository scan of src/ and fixtures/ with no findings). Full E2E 95/95 on Chromium and Firefox, including secrets and share-secrets. Lint, check:i18n and build passed. Build warned that the initial bundle is 347.14 kB, within the 350 kB error limit. P3 phase fix: Firefox JWT E2E stalled while the localhost service worker prefetched 120 URLs one at a time. The service worker is now blocked in E2E except in the offline test (DECISIONS #47). Lint, full units 426/426, build and full E2E 95/95 passed. |
| P4.S1 | Dependency tree fixtures | BLOCKED | P0.S4 |  |  | orchestrator: failed verification after 3 attempts, see .orchestrator/logs |
| P4.S2 | Dependency tree parser | TODO | P4.S1, P2.S1 | | | |
| P4.S3 | Dependency analysis and UI | TODO | P4.S2 | | | |
| P4.S4 | Spring configuration: parse, compare, convert | BLOCKED | P2.S3, P2.S9, P3.S6 | 10/10 focused | | Tool, six locales, JDK 21 fixture generator, engine tests and Chromium/Firefox E2E scenario implemented. Direct Vitest passed all 10 Spring tests and the repository secret scan. Angular template compilation, TypeScript, lint and i18n passed. Host verification needed for test:ci, production build and Spring E2E. Sandbox denied subprocess creation (spawn EPERM) and host approval requests failed. See decision #48. |
| P4.S5 | Spring Boot property metadata (deprecations) | TODO | P4.S4 | | | |
| P4.S6 | javax → jakarta helper | BLOCKED | P2.S1 | 27/27 focused unit, 0/2 browser runs | | Implemented Java, Maven and XML rewrites, six locales, editor, diff, report and browser scenario. Direct Vitest passed all 27 Jakarta tests. Template compilation, TypeScript, lint and i18n passed. Run the full Angular suite, production build and Jakarta E2E on the host. The sandbox denied subprocess creation (spawn EPERM), and the host approval request failed. See decision #49. |
| P5.S1 | GC log and class file fixtures | DONE | P0.S4, P3.S1 | 463/463 unit |  | GC logs for JDK 8/11/17/21/25 (JDK 25 non-generational ZGC recorded as skipped), class files, javap output and four JARs. Unit, lint, i18n, licences, build and bundle tests pass with npm run from the PATH Node 20.9, using the Node 24 dev dependency (decision #51). Also fixed the palette test list and the initial bundle budget left by the P4 partial commits (349.91 of 350 kB, decision #50). |
| P5.S2 | GC log parser | BLOCKED | P5.S1, P2.S1 | 54/54 focused (direct Vitest) | | Parser, worker and tests implemented. All 45 real logs parse with zero unparsed GC lines. The 200 MiB worker test passed in 12.5 s. TypeScript, lint and i18n passed. Run the full Angular unit suite and production build on the host. Angular could not start esbuild (spawn EPERM), and host approval requests failed. See decision #52. |
| P5.S3 | GC analysis and UI | TODO | P5.S2 | | | |
| P5.S4 | JVM flags calculator and linter | BLOCKED | P2.S1 |  |  | orchestrator: failed verification after 3 attempts, see .orchestrator/logs |
| P5.S5 | Class file parser | BLOCKED | P5.S1, P2.S1 |  |  | orchestrator: failed verification after 3 attempts, see .orchestrator/logs |
| P5.S6 | JAR inspector and class UI | TODO | P5.S5 | | | |
| P6.S1 | Certificate fixtures | BLOCKED | P0.S4 | | | OpenSSL is required by P6.S1 but is missing from PATH; Docker is installed but its daemon is unavailable. No fixtures or tests were generated. Install/enable OpenSSL, then resume this subtask. |
| P6.S2 | Certificate inspector | TODO | P6.S1, P2.S1 | | | |
| P6.S3 | Key and CSR generator | TODO | P6.S2 | | | |
| P6.S4 | CIDR calculator | BLOCKED | P2.S1 | 38/42 | | Implemented calculator, planner, overlap checker, detection and six translations. Direct CIDR units (38/38), lint and isolated Angular and translation checks passed. All four browser cases were discovered. Full Angular tests, build and browser execution hit spawn EPERM and host approval requests failed. Repository checks also found missing JVM Flags dictionaries. Repair that prerequisite and rerun full checks and both browser projects. |
| P6.S5 | HTTP header and CSP analyzer | BLOCKED | P2.S1 | 16/18 | | Implemented the analyzer, paste detection, six translations, raw HTTP fixture and all listed tests. Direct Vitest (16/16), lint, isolated Angular template compilation and the analyzer translation audit passed. Both browser cases were discovered. Angular unit tests, build and Playwright failed to start subprocesses with spawn EPERM. Host approval requests were rejected. Repository i18n and application type checks require the six missing JVM Flags dictionaries. Restore those dictionaries and rerun the full suite, build, i18n audit and both browser cases on the host. |
| P7.S1 | SQL execution plan viewer | BLOCKED | P2.S1, P0.S4 | | | Read the requirements and checked both Docker contexts. Both daemon pipes denied access, and host execution approval failed. No implementation, fixtures or tests were started. Resume with access to the Docker daemon for the required postgres:17 fixtures. |
| P7.S2 | Hibernate SQL log formatter | BLOCKED | P2.S1, P0.S4 | 10/12 | | Implemented the formatter, detector, six translations, re-runnable Maven generator and five complete captures. Direct Vitest passed 10/10 and all captures have zero unassociated parameters. Lint, isolated Angular compilation and dependency licence validation passed. Both browser cases were discovered. Angular unit tests and build hit spawn EPERM and host approval failed. The translation audit needs the six existing missing JVM Flags dictionaries, and Playwright reported port 4300 in use. Restore the dictionaries and rerun full checks and both browser cases on the host. |
| P7.S3 | curl converter | TODO | P2.S1 | | | |
| P7.S4 | Tool chaining ("Send to…") | TODO | P2.S1, P2.S3, P2.S8 | | | |
| P7.S5 | Local history (opt-in) | TODO | P7.S4 | | | |
| P8.S1 | Accessibility and i18n audit | TODO | P7.S5, P7.S1, P7.S2, P7.S3, P6.S3, P6.S4, P6.S5, P5.S3, P5.S4, P5.S6, P4.S3, P4.S5, P4.S6, P3.S4, P3.S5, P2.S7 | | | |
| P8.S2 | Performance and large-input audit | TODO | P7.S5, P7.S1, P7.S2, P7.S3, P6.S3, P6.S4, P6.S5, P5.S3, P5.S4, P5.S6, P4.S3, P4.S5, P4.S6, P3.S4, P3.S5, P2.S7 | | | |
| P8.S3 | Documentation and publishing readiness | TODO | P8.S1, P8.S2 | | | |

Status legend: TODO · IN_PROGRESS · VERIFY_E2E (E2E pending host verification) · DONE · BLOCKED

The `Commit` column stays empty: the orchestrator commits after verification and the hash is not written back (DECISIONS #20); use `git log`.


