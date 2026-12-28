import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { ColdConsumerMode } from "./cold-ray-recovery.test-support.ts";

const WORKER = fileURLToPath(
  new URL("./cold-ray-recovery.worker.ts", import.meta.url),
);
const WORKSPACE = fileURLToPath(new URL("../../../../", import.meta.url));
const CHILD_TIMEOUT_MS = 120_000;

function runWorker(mode: "produce" | ColdConsumerMode, snapshotFile: string) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", WORKER, mode, snapshotFile],
    {
      cwd: WORKSPACE,
      encoding: "utf8",
      timeout: CHILD_TIMEOUT_MS,
    },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stderr).toBe(0);
  expect(result.signal).toBeNull();
  const evidence: unknown = JSON.parse(result.stdout);
  const digest = createHash("sha256")
    .update(readFileSync(snapshotFile))
    .digest("hex");
  expect(evidence).toEqual({ pid: result.pid, mode, digest });
  return { pid: result.pid, digest };
}

let directory: string;
let snapshotFile: string;
let producer: ReturnType<typeof runWorker>;

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "cold-ray-retry-"));
  snapshotFile = join(directory, "retry.v8");
  producer = runWorker("produce", snapshotFile);
}, CHILD_TIMEOUT_MS);

afterAll(() => {
  if (directory !== undefined)
    rmSync(directory, { recursive: true, force: true });
});

test.each(["held", "failed", "missing", "poison"] as const)(
  "recovers the returned Ray retry after producer exit (%s)",
  (mode) => {
    const consumer = runWorker(mode, snapshotFile);
    expect(consumer.pid).not.toBe(producer.pid);
    expect(consumer.digest).toBe(producer.digest);
    console.info(
      `Cold Ray ${mode}: exited producer PID ${producer.pid}, consumer PID ${consumer.pid}, digest ${consumer.digest}`,
    );
  },
  CHILD_TIMEOUT_MS,
);
