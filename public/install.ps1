<#
.SYNOPSIS
  Installs, upgrades, checks or removes PyxForge on Windows, from its official GitHub Releases.

.DESCRIPTION
  What it does, in order:
    1. Checks this is 64-bit Windows 10 1809 or newer.
    2. Asks GitHub Releases (api.github.com, obstinix/PyxForge) for the newest release in the
       channel you chose: stable (default), beta or dev. Channels are never mixed.
    3. Picks the release's installer (or, with -Portable, its zip) by its exact file name:
         PyxForge-Beta-Windows-x64.exe and PyxForge-Beta-Windows-x64-Portable.zip for a beta,
         the same without "-Beta" for a version without a pre-release suffix, or the names used
         before 3.1.0-beta.3: PyxForge-Setup-<version>.exe and PyxForge-Portable-<version>.zip.
    4. Reads the release's SHA256SUMS.txt and GitHub's own digest for the file; both must agree.
    5. Downloads the file over HTTPS into a new temporary folder and checks its SHA-256.
       A file that does not match is deleted and nothing is run.
    6. Installs:
         installer: runs it silently for your user only (no administrator rights), into
                    %LOCALAPPDATA%\Programs\PyxForge. It closes a running PyxForge first.
         -Portable: unzips into -InstallDir (default %LOCALAPPDATA%\Programs\PyxForge-Portable),
                    replacing an older portable copy there only after the new one is unpacked.
    7. Confirms the installed version and deletes the temporary folder.

  It changes nothing else: no PATH edits, no services, no scheduled tasks, no registry keys
  besides the installer's own uninstall entry. Settings and projects are never touched.
  It never downgrades unless you pass -Force.

.EXAMPLE
  # Read it first, then run it:
  irm <site>/install.ps1 -OutFile install.ps1; notepad install.ps1; .\install.ps1 -Channel beta

.EXAMPLE
  & ([scriptblock]::Create((irm <site>/install.ps1))) -Channel beta -Portable

.EXAMPLE
  .\install.ps1 -Channel beta -Check   # what is installed, and what is available
  .\install.ps1 -Uninstall             # remove the installed copy (settings and projects stay)
#>
[CmdletBinding()]
param(
  # stable, beta (betas and release candidates) or dev (development builds).
  [ValidateSet('stable', 'beta', 'dev')]
  [string]$Channel = $(if ($env:PYXFORGE_CHANNEL) { $env:PYXFORGE_CHANNEL } else { 'stable' }),
  # A release tag, such as v3.0.0-rc.2, instead of the newest in the channel.
  [string]$Version = $env:PYXFORGE_VERSION,
  # Install the portable zip instead of running the installer.
  [switch]$Portable,
  # Where -Portable unpacks to.
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\PyxForge-Portable'),
  # Remove PyxForge (the installed copy, or with -Portable the portable folder).
  [switch]$Uninstall,
  # Show the installed and the available versions; change nothing.
  [switch]$Check,
  # Download and verify only; install nothing. The file is left in a temporary folder.
  [switch]$DownloadOnly,
  # Reinstall the same version, or install an older one.
  [switch]$Force
)

Set-StrictMode -Version 3
$ErrorActionPreference = 'Stop'
$Repo = 'obstinix/PyxForge'
$Api = if ($env:PYXFORGE_GITHUB_API) { $env:PYXFORGE_GITHUB_API.TrimEnd('/') } else { 'https://api.github.com' }
$DownloadPrefix = "https://github.com/$Repo/releases/download/"
# The installer's AppId (packaging/windows/pyxforge.iss); Inno Setup appends _is1.
$UninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{9737575F-C03A-42D7-AD71-EE54622C28BC}_is1'

function Write-Step([string]$m) { Write-Host "  > $m" -ForegroundColor DarkGray }
function Write-Ok([string]$m) { Write-Host "  ok $m" -ForegroundColor Green }
function Stop-Install([string]$m, [int]$code = 1) {
  Write-Host ''
  $what = if ($Uninstall) { 'removed' } elseif ($Check) { 'checked' } else { 'installed' }
  Write-Host "  PyxForge was not ${what}: $m" -ForegroundColor Red
  Write-Host "  The same files are on https://github.com/$Repo/releases" -ForegroundColor DarkGray
  exit $code
}

# ---- versions (Semantic Versioning, as the site and PyxForge's own updater read them) ----------
function ConvertTo-Semver([string]$v) {
  $m = [regex]::Match($v, '^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$')
  if (-not $m.Success) { return $null }
  $pre = @(); if ($m.Groups[4].Success) { $pre = $m.Groups[4].Value.Split('.') }
  [pscustomobject]@{ Major = [int]$m.Groups[1].Value; Minor = [int]$m.Groups[2].Value; Patch = [int]$m.Groups[3].Value; Pre = $pre }
}
function Compare-Semver($a, $b) {
  foreach ($k in 'Major', 'Minor', 'Patch') { if ($a.$k -ne $b.$k) { return [math]::Sign($a.$k - $b.$k) } }
  if ($a.Pre.Count -eq 0 -or $b.Pre.Count -eq 0) { return [math]::Sign($b.Pre.Count - $a.Pre.Count) }
  for ($i = 0; $i -lt [math]::Max($a.Pre.Count, $b.Pre.Count); $i++) {
    if ($i -ge $a.Pre.Count) { return -1 }; if ($i -ge $b.Pre.Count) { return 1 }
    $x = $a.Pre[$i]; $y = $b.Pre[$i]; $xn = $x -match '^\d+$'; $yn = $y -match '^\d+$'
    if ($xn -and $yn) { if ([long]$x -ne [long]$y) { return [math]::Sign([long]$x - [long]$y) } }
    elseif ($xn -ne $yn) { if ($xn) { return -1 } else { return 1 } }
    elseif ($x -cne $y) { if ([string]::CompareOrdinal($x, $y) -lt 0) { return -1 } else { return 1 } }
  }
  return 0
}
function Get-Channel([string]$version, [bool]$prerelease) {
  $s = ConvertTo-Semver $version
  $first = if ($s -and $s.Pre.Count) { $s.Pre[0].ToLowerInvariant() } else { '' }
  if ($first.StartsWith('dev') -or $first -eq 'nightly') { return 'dev' }
  if ($s -and $s.Pre.Count -eq 0 -and -not $prerelease) { return 'stable' }
  return 'beta'
}

# The release's Windows file, by exact name. Releases since 3.1.0-beta.3 name it for the channel;
# earlier ones, and the packaging tools, put the version in the name.
function Get-WindowsAsset($release, [bool]$zip) {
  $pre = if ((ConvertTo-Semver $release.Version).Pre.Count) { 'Beta-' } else { '' }
  $names = if ($zip) { "PyxForge-${pre}Windows-x64-Portable.zip", "PyxForge-Portable-$($release.Version).zip" }
  else { "PyxForge-${pre}Windows-x64.exe", "PyxForge-Setup-$($release.Version).exe" }
  foreach ($n in $names) {
    $a = $release.assets | Where-Object { $_.name -ceq $n } | Select-Object -First 1
    if ($a) { return $a }
  }
  return $null
}

# ---- what is installed ----------------------------------------------------------------------------
function Get-Installed {
  foreach ($hive in 'HKCU', 'HKLM') {
    $p = "${hive}:\$UninstallKey"
    if (Test-Path $p) {
      $i = Get-ItemProperty $p
      return [pscustomobject]@{ Scope = $(if ($hive -eq 'HKCU') { 'user' } else { 'all users' }); Version = $i.DisplayVersion; Location = $i.InstallLocation; Uninstaller = $i.UninstallString }
    }
  }
  return $null
}
function Get-PortableVersion {
  $exe = Join-Path $InstallDir 'pyxforge.com'
  if (-not (Test-Path $exe)) { return $null }
  try { return ((& $exe --version 2>$null) -join ' ' | Select-String -Pattern '\d+\.\d+\.\d+[0-9A-Za-z.+-]*').Matches[0].Value } catch { return 'unknown' }
}

# ---- platform -------------------------------------------------------------------------------------
if ($env:OS -ne 'Windows_NT') { Stop-Install 'this script is for Windows. On Linux use install.sh.' }
$arch = try { [Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString() } catch { $env:PROCESSOR_ARCHITECTURE }
if ($arch -notin 'X64', 'AMD64', 'Arm64', 'ARM64') { Stop-Install "PyxForge needs 64-bit Windows (this is $arch)." }
if ($arch -match 'Arm64') { Write-Host '  Note: PyxForge is built for x64; Windows 11 on Arm runs it through emulation.' -ForegroundColor Yellow }
$build = [Environment]::OSVersion.Version
if ($build.Major -lt 10 -or ($build.Major -eq 10 -and $build.Build -lt 17763)) { Stop-Install "PyxForge needs Windows 10 version 1809 (build 17763) or newer; this is $build." }
# Windows PowerShell 5.1 does not offer TLS 1.2 by default on every system.
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}

Write-Host ''
Write-Host '  PyxForge installer' -ForegroundColor White

# ---- uninstall ------------------------------------------------------------------------------------
if ($Uninstall) {
  if ($Portable) {
    if (-not (Test-Path (Join-Path $InstallDir 'PyxForge.exe'))) { Stop-Install "there is no portable PyxForge in $InstallDir." }
    if (Get-Process PyxForge -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($InstallDir, 'OrdinalIgnoreCase') }) { Stop-Install 'PyxForge is running from that folder; close it first.' }
    Remove-Item -LiteralPath $InstallDir -Recurse -Force
    Write-Ok "removed $InstallDir (settings in %APPDATA%\PyxForge are kept)"
    exit 0
  }
  $inst = Get-Installed
  if (-not $inst) { Stop-Install 'PyxForge is not installed (no uninstall entry was found).' }
  if ($inst.Scope -ne 'user') { Stop-Install 'PyxForge is installed for all users; remove it from Settings > Apps (that needs an administrator).' }
  $uninstaller = $inst.Uninstaller.Trim('"')
  Write-Step "running $uninstaller silently"
  $p = Start-Process -FilePath $uninstaller -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait -PassThru
  if ($p.ExitCode -ne 0) { Stop-Install "the uninstaller ended with code $($p.ExitCode)." }
  Write-Ok "PyxForge $($inst.Version) removed. Settings, toolchains and projects were kept."
  exit 0
}

# ---- choose the release ---------------------------------------------------------------------------
$headers = @{ Accept = 'application/vnd.github+json'; 'User-Agent' = 'pyxforge-install-ps1'; 'X-GitHub-Api-Version' = '2022-11-28' }
if ($env:GITHUB_TOKEN) { $headers.Authorization = "Bearer $env:GITHUB_TOKEN" }
$ProgressPreference = 'SilentlyContinue' # Windows PowerShell's progress bar slows downloads tenfold

Write-Step "asking GitHub Releases for $(if ($Version) { $Version } else { "the newest $Channel release" })"
try {
  $resp = Invoke-RestMethod -Uri "$Api/repos/$Repo/releases?per_page=100" -Headers $headers -UseBasicParsing
  # Windows PowerShell 5.1 writes a JSON array as one object; the pipeline unrolls it.
  $all = @($resp | ForEach-Object { $_ })
} catch {
  $status = try { [int]$_.Exception.Response.StatusCode } catch { 0 }
  if ($status -eq 403 -or $status -eq 429) { Stop-Install 'GitHub''s rate limit for this network is used up; try again within an hour, or set GITHUB_TOKEN.' }
  Stop-Install "GitHub could not be reached ($($_.Exception.Message))."
}
$candidates = foreach ($r in $all) {
  if ($r.draft -or -not $r.published_at) { continue }
  $v = $r.tag_name -replace '^v', ''
  if (-not (ConvertTo-Semver $v)) { continue }
  $r | Add-Member -NotePropertyName Version -NotePropertyValue $v -PassThru | Add-Member -NotePropertyName Channel -NotePropertyValue (Get-Channel $v $r.prerelease) -PassThru
}
if ($Version) {
  $tag = if ($Version.StartsWith('v')) { $Version } else { "v$Version" }
  $release = $candidates | Where-Object { $_.tag_name -eq $tag } | Select-Object -First 1
  if (-not $release) { Stop-Install "there is no published release $tag." }
} else {
  $release = $candidates | Where-Object { $_.Channel -eq $Channel } | Sort-Object { [datetime]$_.published_at } -Descending | Select-Object -First 1
  if (-not $release) {
    $others = ($candidates | Select-Object -ExpandProperty Channel -Unique) -join ', '
    Stop-Install "no $Channel release has been published yet$(if ($others) { " (available channels: $others; choose one with -Channel)" })."
  }
}
$target = $release.Version
Write-Ok "PyxForge $target ($($release.Channel)), published $(([datetime]$release.published_at).ToString('yyyy-MM-dd'))"

$asset = Get-WindowsAsset $release $Portable
$installed = Get-Installed
$current = if ($Portable) { Get-PortableVersion } elseif ($installed) { $installed.Version } else { $null }
if ($Check) {
  Write-Host ''
  Write-Host "  Installed: $(if ($installed) { "$($installed.Version) ($($installed.Scope), $($installed.Location))" } else { 'no' })"
  $pv = Get-PortableVersion
  if ($pv) { Write-Host "  Portable:  $pv ($InstallDir)" }
  Write-Host "  Available: $target in the $($release.Channel) channel  $($release.html_url)"
  Write-Host "  File:      $(if ($asset) { $asset.name } else { 'none for Windows' })"
  exit 0
}
if ($current -and $current -ne 'unknown' -and -not $Force -and -not $DownloadOnly) {
  $c = ConvertTo-Semver $current; $t = ConvertTo-Semver $target
  if ($c -and $t) {
    $cmp = Compare-Semver $t $c
    if ($current -eq $target) { Write-Ok "PyxForge $current is already installed; nothing to do (-Force reinstalls)."; exit 0 }
    if ($cmp -lt 0 -or ($c.Pre.Count -and $c.Pre[0] -like 'dev*')) { Stop-Install "PyxForge $current is installed, and $target would not be an upgrade. Pass -Force to install it anyway." }
  }
}
if (-not $Portable -and $installed -and $installed.Scope -ne 'user' -and -not $DownloadOnly) {
  Stop-Install 'PyxForge is installed for all users. Run the new installer yourself (it needs an administrator), or remove that copy first.'
}

# ---- the file and its checksum ----------------------------------------------------------------------
if (-not $asset) { Stop-Install "$($release.tag_name) has no $(if ($Portable) { 'portable archive' } else { 'installer' }) for Windows." }
$want = $asset.name
if (-not $asset.browser_download_url.StartsWith($DownloadPrefix)) { Stop-Install "the download link for $want does not point at $Repo's releases." }
$sumsAsset = $release.assets | Where-Object { $_.name -ceq 'SHA256SUMS.txt' } | Select-Object -First 1
if (-not $sumsAsset) { Stop-Install "$($release.tag_name) lists no SHA256SUMS.txt, so its files cannot be checked." }

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("pyxforge-install-" + [guid]::NewGuid().ToString('N').Substring(0, 12))
New-Item -ItemType Directory -Path $tmp | Out-Null
$keepTmp = $false
try {
  $sums = (Invoke-WebRequest -Uri $sumsAsset.browser_download_url -UseBasicParsing -Headers @{ 'User-Agent' = 'pyxforge-install-ps1' }).Content
  if ($sums -is [byte[]]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
  $expected = $null
  foreach ($line in ($sums -split "`r?`n")) {
    $m = [regex]::Match($line.Trim(), '^([0-9a-fA-F]{64})\s+\*?(.+)$')
    if ($m.Success -and $m.Groups[2].Value.Trim() -ceq $want) { $expected = $m.Groups[1].Value.ToLowerInvariant() }
  }
  if (-not $expected) { Stop-Install "SHA256SUMS.txt does not list $want." }
  $digest = if ($asset.PSObject.Properties['digest'] -and $asset.digest) { "$($asset.digest)" } else { '' }
  if ($digest.StartsWith('sha256:') -and $digest.Substring(7).ToLowerInvariant() -ne $expected) {
    Stop-Install "SHA256SUMS.txt and GitHub disagree about $want's checksum; nothing was downloaded."
  }

  $file = Join-Path $tmp $want
  $mb = [math]::Round($asset.size / 1MB, 1)
  Write-Step "downloading $want ($mb MB)"
  $sw = [Diagnostics.Stopwatch]::StartNew()
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $file -UseBasicParsing -Headers @{ 'User-Agent' = 'pyxforge-install-ps1' }
  Write-Ok "downloaded in $([math]::Round($sw.Elapsed.TotalSeconds, 1)) s"
  $got = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($got -ne $expected) {
    Remove-Item -LiteralPath $file -Force
    Stop-Install "the download's SHA-256 ($got) is not the release's ($expected); it was deleted and nothing was run."
  }
  Write-Ok "SHA-256 verified: $expected"

  if ($DownloadOnly) {
    $keepTmp = $true
    Write-Host ''
    Write-Host "  Verified file kept at $file" -ForegroundColor White
    exit 0
  }

  if ($Portable) {
    if (Get-Process PyxForge -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($InstallDir, 'OrdinalIgnoreCase') }) { Stop-Install "PyxForge is running from $InstallDir; close it first." }
    $staging = Join-Path $tmp 'unpacked'
    Write-Step 'unpacking'
    Expand-Archive -LiteralPath $file -DestinationPath $staging
    # The archive holds one folder (or the files at its root); move whichever into place.
    $inner = @(Get-ChildItem -LiteralPath $staging)
    $root = if ($inner.Count -eq 1 -and $inner[0].PSIsContainer) { $inner[0].FullName } else { $staging }
    if (-not (Test-Path (Join-Path $root 'PyxForge.exe'))) { Stop-Install 'the archive does not contain PyxForge.exe.' }
    $parent = Split-Path -Parent $InstallDir
    if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent | Out-Null }
    $old = $null
    if (Test-Path $InstallDir) {
      $old = "$InstallDir.old-" + [guid]::NewGuid().ToString('N').Substring(0, 8)
      Rename-Item -LiteralPath $InstallDir -NewName (Split-Path -Leaf $old)
    }
    try { Move-Item -LiteralPath $root -Destination $InstallDir }
    catch { if ($old) { Rename-Item -LiteralPath $old -NewName (Split-Path -Leaf $InstallDir) }; throw }
    if ($old) { Remove-Item -LiteralPath $old -Recurse -Force }
    Write-Ok "PyxForge $target is in $InstallDir"
    Write-Host ''
    Write-Host "  Start it:            & '$InstallDir\PyxForge.exe'"
    Write-Host "  Command line:        & '$InstallDir\pyxforge.com' doctor"
    Write-Host "  Remove it later:     .\install.ps1 -Portable -Uninstall"
    exit 0
  }

  Write-Step 'running the installer silently, for this user only'
  $log = Join-Path $tmp 'setup.log'
  $p = Start-Process -FilePath $file -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CURRENTUSER', '/SP-', "/LOG=`"$log`"" -Wait -PassThru
  if ($p.ExitCode -ne 0) {
    $keepTmp = $true
    Stop-Install "the installer ended with code $($p.ExitCode); its log is $log"
  }
  $after = Get-Installed
  if (-not $after -or $after.Version -ne $target) { $keepTmp = $true; Stop-Install "the installer finished, but Windows lists $(if ($after) { $after.Version } else { 'no PyxForge' }); its log is $log" }
  Write-Ok "PyxForge $target installed in $($after.Location)"
  Write-Host ''
  Write-Host '  Start it from the Start menu (PyxForge), or:'
  Write-Host "    & '$($after.Location)PyxForge.exe'"
  Write-Host '  The first start opens the setup wizard, which finds or installs your tools.'
  Write-Host '  The programs are not code-signed yet; the checksum above is what vouches for them.'
} finally {
  if (-not $keepTmp -and (Test-Path $tmp)) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
