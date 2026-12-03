# Command Runner

A Herdr layout with a Commands window for saving and running named zsh scripts, plus a top-right Commands button that toggles that window.

![Command Runner](preview.png)

## What you see

- The standard Herdr main layout: a 268px left sidebar with workspace branding, Spaces and Agents lists, and a 69px footer; a 42px tab bar across the top of the work area; the active tab in the center; a hidden-by-default 368px Files/Changes panel on the right; and a 28px status bar at the bottom.
- A **Commands** control in the top-right tab bar, between New tab and Files. It is 26px high with 8px horizontal padding, a 5px icon gap, a 14px terminal prompt icon, 12px text, 6px rounded corners, and the theme's muted foreground. Hover uses the theme hover background and normal foreground.
- The Commands overlay is 420×680px. Its header is 46px high with the title **Commands** and a saved-command count. A 30px footer shows the project command file path, shortened with `~` under home. The content uses the current Herdr theme, not hard-coded colors.
- The Commands body contains one 36px row: the saved-command picker filling the row, then three 32px icon buttons — a primary play **Run**, a pencil **Edit**, and a trash **Delete**, each with a tooltip and accessibility label. Below it is the New command/Edit command form. Name and script inputs use the existing Herdr input styling. Empty, validation, save, delete-confirmation, and notice states are visible in their relevant interactions.

## How it behaves

- Click **Commands** to call `mod.open` for `command-runner`; clicking again closes the overlay. The button stops left-mouse-down propagation so it does not drag the window. A mod renders only in layouts that place it, so another layout shows no button and no popup; `mod.json` adds a **Commands** entry to the command palette, which opens the same overlay from any layout.
- The rest of the customized tab bar retains shipped behavior: horizontal tab scrolling and wheel navigation, selecting, renaming, moving and closing tabs, the New tab menu, Files and Changes panels, and platform window controls.
- Agent status in tabs retains shipped behavior: **working** shows a spinning indicator, **blocked** and **done** show their respective status dots, and idle adds no status indicator. Named tabs retain their names; eligible unnamed tabs follow the live agent title.
- The command form requires a nonempty unique name and a nonempty script. Save creates or updates a command. Edit fills the form from the selected command; Cancel returns to a blank new-command form. Delete requires a second confirmation and cannot be undone.
- Run validates that a saved command is selected, closes the picker, and opens a new terminal tab running `/bin/zsh -lic` with the script followed by `exec /bin/zsh -l`, so the shell stays open afterward. When the mod is shown as an overlay, it closes the overlay after starting the command so the new tab is visible.
- Project commands are read from and written to `<projectFolder>/.herdr-mod/command-runner.json`, which can be committed. The project folder is the git root of the terminal you are looking at, so one space can hold tabs in several projects and a shell in a subfolder still writes one file per project. Switching the focused terminal or machine reloads the panel. Old `shared.json` commands are not migrated. Remote spaces are read-only because writes are local.
- The picker lists project commands before package.json scripts, with headings when both exist. Package scripts cannot be edited or deleted. A supported `packageManager` takes precedence over lockfiles; one lockfile family selects its manager, no lockfile defaults to npm, and conflicting families require `packageManager`. Unsafe script names are excluded. Nothing runs without a click.
- The picker supports selection and keyboard-oriented list option semantics. Focus and validation notices update live. The Commands mod reads project files and uses `exec` to list lockfiles. It makes no network calls or `hc` calls.

## Built from

- `layouts/main-command-runner.json`: a clone of shipped `main` whose `tabs` block uses `tabs-command-runner`; every other block keeps the shipped main structure.
- `mods/command-runner/main.js`: a `gpui-kit` `View` using `gpui-base` flex, input, textarea and popover components. It uses `run`, `theme`, `nextCommand`, `spaces`, `home`, `readTextFile`, `writeTextFile`, `checking`, and `exec` from `herdr`, and calls `terminal.open`.
- `mods/command-runner/project.js`: pure project and package file parsing and command serialization.
- `mods/command-runner/mod.json`: right-side mod metadata, 340px panel size, focusable, with a 420×680px overlay.
- `mods/command-runner/chevron-down.svg`, `play.svg`, `pencil.svg`, `trash.svg`: picker and action icons.
- `mods/tabs-command-runner/main.js`: a clone of shipped `tabs` with the additional `command-runner-toggle` control calling `run("mod.open", { name: "command-runner" })`.
- `mods/tabs-command-runner/commands.svg`: custom terminal prompt icon. Windows control icons are cloned from shipped `tabs`.
- Shipped dependencies used by the layout or cloned tab bar: `workspace-chrome`, `spaces`, `agents`, `workspace-status`, `files`, `changes`, `pane`, `new-menu`, `menu`, and shared workspace-chrome/pane assets.
- No private `shared.json`, `data/`, saved command values, credentials, machine configuration, or terminal content is part of the bundle.

## Watch out

- The button lives in a cloned tab bar, not in the Commands overlay itself; an overlay cannot render a launcher in the main window while it is closed. Install both mods and the layout together. After switching to another layout, the button and panel are gone until you switch back; the palette entry still opens the Commands window, because it is app-level rather than layout-level.
- Built and tested against Herdr 0.1.16. A future shipped tab bar or layout may gain behavior that this clone does not automatically inherit.
- The layout assumes Herdr's standard shipped mods are present. Commands run through the user's zsh environment and can themselves have any effects the entered script requests.
- Project command files travel with the project; old shared state is not migrated.
- Do not overwrite an existing `command-runner`, `tabs-command-runner`, or `main-command-runner` without resolving its name and all asset/mod references.
- `herdr-app check` validates initial rendering, not every later interaction; also test the open/close control and a harmless saved command in the running app.

## Done when

- `herdr-app check mods/command-runner` and `herdr-app check mods/tabs-command-runner` pass.
- Activating `main-command-runner` produces no status errors and shows the top-right Commands control.
- The first activation opens the Commands overlay and the second closes it.
- A user can save a harmless command such as `printf 'Command Runner works\\n'`, select it, and run it in a new terminal tab.
- Blank names/scripts and duplicate names show validation errors; editing saves changes; deletion requires confirmation.
- The original Files, Changes, New tab, tab selection, and panel behaviors still work.
