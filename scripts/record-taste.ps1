# record-taste.ps1 - Contextual RL Preference Ledger CLI Recorder
param(
    [Parameter(Mandatory=$true)]
    [string]$Domain,

    [Parameter(Mandatory=$true)]
    [string]$Pattern,

    [Parameter(Mandatory=$true)]
    [ValidateSet("+1", "1", "0", "-1")]
    [string]$Polarity,

    [string]$Note = "",
    [string]$Source = "user-feedback",

    [Alias("Workspace")]
    [string]$RootDir = ""
)

$ErrorActionPreference = "Stop"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8NoBom
$OutputEncoding = $utf8NoBom

try {
    $mjsScript = Join-Path $PSScriptRoot "record-taste.mjs"
    if (-not (Test-Path $mjsScript)) {
        Write-Error "Missing recorder script: $mjsScript"
        exit 1
    }

    $nodeArgs = @(
        $mjsScript,
        "--domain", $Domain,
        "--pattern", $Pattern,
        "--polarity", $Polarity,
        "--source", $Source
    )
    if ($Note) { $nodeArgs += @("--note", $Note) }
    if ($RootDir) { $nodeArgs += @("--workspace", $RootDir) }

    $out = & node @nodeArgs
    $code = $LASTEXITCODE
    if ($out) { Write-Output $out }
    exit $code
} catch {
    Write-Error ("record-taste.ps1 failed: " + $_.Exception.Message)
    exit 1
}
