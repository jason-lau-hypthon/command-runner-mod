#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
TARGET=${HERDR_APP_HOME:-"$HOME/.config/herdr-app"}

case ${1:-} in
  '') update=false ;;
  --update) update=true ;;
  *) printf 'Usage: %s [--update]\n' "$0" >&2; exit 1 ;;
esac
if [ "$#" -gt 1 ]; then
  printf 'Usage: %s [--update]\n' "$0" >&2
  exit 1
fi

for path in \
  layouts/main-command-runner.json \
  mods/command-runner \
  mods/tabs-command-runner
do
  if [ "$update" = false ] && [ -e "$TARGET/$path" ]; then
    printf 'Refusing to overwrite: %s\n' "$TARGET/$path" >&2
    exit 1
  fi
  if [ "$update" = true ]; then printf 'Will update: %s\n' "$TARGET/$path"; fi
done

if [ "$update" = true ]; then
  printf 'Existing files may be overwritten without a backup. Continue? [y/N] '
  read -r answer || exit 1
  case $answer in y|Y|yes|YES) ;; *) printf 'Cancelled.\n'; exit 1 ;; esac
fi

mkdir -p "$TARGET/layouts" "$TARGET/mods/command-runner" "$TARGET/mods/tabs-command-runner"
cp -R "$ROOT/mods/command-runner/." "$TARGET/mods/command-runner/"
cp -R "$ROOT/mods/tabs-command-runner/." "$TARGET/mods/tabs-command-runner/"
cp "$ROOT/layouts/main-command-runner.json" "$TARGET/layouts/main-command-runner.json"

if [ "$update" = true ]; then
  for mod in command-runner tabs-command-runner; do
    if ! herdr-app check "$TARGET/mods/$mod"; then
      printf 'Check failed for %s; files were already updated and no backup was made.\n' "$mod" >&2
      exit 1
    fi
  done
fi

printf 'Installed Command Runner in %s\n' "$TARGET"
printf 'Activate it with:\n  herdr-app do layout.switch '\''{"name":"main-command-runner"}'\''\n'
