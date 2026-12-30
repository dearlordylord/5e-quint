import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, test } from "vitest";

const WORKER = fileURLToPath(
  new URL("./cold-weapon-recovery.worker.ts", import.meta.url),
);
const WORKSPACE = fileURLToPath(new URL("../../../../", import.meta.url));
const CHILD_TIMEOUT_MS = 120_000;

const executeWorker = promisify(execFile);

async function runWorker(
  mode:
    | "produce"
    | "shield"
    | "decline"
    | "produceSlow"
    | "slowUse"
    | "slowDecline",
  snapshotFile: string,
) {
  const running = executeWorker(
    process.execPath,
    ["--import", "tsx", WORKER, mode, snapshotFile],
    { cwd: WORKSPACE, encoding: "utf8", timeout: CHILD_TIMEOUT_MS },
  );
  const pid = running.child.pid;
  const { stdout } = await running;
  expect(pid).toEqual(expect.any(Number));
  const evidence: unknown = JSON.parse(stdout);
  const digest = createHash("sha256")
    .update(await readFile(snapshotFile))
    .digest("hex");
  expect(evidence).toEqual({ pid, mode, digest });
  return { pid, digest };
}

let directory: string;
let snapshotFile: string;
let producer: Awaited<ReturnType<typeof runWorker>>;
let slowSnapshot: string;
let slowProducer: Awaited<ReturnType<typeof runWorker>>;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "cold-weapon-"));
  snapshotFile = join(directory, "retry.v8");
  producer = await runWorker("produce", snapshotFile);
  slowSnapshot = join(directory, "slow.v8");
  slowProducer = await runWorker("produceSlow", slowSnapshot);
}, CHILD_TIMEOUT_MS);

afterAll(async () => {
  if (directory !== undefined)
    await rm(directory, { recursive: true, force: true });
}, CHILD_TIMEOUT_MS);

test.each(["shield", "decline"] as const)(
  "recovers the selected weapon after producer exit (%s)",
  async (mode) => {
    const consumer = await runWorker(mode, snapshotFile);
    expect(consumer.pid).not.toBe(producer.pid);
    expect(consumer.digest).toBe(producer.digest);
    console.info(
      `Cold weapon ${mode}: exited producer PID ${producer.pid}, consumer PID ${consumer.pid}, digest ${consumer.digest}`,
    );
  },
  CHILD_TIMEOUT_MS,
);

test.each(["slowUse", "slowDecline"] as const)(
  "returns from retained native work after producer exit (%s)",
  async (mode) => {
    const consumer = await runWorker(mode, slowSnapshot);
    expect(consumer.pid).not.toBe(slowProducer.pid);
    expect(consumer.digest).toBe(slowProducer.digest);
    console.info(
      `Cold retained work ${mode}: exited producer PID ${slowProducer.pid}, consumer PID ${consumer.pid}, digest ${consumer.digest}`,
    );
  },
  CHILD_TIMEOUT_MS,
);
