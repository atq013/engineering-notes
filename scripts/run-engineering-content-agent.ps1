[CmdletBinding()]
param(
    [ValidateSet('new','revise','mixed')][string]$Mode = 'mixed',
    [ValidateRange(1,20)][int]$Count = 2,
    [switch]$Scheduled
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$env:Path = "$env:APPDATA\npm;$env:ProgramFiles\nodejs;$env:Path"
$npm = Get-Command npm.cmd -ErrorAction Stop
Push-Location -LiteralPath $repo
try {
    $arguments = @('run','agent:local','--',"--mode=$Mode","--count=$Count")
    if ($Scheduled) { $arguments += '--scheduled' }
    & $npm.Source @arguments
    exit $LASTEXITCODE
} finally { Pop-Location }
