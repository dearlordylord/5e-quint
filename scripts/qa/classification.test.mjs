import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("QA output boundary rejects malformed classifications before caching", () => {
  execFileSync("python3", ["scripts/qa/classification_test.py"], {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    timeout: 300_000,
    stdio: "pipe",
  });
});
