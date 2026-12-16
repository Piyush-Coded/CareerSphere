<# 
Records a reviewer response/decision into docs/AI_HANDOFF.md (append-only section).
Use this after the user pastes the actual ChatGPT response (manual) or after a confirmed browser capture.
Does NOT send anything and does NOT fabricate responses.
#>
[CmdletBinding()]
param(
  [string]$HandoffPath = "docs/AI_HANDOFF.md",
  [Parameter(Mandatory=$true)][ValidateSet('APPROVE','MODIFY','REJECT','INVESTIGATE','AMBIGUOUS')]
  [string]$Decision,
  [Parameter(Mandatory=$true)][string]$Source,   # e.g. "manual paste by user" or "browser capture (confirmed)"
  [Parameter(Mandatory=$true)][string]$TabUrl,
  [Parameter(Mandatory=$true)][string]$TabTitle,
  [string]$ResponseFile
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$handoff = Join-Path $root $HandoffPath
if (-not (Test-Path $handoff)) { throw "Handoff file not found: $handoff" }

if (-not $ResponseFile) { throw "Provide -ResponseFile pointing to a text file containing the verbatim ChatGPT response." }
$respPath = if ([System.IO.Path]::IsPathRooted($ResponseFile)) { $ResponseFile } else { Join-Path $root $ResponseFile }
if (-not (Test-Path $respPath)) { throw "Response file not found: $respPath" }
$response = Get-Content -Raw -Encoding UTF8 $respPath

$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
$entry = @"

## ChatGPT review record ($ts)
- Decision: $Decision
- Source: $Source
- Target tab URL: $TabUrl
- Target tab title: $TabTitle
- Response file: $ResponseFile

### ChatGPT response (verbatim)
````text
$response
````
"@

Add-Content -Path $handoff -Value $entry -Encoding UTF8
Write-Output "Recorded decision '$Decision' in $HandoffPath"
