#!/bin/sh
# Tests install.sh with the real releases: one with files for Linux is installed, run and removed, and for one
# without it says how to build PyxForge. Then with a stand-in made here, whose file is changed after its
# checksum was written. Everything goes into a throwaway home folder.
set -u
here=$(cd "$(dirname "$0")" && pwd)
script="$here/../../public/install.sh"
port=8798
work=$(mktemp -d)
export HOME="$work/home"
unset XDG_DATA_HOME PYXFORGE_GITHUB_API PYXFORGE_DOWNLOAD_BASE
mkdir -p "$HOME" "$work/files"
failed=0
stub=
trap '[ -z "$stub" ] || kill "$stub" 2>/dev/null; rm -rf "$work"' EXIT

run() { # run NAME CODE TEXT ARGS...
  name=$1 code=$2 text=$3; shift 3
  out=$(sh "$script" "$@" 2>&1); got=$?
  if [ "$got" = "$code" ] && printf '%s' "$out" | grep -Fq -- "$text"; then echo "ok    $name"
  else failed=$((failed + 1)); printf 'FAIL  %s\n      wanted code %s and "%s", got code %s:\n%s\n' "$name" "$code" "$text" "$got" "$out"; fi
}

# ---- the real releases ----
# Once any release has files for Linux, a channel without a release is only that; before, the script also
# shows how to build PyxForge.
linux=no
for c in stable beta dev; do
  if sh "$script" --channel $c --check 2>&1 | grep -q "Linux:     PyxForge-Portable-"; then linux=yes; fi
done
for c in stable beta dev; do
  v=$(node "$here/channels.mjs" $c) || { echo "the published releases could not be read"; exit 1; }
  if [ -n "$v" ]; then
    run "real $c release" 0 "Available: $v in the $c channel" --channel $c --check
    if printf '%s' "$out" | grep -Fq "Linux:     PyxForge-Portable-$v-linux-x64.tar.gz"; then
      run "  installs it" 0 "installed: pyxforge $v" --channel $c
      run "  does not install it twice" 0 "already installed; nothing to do" --channel $c
      run "  removes it" 0 "removed" --uninstall
      if [ -e "$HOME/.local/share/pyxforge" ] || [ -e "$HOME/.local/bin/pyxforge" ]; then failed=$((failed + 1)); echo "FAIL    it is still there"; else echo "ok      it is gone"; fi
      continue
    fi
    run "  says there is no package" 0 "no package published; build from source: https://github.com/obstinix/PyxForge#linux" --channel $c --check
    run "  installs nothing" 3 "No Linux package is published for PyxForge $v." --channel $c
    run "  shows how to build it" 3 "go build -o pyxforge ./cmd/pyxforge" --channel $c
    run "  nor a Debian package" 3 "No Linux package is published" --channel $c --deb
  elif [ "$linux" = yes ]; then
    run "no $c release" 1 "no $c release has been published yet" --channel $c
    run "  installs nothing" 1 "there is no $c release to install." --channel $c
  else
    run "no $c release" 3 "no $c release has been published yet" --channel $c
    run "  shows how to build it" 3 "https://github.com/obstinix/PyxForge#linux" --channel $c
  fi
done
if [ -z "$(find "$HOME" -type f)" ]; then echo "ok    nothing was left behind"; else failed=$((failed + 1)); echo "FAIL  nothing was left behind"; find "$HOME" -type f; fi

# ---- a release with a Linux package ----
v=3.1.0-beta.3
pkg="PyxForge-Portable-$v-linux-x64.tar.gz"
mkdir -p "$work/PyxForge-$v"
printf '#!/bin/sh\necho "pyxforge %s"\n' "$v" > "$work/PyxForge-$v/pyxforge"
chmod +x "$work/PyxForge-$v/pyxforge"
tar -czf "$work/files/$pkg" -C "$work" "PyxForge-$v"
(cd "$work/files" && sha256sum "$pkg" > SHA256SUMS-linux.txt)
node "$here/stub-github.mjs" $port "$work/files" > /dev/null & stub=$!
for _ in 1 2 3 4 5 6 7 8 9 10; do curl -fs "http://127.0.0.1:$port/linux/repos/obstinix/PyxForge/releases" > /dev/null && break; sleep 0.3; done
export PYXFORGE_GITHUB_API="http://127.0.0.1:$port/linux" PYXFORGE_DOWNLOAD_BASE="http://127.0.0.1:$port/dl"
run "finds a package" 0 "Linux:     $pkg" --channel beta --check
run "installs it" 0 "installed: pyxforge $v" --channel beta
run "does not install it twice" 0 "already installed; nothing to do" --channel beta
run "removes it" 0 "removed" --uninstall
if [ -e "$HOME/.local/share/pyxforge" ] || [ -e "$HOME/.local/bin/pyxforge" ]; then failed=$((failed + 1)); echo "FAIL  it is still there"; else echo "ok    it is gone"; fi
echo x >> "$work/files/$pkg"
run "refuses a changed file" 1 "it was deleted and nothing was run" --channel beta
if [ -e "$HOME/.local/share/pyxforge" ]; then failed=$((failed + 1)); echo "FAIL  the changed file was installed"; else echo "ok    and installs nothing"; fi

if [ "$failed" -gt 0 ]; then echo "$failed failed"; exit 1; fi
echo "all passed"
