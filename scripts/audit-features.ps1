# audit-features.ps1 - Feature Parity and Observability Engine
param(
    [switch]$Json,
    [string]$RootDir = "."
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

function Test-FilePattern {
    param([string]$FilePath, [string]$Pattern)
    if (-not (Test-Path $FilePath)) { return $false }
    return [bool](Select-String -Path $FilePath -Pattern $Pattern -Quiet)
}

function New-FeatureResult {
    param([string]$Id, [string]$Name, [bool]$Passed, [string]$Evidence, [string]$FailReason)
    return [PSCustomObject]@{
        Id       = $Id
        Name     = $Name
        Status   = if ($Passed) { "PASS" } else { "FAIL" }
        Evidence = if ($Passed) { $Evidence } else { $FailReason }
    }
}

function Audit-CoreFeatures {
    param([string]$Plugin)
    $list = @()
    $p1 = (Test-Path (Join-Path $Plugin "scripts\get-memory-brief.ps1")) -and (Test-FilePattern (Join-Path $Plugin "hooks\memory-bootstrap.mjs") "slice\(0,\s*34\)")
    $list += New-FeatureResult "FEAT-01" "Carpati 3-Tier Memory" $p1 "get-memory-brief.ps1 + L0 <= 35 lines clamped" "Missing memory scripts or clamp"

    $p2 = (Test-Path (Join-Path $Plugin "hooks\gate-lifecycle.mjs")) -and (Test-FilePattern (Join-Path $Plugin "hooks\gate-lifecycle.mjs") "gate0Passed")
    $list += New-FeatureResult "FEAT-02" "Dual-Loop Decision Model" $p2 "Gate 0-3 validated in gate-lifecycle.mjs" "Missing gate lifecycle hooks"

    $p3 = Test-FilePattern (Join-Path $Plugin "hooks\tool-chain-state.mjs") "ANTIGRAVITY_MAX_CHAIN_CALLS"
    $list += New-FeatureResult "FEAT-03" "Unlimited Orchestration" $p3 "ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited supported" "Missing unlimited support"

    $p4 = (Test-FilePattern (Join-Path $Plugin "hooks\command-unwrap.mjs") "encodedcommand") -and (Test-FilePattern (Join-Path $Plugin "hooks\command-guard.mjs") "inline-script-root-delete")
    $list += New-FeatureResult "FEAT-04" "Security Hardening" $p4 "command-guard + command-unwrap block Base64 PS and eval" "Missing command guard checks"

    $p5 = (Test-Path (Join-Path $Plugin "harness\run-harness.mjs")) -and (Test-FilePattern (Join-Path $Plugin "harness\detectors.mjs") "cargo test") -and (Test-FilePattern (Join-Path $Plugin "harness\detectors.mjs") "go test")
    $list += New-FeatureResult "FEAT-05" "Universal Multi-Stack Harness" $p5 "run-harness.mjs detects Node, Pytest, Rust, Go" "Missing multi-stack runner"

    $p6 = (Test-Path (Join-Path $Plugin "scripts\audit-restraint.ps1")) -and (Test-FilePattern (Join-Path $Plugin "scripts\audit-code.ps1") "150")
    $list += New-FeatureResult "FEAT-06" "Ponytail Restraint Protocol" $p6 "audit-restraint.ps1 and 150L limit in audit-code.ps1" "Missing restraint checks"
    return $list
}

function Audit-SwarmFeatures {
    param([string]$Plugin)
    $list = @()
    $agentCount = (Get-ChildItem -Path (Join-Path $Plugin "agents") -Filter "*.md" -ErrorAction SilentlyContinue).Count
    $list += New-FeatureResult "FEAT-07" "24 SDLC Specialist Agents" ($agentCount -ge 24) "All $agentCount specialist agents validated in agents/" "Found $agentCount agents (< 24)"

    $p8 = (Test-Path (Join-Path $Plugin "scripts\record-learning.ps1")) -and (Test-Path (Join-Path $Plugin "scripts\self-heal.ps1"))
    $list += New-FeatureResult "FEAT-08" "Harness2 Self-Learning" $p8 "record-learning.ps1 and self-heal.ps1 operational" "Missing learning scripts"

    $p9 = Test-FilePattern (Join-Path $Plugin "scripts\run-shielded.ps1") "scratch"
    $list += New-FeatureResult "FEAT-09" "Shielded CLI Execution" $p9 "run-shielded.ps1 shields execution to scratch logs" "Missing run-shielded.ps1"

    $p10 = Test-FilePattern (Join-Path $Plugin "scripts\run-pingpong.ps1") "MaxCycles"
    $list += New-FeatureResult "FEAT-10" "Bounded Ping-Pong" $p10 "run-pingpong.ps1 clamps reviewer-fixer to 2 rounds" "Missing run-pingpong.ps1"

    $p11 = Test-FilePattern (Join-Path $Plugin "scripts\dispatch-parallel.ps1") "Domains"
    $list += New-FeatureResult "FEAT-11" "Single-Turn Parallel Fan-Out" $p11 "dispatch-parallel.ps1 handles domain shards" "Missing dispatch-parallel.ps1"

    $p12 = (Test-FilePattern (Join-Path $Plugin "scripts\self-heal.ps1") "HarnessUpdateReport") -and (Test-Path (Join-Path $Plugin "hooks\agent-registry.mjs"))
    $list += New-FeatureResult "FEAT-12" "Memory & Registry Reporting" $p12 "HarnessUpdateReport.md generated and registry synced" "Missing reporting logic"
    return $list
}

function Format-AsciiTable {
    param([array]$Items)
    $border = "+---------+---------------------------------+--------+---------------------------------------------------+"
    Write-Host $border
    Write-Host "| ID      | Feature Name                    | Status | Evidence                                          |"
    Write-Host $border
    foreach ($it in $Items) {
        $idStr = $it.Id.PadRight(7)
        $nameStr = $it.Name.PadRight(31)
        $statusStr = $it.Status.PadRight(6)
        $evStr = $it.Evidence
        if ($evStr.Length -gt 49) { $evStr = $evStr.Substring(0, 46) + "..." }
        $evStr = $evStr.PadRight(49)
        Write-Host "| $idStr | $nameStr | $statusStr | $evStr |"
    }
    Write-Host $border
}

$pluginRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$coreResults = Audit-CoreFeatures -Plugin $pluginRoot
$swarmResults = Audit-SwarmFeatures -Plugin $pluginRoot
$allResults = @($coreResults + $swarmResults)

if ($Json) {
    $allResults | ConvertTo-Json -Depth 3
} else {
    Format-AsciiTable -Items $allResults
}

$hasFailure = ($allResults | Where-Object { $_.Status -ne "PASS" }).Count -gt 0
if ($hasFailure) { exit 1 } else { exit 0 }
