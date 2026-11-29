# record-learning.ps1 - Automated Learning Reflector (Harness2 / Antigravity Pattern)
param(
    [Parameter(Mandatory=$true)]
    [string]$Title,

    [Parameter(Mandatory=$true)]
    [Alias("Context")]
    [string]$Trigger,

    [Parameter(Mandatory=$true)]
    [Alias("Rule")]
    [string]$AntiPattern,

    [Parameter(Mandatory=$true)]
    [Alias("Correction", "DeterministicInvariant")]
    [string]$CorrectivePattern,

    [string]$RootCause = "",
    [string]$VerificationEvidence = "",
    [string]$RootDir = ""
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

if ($RootDir) {
    $cwdPath = (Get-Location).ProviderPath
    $combined = if ([System.IO.Path]::IsPathRooted($RootDir)) { $RootDir } else { Join-Path $cwdPath $RootDir }
    $repoRoot = [System.IO.Path]::GetFullPath($combined)
} else {
    $cwd = (Get-Location).ProviderPath
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $gitTop = (git -C $cwd rev-parse --show-toplevel 2>$null)
    $ErrorActionPreference = $prevEap
    $homeNorm = [System.IO.Path]::GetFullPath($HOME).TrimEnd('\', '/')
    $cwdNorm = [System.IO.Path]::GetFullPath($cwd).TrimEnd('\', '/')
    $repoRoot = if ($gitTop -and ([System.IO.Path]::GetFullPath($gitTop).TrimEnd('\', '/') -ne $homeNorm -or $cwdNorm -eq $homeNorm)) { $gitTop } else { $cwd }
}
$learningsFile = Join-Path $repoRoot "memory\wiki\chapters\099_learnings.md"

if (-not (Test-Path $learningsFile)) {
    Write-Host "[FAIL] Learnings file $learningsFile not found." -ForegroundColor Red
    exit 1
}

$content = [System.IO.File]::ReadAllText($learningsFile, $utf8NoBom)

# 1. Determine Next LRN-YYYY-NNN ID without partial prefix collisions (e.g. LRN-2026-004)
$lrnMatches = [System.Text.RegularExpressions.Regex]::Matches($content, '(?<![0-9A-Za-z])LRN-(?:\d{4}-)?(\d{3})(?![0-9])')
$maxId = 0
foreach ($m in $lrnMatches) {
    $val = [int]$m.Groups[1].Value
    if ($val -gt $maxId) { $maxId = $val }
}
$currentYear = (Get-Date).ToString("yyyy")
$today = (Get-Date).ToString("yyyy-MM-dd")
$nextId = "{0:D3}" -f ($maxId + 1)
$lrnTag = "LRN-$currentYear-$nextId"

$dateTrigger = if ($Trigger -match '^\d{4}-\d{2}-\d{2}') { $Trigger } else { "$today / $Trigger" }
$rootCauseText = if ($RootCause) { $RootCause } else { "Observed during trigger: $Trigger" }
$evidenceText = if ($VerificationEvidence) { $VerificationEvidence } else { "Pending shielded harness verification" }

# 2. Format New Learning Block (all 5 harness2-learning fields)
$newBlock = @"
### [$lrnTag] $Title
- **Date / Trigger:** $dateTrigger
- **Root Cause:** $rootCauseText
- **Anti-Pattern:** $AntiPattern
- **Deterministic Invariant:** $CorrectivePattern
- **Verification Evidence:** $evidenceText

"@

# 3. Bump PATCH SemVer in Frontmatter (CRLF-safe)
$newVersion = "unversioned"
if ($content -match '(?m)^version:\s*["'']?(\d+)\.(\d+)\.(\d+)["'']?\s*\r?$') {
    $major = [int]$Matches[1]
    $minor = [int]$Matches[2]
    $patch = [int]$Matches[3] + 1
    $newVersion = "$major.$minor.$patch"
    $content = [System.Text.RegularExpressions.Regex]::Replace($content, '(?m)^version:\s*[^\r\n]*', "version: $newVersion")
}

# 4. Insert BEFORE Section 4 Template so get-memory-brief.ps1 surfaces active learnings
$nl = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
$normBlock = ($newBlock -replace "\r?\n", $nl).TrimEnd("`r", "`n")
if ($content -match '(?m)^##\s+4\.[^\r\n]*') {
    $content = [System.Text.RegularExpressions.Regex]::Replace($content, '(?m)(^##\s+4\.[^\r\n]*)', "$normBlock$nl$nl`$1", 1)
} elseif ($content -match '(?m)^##\s+Template[^\r\n]*') {
    $content = [System.Text.RegularExpressions.Regex]::Replace($content, '(?m)(^##\s+Template[^\r\n]*)', "$normBlock$nl$nl`$1", 1)
} else {
    $content = $content.TrimEnd("`r", "`n") + "$nl$nl$normBlock$nl"
}

[System.IO.File]::WriteAllText($learningsFile, $content, $utf8NoBom)

# 5. Sync 099_learnings.md version into memory/Index.md if present
$indexPath = Join-Path $repoRoot "memory\Index.md"
if ($newVersion -ne "unversioned" -and (Test-Path $indexPath)) {
    $idxLines = [System.IO.File]::ReadAllText($indexPath, $utf8NoBom) -split "\r?\n", -1
    $idxUpdated = $false
    for ($i = 0; $i -lt $idxLines.Count; $i++) {
        $row = $idxLines[$i]
        if ($row -notmatch '^\s*\|') { continue }
        if (($row -match '\[099_learnings\.md\]' -or $row -match '\|\s*`?CH-099`?\s*\|') -and $row -match '(\|\s*`?)(\d+\.\d+\.\d+)(`?\s*\|)') {
            $idxLines[$i] = [regex]::Replace($row, '(\|\s*`?)(\d+\.\d+\.\d+)(`?\s*\|)', "`${1}$newVersion`${3}", 1)
            $idxUpdated = $true
        }
    }
    if ($idxUpdated) {
        [System.IO.File]::WriteAllText($indexPath, ($idxLines -join $nl), $utf8NoBom)
    }
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Harness Learning Reflected into Memory   " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "[PASS] Recorded [$lrnTag]: $Title" -ForegroundColor Green
Write-Host "       Updated 099_learnings.md to version $newVersion" -ForegroundColor Yellow
