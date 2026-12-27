#!/bin/bash
# Local BIOS only. No shell fragments, Git writes, traffic or promotion mode.
set -euo pipefail
umask 077
ulimit -c 0
[[ $# == 1 && ( $1 == --observe || $1 == --check-host ) ]] || exit 64
root=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
cd "$root"
home=$(/usr/bin/getent passwd "$(/usr/bin/id -u)" | /usr/bin/cut -d: -f6)
[[ -n $home && $home == "$HOME" && $home != / && $root != "$home" ]] || exit 65
rules=(--no-new-privs --landlock-access fs
  --landlock-rule path-beneath:execute,read-file,read-dir:/usr
  --landlock-rule path-beneath:read-file,write-file:/dev/null
  --landlock-rule path-beneath:read-file:/dev/urandom)
for path in /etc "$root/.git" "$root/control" "$root/../orbit-repositories"; do
  [[ -d $path && ! -L $path ]] || exit 66
  rules+=(--landlock-rule "path-beneath:read-file,read-dir:$path")
done
for path in "$root"/tools/orbit/{shared,stable-sources,composition-manifest}.mjs \
  "$root"/orbit.{workspace,composition}.json "$home/.config/orbit/control-git/settings.json"; do
  [[ -f $path && ! -L $path ]] || exit 66
  rules+=(--landlock-rule "path-beneath:read-file:$path")
done
for path in "$root"/../orbit-stages/{workspace,forge,rumo,gastro-oceanica}-{dev,hom}/receipt.json; do
  if [[ -f $path && ! -L $path ]]; then
    rules+=(--landlock-rule "path-beneath:read-file:$path")
  fi
done
exec /usr/bin/env -i PATH=/usr/bin:/bin HOME="$home" LANG=C.UTF-8 TSX_DISABLE_CACHE=1 \
  /usr/bin/setpriv "${rules[@]}" /usr/bin/node control/observe.mjs "$1"
