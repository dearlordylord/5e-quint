import { execFileSync } from "node:child_process";
const revision =
  process.env.END_TURN_BASELINE_REVISION ??
  "6030021430a56ea5de43bba74b1ba5aacb97d5e9";
const baseline = execFileSync(
  "git",
  [
    "show",
    `${revision}:packages/battle-runtime/src/battle-session-execution.ts`,
  ],
  { cwd: process.cwd(), encoding: "utf8" },
);
export default {
  plugins: [
    {
      name: "baseline-production",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/battle-session-execution.ts")) return baseline;
      },
    },
  ],
  test: {
    maxWorkers: 1,
    include: [
      "packages/battle-runtime/src/battle-session-execution-replay.test.ts",
      "packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts",
      "packages/battle-runtime/src/death-saving-throw.mbt.test.ts",
    ],
  },
};
