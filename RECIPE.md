# Command Runner

A Herdr Commands window for saving and running named zsh scripts, with a button in the current layout's tab bar that toggles the window.

![Command Runner](preview.png)

## What it does

- The user's existing layout remains in use, with a **Commands** button in its tab bar. The button calls `mod.open` for `command-runner`; clicking again closes the popup. Match the existing tab bar's appearance and preserve its controls.
- The popup contains a saved-command picker and Run, Edit and Delete controls, plus a form for creating or editing commands. Names must be unique and nonempty; scripts must be nonempty. Deletion requires confirmation.
- Run opens a new terminal tab running `/bin/zsh -lic` with the selected script followed by `exec /bin/zsh -l`, so the shell stays open afterward.
- Project commands are stored in `<projectFolder>/.herdr-mod/command-runner.json`, where the project folder is the focused terminal's git root. Remote spaces are read-only. Old commands in shared state are not migrated.
- The picker also lists package.json scripts. A supported `packageManager` takes precedence over lockfiles; one lockfile family selects its manager, no lockfile defaults to npm, and conflicting families require `packageManager`. Unsafe script names are excluded. Nothing runs without a click.
- `mod.json` also registers a Commands entry in the command palette. The mod reads project files and uses `exec` to list lockfiles; it makes no network calls or `hc` calls.

## Install into the current layout (for AI agents)

1. Run `herdr-app status` to identify the active layout. Resolve the Herdr home from `HERDR_APP_HOME` or `~/.config/herdr-app`, then inspect `layouts/<name>.json` to find the tab bar's `content.mod`. If the app is unavailable or the tab bar cannot be identified, stop and explain instead of guessing.
2. Install `mods/command-runner` into the Herdr home's `mods/command-runner`. Inspect any existing installation first; ask before overwriting user changes. Preserve project command files and shared state.
3. Inspect the active tab bar mod and its assets. Add a Commands button matching its conventions that calls `run("mod.open", { name: "command-runner" })` and stops left-mouse-down propagation when needed. Keep it a popup, not a panel; do not add it to `workspace.panels` or `panel-body`. If an equivalent button already exists, do not duplicate it. Copy any needed icon to an appropriate mod asset path.
4. Preserve the layout and existing tab bar behavior. Check whether other layouts use the same tab bar mod and report that they will also be affected. Back up the mod before changing it; if it cannot be modified safely, stop and explain rather than guessing.
5. Run `herdr-app check` on the installed command-runner and modified tab bar mods. In the running app, verify the button opens and closes the popup and existing controls still work. With permission, test a harmless saved command; report anything not tested.

## Source files

- `mods/command-runner/main.js`: Commands UI, project loading and terminal launch.
- `mods/command-runner/project.js`: project and package file parsing and command serialization.
- `mods/command-runner/mod.json`: mod metadata, overlay dimensions and command palette entry.
- `mods/command-runner/chevron-down.svg`, `play.svg`, `pencil.svg`, `trash.svg`: picker and action icons.
- `mods/tabs-command-runner/main.js` and `commands.svg`: an example button implementation and icon, not a replacement for the active layout's tab bar.

## Watch out

- Switching layouts may change the tab bar and remove the button; repeat the installation steps for the new active layout. A shared tab bar mod affects every layout that uses it.
- Built and tested against Herdr 0.1.16. Existing mods and layouts may differ between versions.
- Commands run through the user's zsh environment and can have any effects the entered script requests. Project command files travel with the project; old shared state is not migrated.
- `herdr-app check` validates initial rendering, not every later interaction.

## Done when

- `herdr-app check` passes for the installed command-runner and modified tab bar mods.
- The current layout remains active and shows the Commands control; the first activation opens the popup and the second closes it.
- With permission, a harmless saved command runs in a new terminal tab.
- Blank names/scripts and duplicate names show validation errors; editing saves changes; deletion requires confirmation.
- Existing tab bar and panel behaviors still work. Report any checks not performed.
