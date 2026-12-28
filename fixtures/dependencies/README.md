# Dependency tree fixtures

The reports use Maven Dependency Plugin 3.6.1 and the Gradle 8.4 wrapper. Each
metadata file records the exact command, tool version and capture date. The Maven
default fixture includes first-run downloads. The quiet fixture is the full
verbose report written by Maven's `-DoutputFile` option in quiet mode.

Run the generator with Maven and JDK 21 on PATH. It works in Windows PowerShell
and in PowerShell 7 on POSIX. The first run downloads the build dependencies
and the Gradle distribution into ignored directories beside the generator.

```powershell
./fixtures/generators/deps/generate.ps1
```

Once the caches are populated, regenerate offline into a separate directory
to preserve the original first-run capture.

```powershell
./fixtures/generators/deps/generate.ps1 -Offline -OutputDirectory path/to/output
```
