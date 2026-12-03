# Herdr Command Runner

Save named shell commands and run them in new Herdr terminal tabs. This bundle also adds a **Commands** button to the top-right of the Herdr tab bar; click it to open or close the Commands window.

Built and tested with **Herdr 0.1.16**.

![Command Runner](preview.png)

## Install

1. Quit or keep Herdr open—the files also load live.
2. Open Terminal in the extracted `herdr-command-runner` folder.
3. Run:

   ```sh
   ./install.sh
   ```

4. Activate the layout:

   ```sh
   herdr-app do layout.switch '{"name":"main-command-runner"}'
   ```

The installer uses `$HERDR_APP_HOME` when set, otherwise `~/.config/herdr-app`. It refuses to overwrite existing mods or layouts. If a name already exists, rename the new folders/layout and update the `mod` references before installing.

### Update

From the bundle folder, run:

```sh
./install.sh --update
```

Review the paths and confirm to overwrite the installed files. No backup is made, so local edits to those files will be lost. Project command files are not changed. The updater runs `herdr-app check` on both mods after copying; if a check fails, the files have already been updated. Herdr normally reloads changed mods live.

### Manual install

Copy:

- `mods/command-runner/` to `<Herdr home>/mods/command-runner/`
- `mods/tabs-command-runner/` to `<Herdr home>/mods/tabs-command-runner/`
- `layouts/main-command-runner.json` to `<Herdr home>/layouts/main-command-runner.json`

Then run the `layout.switch` command above.

## Use

1. Click **Commands** in the top-right tab bar.
2. Enter a name and a zsh command script, then click **Save command**.
3. Select a project command or a package script and click **Run in new terminal**. The Commands window closes so you can see the new tab.
4. Click **Commands** again to close the window.

Switching to another layout (or `Ctrl+Shift+L`) removes this layout's Commands button and closes the popup, because a mod only shows inside the layout that places it. The command palette still lists **Commands**, which opens the same window from any layout. Switching back to `main-command-runner` brings the button back.

Commands are stored in `<projectFolder>/.herdr-mod/command-runner.json`, where the project folder is the git root of the terminal you are looking at (its own folder when it is not in a repository). Commit this file to share them with the project. The picker lists project commands first and scripts from the project's `package.json` second. Package scripts cannot be edited here. Nothing runs until you click Run.

The package manager comes from a supported `packageManager` field (`npm`, `pnpm`, `yarn`, or `bun`), otherwise from the project's lockfile, otherwise npm. Conflicting lockfile families require a `packageManager` field before commands can run. Remote spaces are read-only because project-file writes are local. Commands previously stored in Herdr's `shared.json` are not migrated.

## Switch back or remove

Use `Ctrl+Shift+L` to cycle layouts, or run:

```sh
herdr-app do layout.switch '{"name":"main"}'
```

To remove the bundle after switching away, delete its two mod folders and layout JSON from the Herdr home. This does not delete project command files or old shared state.

## Sharing publicly

This bundle includes `RECIPE.md` and `preview.png`. Put the folder in a public GitHub repository and add the repository topic **`herdr-layout`** to make it discoverable at `herdr.dev/layouts`.
