import { readFileSync } from "node:fs";
import { join } from "node:path";

export function installedLockfileIssue(root) {
  try {
    const expected = readFileSync(join(root, "pnpm-lock.yaml"));
    const installed = readFileSync(join(root, "node_modules/.pnpm/lock.yaml"));
    return expected.equals(installed)
      ? undefined
      : "Installed pnpm lockfile differs from pnpm-lock.yaml. Verify in an isolated checkout with pnpm install --frozen-lockfile.";
  } catch (error) {
    return `Cannot verify the installed pnpm lockfile: ${error.message}`;
  }
}
