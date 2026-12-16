<# 
Prepares a ChatGPT review packet from docs/AI_HANDOFF.md.
Read-only helper: prints packet to console and optionally writes a timestamped copy.
Does NOT send anything and does NOT contact ChatGPT.
#>
[CmdletBinding()]
param(
  [string]$HandoffPath = "docs/AI_HANDOFF.md",
  [switch]$WriteCopy
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$handoff = Join-Path $root $HandoffPath
if (-not (Test-Path $handoff)) { throw "Handoff file not found: $handoff" }

$content = Get-Content -Raw -Encoding UTF8 $handoff
$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
$packet = @"
# CAREERSPHERE REVIEW PACKET (prepared for manual/confirmed send)
Prepared: $ts
Source: $HandoffPath

IMPORTANT FOR REVIEWER (ChatGPT):
- CareerSphere is feature-frozen RC1.
- Please respond with exactly one decision: APPROVE / MODIFY / REJECT / INVESTIGATE.
- If MODIFY, list required changes and acceptance criteria.
- Do not approve scope expansion.

---
$content
---
END OF PACKET
"@

Write-Output $packet

if ($WriteCopy) {
  $outDir = Join-Path $root "docs/review-packets"
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null
  $file = Join-Path $outDir ("handoff-packet-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".md")
  Set-Content -Path $file -Value $packet -Encoding UTF8
  Write-Output ""
  Write-Output "Wrote copy: $file"
}
