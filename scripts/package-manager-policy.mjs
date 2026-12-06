import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function packageManagerIssue({ configured, userAgent }) {
  if (typeof configured !== "string" || !/^pnpm@\S+$/.test(configured)) {
    return "The workspace packageManager must declare pnpm and its version.";
  }
  if (
    typeof userAgent !== "string" ||
    !/^pnpm\/[^\s]+(?:\s|$)/.test(userAgent)
  ) {
    return `Install workspace dependencies with ${configured}. Run pnpm install.`;
  }
  return undefined;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { packageManager } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const issue = packageManagerIssue({
    configured: packageManager,
    userAgent: process.env.npm_config_user_agent,
  });
  if (issue !== undefined) {
    process.stderr.write(`${issue}\n`);
    process.exitCode = 1;
  }
}
