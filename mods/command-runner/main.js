import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea, Popover } from "gpui-base";
import { run, theme, settings, nextCommand, spaces, focused, home, readTextFile, writeTextFile, checking, exec, props, closeOverlay } from "herdr";
import { readCommands, writeCommands, readPackage } from "./project.js";

const lockNames = ["bun.lock", "bun.lockb", "yarn.lock", "pnpm-lock.yaml", "package-lock.json", "npm-shrinkwrap.json"];

export default class CommandRunner extends View {
  init(_props, cx) {
    this.generation = 0;
    this.project = { folder: null, machine: null, file: "", raw: null, commands: [], packageError: null, scripts: [], manager: null, managerNote: null, projectError: null, loading: true };
    this.selectedId = null;
    this.editingId = null;
    this.dropdownOpen = false;
    this.confirmingDelete = false;
    this.error = null;
    this.notice = null;
    this.width = 340;

    this.nameInput = InputState.new({ placeholder: "e.g. Start dev server" });
    this.scriptInput = TextareaState.new({ placeholder: "npm run dev", rows: 3 });

    this.nameInput.on("change", (_event, cx) => {
      this.error = null;
      this.notice = null;
      cx.notify();
    });
    this.scriptInput.on("change", (_event, cx) => {
      this.error = null;
      this.notice = null;
      cx.notify();
    });
    this.nameInput.on("submit", (_event, cx) => this.save(cx));
    this.nameInput.on("focus", (_event, cx) => { this.nameFocused = true; cx.notify(); });
    this.nameInput.on("blur", (_event, cx) => { this.nameFocused = false; cx.notify(); });
    this.scriptInput.on("focus", (_event, cx) => { this.scriptFocused = true; cx.notify(); });
    this.scriptInput.on("blur", (_event, cx) => { this.scriptFocused = false; cx.notify(); });

    this.loadProject(cx);
    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "focus") this.handle.focus();
      }
    });
  }

  // The terminal you are looking at decides the project, not the space: one space can hold
  // tabs in several repos.
  projectCwd() {
    const space = spaces().find((item) => item.active);
    return focused()?.cwd || space?.folder || home();
  }

  loadProject(cx, message = null, keepDraft = false) {
    const cwd = this.projectCwd();
    const machine = spaces().find((item) => item.active)?.machine ?? null;
    const generation = ++this.generation;
    this.project = { cwd, folder: cwd, machine, file: "", raw: null, commands: [], packageError: null, scripts: [], manager: null, managerNote: null, projectError: null, loading: true };
    if (!keepDraft) {
      this.selectedId = null;
      this.editingId = null;
      this.confirmingDelete = false;
      this.dropdownOpen = false;
      if (this.nameInput) { this.nameInput.set_value(""); this.scriptInput.set_value(""); }
    }
    if (checking()) { this.project.loading = false; return; }
    cx.spawn(async (cx) => {
      let projectError = null;
      const options = { on: machine };
      const read = (path) => readTextFile(path, options).catch(() => null);
      // The project is the repository root above the terminal, so a shell in a subfolder
      // still saves one file per project.
      const folder = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on: machine })
        .then((result) => (result.code === 0 && result.stdout.trim() ? result.stdout.trim().replace(/\/$/, "") : cwd), () => cwd);
      const file = `${folder}/.herdr-mod/command-runner.json`;
      const [raw, packageText, listing] = await Promise.all([
        readTextFile(file, options).catch(() => { projectError = "Cannot read the project command file. Saving is disabled."; return null; }),
        read(`${folder}/package.json`),
        exec("ls", ["-a"], { cwd: folder, on: machine }).catch(() => ({ code: 1, stdout: "" })),
      ]);
      if (generation !== this.generation) return;
      const commands = readCommands(raw);
      const names = listing.code === 0 ? listing.stdout.split("\n") : [];
      const pkg = readPackage(packageText, lockNames.filter((name) => names.includes(name)));
      this.project = { cwd, folder, machine, file, raw, commands: commands.commands, projectError: projectError || commands.error, packageError: pkg.error, scripts: pkg.scripts, manager: pkg.manager, managerNote: pkg.note, loading: false };
      if (!keepDraft) this.selectedId = [...commands.commands, ...pkg.scripts][0]?.id ?? null;
      this.notice = message;
      cx.notify();
    });
  }

  selected(commands = [...this.project.commands, ...this.project.scripts]) {
    return commands.find((item) => item.id === this.selectedId) ?? null;
  }

  persist(commands, cx, onSuccess) {
    if (this.project.loading || this.project.machine !== null || this.project.projectError) return;
    const project = this.project;
    const generation = this.generation;
    const text = writeCommands(commands);
    project.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await writeTextFile(project.file, text, project.raw);
        if (generation !== this.generation) return;
        project.raw = text;
        project.commands = commands;
        project.loading = false;
        project.projectError = null;
        this.error = null;
        onSuccess();
        cx.notify();
      } catch {
        if (generation !== this.generation) return;
        this.confirmingDelete = false;
        this.loadProject(cx, "The project file changed. Your draft is kept, and saving again replaces the other change.", true);
        cx.notify();
      }
    });
  }

  select(id, cx) {
    const chosen = [...this.project.commands, ...this.project.scripts].find((item) => item.id === id);
    if (!chosen) return;
    this.selectedId = id;
    this.editingId = this.project.commands.includes(chosen) && this.project.machine === null && !this.project.projectError ? id : null;
    this.dropdownOpen = false;
    this.confirmingDelete = false;
    this.error = null;
    this.notice = null;
    this.nameInput.set_value(this.editingId ? chosen.name : "");
    this.scriptInput.set_value(this.editingId ? chosen.script : "");
    cx.notify();
  }

  newCommand(cx) {
    this.editingId = null;
    this.confirmingDelete = false;
    this.error = null;
    this.notice = null;
    this.nameInput.set_value("");
    this.scriptInput.set_value("");
    this.nameInput.focus();
    cx.notify();
  }

  save(cx) {
    if (this.project.loading || this.project.machine !== null || this.project.projectError) return;
    const name = this.nameInput.value().trim();
    const script = this.scriptInput.value().trim();
    const commands = this.project.commands;
    if (!name) this.error = "Give this command a name.";
    else if (!script) this.error = "Enter a command script to run.";
    else if (commands.some((item) => item.id !== this.editingId && item.name.toLowerCase() === name.toLowerCase())) this.error = "A command with this name already exists.";
    else if (this.editingId && !commands.some((item) => item.id === this.editingId)) this.error = "This command no longer exists. Save it as a new command.";
    else {
      const id = this.editingId || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      const editing = Boolean(this.editingId);
      const next = editing ? commands.map((item) => item.id === id ? { ...item, name, script } : item) : [...commands, { id, name, script }];
      this.persist(next, cx, () => {
        this.selectedId = id;
        this.editingId = null;
        this.nameInput.set_value("");
        this.scriptInput.set_value("");
        this.notice = editing ? "Changes saved." : "Command saved.";
      });
    }
    this.confirmingDelete = false;
    cx.notify();
  }

  remove(cx) {
    const remaining = this.project.commands.filter((item) => item.id !== this.selectedId);
    this.persist(remaining, cx, () => {
      this.selectedId = [...remaining, ...this.project.scripts][0]?.id ?? null;
      this.editingId = null;
      this.confirmingDelete = false;
      this.nameInput.set_value("");
      this.scriptInput.set_value("");
      this.notice = "Command deleted.";
    });
  }

  runSelected(cx) {
    const command = this.selected();
    if (!command || this.project.loading) {
      this.error = "Save or select a command first.";
      cx.notify();
      return;
    }
    // terminal.open has no machine target, so a remote project could run its script here.
    if (this.project.machine !== null) {
      this.error = "This project is on another machine. Run it from a terminal there.";
      cx.notify();
      return;
    }
    // A project command carries its own script, so only a package script needs a manager.
    if (this.project.scripts.includes(command) && this.project.managerNote) {
      this.error = this.project.managerNote;
      cx.notify();
      return;
    }
    this.dropdownOpen = false;
    this.error = null;
    run("terminal.open", {
      name: command.name,
      place: "tab",
      folder: this.project.folder,
      argv: ["/bin/zsh", "-lic", `${command.script}\nexec /bin/zsh -l`],
    });
    // Close the popup so the new tab is visible; the panel copy has no overlay id.
    const overlay = props().overlay;
    if (overlay) closeOverlay(overlay);
  }

  button(id, label, action, options = {}) {
    const t = theme();
    const { primary = false, danger = false, disabled = false, fill = false, icon = null } = options;
    const background = primary ? t.solid : danger ? t.blocked : t.raised;
    const foreground = disabled ? t.dim : primary ? t.solid_foreground : danger ? t.popover : t.foreground;
    const element = h_flex().id(id).h(32).items_center().justify_center()
      .when(fill, (row) => row.flex_1())
      .when(icon, (row) => row.w(32).tooltip(label).accessibility_label(label))
      .when(!icon, (row) => row.px(12))
      .rounded(7)
      .border_1().border_color(primary || danger ? background : t.input)
      .bg(disabled ? t.raised : background)
      .text_color(foreground)
      .text_size(12).font_medium()
      .when(!disabled, (row) => row.cursor_pointer().hover((state) => state.opacity(0.86)).on_click(action))
      .disabled(disabled);
    return element.child(icon ? svg(icon).size(16).text_color(foreground) : label);
  }

  label(text) {
    return div().pb(6).text_size(11.5).text_color(theme().muted).child(text);
  }

  link(id, label, action, color = theme().muted) {
    const t = theme();
    return div().id(id).px(6).py(3).rounded(5).cursor_pointer().text_size(11.5).text_color(color)
      .hover((state) => state.bg(t.hover)).on_click(action).child(label);
  }

  render(cx) {
    const t = theme();
    const machine = spaces().find((item) => item.active)?.machine ?? null;
    if (this.project.cwd !== this.projectCwd() || this.project.machine !== machine) this.loadProject(cx);
    const commands = [...this.project.commands, ...this.project.scripts];
    // While a reload is in flight, the empty list is not a reason to drop the selection.
    if (!this.project.loading && this.selectedId && !commands.some((item) => item.id === this.selectedId)) this.selectedId = commands[0]?.id ?? null;
    const selected = this.selected(commands);
    const isScript = selected && this.project.scripts.includes(selected);
    const editing = this.project.commands.find((item) => item.id === this.editingId) ?? null;
    const readOnly = this.project.machine !== null || this.project.loading || Boolean(this.project.projectError);
    const canSave = !readOnly && Boolean(this.nameInput.value().trim() && this.scriptInput.value().trim());
    const dropdownWidth = Math.max(220, this.width - 32);
    // the popover sizes to its trigger, so the trigger takes the row minus the 32px buttons
    const actions = 8 + 32 * (selected && !isScript ? 3 : 1) + 8 * (selected && !isScript ? 2 : 0);
    const triggerWidth = Math.max(120, this.width - 32 - actions);

    const trigger = h_flex().id("command-picker-trigger").w(triggerWidth).h(36).px(10).gap(8).items_center()
      .rounded(8).border_1().border_color(this.dropdownOpen ? t.accent : t.input).bg(t.background)
      .text_size(12.5).text_color(selected ? t.foreground : t.dim)
      .disabled(commands.length === 0)
      .when(commands.length > 0, (element) => element.cursor_pointer())
      .child(div().flex_1().min_w(0).truncate().child(selected?.name ?? (commands.length ? "Choose a command" : "No saved commands yet")))
      .child(svg("mods/command-runner/chevron-down.svg").size(12).text_color(t.dim));

    const headings = this.project.commands.length && this.project.scripts.length ? 2 : 0;
    // A fixed height is what makes the list scroll; max_h lets it grow and clip instead.
    const listHeight = Math.min(240, commands.length * 48 + headings * 23 + 8);
    const choices = v_flex().w(dropdownWidth).h(listHeight).min_h(0).p(4).rounded(8).border_1().border_color(t.border)
      .bg(t.popover).text_color(t.foreground).overflow_y_scrollbar()
      .children(commands.flatMap((command, index) => [
        ...(this.project.commands.length && this.project.scripts.length && (index === 0 || index === this.project.commands.length) ? [div().px(9).py(4).text_size(11).text_color(t.dim).child(index === 0 ? "Project commands" : "Package scripts")] : []),
        v_flex().id(`command-choice-${command.id}`).flex_none().px(9).py(7).gap(2).rounded(6).cursor_pointer()
          .bg(command.id === this.selectedId ? t.selected : t.popover)
          .hover((state) => state.bg(t.hover))
          .role("list_box_option").aria_selected(command.id === this.selectedId)
          .set_position(index + 1, commands.length)
          .on_click((_event, cx) => this.select(command.id, cx))
          .child(div().text_size(12.5).font_medium().truncate().child(command.name))
          .child(div().text_size(11).text_color(t.muted).truncate().child(command.script.replace(/\s+/g, " ")))
      ]));

    // rounded to the float frame's radius, else the square bg covers its corner arc
    return v_flex().id("command-runner").size_full().min_h(0).rounded(8).bg(t.surface).text_color(t.foreground)
      .track_focus(this.handle)
      .on_size_change((size, cx) => {
        // Size callbacks report window pixels; element widths use unzoomed pixels.
        const zoom = Number(settings().zoom) || 1;
        const width = size.width / zoom;
        if (Math.abs(this.width - width) > 1) { this.width = width; cx.notify(); }
      })
      .child(h_flex().h(46).flex_none().px(16).gap(12).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().text_size(14).font_semibold().child("Commands"))
        .child(div().text_size(11).text_color(t.dim).child(`${commands.length} saved`)))
      .child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().p(16).gap(16)
        .child(v_flex().gap(8)
          .child(this.label("Saved command"))
          .child(h_flex().gap(8).items_center()
            .child(Popover.new("command-picker")
              .open(this.dropdownOpen)
              .on_open_change((open, cx) => { this.dropdownOpen = open && commands.length > 0; cx.notify(); })
              .trigger(trigger)
              .content(choices))
            .child(this.button("run-command", "Run in new terminal", (_event, cx) => this.runSelected(cx), {
              primary: true, disabled: !selected || this.project.loading || this.project.machine !== null || (isScript && Boolean(this.project.managerNote)), icon: "mods/command-runner/play.svg",
            }))
            .when(selected && !isScript, (element) => element.child(h_flex().gap(8)
              .child(this.button("edit-command", "Edit", (_event, cx) => this.select(selected.id, cx), { disabled: readOnly, icon: "mods/command-runner/pencil.svg" }))
              .child(this.button("delete-command", this.confirmingDelete ? "Cancel delete" : "Delete", (_event, cx) => {
                this.confirmingDelete = !this.confirmingDelete;
                this.error = null;
                cx.notify();
              }, { disabled: readOnly, icon: "mods/command-runner/trash.svg" })))))
          .when(isScript, (element) => element.child(div().text_size(11.5).text_color(t.muted).child("This script comes from package.json.")))
          .when(selected && this.confirmingDelete, (element) => element.child(v_flex().p(10).gap(8).rounded(8).bg(t.raised)
            .child(div().text_size(11.5).text_color(t.foreground).child(`Delete “${selected.name}”? This cannot be undone.`))
            .child(this.button("confirm-delete", "Delete command", (_event, cx) => this.remove(cx), { danger: true })))))

        .child(div().h(1).flex_none().bg(t.border))

        .child(v_flex().gap(10)
          .child(h_flex().items_center()
            .child(div().flex_1().text_size(13).font_semibold().child(editing ? "Edit command" : "New command"))
            .when(editing, (element) => element.child(this.link("cancel-edit", "Cancel", (_event, cx) => this.newCommand(cx)))))
          .child(v_flex().child(this.label("Name"))
            .child(Input.new(this.nameInput).disabled(readOnly).h(36).px(10).rounded(8).border_1()
              .border_color(this.nameFocused ? t.accent : t.input).bg(t.background).text_size(12.5).text_color(t.foreground)))
          .child(v_flex().child(this.label("Command script"))
            .child(Textarea.new(this.scriptInput).disabled(readOnly).h(82).p(9).rounded(8).border_1()
              .border_color(this.scriptFocused ? t.accent : t.input).bg(t.background).text_size(12).text_color(t.foreground)))
          .child(div().text_size(11).text_color(t.dim).child("Runs with zsh in a new tab. The shell stays open after the script finishes."))
          .child(this.button("save-command", editing ? "Save changes" : "Save command", (_event, cx) => this.save(cx), { primary: !selected, disabled: !canSave })))
        .when(this.project.machine !== null, (element) => element.child(div().text_size(11.5).text_color(t.muted).child("Remote spaces are read-only because saving is local-only.")))
        .when(this.project.projectError || this.project.packageError, (element) => element.child(div().p(9).rounded(7).bg(t.raised).text_size(11.5).text_color(t.blocked).child(this.project.projectError || this.project.packageError)))
        .when(this.project.managerNote, (element) => element.child(div().text_size(11.5).text_color(t.muted).child(this.project.managerNote)))
        .when(this.error, (element) => element.child(div().p(9).rounded(7).bg(t.raised).text_size(11.5).text_color(t.blocked).child(this.error)))
        .when(this.notice, (element) => element.child(div().text_size(11.5).text_color(t.muted).child(this.notice)))
        .when(!commands.length, (element) => element.child(v_flex().p(12).gap(5).rounded(8).border_1().border_color(t.border).bg(t.background)
          .child(div().text_size(12).font_medium().child("Your shortcuts, one click away"))
          .child(div().text_size(11.5).text_color(t.muted).child("Save a name and script above, then select it to run.")))))
      .child(h_flex().h(30).flex_none().px(16).items_center().border_t(1).border_color(t.border)
        .child(div().text_size(10.5).text_color(t.dim).child(this.project.file === home() ? "~" : this.project.file.startsWith(`${home()}/`) ? `~${this.project.file.slice(home().length)}` : this.project.file)));
  }
}
