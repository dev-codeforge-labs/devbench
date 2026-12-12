# Fixtures

Fixtures are complete outputs captured from the named real tool. Store each tool's samples under `fixtures/<tool>/`; keep a sibling `<filename>.meta.json` for every data file (for example `version.txt` and `version.txt.meta.json`). Binary fixtures use the same sidecar convention.

Every sidecar is a JSON object with required fields:

| Field | Type | Meaning |
|---|---|---|
| `command` | non-empty string | Exact invocation used to capture the output |
| `tool` | non-empty string | Tool name |
| `toolVersion` | non-empty string | Version reported by the tool |
| `producedAt` | ISO 8601 date-time string | Capture time, including timezone |
| `synthetic` | boolean | `false` for real output; `true` only for documented exceptions in `docs/specs/DECISIONS.md` |

Use the generators in `fixtures/generators/` to reproduce captures. Never manually edit or truncate real output. Do not put credentials or real identities in fixtures.
