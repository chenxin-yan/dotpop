import { installSkill, uninstallSkill, getSkillStatus, loadPackagedSkills } from "crustjs/skills";
import { join } from "node:path";
import { existsSync } from "node:fs";

/** Preserve the node_modules path: Bun may swap the symlink's target on an upgrade. */
export async function projectSkills(argv: string[]): Promise<boolean> {
  if (argv.some((a) => a === "--help" || a === "-h")) return false;
  const project =
    argv.includes("--scope=project") ||
    argv.some((a, i) => a === "--scope" && argv[i + 1] === "project");
  if (!project) return false;
  const action = argv[1];
  if (!action || !["install", "repair", "uninstall"].includes(action))
    throw new Error(`Unknown skills action: ${action}`);
  const remaining = argv
    .slice(2)
    .filter(
      (a, i, all) =>
        a !== "--all" && a !== "--scope=project" && a !== "--scope" && all[i - 1] !== "--scope",
    );
  if (remaining.length) throw new Error(`Unknown skills option: ${remaining[0]}`);
  const root = join(process.cwd(), "node_modules/@hitslop/pop/.crust/root/skills");
  if (!existsSync(root))
    throw new Error("Run bun install in this project before linking its skills.");
  const scope = "project";
  for (const { name, sourceDir } of loadPackagedSkills(root)) {
    if (action === "uninstall") await uninstallSkill({ name, scope });
    else if (action === "repair") {
      const { agents } = await getSkillStatus({ name, sourceDir, scope });
      const owned = agents
        .filter((a) => a.status === "linked" || a.status === "dangling")
        .map((a) => a.agent);
      if (owned.length) await installSkill({ sourceDir, scope, agents: owned });
    } else await installSkill({ sourceDir, scope });
  }
  console.log(
    `Project skills ${action === "uninstall" ? "removed" : "linked through node_modules/@hitslop/pop"}.`,
  );
  return true;
}
