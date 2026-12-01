import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea, Popover } from "gpui-base";
import { run, shared, setShared, theme, nextCommand, spaces } from "herdr";

const STORAGE_KEY = "command-runner.commands";

// One list per space; a plain array is an older single shared list, moved to the
// shown space the next time commands are written.
function spaceKey() {
  return spaces().find((space) => space.active)?.id ?? "default";
}

function allSaved() {
  const value = shared(STORAGE_KEY);
  if (Array.isArray(value)) return value.length ? { [spaceKey()]: value } : {};
  return value && typeof value === "object" ? value : {};
}

function savedCommands() {
  const value = allSaved()[spaceKey()];
  if (!Array.isArray(value)) return [];
  return value.filter((item) =>
    item && typeof item.id === "string" && typeof item.name === "string" && typeof item.script === "string"
  );
}

function writeCommands(commands) {
  setShared(STORAGE_KEY, { ...allSaved(), [spaceKey()]: commands });
}

// An older single shared list becomes the shown space's list once, so it stops
// appearing in every space.
function migrateLegacy() {
  const value = shared(STORAGE_KEY);
  if (Array.isArray(value) && value.length) setShared(STORAGE_KEY, { [spaceKey()]: value });
}

export default class CommandRunner extends View {
  init(_props, cx) {
    migrateLegacy();
    this.spaceKey = spaceKey();
    this.selectedId = savedCommands()[0]?.id ?? null;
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

    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "focus") this.handle.focus();
      }
    });
  }

  selected(commands = savedCommands()) {
    return commands.find((item) => item.id === this.selectedId) ?? null;
  }

  select(id, cx) {
    const command = savedCommands().find((item) => item.id === id);
    if (!command) return;
    this.selectedId = id;
    this.editingId = id;
    this.dropdownOpen = false;
    this.confirmingDelete = false;
    this.error = null;
    this.notice = null;
    this.nameInput.set_value(command.name);
    this.scriptInput.set_value(command.script);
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
    const name = this.nameInput.value().trim();
    const script = this.scriptInput.value().trim();
    if (!name) this.error = "Give this command a name.";
    else if (!script) this.error = "Enter a command script to run.";
    else {
      const commands = savedCommands();
      const duplicate = commands.some((item) => item.id !== this.editingId && item.name.toLowerCase() === name.toLowerCase());
      if (duplicate) this.error = "A command with this name already exists.";
      else {
        if (this.editingId) {
          const index = commands.findIndex((item) => item.id === this.editingId);
          if (index < 0) this.error = "This command no longer exists. Save it as a new command.";
          else {
            commands[index] = { ...commands[index], name, script };
            this.selectedId = this.editingId;
            writeCommands(commands);
            this.editingId = null;
            this.nameInput.set_value("");
            this.scriptInput.set_value("");
            this.notice = "Changes saved.";
          }
        } else {
          const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
          writeCommands([...commands, { id, name, script }]);
          this.selectedId = id;
          this.nameInput.set_value("");
          this.scriptInput.set_value("");
          this.notice = "Command saved.";
        }
        this.error = null;
      }
    }
    this.confirmingDelete = false;
    cx.notify();
  }

  remove(cx) {
    const commands = savedCommands();
    const remaining = commands.filter((item) => item.id !== this.selectedId);
    writeCommands(remaining);
    this.selectedId = remaining[0]?.id ?? null;
    this.editingId = null;
    this.confirmingDelete = false;
    this.error = null;
    this.notice = "Command deleted.";
    this.nameInput.set_value("");
    this.scriptInput.set_value("");
    cx.notify();
  }

  runSelected(cx) {
    const command = this.selected();
    if (!command) {
      this.error = "Save or select a command first.";
      cx.notify();
      return;
    }
    this.dropdownOpen = false;
    this.error = null;
    run("terminal.open", {
      name: command.name,
      place: "tab",
      argv: ["/bin/zsh", "-lic", `${command.script}\nexec /bin/zsh -l`],
    });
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
    const key = spaceKey();
    if (this.spaceKey !== key) {
      this.spaceKey = key;
      this.selectedId = null;
      this.editingId = null;
      this.confirmingDelete = false;
      this.dropdownOpen = false;
      this.nameInput.set_value("");
      this.scriptInput.set_value("");
    }
    const commands = savedCommands();
    if (this.selectedId && !commands.some((item) => item.id === this.selectedId)) this.selectedId = commands[0]?.id ?? null;
    const selected = this.selected(commands);
    const editing = commands.find((item) => item.id === this.editingId) ?? null;
    const canSave = Boolean(this.nameInput.value().trim() && this.scriptInput.value().trim());
    const dropdownWidth = Math.max(220, this.width - 32);
    // the popover sizes to its trigger, so the trigger takes the row minus the 32px buttons
    const actions = 8 + 32 * (selected ? 3 : 1) + 8 * (selected ? 2 : 0);
    const triggerWidth = Math.max(120, this.width - 32 - actions);

    const trigger = h_flex().id("command-picker-trigger").w(triggerWidth).h(36).px(10).gap(8).items_center()
      .rounded(8).border_1().border_color(this.dropdownOpen ? t.accent : t.input).bg(t.background)
      .text_size(12.5).text_color(selected ? t.foreground : t.dim)
      .disabled(commands.length === 0)
      .when(commands.length > 0, (element) => element.cursor_pointer())
      .child(div().flex_1().min_w(0).truncate().child(selected?.name ?? (commands.length ? "Choose a command" : "No saved commands yet")))
      .child(svg("mods/command-runner/chevron-down.svg").size(12).text_color(t.dim));

    const choices = v_flex().w(dropdownWidth).max_h(240).p(4).rounded(8).border_1().border_color(t.border)
      .bg(t.popover).text_color(t.foreground).overflow_y_scrollbar()
      .children(commands.map((command, index) =>
        v_flex().id(`command-choice-${command.id}`).flex_none().px(9).py(7).gap(2).rounded(6).cursor_pointer()
          .bg(command.id === this.selectedId ? t.selected : t.popover)
          .hover((state) => state.bg(t.hover))
          .role("list_box_option").aria_selected(command.id === this.selectedId)
          .set_position(index + 1, commands.length)
          .on_click((_event, cx) => this.select(command.id, cx))
          .child(div().text_size(12.5).font_medium().truncate().child(command.name))
          .child(div().text_size(11).text_color(t.muted).truncate().child(command.script.replace(/\s+/g, " ")))
      ));

    // rounded to the float frame's radius, else the square bg covers its corner arc
    return v_flex().id("command-runner").size_full().min_h(0).rounded(8).bg(t.surface).text_color(t.foreground)
      .track_focus(this.handle)
      .on_size_change((size, cx) => {
        if (Math.abs(this.width - size.width) > 1) { this.width = size.width; cx.notify(); }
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
              primary: true, disabled: !selected, icon: "mods/command-runner/play.svg",
            }))
            .when(selected, (element) => element.child(h_flex().gap(8)
              .child(this.button("edit-command", "Edit", (_event, cx) => this.select(selected.id, cx), { icon: "mods/command-runner/pencil.svg" }))
              .child(this.button("delete-command", this.confirmingDelete ? "Cancel delete" : "Delete", (_event, cx) => {
                this.confirmingDelete = !this.confirmingDelete;
                this.error = null;
                cx.notify();
              }, { icon: "mods/command-runner/trash.svg" })))))
          .when(selected && this.confirmingDelete, (element) => element.child(v_flex().p(10).gap(8).rounded(8).bg(t.raised)
            .child(div().text_size(11.5).text_color(t.foreground).child(`Delete “${selected.name}”? This cannot be undone.`))
            .child(this.button("confirm-delete", "Delete command", (_event, cx) => this.remove(cx), { danger: true })))))

        .child(div().h(1).flex_none().bg(t.border))

        .child(v_flex().gap(10)
          .child(h_flex().items_center()
            .child(div().flex_1().text_size(13).font_semibold().child(editing ? "Edit command" : "New command"))
            .when(editing, (element) => element.child(this.link("cancel-edit", "Cancel", (_event, cx) => this.newCommand(cx)))))
          .child(v_flex().child(this.label("Name"))
            .child(Input.new(this.nameInput).h(36).px(10).rounded(8).border_1()
              .border_color(this.nameFocused ? t.accent : t.input).bg(t.background).text_size(12.5).text_color(t.foreground)))
          .child(v_flex().child(this.label("Command script"))
            .child(Textarea.new(this.scriptInput).h(82).p(9).rounded(8).border_1()
              .border_color(this.scriptFocused ? t.accent : t.input).bg(t.background).text_size(12).text_color(t.foreground)))
          .child(div().text_size(11).text_color(t.dim).child("Runs with zsh in a new tab. The shell stays open after the script finishes."))
          .child(this.button("save-command", editing ? "Save changes" : "Save command", (_event, cx) => this.save(cx), { primary: !selected, disabled: !canSave })))
        .when(this.error, (element) => element.child(div().p(9).rounded(7).bg(t.raised).text_size(11.5).text_color(t.blocked).child(this.error)))
        .when(this.notice, (element) => element.child(div().text_size(11.5).text_color(t.muted).child(this.notice)))
        .when(!commands.length, (element) => element.child(v_flex().p(12).gap(5).rounded(8).border_1().border_color(t.border).bg(t.background)
          .child(div().text_size(12).font_medium().child("Your shortcuts, one click away"))
          .child(div().text_size(11.5).text_color(t.muted).child("Save a name and script above, then select it to run.")))))
      .child(h_flex().h(30).flex_none().px(16).items_center().border_t(1).border_color(t.border)
        .child(div().text_size(10.5).text_color(t.dim).child("Saved on this computer, per space")));
  }
}
