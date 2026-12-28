param(
    [switch]$Offline,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '../../dependencies')
)

$ErrorActionPreference = 'Stop'
$windowsHost = $env:OS -eq 'Windows_NT'
$maven = if ($windowsHost) { 'mvn.cmd' } else { 'mvn' }
$gradle = if ($windowsHost) { '.\gradlew.bat' } else { 'sh', './gradlew' }
$plugin = 'org.apache.maven.plugins:maven-dependency-plugin:3.6.1'
$mavenCache = Join-Path $PSScriptRoot '.maven-repository'
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
$utf8 = [System.Text.UTF8Encoding]::new($false)
[void][System.IO.Directory]::CreateDirectory($mavenCache)
[void][System.IO.Directory]::CreateDirectory($outputPath)

function Get-ToolVersion([string[]]$Executable, $Project, $Pattern) {
    Push-Location (Join-Path $PSScriptRoot $Project)
    try {
        $launcherArgs = @($Executable | Select-Object -Skip 1)
        $banner = (& $Executable[0] @launcherArgs --version) -join "`n"
        if ($LASTEXITCODE -ne 0 -or $banner -notmatch $Pattern) {
            throw "Could not read the $Executable version: $banner"
        }
        return $Matches[1]
    } finally {
        Pop-Location
    }
}

function Save-Fixture($Name, $Tool, $Version, $Executable, $Arguments, $Project, $Report) {
    $fixture = Join-Path $outputPath "$Name.txt"
    $log = "$fixture.capture"
    $command = (@($Executable) + $Arguments) -join ' '
    $previousCapturePath = $env:DEVBENCH_DEPS_CAPTURE
    Push-Location (Join-Path $PSScriptRoot $Project)
    try {
        # Redirect both native streams together to preserve the original bytes and ordering.
        if ($windowsHost) {
            # The executable and argument tokens below are fixed by this script.
            $env:DEVBENCH_DEPS_CAPTURE = $log
            & cmd.exe /d /v:off /c "$command > `"%DEVBENCH_DEPS_CAPTURE%`" 2>&1"
        } else {
            $tokens = @($Executable) + $Arguments
            & sh -c 'log=$1; shift; "$@" > "$log" 2>&1' sh $log @tokens
        }
        if ($LASTEXITCODE -ne 0) {
            throw "$command failed ($LASTEXITCODE)`n$([System.IO.File]::ReadAllText($log))"
        }
        $capture = if ($Report) { $Report } else { $log }
        $contents = [System.IO.File]::ReadAllBytes($capture)
        if ($contents.Length -eq 0) { throw "Empty fixture: $Name" }
        if ($Tool -eq 'Gradle' -and $utf8.GetString($contents) -match '\bFAILED\b') {
            throw "$command reported unresolved dependencies`n$($utf8.GetString($contents))"
        }
        [System.IO.File]::WriteAllBytes($fixture, $contents)
        $metadata = [ordered]@{
            command = $command
            project = $Project
            tool = $Tool
            toolVersion = $Version
            producedAt = [DateTime]::UtcNow.ToString('o')
            synthetic = $false
        } | ConvertTo-Json
        [System.IO.File]::WriteAllText("$fixture.meta.json", "$metadata`n", $utf8)
    } finally {
        $env:DEVBENCH_DEPS_CAPTURE = $previousCapturePath
        [System.IO.File]::Delete($log)
        if ($Report) { [System.IO.File]::Delete($Report) }
        Pop-Location
    }
}

$mavenVersion = Get-ToolVersion $maven 'boot' 'Apache Maven (\d[\d.]+)'
$mavenArgs = @('-B', '-Dstyle.color=never', '-Dmaven.repo.local=../.maven-repository')
if ($Offline) { $mavenArgs += '-o' }

function Save-MavenFixture($Name, $Project, $GoalArgs, $Report) {
    Save-Fixture $Name 'Maven' $mavenVersion $maven ($mavenArgs + $GoalArgs) $Project $Report
}

Save-MavenFixture 'maven-boot-default' 'boot' @("${plugin}:tree")
Save-MavenFixture 'maven-boot-verbose' 'boot' @("${plugin}:tree", '-Dverbose')
Save-MavenFixture 'maven-boot-text' 'boot' @("${plugin}:tree", '-DoutputType=text')
Save-MavenFixture 'maven-boot-list' 'boot' @("${plugin}:list")
# Maven suppresses all console tree lines with -q, so capture the plugin's complete report.
Save-MavenFixture 'maven-boot-quiet' 'boot' @(
    '-q', "${plugin}:tree", '-Dverbose', '-DoutputFile=../.maven-repository/boot-quiet.txt'
) (Join-Path $mavenCache 'boot-quiet.txt')
Save-MavenFixture 'maven-reactor-verbose' 'reactor' @(
    '-pl', 'api,service,app', "${plugin}:tree", '-Dverbose'
)
Save-MavenFixture 'maven-java8-verbose' 'legacy' @("${plugin}:tree", '-Dverbose')

$previousGradleHome = $env:GRADLE_USER_HOME
$env:GRADLE_USER_HOME = Join-Path $PSScriptRoot '.gradle-home'
try {
    $gradleVersion = Get-ToolVersion $gradle 'gradle' 'Gradle (\d\S*)'
    $gradleArgs = @('--no-daemon', '--console=plain')
    if ($Offline) { $gradleArgs += '--offline' }
    Save-Fixture 'gradle-runtime' 'Gradle' $gradleVersion $gradle (
        $gradleArgs + @('dependencies', '--configuration', 'runtimeClasspath')
    ) 'gradle'
    Save-Fixture 'gradle-full' 'Gradle' $gradleVersion $gradle (
        $gradleArgs + 'dependencies'
    ) 'gradle'
} finally {
    $env:GRADLE_USER_HOME = $previousGradleHome
}
