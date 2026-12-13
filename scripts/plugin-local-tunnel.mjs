import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const profile = "dnd-srd-oracle-local";
const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;

export function runLocalTunnel(
  action,
  { cwd = process.cwd(), env = process.env } = {},
) {
  if (!["init", "doctor", "run"].includes(action)) {
    throw new Error("Expected one action: init, doctor, or run");
  }
  const gitPath = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).replace(/\r?\n$/, "");
  const repository = gitPath("rev-parse", "--show-toplevel");
  const common = gitPath(
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  );
  const environmentFile = resolve(dirname(common), ".env");
  const fileEnvironment = existsSync(environmentFile)
    ? parseEnv(readFileSync(environmentFile, "utf8"))
    : {};
  const credential =
    fileEnvironment.CONTROL_PLANE_API_KEY ?? env.CONTROL_PLANE_API_KEY;
  const tunnelId =
    fileEnvironment.CONTROL_PLANE_TUNNEL_ID ?? env.CONTROL_PLANE_TUNNEL_ID;
  if (!credential?.trim() || !tunnelId?.trim()) {
    throw new Error(
      "Set CONTROL_PLANE_API_KEY and CONTROL_PLANE_TUNNEL_ID in the main checkout .env or environment",
    );
  }
  const profileDirectory = resolve(common, "tunnel-client/profiles");
  mkdirSync(profileDirectory, { recursive: true });
  const args = [
    action,
    "--profile",
    profile,
    "--profile-dir",
    profileDirectory,
  ];
  const command = [
    resolve(repository, "node_modules/.bin/tsx"),
    resolve(repository, "packages/mcp/src/index.ts"),
  ]
    .map(shellQuote)
    .join(" ");
  if (action === "init") {
    args.push(
      "--sample",
      "sample_mcp_stdio_local",
      "--tunnel-id",
      tunnelId,
      "--mcp-command",
      command,
    );
  } else {
    args.push("--mcp.command", command);
  }
  if (action === "doctor") args.push("--explain");
  const result = spawnSync("tunnel-client", args, {
    cwd: repository,
    env: {
      ...env,
      CONTROL_PLANE_API_KEY: credential,
      CONTROL_PLANE_TUNNEL_ID: tunnelId,
    },
    stdio: "inherit",
  });
  if (result.error)
    throw new Error("Unable to start tunnel-client; check its installation");
  return result.status ?? 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    if (process.argv.length !== 3)
      throw new Error("Expected one action: init, doctor, or run");
    process.exitCode = runLocalTunnel(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
