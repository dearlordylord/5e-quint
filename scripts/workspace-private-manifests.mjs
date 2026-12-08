import { readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { workspaceProjectPaths } from "./workspace-projects.mjs";

export function workspacePrivateManifestIssues(root) {
  const directory = resolve(root);
  const manifests = new Set([
    "package.json",
    ...workspaceProjectPaths(directory).map((project) =>
      relative(directory, join(project, "package.json")).split(sep).join("/"),
    ),
  ]);
  return [...manifests]
    .filter(
      (path) =>
        JSON.parse(readFileSync(join(directory, path), "utf8")).private !==
        true,
    )
    .sort();
}
