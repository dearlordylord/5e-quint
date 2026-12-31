import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vitest/config";

const root = fs.realpathSync(process.cwd());
const revision = execFileSync(
  "git",
  ["rev-parse", `${process.env.CONTINUATION_RETRY_REVISION ?? "6b376c872a130387a73894ea99a4675412b9f512"}^{commit}`],
  { encoding: "utf8" },
).trim();
const directory = path.resolve(process.env.CONTINUATION_RETRY_EVIDENCE);
fs.mkdirSync(directory, { recursive: true });
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const tree = new Map(
  execFileSync("git", ["ls-tree", "-rz", "--full-tree", revision], {
    maxBuffer: 20 * 1024 * 1024,
  })
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const [header, file] = entry.split("\t");
      return [file, header.split(" ")[2]];
    }),
);
const closure = {};
export default defineConfig({
  plugins: [
    {
      name: "pinned-continuation-retry-inputs",
      enforce: "pre",
      transform(source, id) {
        const relative = path.relative(root, id.split("?")[0]);
        const seams = relative === "packages/battle-runtime/src/battle-runtime-transaction.ts"
          ? [
              ["input.transaction.ordinaryExecution.answer(fills)", "(globalThis.__continuationRetryRoute?.push(\"stored-answer\"), input.transaction.ordinaryExecution.answer(fills))"],
              ["  return resolveBattleRuntimeSubjectForReplay({", "  globalThis.__continuationRetryRoute?.push(\"ordinary-replay\");\n  return resolveBattleRuntimeSubjectForReplay({"],
            ]
          : relative === "packages/battle-runtime/src/ordinary-attack-core.ts"
            ? [["    returnFromInterrupt: (returned) => {", "    returnFromInterrupt: (returned) => {\n      globalThis.__continuationRetryRoute?.push(\"retained-return\");"]]
            : [];
        if (seams.length === 0) return;
        let instrumented = source;
        for (const [before, after] of seams) {
          if (instrumented.split(before).length !== 2) throw new Error(`Route seam changed: ${relative}:${before}`);
          instrumented = instrumented.replace(before, after);
        }
        fs.writeFileSync(path.join(directory, relative.endsWith("ordinary-attack-core.ts") ? "route-core.json" : "route-transaction.json"), JSON.stringify({ revision, relative, originalSha256: hash(source), instrumentedSha256: hash(instrumented), seams }, null, 2) + "\n");
        return instrumented;
      },
      load(id) {
        const file = id.split("?")[0];
        if (
          !file.startsWith(`${root}/`) &&
          file.includes("/packages/") &&
          !file.includes("/node_modules/")
        )
          throw new Error(`Foreign workspace input: ${file}`);
        if (
          !file.startsWith(`${root}/`) ||
          file.includes("/node_modules/") ||
          file.startsWith(`${root}/formal/`)
        )
          return;
        if (!/\.(ts|json)$/.test(file))
          throw new Error(`Unpinned production extension: ${file}`);
        const relative = path.relative(root, file);
        const blob = tree.get(relative);
        if (!blob)
          throw new Error(`Missing pinned input: ${revision}:${relative}`);
        const expected = execFileSync(
          "git",
          ["show", `${revision}:${relative}`],
          {
            maxBuffer: 20 * 1024 * 1024,
          },
        );
        const bytes = fs.readFileSync(file);
        if (!bytes.equals(expected))
          throw new Error(`Changed production input: ${relative}`);
        closure[relative] = {
          sha256: hash(bytes),
          blob,
        };
        fs.writeFileSync(
          path.join(directory, "closure.json"),
          JSON.stringify({ revision, files: closure }, null, 2) + "\n",
        );
      },
    },
  ],
  test: {
    include: ["formal/lean-battle-core/oracle/continuation-retry.probe.ts"],
    maxWorkers: 1,
    pool: "forks",
    isolate: true,
  },
});
