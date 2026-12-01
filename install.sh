#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
TARGET=${HERDR_APP_HOME:-"$HOME/.config/herdr-app"}

for path in \
  layouts/main-command-runner.json \
  mods/command-runner \
  mods/tabs-command-runner
do
  if [ -e "$TARGET/$path" ]; then
    printf 'Refusing to overwrite: %s\n' "$TARGET/$path" >&2
    exit 1
  fi
done

mkdir -p "$TARGET/layouts" "$TARGET/mods"
cp -R "$ROOT/mods/command-runner" "$TARGET/mods/command-runner"
cp -R "$ROOT/mods/tabs-command-runner" "$TARGET/mods/tabs-command-runner"
cp "$ROOT/layouts/main-command-runner.json" "$TARGET/layouts/main-command-runner.json"

printf 'Installed Command Runner in %s\n' "$TARGET"
printf 'Activate it with:\n  herdr-app do layout.switch '\''{"name":"main-command-runner"}'\''\n'
