import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function workspacePrivateManifestIssues(root) {
  const packageRoot = join(root, "packages");
  const manifests = [
    "package.json",
    ...readdirSync(packageRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `packages/${entry.name}/package.json`)
      .filter((path) => existsSync(join(root, path))),
  ];
  return manifests
    .filter(
      (path) =>
        JSON.parse(readFileSync(join(root, path), "utf8")).private !== true,
    )
    .sort();
}
