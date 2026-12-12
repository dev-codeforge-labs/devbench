# Fixture generators

Generators produce complete fixture files and their adjacent `.meta.json` sidecars. Run scripts from the repository root unless their own usage says otherwise. Capture stdout and stderr exactly as emitted by the tool; record the exact command, tool version and timestamp in metadata. Keep generated data separate from scripts. Scripts should be safe to rerun and must not include credentials.

`java-version.ps1` captures the installed JDK's `java -version` output in `fixtures/java-version/`.
