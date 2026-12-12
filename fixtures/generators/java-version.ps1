$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$outputDirectory = Join-Path $repoRoot 'fixtures/java-version'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
$java = (Get-Command java -ErrorAction Stop).Source
$rawOutput = & $env:ComSpec /d /c "`"$java`" -version 2>&1"
if ($LASTEXITCODE -ne 0) { throw "java -version exited with code $LASTEXITCODE" }
$versionOutput = @($rawOutput | ForEach-Object { $_.ToString() })
[System.IO.File]::WriteAllText((Join-Path $outputDirectory 'version.txt'), ($versionOutput -join [Environment]::NewLine) + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
$versionLine = $versionOutput | Where-Object { $_ -match '^(openjdk|java) version ' } | Select-Object -First 1
if (-not $versionLine -or $versionLine -notmatch '"([^" ]+)') { throw 'Could not identify the JDK version in java -version output.' }
$metadata = [ordered]@{
    command = 'java -version'
    tool = 'java'
    toolVersion = $Matches[1]
    producedAt = (Get-Date).ToUniversalTime().ToString('o')
    synthetic = $false
}
[System.IO.File]::WriteAllText((Join-Path $outputDirectory 'version.txt.meta.json'), ($metadata | ConvertTo-Json) + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
