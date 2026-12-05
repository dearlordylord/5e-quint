import { execFileSync } from "node:child_process";
import { isAbsolute, resolve } from "node:path";

export function workspaceProjectPaths(root) {
  const projects = JSON.parse(
    execFileSync("pnpm", ["list", "--recursive", "--depth", "-1", "--json"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }),
  );
  if (
    !Array.isArray(projects) ||
    projects.some(
      (project) =>
        project === null ||
        typeof project !== "object" ||
        typeof project.path !== "string" ||
        !isAbsolute(project.path),
    )
  ) {
    throw new Error("pnpm returned an invalid workspace project inventory.");
  }
  return [...new Set(projects.map(({ path }) => resolve(path)))];
}
