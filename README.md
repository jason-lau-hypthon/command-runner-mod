# Herdr Command Runner

Save named shell commands and run them in new Herdr terminal tabs. This bundle also adds a **Commands** button to the top-right of the Herdr tab bar; click it to open or close the Commands window.

Built and tested with **Herdr 0.1.16**.

![Command Runner](preview.png)

## Install

Open Herdr with the layout you want to use, then copy this prompt to your AI coding assistant:

```text
Install this mod into my current Herdr layout following RECIPE.md.
```

The assistant will inspect the active layout and its tab bar, install the Commands mod, and add a popup button while preserving existing behavior. It should ask before overwriting local changes and stop if it cannot safely modify the tab bar. Herdr home is `$HERDR_APP_HOME` when set, otherwise `~/.config/herdr-app`.

To update, ask the assistant to follow the same recipe and review the existing installation before replacing files.

## Use

1. Click **Commands** in the top-right tab bar.
2. Enter a name and a zsh command script, then click **Save command**.
3. Select a project command or a package script and click **Run in new terminal**. The Commands window closes so you can see the new tab.
4. Click **Commands** again to close the window.

Switching layouts may change the tab bar and remove the Commands button. Ask the assistant to follow `RECIPE.md` again for the new layout. Layouts that share a tab bar mod also share its button.

Commands are stored in `<projectFolder>/.herdr-mod/command-runner.json`, where the project folder is the git root of the terminal you are looking at (its own folder when it is not in a repository). Commit this file to share them with the project. The picker lists project commands first and scripts from the project's `package.json` second. Package scripts cannot be edited here. Nothing runs until you click Run.

The package manager comes from a supported `packageManager` field (`npm`, `pnpm`, `yarn`, or `bun`), otherwise from the project's lockfile, otherwise npm. Conflicting lockfile families require a `packageManager` field before commands can run. Remote spaces are read-only because project-file writes are local. Commands previously stored in Herdr's `shared.json` are not migrated.

## Remove

Ask your AI assistant to remove the Commands button from the modified tab bar and remove the installed `command-runner` mod. If multiple layouts share that tab bar, they will all lose the button. Keep project command files and shared state unless you explicitly want them deleted.

## Sharing publicly

This bundle includes `RECIPE.md` and `preview.png`. Put the folder in a public GitHub repository and add the repository topic **`herdr-layout`** to make it discoverable at `herdr.dev/layouts`.
