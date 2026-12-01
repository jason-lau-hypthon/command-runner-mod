import test from "node:test";
import assert from "node:assert/strict";
import { readCommands, writeCommands, readPackage } from "../mods/command-runner/project.js";

test("project command files", () => {
  assert.deepEqual(readCommands(null), { commands: [], error: null });
  const commands = [{ id: "a", name: "Dev", script: "npm dev" }];
  assert.deepEqual(readCommands(JSON.stringify({ commands })), { commands, error: null });
  assert.ok(readCommands("{").error);
  assert.ok(readCommands("{}").error);
  for (const invalid of [null, {}, [], { id: "b", name: "Broken" }, { id: "b", name: "Broken", script: 1 }]) {
    const result = readCommands(JSON.stringify({ commands: [...commands, invalid] }));
    assert.deepEqual(result.commands, commands);
    assert.match(result.error, /commands\[1\].*id, name, and script.*Saving is disabled/);
  }
  assert.deepEqual(readCommands(writeCommands(commands)), { commands, error: null });
  assert.equal(writeCommands(commands), JSON.stringify({ commands }, null, 2) + "\n");
});

test("package manager resolution and scripts", () => {
  const pkg = (packageManager) => JSON.stringify({ packageManager, scripts: { dev: "anything", "bad;echo": "bad", "test:unit": "test" } });
  assert.deepEqual(readPackage(pkg("pnpm@9"), ["yarn.lock"]).scripts, [
    { id: "script:dev", name: "dev", script: "pnpm run dev" },
    { id: "script:test:unit", name: "test:unit", script: "pnpm run test:unit" },
  ]);
  assert.equal(readPackage(pkg("other@1"), ["yarn.lock"]).manager, "yarn");
  for (const [lock, manager] of [["bun.lock", "bun"], ["bun.lockb", "bun"], ["yarn.lock", "yarn"], ["pnpm-lock.yaml", "pnpm"], ["package-lock.json", "npm"], ["npm-shrinkwrap.json", "npm"]]) {
    assert.equal(readPackage(null, [lock]).manager, manager);
  }
  assert.equal(readPackage(null, []).manager, "npm");
  const conflict = readPackage(pkg(null), ["yarn.lock", "pnpm-lock.yaml"]);
  assert.equal(conflict.manager, null);
  assert.deepEqual(conflict.scripts, []);
  assert.match(conflict.note, /packageManager/);
  assert.ok(readPackage("{", []).error);
  assert.deepEqual(readPackage("{}", []).scripts, []);
});
