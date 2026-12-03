# generate-prompt.ps1 - Meta-Prompt Synthesizer and Subagent Dispatch Architect
param(
    [Parameter(Mandatory=$true)]
    [string]$SubagentName,

    [Parameter(Mandatory=$true)]
    [string]$TaskDescription,

    [string[]]$TargetFiles = @(),
    [switch]$EnforceTDD,
    [switch]$JsonOutput
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

$cwd = (Get-Location).ProviderPath
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$gitTop = (git -C $cwd rev-parse --show-toplevel 2>$null)
$ErrorActionPreference = $prevEap
$homeNorm = [System.IO.Path]::GetFullPath($HOME).TrimEnd('\', '/')
$cwdNorm = [System.IO.Path]::GetFullPath($cwd).TrimEnd('\', '/')
$repoRoot = if ($gitTop -and ([System.IO.Path]::GetFullPath($gitTop).TrimEnd('\', '/') -ne $homeNorm -or $cwdNorm -eq $homeNorm)) { $gitTop } else { $cwd }

# 1. Resolve Subagent Role & Profile (agents/ -> fallback subagents/, local -> plugin -> global)
$pluginRoot = if ($env:PLUGIN_ROOT) { $env:PLUGIN_ROOT } else { Split-Path -Parent $PSScriptRoot }
$candidates = @(
    (Join-Path $repoRoot ".agents/agents/$SubagentName.md"),
    (Join-Path $repoRoot ".agents/subagents/$SubagentName.md"),
    (Join-Path $pluginRoot "agents/$SubagentName.md"),
    (Join-Path $pluginRoot "subagents/$SubagentName.md")
)

$subagentFile = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
$homeDir = if ($HOME) { $HOME } elseif ($env:HOME) { $env:HOME } else { $env:USERPROFILE }
if (-not $subagentFile -and $homeDir) {
    $globalPlugins = Join-Path $homeDir ".gemini/config/plugins"
    if (Test-Path $globalPlugins) {
        $globalMatch = Get-ChildItem -Path (Join-Path $globalPlugins "*/agents/$SubagentName.md"), (Join-Path $globalPlugins "*/subagents/$SubagentName.md") -File -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($globalMatch) { $subagentFile = $globalMatch.FullName }
    }
}

$roleTitle = $SubagentName
$desc = "Specialized autonomous worker"
$isReadOnlyRole = $SubagentName -in @("research", "explorer-agent", "security-auditor", "code-archaeologist", "product-owner", "product-manager", "project-planner")

if ($subagentFile -and (Test-Path $subagentFile)) {
    $content = Get-Content $subagentFile -Raw -Encoding UTF8
    if ($content -match 'description:\s*(.*?)(?=\r?\n[a-zA-Z0-9_\-]+:|\r?\n---|\Z)') {
        $desc = ($matches[1] -replace '\s+', ' ').Trim()
    }
    if ($content -match '(?ms)tools:\s*\r?\n(.*?)(?=\r?\n[a-zA-Z0-9_\-]+:|\r?\n---|\Z)') {
        $toolBlock = $matches[1]
        if ($toolBlock -notmatch 'write_file|edit_file|run_command') {
            $isReadOnlyRole = $true
        }
    }
}

$nativeTypeName = if ($isReadOnlyRole -and -not $EnforceTDD) { "research" } else { "self" }
$shieldedPath = Join-Path $PSScriptRoot "run-shielded.ps1"
$plWord = (-join [char[]]@(0x041F,0x043B,0x0435,0x0439,0x0441,0x0445,0x043E,0x043B,0x0434,0x0435,0x0440))

# 2. Build 4-Section Structured Prompt
$boundaries = @()
if ($TargetFiles.Count -gt 0) {
    $boundaries += "- Target file paths: $($TargetFiles -join ', ')"
} else {
    $boundaries += "- Target scope: Strictly scoped to files relevant to this task."
}
$boundaries += "- Context Hygiene: Ban on full reads >250 lines; use range reads (read_file StartLine/EndLine)."
$boundaries += "- Micro-Modularity Contract (Rule 04): New files <=150 lines, functions <=30 lines, nesting <=3."
$boundaries += "- Ponytail 7-Rung Restraint (Rule 03): Rung 1 (YAGNI), Rung 2 (Re-use), Rung 3 (Stdlib), Rung 4 (Platform), Rung 5 (Dependencies), Rung 6 (Minimal Expression), Rung 7 (Minimum Code); -40% to -50% code volume."
$boundaries += "- Rule R-41 Anti-Slop: Ban on synthetic badges (APCA AAA PASS, STATUS // NODE-PULSE), fake affiliations; mandatory `[$plWord`: ...]`."
$boundaries += "- Terminal Isolation: Shield console output via run-shielded.ps1 ($shieldedPath)."

$actions = @()
$actions += "1. Inspect state/requirements for: $TaskDescription (range reads <250 lines)."
$actions += "2. Evaluate Ponytail 7-Rung Ladder of Restraint:"
$actions += "   - Rung 1 (YAGNI): Does this need to exist? Avoid code."
$actions += "   - Rung 2 (Re-use): Inspect symbol map / grep existing code."
$actions += "   - Rung 3 (Stdlib): Use language standard library built-ins."
$actions += "   - Rung 4 (Platform): Use native OS/shell runtime capabilities."
$actions += "   - Rung 5 (Dependencies): Use already installed packages."
$actions += "   - Rung 6 (Minimal Expression): Express in clean single function/pipeline."
$actions += "   - Rung 7 (Minimum Code): Write minimum code that works + 1 targeted test."
if ($EnforceTDD) {
    $actions += "3. Write machine-checked test in tests/ FIRST before implementing logic."
    $actions += "4. Implement minimum code complying with micro-modularity (<=150 lines/file, <=30 lines/function)."
    $actions += "5. Verify execution with shielded output ($shieldedPath)."
} else {
    $actions += "3. Execute changes adhering to Rule 04 (<=150 lines/file, <=30 lines/function, nesting <=3)."
    $actions += "4. Verify execution and ensure zero side effects or broken contracts."
}

$deliverable = @"
Return a concise summary (max 15 lines):
- Status: [SUCCESS / BLOCKED]
- Files Modified/Created: [List]
- Verification Proof: [Exit code & test run time]
- Memory & Doc Updates: [Wiki chapters touched if any]
"@

$prompt = @"
### 1. Role & Objective
${roleTitle} (TypeName: ${nativeTypeName}): $desc
Task Objective: $TaskDescription

### 2. Resource Boundaries
$($boundaries -join "`n")

### 3. Action Checklist
$($actions -join "`n")

### 4. Expected Deliverable
$deliverable
"@

if ($JsonOutput) {
    [PSCustomObject]@{
        Subagent = $SubagentName
        TypeName = $nativeTypeName
        Role = $roleTitle
        Prompt = $prompt
    } | ConvertTo-Json -Depth 3
} else {
    Write-Output $prompt
}
