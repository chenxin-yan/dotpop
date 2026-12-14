#!/usr/bin/env bun
import { delegate } from "./project";
try {
  const argv = await delegate(process.argv.slice(2));
  if (argv[0] === "skill") argv[0] = "skills";
  if (argv[0] === "skills") {
    const action = argv[1];
    if (!action || (action.startsWith("-") && action !== "--help" && action !== "-h"))
      argv.splice(1, 0, "install");
  }
  process.argv = [...process.argv.slice(0, 2), ...argv];
  const handled =
    argv[0] === "skills" && (await (await import("./project-skills")).projectSkills(argv));
  if (!handled) await import("./main");
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
