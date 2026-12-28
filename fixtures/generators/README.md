# Fixture generators

Generators produce complete fixture files and their adjacent `.meta.json` sidecars. Run scripts from the repository root unless their own usage says otherwise. Capture stdout and stderr exactly as emitted by the tool; record the exact command, tool version and timestamp in metadata. Keep generated data separate from scripts. Scripts should be safe to rerun and must not include credentials.

`java-version.ps1` captures the installed JDK's `java -version` output in `fixtures/java-version/`.

`gc/generate.mjs` captures GC logs into `fixtures/gc-log/` (Docker, `eclipse-temurin` 8, 11, 17, 21 and 25). Pass JDK numbers to regenerate only those.

`classes/generate.mjs` builds class files, `javap` output and JARs into `fixtures/class-inspector/` (Docker `eclipse-temurin:21-jdk`, plus local Maven and JDK 21 for the Spring Boot fat JAR).

`java-escape/JavaEscapeReference.java` is the source of the `fixtures/java-escape/` captures. Their sidecars record the exact `javac` and `java` commands.
