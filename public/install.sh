#!/bin/sh
# PyxForge installer for Linux (x86-64), from PyxForge's official GitHub Releases.
#
# NO LINUX PACKAGE IS PUBLISHED YET. Until one is, this script installs nothing: it says so, prints
# the commands that build PyxForge from source, and ends with code 3. The same commands are on
# https://github.com/obstinix/PyxForge#linux
#
# What it does once a release has a Linux package, in order:
#   1. Checks this is Linux on x86-64 and that curl (or wget), tar and sha256sum are present.
#   2. Asks GitHub Releases (api.github.com, obstinix/PyxForge) for the newest release in the
#      channel you chose: stable (default), beta or dev. Channels are never mixed.
#   3. Downloads the release's SHA256SUMS-linux.txt and the file it lists for this system:
#        default  PyxForge-Portable-<version>-linux-x64.tar.gz  (no root needed)
#        --deb    PyxForge-<version>-linux-x64.deb               (installed with sudo apt-get)
#   4. Checks the file's SHA-256. A file that does not match is deleted and nothing is run.
#   5. Installs:
#        default  unpacks into ~/.local/share/pyxforge/<version>, points
#                 ~/.local/share/pyxforge/current at it, links ~/.local/bin/pyxforge, and adds a
#                 desktop entry and icon under ~/.local/share/{applications,icons}.
#        --deb    sudo apt-get install ./PyxForge-<version>-linux-x64.deb (asks for your password).
#   6. Runs `pyxforge --version` to confirm, and removes the temporary folder.
#
# It never edits your shell profile, PATH or anything outside the folders above. Settings
# (~/.config/PyxForge) and projects are never touched. It never downgrades without --force.
#
# Read it before running it:
#   curl -fsSLo install.sh <site>/install.sh && less install.sh && sh install.sh --channel beta
#
# Options:
#   --channel stable|beta|dev   which channel (default stable; env PYXFORGE_CHANNEL)
#   --version vX.Y.Z[-pre]      a specific release instead of the newest (env PYXFORGE_VERSION)
#   --deb                       install the Debian package system-wide (needs sudo)
#   --prefix DIR                where the portable copy goes (default ~/.local/share/pyxforge)
#   --bin-dir DIR               where the pyxforge link goes (default ~/.local/bin)
#   --check                     show the installed and the available versions; change nothing
#   --download-only             download and verify only; keep the file, install nothing
#   --uninstall                 remove what this script installed (settings and projects stay)
#   --force                     reinstall the same version, or install an older one
#   -h, --help                  this text
set -eu

REPO="obstinix/PyxForge"
API="${PYXFORGE_GITHUB_API:-https://api.github.com}"
# Only for testing this script against a local copy of a release; leave unset.
DOWNLOAD_BASE="${PYXFORGE_DOWNLOAD_BASE:-https://github.com/$REPO/releases/download}"
CHANNEL="${PYXFORGE_CHANNEL:-stable}"
VERSION="${PYXFORGE_VERSION:-}"
MODE=portable
ACTION=install
FORCE=0
PREFIX="${XDG_DATA_HOME:-$HOME/.local/share}/pyxforge"
BIN_DIR="$HOME/.local/bin"
APPS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/256x256/apps"
APP_ID="io.github.obstinix.pyxforge"

if [ -t 1 ]; then B="$(printf '\033[1m')"; D="$(printf '\033[2m')"; G="$(printf '\033[32m')"; R="$(printf '\033[31m')"; Y="$(printf '\033[33m')"; N="$(printf '\033[0m')"; else B='' D='' G='' R='' Y='' N=''; fi
step() { printf '  %s> %s%s\n' "$D" "$1" "$N"; }
ok() { printf '  %sok%s %s\n' "$G" "$N" "$1"; }
note() { printf '  %s%s%s\n' "$Y" "$1" "$N"; }
die() {
  case "$ACTION" in uninstall) what=removed ;; check) what=checked ;; *) what=installed ;; esac
  printf '\n  %sPyxForge was not %s: %s%s\n' "$R" "$what" "$1" "$N" >&2
  printf '  %sThe same files are on https://github.com/%s/releases%s\n' "$D" "$REPO" "$N" >&2
  exit "${2:-1}"
}
# No package for Linux: say it plainly and show the way that works (exit code 3).
no_package() {
  printf '\n  %sNo Linux package is published%s%s\n' "$B" "${1:+ for $1}" ".$N" >&2
  printf '  PyxForge runs on Linux, but you have to build it from source. On Ubuntu or Debian:\n\n' >&2
  printf '    sudo apt-get install gcc libgl1-mesa-dev libx11-dev xorg-dev libwayland-dev libxkbcommon-dev\n' >&2
  printf '    git clone https://github.com/%s.git\n' "$REPO" >&2
  printf '    cd PyxForge\n    go build -o pyxforge ./cmd/pyxforge\n    ./pyxforge\n\n' >&2
  printf '  It needs Go 1.27.5 or newer (Go 1.21 or later fetches it by itself).\n' >&2
  printf '  More: https://github.com/%s#linux\n' "$REPO" >&2
  printf '  Nothing was downloaded or changed.\n' >&2
  exit 3
}
usage() { sed -n '2,/^set -eu/p' "$0" 2>/dev/null | sed -e '$d' -e 's/^# \{0,1\}//'; exit 0; }

while [ $# -gt 0 ]; do
  case "$1" in
    --channel) CHANNEL="${2:-}"; shift 2 ;;
    --channel=*) CHANNEL="${1#*=}"; shift ;;
    --version) VERSION="${2:-}"; shift 2 ;;
    --version=*) VERSION="${1#*=}"; shift ;;
    --deb) MODE=deb; shift ;;
    --portable) MODE=portable; shift ;;
    --prefix) PREFIX="${2:-}"; shift 2 ;;
    --bin-dir) BIN_DIR="${2:-}"; shift 2 ;;
    --check) ACTION=check; shift ;;
    --download-only) ACTION=download; shift ;;
    --uninstall) ACTION=uninstall; shift ;;
    --force) FORCE=1; shift ;;
    -h|--help) usage ;;
    *) die "unknown option $1 (see --help)" 2 ;;
  esac
done
case "$CHANNEL" in stable|beta|dev) ;; *) die "--channel must be stable, beta or dev" 2 ;; esac
if [ -n "$VERSION" ]; then
  case "$VERSION" in v*) ;; *) VERSION="v$VERSION" ;; esac
  printf '%s' "$VERSION" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$' || die "--version must look like v3.1.0 or v3.1.0-beta.1" 2
fi

printf '\n  %sPyxForge installer%s\n' "$B" "$N"

# ---- platform ----------------------------------------------------------------------------------
case "$(uname -s)" in
  Linux) ;;
  Darwin) die "macOS is not supported." ;;
  *) die "this script is for Linux. On Windows use install.ps1." ;;
esac
case "$(uname -m)" in
  x86_64|amd64) ;;
  *) die "PyxForge is built for x86-64 only; this is $(uname -m). Build it from source: https://github.com/$REPO#linux" ;;
esac
need() { command -v "$1" >/dev/null 2>&1 || die "this needs $1; install it with your package manager first."; }
need tar; need sha256sum; need uname; need mktemp
if command -v curl >/dev/null 2>&1; then
  fetch() { curl -fsSL --proto '=https,http' --retry 2 -H "User-Agent: pyxforge-install-sh" ${GITHUB_TOKEN:+-H "Authorization: Bearer $GITHUB_TOKEN"} "$1"; }
  fetch_to() { curl -fSL --proto '=https,http' --retry 2 --progress-bar -H "User-Agent: pyxforge-install-sh" -o "$2" "$1"; }
elif command -v wget >/dev/null 2>&1; then
  fetch() { wget -qO- --header "User-Agent: pyxforge-install-sh" ${GITHUB_TOKEN:+--header "Authorization: Bearer $GITHUB_TOKEN"} "$1"; }
  fetch_to() { wget -q --show-progress --header "User-Agent: pyxforge-install-sh" -O "$2" "$1"; }
else
  die "this needs curl or wget."
fi
case "$API$DOWNLOAD_BASE" in *http://*) note "Test mode: release data from $API, files from $DOWNLOAD_BASE" ;; esac

# ---- versions (Semantic Versioning) ---------------------------------------------------------------
# semver_cmp A B prints -1, 0 or 1.
semver_cmp() {
  awk -v a="${1#v}" -v b="${2#v}" '
    function core(s, out,   n) { sub(/\+.*/, "", s); n = index(s, "-"); if (n) { out[4] = substr(s, n + 1); s = substr(s, 1, n - 1) } else out[4] = ""; split(s, c, "."); out[1] = c[1] + 0; out[2] = c[2] + 0; out[3] = c[3] + 0 }
    function isnum(x) { return x ~ /^[0-9]+$/ }
    BEGIN {
      core(a, A); core(b, B)
      for (i = 1; i <= 3; i++) if (A[i] != B[i]) { print (A[i] < B[i] ? -1 : 1); exit }
      if (A[4] == "" || B[4] == "") { print (A[4] == B[4] ? 0 : (A[4] == "" ? 1 : -1)); exit }
      na = split(A[4], x, "."); nb = split(B[4], y, ".")
      for (i = 1; i <= (na > nb ? na : nb); i++) {
        if (i > na) { print -1; exit } ; if (i > nb) { print 1; exit }
        if (isnum(x[i]) && isnum(y[i])) { if (x[i] + 0 != y[i] + 0) { print (x[i] + 0 < y[i] + 0 ? -1 : 1); exit } }
        else if (isnum(x[i]) != isnum(y[i])) { print (isnum(x[i]) ? -1 : 1); exit }
        else if (x[i] != y[i]) { print (x[i] < y[i] ? -1 : 1); exit }
      }
      print 0
    }'
}
channel_of() { # channel_of VERSION PRERELEASE(true|false)
  pre=$(printf '%s' "${1#v}" | sed -n 's/^[0-9]*\.[0-9]*\.[0-9]*-\([^+]*\).*/\1/p')
  case "$pre" in
    dev*|nightly*) echo dev ;;
    "") if [ "$2" = true ]; then echo beta; else echo stable; fi ;;
    *) echo beta ;;
  esac
}

installed_version() {
  if [ "$MODE" = deb ]; then
    dpkg-query -W -f='${Version}' pyxforge 2>/dev/null || true
  elif [ -x "$PREFIX/current/pyxforge" ]; then
    "$PREFIX/current/pyxforge" --version 2>/dev/null | sed -n 's/^pyxforge \([0-9][^ ]*\).*/\1/p' | head -n1
  fi
}

# ---- uninstall ------------------------------------------------------------------------------------
if [ "$ACTION" = uninstall ]; then
  if [ "$MODE" = deb ]; then
    command -v dpkg-query >/dev/null 2>&1 && dpkg-query -W pyxforge >/dev/null 2>&1 || die "the pyxforge package is not installed."
    step "sudo apt-get remove pyxforge"
    sudo apt-get remove -y pyxforge || die "apt-get could not remove it."
    ok "removed the pyxforge package. Settings in ~/.config/PyxForge were kept."
    exit 0
  fi
  [ -d "$PREFIX" ] || die "there is no PyxForge in $PREFIX."
  [ -L "$BIN_DIR/pyxforge" ] && case "$(readlink "$BIN_DIR/pyxforge")" in "$PREFIX"/*) rm -f "$BIN_DIR/pyxforge" ;; esac
  rm -f "$APPS_DIR/$APP_ID.desktop" "$ICON_DIR/$APP_ID.png"
  rm -rf "$PREFIX"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  ok "removed $PREFIX, the pyxforge link and the desktop entry. Settings in ~/.config/PyxForge were kept."
  exit 0
fi

# ---- choose the release ---------------------------------------------------------------------------
if [ -n "$VERSION" ]; then step "asking GitHub Releases for $VERSION"; else step "asking GitHub Releases for the newest $CHANNEL release"; fi
json=$(fetch "$API/repos/$REPO/releases?per_page=100") || die "GitHub could not be reached, or its rate limit for this network is used up (set GITHUB_TOKEN, or try again within an hour)."

# One line per published release: tag draft prerelease published_at. The four keys appear once
# per release object (assets have none of them); a key inside a string has a backslash before it.
releases=$(printf '%s' "$json" | tr -d '\r' | grep -oE '(^|[^\\])"(tag_name|draft|prerelease|published_at)"[[:space:]]*:[[:space:]]*("[^"]*"|true|false|null)' |
  sed -E 's/^[^"]*"([a-z_]+)"[[:space:]]*:[[:space:]]*"?([^"]*)"?$/\1 \2/' |
  awk '$1=="tag_name"{t=$2} $1=="draft"{d=$2} $1=="prerelease"{p=$2} $1=="published_at"{ if (t!="" && d=="false" && $2!="null") print t, p, $2; t=""; d=""; p="" }')
[ -n "$releases" ] || die "GitHub listed no published releases (or its answer was not understood)."

tag=""; published=""; rchannel=""; available=""
while read -r t p when; do
  printf '%s' "$t" | grep -Eq '^v?[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$' || continue
  c=$(channel_of "$t" "$p")
  case " $available " in *" $c "*) ;; *) available="$available $c" ;; esac
  if [ -n "$VERSION" ]; then
    [ "$t" = "$VERSION" ] || continue
  else
    [ "$c" = "$CHANNEL" ] || continue
    # newest by publication date (ISO 8601 sorts as text)
    if [ -n "$published" ] && ! expr "$when" \> "$published" >/dev/null; then continue; fi
  fi
  tag=$t; published=$when; rchannel=$c
done <<EOF
$releases
EOF
if [ -z "$tag" ]; then
  [ -n "$VERSION" ] && die "there is no published release $VERSION."
  note "no $CHANNEL release has been published yet (available channels:${available:- none}; choose one with --channel)."
  if printf '%s' "$json" | grep -qE 'linux-x64\.(tar\.gz|deb)"'; then die "there is no $CHANNEL release to install."; fi
  no_package
fi
version=${tag#v}
if [ "$MODE" = deb ]; then file="PyxForge-$version-linux-x64.deb"; else file="PyxForge-Portable-$version-linux-x64.tar.gz"; fi
# A file's name carries its version, so finding it in the list means this release has it.
package=no
if printf '%s' "$json" | tr -d '\r' | grep -oE '(^|[^\\])"name"[[:space:]]*:[[:space:]]*"[^"]*"' | sed -E 's/^.*"([^"]*)"$/\1/' | grep -Fxq "$file"; then package=yes; fi
ok "PyxForge $version ($rchannel), published $(printf '%s' "$published" | cut -c1-10)"

current=$(installed_version)
if [ "$ACTION" = check ]; then
  printf '\n  Installed: %s\n' "${current:-no}${current:+ ($([ "$MODE" = deb ] && echo 'Debian package' || echo "$PREFIX"))}"
  printf '  Available: %s in the %s channel  https://github.com/%s/releases/tag/%s\n' "$version" "$rchannel" "$REPO" "$tag"
  if [ "$package" = yes ]; then printf '  Linux:     %s\n' "$file"; else printf '  Linux:     no package published; build from source: https://github.com/%s#linux\n' "$REPO"; fi
  exit 0
fi
[ "$package" = yes ] || no_package "PyxForge $version"
if [ -n "$current" ] && [ "$FORCE" = 0 ] && [ "$ACTION" = install ]; then
  if [ "$current" = "$version" ]; then ok "PyxForge $current is already installed; nothing to do (--force reinstalls)."; exit 0; fi
  if [ "$(semver_cmp "$version" "$current")" -lt 0 ] || [ "$(channel_of "$current" true)" = dev ]; then
    die "PyxForge $current is installed, and $version would not be an upgrade. Pass --force to install it anyway."
  fi
fi

# ---- the file and its checksum ----------------------------------------------------------------------
tmp=$(mktemp -d "${TMPDIR:-/tmp}/pyxforge-install.XXXXXX")
keep_tmp=0
cleanup() { [ "$keep_tmp" = 1 ] || rm -rf "$tmp"; }
trap cleanup EXIT INT TERM

sums=""
for s in SHA256SUMS-linux.txt SHA256SUMS.txt; do
  if sums=$(fetch "$DOWNLOAD_BASE/$tag/$s" 2>/dev/null); then break; fi
  sums=""
done
[ -n "$sums" ] || die "the checksum list of $tag could not be read, so $file cannot be checked."
expected=$(printf '%s\n' "$sums" | tr -d '\r' | awk -v f="$file" '{ n = $2; sub(/^\*/, "", n) } n == f && $1 ~ /^[0-9a-fA-F]+$/ && length($1) == 64 { print tolower($1); exit }')
[ -n "$expected" ] || die "the checksum list of $tag does not list $file, so it cannot be checked."

step "downloading $file"
fetch_to "$DOWNLOAD_BASE/$tag/$file" "$tmp/$file" || die "the download of $file failed."
got=$(sha256sum "$tmp/$file" | awk '{ print $1 }')
if [ "$got" != "$expected" ]; then
  rm -f "$tmp/$file"
  die "the download's SHA-256 ($got) is not the release's ($expected); it was deleted and nothing was run."
fi
ok "SHA-256 verified: $expected"

if [ "$ACTION" = download ]; then
  keep_tmp=1
  printf '\n  Verified file kept at %s\n' "$tmp/$file"
  exit 0
fi

if [ "$MODE" = deb ]; then
  command -v apt-get >/dev/null 2>&1 || die "--deb needs apt-get (Debian or Ubuntu); use the default portable install instead."
  step "sudo apt-get install $file (installs to /usr/bin; asks for your password)"
  sudo apt-get install -y "$tmp/$file" || die "apt-get could not install the package."
  bin=/usr/bin/pyxforge
else
  dest="$PREFIX/$version"
  stage="$tmp/unpacked"
  mkdir -p "$stage"
  step "unpacking into $dest"
  # Refuse absolute paths and .. in the archive before unpacking anything.
  if tar -tzf "$tmp/$file" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then die "the archive contains unsafe paths; nothing was unpacked."; fi
  tar -xzf "$tmp/$file" -C "$stage" --no-same-owner
  src="$stage/PyxForge-$version"
  [ -x "$src/pyxforge" ] || die "the archive does not contain PyxForge-$version/pyxforge."
  mkdir -p "$PREFIX" "$BIN_DIR"
  rm -rf "$dest.new" && mv "$src" "$dest.new"
  rm -rf "$dest" && mv "$dest.new" "$dest"
  ln -sfn "$dest" "$PREFIX/current.new" && mv -T "$PREFIX/current.new" "$PREFIX/current" 2>/dev/null || { rm -f "$PREFIX/current"; ln -s "$dest" "$PREFIX/current"; rm -f "$PREFIX/current.new"; }
  ln -sfn "$PREFIX/current/pyxforge" "$BIN_DIR/pyxforge"
  # Earlier versions are removed once the new one is in place.
  for old in "$PREFIX"/*; do
    [ -d "$old" ] && [ ! -L "$old" ] && [ "$old" != "$dest" ] && rm -rf "$old"
  done
  if [ -f "$dest/pyxforge.desktop" ]; then
    mkdir -p "$APPS_DIR" "$ICON_DIR"
    [ -f "$dest/$APP_ID.png" ] && cp "$dest/$APP_ID.png" "$ICON_DIR/$APP_ID.png"
    sed -e "s|^Exec=pyxforge|Exec=$PREFIX/current/pyxforge|" -e "s|^TryExec=.*|TryExec=$PREFIX/current/pyxforge|" "$dest/pyxforge.desktop" > "$APPS_DIR/$APP_ID.desktop"
    command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  fi
  bin="$BIN_DIR/pyxforge"
fi

reported=$("$bin" --version 2>/dev/null | head -n1 || true)
case "$reported" in *"$version"*) ok "installed: $reported" ;; *) die "installed, but $bin reports '${reported:-nothing}' instead of $version." ;; esac

printf '\n  Start it from your applications menu, or run: %s\n' "$([ "$MODE" = deb ] && echo pyxforge || echo "$bin")"
case ":$PATH:" in *":$BIN_DIR:"*) ;; *) [ "$MODE" = portable ] && note "$BIN_DIR is not on your PATH; add it in your shell profile to run 'pyxforge' anywhere." ;; esac
printf '  The first start opens the setup wizard, which finds your compilers, QEMU and GDB.\n'
printf '  PyxForge needs OpenGL 2.1 (Mesa or your GPU driver) and X11 or Wayland.\n'
