import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

test("install refuses collisions; update requires confirmation and checks both mods", () => {
  const dir = mkdtempSync(join(tmpdir(), "command-runner-install-"));
  try {
    const bin = join(dir, "bin");
    mkdirSync(bin);
    const log = join(dir, "checks");
    writeFileSync(join(bin, "herdr-app"), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$CHECK_LOG"\n', { mode: 0o755 });
    const env = { ...process.env, HERDR_APP_HOME: join(dir, "home"), PATH: `${bin}:${process.env.PATH}`, CHECK_LOG: log };
    const run = (args = [], input = "") => spawnSync(resolve("install.sh"), args, { env, input, encoding: "utf8" });
    assert.equal(run().status, 0);
    const installed = join(env.HERDR_APP_HOME, "mods/command-runner/main.js");
    writeFileSync(installed, "local change");
    assert.notEqual(run().status, 0);
    assert.notEqual(run(["--update"], "n\n").status, 0);
    assert.equal(readFileSync(installed, "utf8"), "local change");
    assert.equal(run(["--update"], "y\n").status, 0);
    assert.equal(readFileSync(installed, "utf8"), readFileSync(resolve("mods/command-runner/main.js"), "utf8"));
    assert.deepEqual(readFileSync(log, "utf8").trim().split("\n"), [
      `check ${env.HERDR_APP_HOME}/mods/command-runner`,
      `check ${env.HERDR_APP_HOME}/mods/tabs-command-runner`,
    ]);
    writeFileSync(join(bin, "herdr-app"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const failed = run(["--update"], "y\n");
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /already updated and no backup/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
