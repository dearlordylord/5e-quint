import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Schema } from "effect";
import { expect, test } from "vitest";
import {
  RAY,
  TARGET,
  TOUCH,
  deployedResolver,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { createRow, scene } from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const WORKER = fileURLToPath(
  new URL("./selected-ray-cold-crash.test-worker.ts", import.meta.url),
);
const PACKAGE_DIRECTORY = fileURLToPath(new URL("../", import.meta.url));
const reportSchema = Schema.Record(Schema.String, Schema.Unknown);
type Report = typeof reportSchema.Type;

function runWorker(
  args: readonly string[],
  onFirstReport?: (report: Report) => void,
) {
  const child = spawn(process.execPath, ["--import", "tsx", WORKER, ...args], {
    cwd: PACKAGE_DIRECTORY,
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 90_000,
  });
  return new Promise<{
    pid: number | undefined;
    signal: NodeJS.Signals | null;
    code: number | null;
    reports: readonly Report[];
    stderr: string;
  }>((resolve, reject) => {
    const reports: Report[] = [];
    let stderr = "";
    let failed = false;
    let failure: unknown;
    const lines = createInterface({ input: child.stdout });
    lines.on("line", (line) => {
      try {
        const report = Schema.decodeUnknownSync(reportSchema)(JSON.parse(line));
        reports.push(report);
        if (reports.length === 1 && onFirstReport) {
          onFirstReport(report);
          child.stdin.end("continue\n");
        }
      } catch (error) {
        failed = true;
        failure = error;
        child.kill("SIGKILL");
      }
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (failed) reject(failure);
      else resolve({ pid: child.pid, signal, code, reports, stderr });
    });
  });
}

const CRASH_CASES = [
  ["regular", "failed"],
  ["regular", "held"],
  ["chatgpt", "failed"],
  ["chatgpt", "held"],
] as const;

test.each(CRASH_CASES)(
  "%s reopens the same Touch after SIGKILL before delivery (save %s)",
  async (surface, outcome) => {
    const directory = await mkdtemp(join(tmpdir(), "selected-ray-cold-crash-"));
    try {
      const path = join(directory, "sessions.sqlite");
      const fixture = scene();
      const repository = value(
        openSqlitePlaySessionRepository(
          path,
          deployedResolver(() => false),
        ),
        "seed the returned Ray retry",
      );
      try {
        createRow(repository, fixture.record);
      } finally {
        repository.close();
      }
      const args = [path, fixture.record.playSessionId, surface] as const;
      const producer = await runWorker(["producer", ...args, outcome]);
      expect(producer.code, producer.stderr).toBeNull();
      expect(producer.signal, producer.stderr).toBe("SIGKILL");
      expect(producer.reports).toHaveLength(1);
      const [committed] = producer.reports;
      expect(committed).toMatchObject({
        pid: producer.pid,
        selected: true,
        requestId: expect.any(Number),
        digest: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      if (!committed || typeof committed.beforeRevision !== "number")
        throw Error("Producer did not report the predecessor revision.");
      expect(committed.committedRevision).toBe(committed.beforeRevision + 1);

      const consumer = await runWorker(["consumer", ...args], (opened) => {
        expect(opened.pid).not.toBe(producer.pid);
        expect(opened.subject).toEqual(fixture.touch);
        expect(opened).toMatchObject({
          openedRevision: committed.committedRevision,
          digest: committed.digest,
          frontier: "holes",
          actor: TOUCH,
          wizardHp: fixture.touchHp - 4,
          targetHp: fixture.targetHp,
          damageLabel: "Spell damage (3d6-necrotic)",
        });
      });
      expect(consumer.signal, consumer.stderr).toBeNull();
      expect(consumer.code, consumer.stderr).toBe(0);
      expect(consumer.reports).toHaveLength(2);
      expect(consumer.reports[0]?.pid).toBe(consumer.pid);
      expect(consumer.reports[1]).toMatchObject({
        pid: consumer.pid,
        wizardHp: fixture.touchHp - 4 + 3,
        targetHp: fixture.targetHp - 6,
        concentration: outcome === "held",
        spentSlots: 1,
        actionSpent: true,
        rayReactionAvailable: false,
        rayReady: false,
        speedChanges: [{ kind: "delta", deltaFeet: -10 }],
        actors: [TARGET, RAY, TOUCH],
        repeat: outcome === "held",
      });
      console.info({
        producerPid: producer.pid,
        producerSignal: producer.signal,
        consumerPid: consumer.pid,
        revision: committed.committedRevision,
        digest: committed.digest,
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
  200_000,
);
