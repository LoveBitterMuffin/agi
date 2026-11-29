# run-harness.ps1 - Universal 4-Stage Embedded CI/CD Verification Harness
param(
    [string]$RootDir = ".",
    [switch]$Fast,
    [switch]$SelfHeal
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

$resolvedRoot = (Resolve-Path $RootDir).Path
$scriptsDir = Join-Path $resolvedRoot ".agents\scripts"
$pluginScriptsDir = Join-Path $PSScriptRoot "..\scripts"
$failedStages = @()

function Invoke-StageScript {
    param([string]$Label, [string]$ScriptName, [string[]]$Arguments = @())
    $scriptPath = Join-Path $scriptsDir $ScriptName
    if (-not (Test-Path $scriptPath)) {
        $scriptPath = Join-Path $pluginScriptsDir $ScriptName
    }
    if (-not (Test-Path $scriptPath)) {
        Write-Host "[FAIL] Missing script: $ScriptName (checked $scriptsDir and $pluginScriptsDir)" -ForegroundColor Red
        return $false
    }
    Write-Host "`n--- $Label ($ScriptName) ---" -ForegroundColor Cyan
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath @Arguments | Out-Host
    return ($LASTEXITCODE -eq 0)
}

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

    if (Test-Path (Join-Path $Root "Cargo.toml")) {
        $cmds += @{ Cmd = "cargo test"; Log = "cargo_test" }
    }
    if (Test-Path (Join-Path $Root "go.mod")) {
        $cmds += @{ Cmd = "go test ./..."; Log = "go_test" }
    }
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
    $srcDir = Detect-SourceDir -Root $resolvedRoot
    Write-Host "==========================================" -ForegroundColor Cyan
    Write-Host "  AntiGravity 4-Stage Verification Harness" -ForegroundColor Cyan
    Write-Host "  Mode: $(if ($Fast) { 'FAST' } else { 'FULL' }) | SelfHeal: $SelfHeal | Src: $(if ($srcDir) { $srcDir } else { 'auto' })" -ForegroundColor DarkCyan
    Write-Host "==========================================" -ForegroundColor Cyan

    $s1 = Invoke-StageScript -Label "Stage 1: Memory Integrity" -ScriptName "audit-memory.ps1" -Arguments @("-RootDir", $resolvedRoot)
    if (-not $s1 -and $SelfHeal) {
        Write-Host "[SELF-HEAL] Running self-heal.ps1 -All and retrying Stage 1..." -ForegroundColor Yellow
        $null = Invoke-StageScript -Label "Stage 1 Self-Heal" -ScriptName "self-heal.ps1" -Arguments @("-All")
        $s1 = Invoke-StageScript -Label "Stage 1 Retry" -ScriptName "audit-memory.ps1" -Arguments @("-RootDir", $resolvedRoot)
    }
    if (-not $s1) { $failedStages += "Stage 1 (audit-memory)" }

    $s2a = Invoke-StageScript -Label "Stage 2a: Code Audit" -ScriptName "audit-code.ps1"
    $s2b = Invoke-StageScript -Label "Stage 2b: Restraint Audit" -ScriptName "audit-restraint.ps1"
    if (-not ($s2a -and $s2b)) { $failedStages += "Stage 2 (code/restraint audit)" }

    $testInfos = @(Detect-TestCommands -Root $resolvedRoot -IsFast:$Fast)
    if ($testInfos.Count -gt 0) {
        foreach ($ti in $testInfos) {
            $ok = Invoke-StageScript -Label "Stage 3: Test Matrix ($($ti.Log))" -ScriptName "run-shielded.ps1" -Arguments @(
                "-CommandLine", $ti.Cmd,
                "-LogName", $ti.Log
            )
            if ($ti.Log -match 'pytest') {
                Get-ChildItem -Path $resolvedRoot -Include "__pycache__" -Recurse -Directory -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
            }
            if (-not $ok) { $failedStages += "Stage 3 ($($ti.Log))" }
        }
    } else {
        Write-Host "`n--- Stage 3: Test Matrix ---" -ForegroundColor Cyan
        Write-Host "[SKIP] No pytest, npm test, node --test, cargo test, or go test suite detected." -ForegroundColor Yellow
    }

    $s4a = Invoke-StageScript -Label "Stage 4a: Release Audit" -ScriptName "release-audit.ps1" -Arguments @("-RootDir", $resolvedRoot)
    $s4b = Invoke-StageScript -Label "Stage 4b: Ping-Pong VerifyOnly" -ScriptName "run-pingpong.ps1" -Arguments @("-VerifyOnly")
    if (-not ($s4a -and $s4b)) { $failedStages += "Stage 4 (release/pingpong)" }

    Write-Host "`n==========================================" -ForegroundColor Cyan
    if ($failedStages.Count -eq 0) {
        Write-Host "[PASS] All 4 harness stages passed." -ForegroundColor Green
        exit 0
    }
    Write-Host "[FAIL] Harness failed in: $($failedStages -join ', ')" -ForegroundColor Red
    exit 1
} finally {
    Pop-Location
}
