# Tests install.ps1 without installing anything: which file it picks, and what it refuses.
# Safe on any machine: it only uses -Check and -DownloadOnly.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$port = 8799
$saved = $env:PYXFORGE_GITHUB_API
$script:failed = 0

function Invoke-Script([string]$scenario, [string[]]$with) {
  if ($scenario) { $env:PYXFORGE_GITHUB_API = "http://127.0.0.1:$port/$scenario" } else { $env:PYXFORGE_GITHUB_API = $saved }
  $out = & powershell -NoProfile -ExecutionPolicy Bypass -File "$root\public\install.ps1" @with | Out-String
  [pscustomobject]@{ Code = $LASTEXITCODE; Out = $out }
}
function Test-Case([string]$name, $run, [int]$code, [string]$text) {
  if ($run.Code -eq $code -and $run.Out.Contains($text)) { "ok    $name"; return }
  $script:failed++
  "FAIL  $name`n      wanted code $code and '$text', got code $($run.Code):`n$($run.Out)"
}

$stub = Start-Process node -ArgumentList "`"$PSScriptRoot\stub-github.mjs`"", $port -PassThru -WindowStyle Hidden
try {
  for ($i = 0; $i -lt 50; $i++) { try { $null = Invoke-WebRequest "http://127.0.0.1:$port/old/repos/obstinix/PyxForge/releases" -UseBasicParsing; break } catch { Start-Sleep -Milliseconds 200 } }

  Test-Case 'old installer name'    (Invoke-Script old '-Channel', 'beta', '-Check') 0 'File:      PyxForge-Setup-3.0.0-rc.2.exe'
  Test-Case 'old portable name'     (Invoke-Script old '-Channel', 'beta', '-Check', '-Portable') 0 'File:      PyxForge-Portable-3.0.0-rc.2.zip'
  Test-Case 'old development build' (Invoke-Script old '-Channel', 'dev', '-Check') 0 'File:      PyxForge-Setup-3.0.0-dev.9237c75.exe'
  Test-Case 'stable installer name' (Invoke-Script stable '-Check') 0 'File:      PyxForge-Windows-x64.exe'
  Test-Case 'stable portable name'  (Invoke-Script stable '-Check', '-Portable') 0 'File:      PyxForge-Windows-x64-Portable.zip'
  Test-Case 'digests that disagree' (Invoke-Script tampered '-Channel', 'beta', '-DownloadOnly') 1 'nothing was downloaded'
  Test-Case 'a foreign download'    (Invoke-Script elsewhere '-Channel', 'beta', '-DownloadOnly') 1 'does not point at'
  Test-Case 'no checksum list'      (Invoke-Script nosums '-Channel', 'beta', '-DownloadOnly') 1 'cannot be checked'

  # The real releases: each channel works if it has a release, and says so if it has none.
  foreach ($c in 'stable', 'beta', 'dev') {
    $v = "$(node "$PSScriptRoot\channels.mjs" $c)".Trim()
    if ($LASTEXITCODE) { throw 'the published releases could not be read' }
    if ($v) { Test-Case "real $c release" (Invoke-Script '' '-Channel', $c, '-Check') 0 "Available: $v in the $c channel" }
    else { Test-Case "no $c release" (Invoke-Script '' '-Channel', $c, '-Check') 1 "no $c release has been published yet" }
  }
  $names = @{ '' = 'PyxForge-Beta-Windows-x64.exe'; '-Portable' = 'PyxForge-Beta-Windows-x64-Portable.zip' }
  foreach ($mode in '', '-Portable') {
    $run = Invoke-Script '' (@('-Version', 'v3.1.0-beta.3', '-DownloadOnly') + @($mode | Where-Object { $_ }))
    Test-Case "download $($names[$mode])" $run 0 $names[$mode]
    Test-Case '  and its checksum' $run 0 'SHA-256 verified'
    if ($run.Out -match 'Verified file kept at (.+)') { Remove-Item -LiteralPath (Split-Path -Parent $Matches[1].Trim()) -Recurse -Force }
  }
} finally {
  Stop-Process -Id $stub.Id -ErrorAction SilentlyContinue
  $env:PYXFORGE_GITHUB_API = $saved
}
if ($script:failed) { "$script:failed failed"; exit 1 }
'all passed'
