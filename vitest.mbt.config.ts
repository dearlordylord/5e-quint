import { defineConfig } from "vitest/config";

// The whole model-based suite in one pool, for `pnpm mbt`. The packages'
// `test:mbt:*` scripts run single files with the packages' own configs.
//
// The files of a worker share one module cache. Most files import the
// battle-runtime driver kit, and importing it costs more than replaying a file.
// Test files must therefore leave no state behind in the modules they share.
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.mbt.test.ts"],
    isolate: false,
    maxConcurrency: 1,
    maxWorkers: process.env["MBT_WORKERS"] || 2,
    pool: "forks",
    // On GitHub, Vitest would add a reporter that marks each known red test as an error.
    reporters: ["default"],
  },
});
