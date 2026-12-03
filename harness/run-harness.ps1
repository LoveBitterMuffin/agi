# run-harness.ps1 - Windows Compatibility Shim for Universal 4-Stage Harness
param(
    [string]$RootDir = ".",
    [switch]$Fast,
    [switch]$SelfHeal,
    [int]$Stage = 0
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

$resolvedRoot = (Resolve-Path $RootDir).Path

function Detect-SourceDir {
    param([string]$Root)
    foreach ($rel in @("src", "app", "lib", "packages", "internal", "hooks")) {
        $cand = Join-Path $Root $rel
        if (Test-Path $cand) { return $rel }
    }
    return ""
}

function Detect-TestCommands {
    param([string]$Root, [switch]$IsFast)
    $cmds = @()
    $pyTests = Join-Path $Root "tests"
    $hasPyConfig = (Test-Path (Join-Path $Root "pytest.ini")) -or (Test-Path (Join-Path $Root "pyproject.toml"))
    if ($hasPyConfig) {
        if ($IsFast -and (Test-Path (Join-Path $pyTests "test_fast.py"))) {
            $cmds += @{ Cmd = "python -B -m pytest -o dont_write_bytecode=True tests/test_fast.py"; Log = "pytest_fast" }
        } else {
            $cmds += @{ Cmd = "python -B -m pytest -o dont_write_bytecode=True"; Log = "pytest_full" }
        }
    } elseif ((Test-Path $pyTests) -and (Get-ChildItem -Path $pyTests -Filter "*.py" -ErrorAction SilentlyContinue | Select-Object -First 1)) {
        $cmds += @{ Cmd = "python -B -m pytest -o dont_write_bytecode=True tests"; Log = "pytest_tests" }
    } else {
        $extraPyTests = Get-ChildItem -Path $Root -Recurse -File -Include "test_*.py", "*_test.py" -ErrorAction SilentlyContinue |
            Where-Object { $_.FullName -notmatch '[\\/](?:node_modules|\.venv|venv|\.git|\.worktrees|scratch|__pycache__)[\\/]' } |
            Select-Object -First 1
        if ($extraPyTests) {
            $cmds += @{ Cmd = "python -B -m pytest -o dont_write_bytecode=True"; Log = "pytest_auto" }
        }
    }

    $pkgJson = Join-Path $Root "package.json"
    $pkgTestCmd = ""
    if (Test-Path $pkgJson) {
        $pkgRaw = Get-Content $pkgJson -Raw -Encoding UTF8
        if ($pkgRaw -match '"test"\s*:\s*"([^"]+)"' -and $matches[1] -notmatch 'no test specified') {
            $pkgTestCmd = $matches[1]
            $cmds += @{ Cmd = "npm test"; Log = "npm_test" }
        }
    }

    $rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd('\', '/')
    $mjsTests = @(Get-ChildItem -Path $Root -Recurse -Filter "*.test.mjs" -File -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -notmatch '[\\/](?:node_modules|\.git|\.worktrees|scratch)[\\/]' } |
        Sort-Object FullName)
    if ($mjsTests.Count -gt 0 -and ($pkgTestCmd -notmatch '^\s*node\s+--test\s*$')) {
        $relPaths = @($mjsTests | ForEach-Object {
            $rel = $_.FullName.Substring($rootFull.Length).TrimStart('\', '/').Replace('\', '/')
            if ($rel -match '\s') { "`"$rel`"" } else { $rel }
        })
        $cmds += @{ Cmd = ("node --test " + ($relPaths -join " ")); Log = "node_test" }
    }

    if (Test-Path (Join-Path $Root "Cargo.toml")) { $cmds += @{ Cmd = "cargo test"; Log = "cargo_test" } }
    if (Test-Path (Join-Path $Root "go.mod")) { $cmds += @{ Cmd = "go test ./..."; Log = "go_test" } }
    if ($cmds.Count -eq 0) { return @() }
    return $cmds
}

function Detect-TestCommand {
    param([string]$Root, [switch]$IsFast)
    $all = Detect-TestCommands -Root $Root -IsFast:$IsFast
    if (-not $all -or $all.Count -eq 0) { return $null }
    $first = if ($all -is [array]) { $all[0] } else { $all }
    if ($null -eq $first) { return $null }
    if ($first.Log -eq "node_test" -and $first.Cmd -match '^node --test (?:"?tests/[^/"]+\.test\.mjs"?\s*)+$') {
        return @{ Cmd = "node --test tests/*.test.mjs"; Log = "node_test" }
    }
    return $first
}

Push-Location $resolvedRoot
try {
    $runner = Join-Path $PSScriptRoot "run-harness.mjs"
    if (-not (Test-Path $runner)) {
        Write-Host "[FAIL] Missing runner: $runner" -ForegroundColor Red
        exit 1
    }
    $nodeArgs = @($runner, "--root", $resolvedRoot)
    if ($Fast) { $nodeArgs += "--fast" }
    if ($SelfHeal) { $nodeArgs += "--self-heal" }
    if ($Stage -gt 0) { $nodeArgs += @("--stage", $Stage.ToString()) }
    & node @nodeArgs
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
