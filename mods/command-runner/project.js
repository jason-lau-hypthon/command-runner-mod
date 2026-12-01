const lockManagers = {
  "bun.lock": "bun", "bun.lockb": "bun", "yarn.lock": "yarn",
  "pnpm-lock.yaml": "pnpm", "package-lock.json": "npm", "npm-shrinkwrap.json": "npm",
};

export function readCommands(text) {
  if (text === null) return { commands: [], error: null };
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.commands)) throw new Error();
    const fields = ["id", "name", "script"];
    const valid = (item) => item && typeof item === "object" && !Array.isArray(item) && fields.every((field) => typeof item[field] === "string");
    const invalidIndex = value.commands.findIndex((item) => !valid(item));
    return {
      commands: value.commands.filter(valid),
      error: invalidIndex < 0 ? null : `Invalid command at commands[${invalidIndex}]: expected an object with string id, name, and script. Saving is disabled.`,
    };
  } catch {
    return { commands: [], error: 'Expected an object with a "commands" array.' };
  }
}

export function writeCommands(commands) {
  return JSON.stringify({ commands }, null, 2) + "\n";
}

export function readPackage(text, lockNames) {
  let value = null;
  try {
    if (text !== null) value = JSON.parse(text);
  } catch {
    return { scripts: [], manager: null, note: null, error: "Invalid package.json." };
  }
  const requested = typeof value?.packageManager === "string" ? value.packageManager.split("@")[0] : null;
  const managers = [...new Set(lockNames.map((name) => lockManagers[name]).filter(Boolean))];
  const manager = ["npm", "pnpm", "yarn", "bun"].includes(requested) ? requested : managers.length > 1 ? null : managers[0] || "npm";
  const note = manager === null ? "Conflicting lockfiles. Set packageManager in package.json." : null;
  const entries = value?.scripts && typeof value.scripts === "object" && !Array.isArray(value.scripts) ? Object.keys(value.scripts) : [];
  const scripts = manager ? entries.filter((name) => /^[A-Za-z0-9:._-]+$/.test(name)).map((name) => ({ id: `script:${name}`, name, script: `${manager} run ${name}` })) : [];
  return { scripts, manager, note, error: null };
}
