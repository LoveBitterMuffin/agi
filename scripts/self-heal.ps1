# self-heal.ps1 - Autonomous Memory & Workspace Repair Engine
param(
    [switch]$RepairMemory,
    [switch]$RepairPointers,
    [switch]$CleanLogs,
    [switch]$SyncAgents,
    [switch]$All,
    [int]$LogRetentionHours = 48,
    [string]$RootDir = ""
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $OutputEncoding = $utf8NoBom

$cwd = (Get-Location).ProviderPath
$gitTop = ""; $scan = $cwd
while ($scan) {
    if (Test-Path (Join-Path $scan ".git")) { $gitTop = $scan; break }
    $scan = [System.IO.Path]::GetDirectoryName($scan)
}
$homeNorm = [System.IO.Path]::GetFullPath($HOME).TrimEnd('\', '/')
$repoRoot = if ($RootDir) { [System.IO.Path]::GetFullPath($RootDir) } elseif ($gitTop -and ([System.IO.Path]::GetFullPath($gitTop).TrimEnd('\', '/') -ne $homeNorm)) { $gitTop } else { $cwd }
$doAll = $All -or (-not ($RepairMemory -or $RepairPointers -or $CleanLogs -or $SyncAgents))
$repairedCount = 0; $semverBumps = @(); $clampedPointers = @(); $purgedLogsCount = 0; $syncedAgentsCount = 0; $syncedAgentNames = @()

# 1. Synchronize Chapter SemVer to Index.md
if ($doAll -or $RepairMemory) {
    $indexPath = Join-Path $repoRoot "memory\Index.md"
    $chaptersDir = Join-Path $repoRoot "memory\wiki\chapters"
    if ((Test-Path $indexPath) -and (Test-Path $chaptersDir)) {
        $indexLines = (Get-Content $indexPath -Raw -Encoding UTF8) -split "\r?\n", -1
        $indexMod = $false
        foreach ($ch in @(Get-ChildItem -Path $chaptersDir -Filter "*.md" -File)) {
            $chRaw = Get-Content $ch.FullName -Raw -Encoding UTF8
            if (-not ($chRaw -match '(?ms)^---\s*\r?\n(.*?)\r?\n---' -and $matches[1] -match '(?m)^version:\s*([0-9]+\.[0-9]+\.[0-9]+)')) { continue }
            $actualVer = $matches[1]
            $chId = if ($chRaw -match '(?m)^chapter_id:\s*(CH-[0-9]+)') { $matches[1] } else { "" }
            for ($i = 0; $i -lt $indexLines.Count; $i++) {
                $line = $indexLines[$i]
                if ($line -notmatch '^\s*\|') { continue }
                if (-not (($chId -and ($line -match ('\|\s*`?' + [regex]::Escape($chId) + '`?\s*\|'))) -or ($line -match ('\[' + [regex]::Escape($ch.Name) + '\]')))) { continue }
                $vp = '(\|\s*`?)([0-9]+\.[0-9]+\.[0-9]+)(`?\s*\|)'
                if ($line -match $vp -and $matches[2] -ne $actualVer) {
                    $indexLines[$i] = [regex]::Replace($line, $vp, "`${1}$actualVer`${3}", 1)
                    Write-Host "[HEAL] Updated $($ch.Name) in Index.md -> $actualVer (was $($matches[2]))" -ForegroundColor Green
                    $semverBumps += "$($ch.Name): $($matches[2]) -> $actualVer"; $indexMod = $true; $repairedCount++
                }
            }
        }
        if ($indexMod) { [System.IO.File]::WriteAllText($indexPath, ($indexLines -join "`n"), $utf8NoBom) }
    }
}

# 2. Repair Out-of-Bound Lossless Pointers in Chapters
if ($doAll -or $RepairPointers) {
    $vaultDir = Join-Path $repoRoot "memory\raw\vault"
    $chaptersDir = Join-Path $repoRoot "memory\wiki\chapters"
    if ((Test-Path $vaultDir) -and (Test-Path $chaptersDir)) {
        foreach ($ch in @(Get-ChildItem -Path $chaptersDir -Filter "*.md" -File)) {
            $chContent = Get-Content $ch.FullName -Raw -Encoding UTF8
            $mod = $false
            $pattern = '(RAW-(?:SPEC-)?[0-9]{4}-[0-9]{3}(?:_[a-zA-Z0-9_\-\.]+?)?\.md).*?lines\s+([0-9]+)-([0-9]+)'
            foreach ($m in [regex]::Matches($chContent, $pattern)) {
                $rawPath = Join-Path $vaultDir $m.Groups[1].Value
                if (Test-Path $rawPath) {
                    $tot = @(Get-Content $rawPath -Encoding UTF8).Count
                    $startL = [int]$m.Groups[2].Value; $endL = [int]$m.Groups[3].Value
                    if ($tot -gt 0 -and $endL -gt $tot) {
                        $newEnd = $tot; $newStart = [Math]::Min($startL, $newEnd)
                        $chContent = $chContent.Replace($m.Value, ($m.Value -replace "lines\s+[0-9]+-[0-9]+", "lines $newStart-$newEnd"))
                        Write-Host "[HEAL] Clamped pointer in $($ch.Name) -> $($m.Groups[1].Value) lines $newStart-$newEnd" -ForegroundColor Yellow
                        $clampedPointers += "$($ch.Name): $($m.Groups[1].Value) lines $newStart-$newEnd"; $mod = $true; $repairedCount++
                    }
                }
            }
            if ($mod) { [System.IO.File]::WriteAllText($ch.FullName, $chContent, $utf8NoBom) }
        }
    }
}

# 3. Clean Stale Scratch Logs Older than LogRetentionHours
if ($doAll -or $CleanLogs) {
    $logsDir = Join-Path $repoRoot "scratch\logs"
    if (Test-Path $logsDir) {
        $staleTime = (Get-Date).AddHours(-$LogRetentionHours)
        foreach ($log in @(Get-ChildItem -Path $logsDir -Filter "*.log" -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt $staleTime })) {
            Remove-Item $log.FullName -Force -ErrorAction SilentlyContinue
            $repairedCount++; $purgedLogsCount++
        }
        if ($purgedLogsCount -gt 0) { Write-Host "[HEAL] Purged $purgedLogsCount stale logs from scratch\logs\" -ForegroundColor DarkGray }
    }
}

# 4. Reconcile and Sync Agent Registry
if ($doAll -or $SyncAgents) {
    $regScript = Join-Path $PSScriptRoot "..\hooks\agent-registry.mjs"
    if (Test-Path $regScript) {
        $syncOut = & node $regScript sync 2>$null
        if ($LASTEXITCODE -eq 0 -and $syncOut) {
            try {
                $sj = ($syncOut -join "`n") | ConvertFrom-Json
                if ($sj.success) {
                    $syncedAgentsCount = [int]$sj.count
                    $syncedAgentNames = @($sj.agents | ForEach-Object { $_.name })
                    Write-Host "[HEAL] Reconciled Agent Registry: $syncedAgentsCount agent(s) active" -ForegroundColor Green
                    $repairedCount++
                }
            } catch { Write-Host "[WARN] Registry parse: $($_.Exception.Message)" -ForegroundColor Yellow }
        }
    }
}

# 5. Persist Audit Report and Print Summary Table
$memLogsDir = Join-Path $repoRoot "memory\logs"
if (-not (Test-Path $memLogsDir) -and (Test-Path (Join-Path $repoRoot "memory"))) {
    New-Item -ItemType Directory -Path $memLogsDir -Force -ErrorAction SilentlyContinue | Out-Null
}
if (Test-Path $memLogsDir) {
    $reportFile = Join-Path $memLogsDir "HarnessUpdateReport.md"
    $sb = if ($semverBumps.Count) { ($semverBumps | ForEach-Object { "- $_" }) -join "`n" } else { "None" }
    $cp = if ($clampedPointers.Count) { ($clampedPointers | ForEach-Object { "- $_" }) -join "`n" } else { "None" }
    $an = if ($syncedAgentNames.Count) { $syncedAgentNames -join ", " } else { "None" }
    $rep = "# Harness Update Report`nGenerated: $((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'))`n`n## Summary`n- Repaired Items: $repairedCount`n- SemVer Bumps: $($semverBumps.Count)`n- Clamped Pointers: $($clampedPointers.Count)`n- Purged Logs: $purgedLogsCount`n- Synced Agents: $syncedAgentsCount`n`n## Details`n### SemVer Bumps`n$sb`n`n### Clamped Pointers`n$cp`n`n### Agent Registry ($syncedAgentsCount)`n- Active: $an`n"
    [System.IO.File]::WriteAllText($reportFile, $rep, $utf8NoBom)
    Write-Host "[REPORT] Persisted update report to: $reportFile" -ForegroundColor DarkCyan
}

Write-Host "`n--- Memory & Registry Self-Update Report ---" -ForegroundColor Cyan
Write-Host "| Update Metric         | Result                   |" -ForegroundColor Gray
Write-Host "|-----------------------|--------------------------|" -ForegroundColor Gray
Write-Host "| SemVer Synchronized   | $($semverBumps.Count.ToString().PadRight(24)) |" -ForegroundColor Gray
Write-Host "| Clamped Pointers      | $($clampedPointers.Count.ToString().PadRight(24)) |" -ForegroundColor Gray
Write-Host "| Purged Stale Logs     | $($purgedLogsCount.ToString().PadRight(24)) |" -ForegroundColor Gray
Write-Host "| Synced Agent Registry | $($syncedAgentsCount.ToString().PadRight(24)) |" -ForegroundColor Gray
Write-Host "Self-Healing complete: $repairedCount item(s) repaired or normalized." -ForegroundColor Green
exit 0
