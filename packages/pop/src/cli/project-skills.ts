import {
  type AgentTarget,
  installSkill,
  uninstallSkill,
  getSkillStatus,
  loadPackagedSkills,
} from "crustjs/skills";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

/** Link through the project's node_modules even when a different CLI copy is running.
 * Crust's skills command preserves that path only for its own installation. */
export async function projectSkills(argv: string[]): Promise<boolean> {
  if (argv.some((a) => a === "--help" || a === "-h")) return false;
  const project =
    argv.includes("--scope=project") ||
    argv.some((a, i) => a === "--scope" && argv[i + 1] === "project");
  if (!project) return false;
  const action = argv[1];
  if (!action || !["install", "repair", "uninstall"].includes(action))
    throw new Error(`Unknown skills action: ${action}`);
  const { values } = parseArgs({
    args: argv.slice(2),
    options: {
      scope: { type: "string", multiple: true },
      all: { type: "boolean" },
      agent: { type: "string", multiple: true },
      skill: { type: "string", multiple: true },
    },
  });
  if (values.scope?.length !== 1) throw new Error("Specify --scope only once.");
  if (values.agent && action !== "install") throw new Error("--agent requires skills install.");
  if (values.skill && action === "repair") throw new Error("skills repair does not take --skill.");
  if (values.all && (values.agent || values.skill))
    throw new Error("--all cannot be combined with --agent or --skill.");
  const root = join(process.cwd(), "node_modules/@hitslop/pop/.crust/root/skills");
  if (!existsSync(root))
    throw new Error("Run bun install in this project before linking its skills.");
  const scope = "project";
  const skills = loadPackagedSkills(root);
  for (const name of values.skill ?? [])
    if (!skills.some((skill) => skill.name === name)) throw new Error(`Unknown skill "${name}".`);
  let selectedAgents: AgentTarget[] | undefined;
  if (values.agent) {
    // Status includes every supported project agent, not just those detected on this machine.
    const { agents } = await getSkillStatus({ ...skills[0]!, scope });
    selectedAgents = [...new Set(values.agent)].map((id) => {
      const match = agents.find((entry) => entry.agent === id);
      if (!match) throw new Error(`Unknown agent "${id}".`);
      return match.agent;
    });
  }
  for (const { name, sourceDir } of skills) {
    if (values.skill && !values.skill.includes(name)) continue;
    if (action === "uninstall") await uninstallSkill({ name, scope });
    else if (action === "repair") {
      const { agents } = await getSkillStatus({ name, sourceDir, scope });
      const owned = agents
        .filter((a) => a.status === "linked" || a.status === "dangling")
        .map((a) => a.agent);
      if (owned.length) await installSkill({ sourceDir, scope, agents: owned });
    } else await installSkill({ sourceDir, scope, agents: selectedAgents });
  }
  console.log(
    `Project skills ${action === "uninstall" ? "removed" : "linked through node_modules/@hitslop/pop"}.`,
  );
  return true;
}
