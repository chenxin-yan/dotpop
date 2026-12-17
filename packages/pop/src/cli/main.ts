import { defineExtension, execute } from "crustjs";
import { app } from "./app";
import { isGlobalInstall } from "./paths";
import { interactiveUpdates } from "./updates";

/** Agent skills link to the global install, which `bun install -g` upgrades in place.
 * Links into a bunx cache or a project would go stale, so other copies only uninstall. */
const globalSkills = defineExtension("pop:global-skills").preRun((context) => {
  if (isGlobalInstall || context.commandPath[1] !== "skills") return;
  if (context.commandPath[2] === "uninstall") return;
  throw new Error(
    "Agent skills link to the globally installed CLI so they update with it. Run `bun install -g @hitslop/pop`, then `pop skills install`.",
  );
});

/** An engine that refused with exit status 2 printed why: the CLI exits with its status, after
 * what that means for the command. */
const engineExit = defineExtension("pop:engine-exit").onError(async (error, { stderr }) => {
  const { ExitStatus } = await import("./engine");
  if (!(error instanceof ExitStatus)) return;
  return () => {
    if (error.message) stderr(error.message);
  };
});

const argv = process.argv.slice(2);

await execute(app.extend(globalSkills, engineExit, interactiveUpdates()), {
  argv: argv.length ? argv : ["--help"],
});
