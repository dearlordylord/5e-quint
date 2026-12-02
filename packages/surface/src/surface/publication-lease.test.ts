import { Effect, Fiber, Option, Result } from "effect";
import { once } from "node:events";
import { spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  watch,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  PUBLICATION_LEAF,
  makeLinuxPublicationLease,
} from "./publication-lease.ts";
import { makeSurfacePublicationStore } from "./publication-store.ts";

const INITIAL = {
  aggregate: Buffer.from("initial aggregate"),
  schema: Buffer.from("initial schema"),
};

function startPublisher(path: string) {
  const child = spawn(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "--eval",
      `
        import { Effect } from "effect";
        import { makeSurfacePublicationStore } from "./src/surface/publication-store.ts";
        const store = makeSurfacePublicationStore({
          parent: process.argv[1],
          acquireArtifacts: Effect.promise(() => new Promise((resolve) => {
            process.once("message", () => resolve({
              aggregate: Buffer.from("replacement aggregate"),
              schema: Buffer.from("replacement schema"),
            }));
            process.send("lease acquired");
          })),
        });
        await Effect.runPromise(store("publish"));
        process.disconnect();
      `,
      path,
    ],
    { stdio: ["ignore", "ignore", "inherit", "ipc"] },
  );
  const closed = once(child, "close");
  return {
    child,
    closed,
    entered: Promise.race([
      once(child, "message").then(([message]): unknown => message),
      closed.then(([code, signal]) => {
        throw new Error(
          `Publisher stopped before acquiring its lease: ${code} ${signal}`,
        );
      }),
    ]),
  };
}

async function stopPublisher(process: ReturnType<typeof startPublisher>) {
  process.child.kill("SIGKILL");
  await process.closed;
}

function waitForFile(directory: string, name: string) {
  return new Promise<void>((resolve, reject) => {
    const watcher = watch(directory, (_event, file) => {
      if (file !== name || !readdirSync(directory).includes(name)) return;
      clearTimeout(timer);
      watcher.close();
      resolve();
    });
    const timer = setTimeout(() => {
      watcher.close();
      reject(new Error(`Missing child readiness file ${name}`));
    }, 5_000);
  });
}

describe.skipIf(process.platform !== "linux")(
  "Linux Surface publication lease",
  () => {
    it("serializes readers across parent aliases and commits the complete replacement pair", async () => {
      const scratch = mkdtempSync(join(tmpdir(), "surface-lease-"));
      const parent = join(scratch, "store");
      const alias = join(scratch, "alias");
      mkdirSync(parent);
      symlinkSync(parent, alias, "dir");
      const store = makeSurfacePublicationStore({
        parent,
        acquireArtifacts: Effect.succeed(INITIAL),
        lease: makeLinuxPublicationLease({ acquisitionMilliseconds: 80 }),
      });
      const owner = startPublisher(alias);

      try {
        await expect(owner.entered).resolves.toBe("lease acquired");
        const blocked = await Effect.runPromise(Effect.result(store("read")));
        expect(Result.isFailure(blocked) && blocked.failure).toMatchObject({
          kind: "lease",
          phase: "acquire",
          cause: { kind: "contended", milliseconds: 80 },
        });
        owner.child.send("continue");
        await expect(owner.closed).resolves.toEqual([0, null]);

        await expect(Effect.runPromise(store("read"))).resolves.toEqual({
          kind: "read",
          artifacts: Option.some({
            aggregate: Buffer.from("replacement aggregate"),
            schema: Buffer.from("replacement schema"),
          }),
        });
        expect(readdirSync(parent).sort()).toEqual([
          ".surface-publication-a",
          ".surface-publication-a.owner",
          "publication",
        ]);
      } finally {
        await stopPublisher(owner);
        rmSync(scratch, { recursive: true, force: true });
      }
    }, 15_000);

    it("releases the kernel lease when the publication owner dies", async () => {
      const parent = mkdtempSync(join(tmpdir(), "surface-lease-death-"));
      const store = makeSurfacePublicationStore({
        parent,
        acquireArtifacts: Effect.succeed(INITIAL),
      });
      await Effect.runPromise(store("publish"));
      const owner = startPublisher(parent);

      try {
        await expect(owner.entered).resolves.toBe("lease acquired");
        await stopPublisher(owner);
        await expect(owner.closed).resolves.toEqual([null, "SIGKILL"]);
        await expect(Effect.runPromise(store("read"))).resolves.toEqual({
          kind: "read",
          artifacts: Option.some(INITIAL),
        });
        await expect(Effect.runPromise(store("publish"))).resolves.toEqual({
          kind: "published",
        });
      } finally {
        await stopPublisher(owner);
        rmSync(parent, { recursive: true, force: true });
      }
    }, 15_000);

    it("terminates and reaps an interrupted acquisition child that ignores TERM", async () => {
      const parent = mkdtempSync(join(tmpdir(), "surface-lease-interrupt-"));
      const executable = join(parent, "acquisition-helper");
      const pidFile = join(parent, "pid");
      writeFileSync(
        executable,
        `#!/usr/bin/env node
require("node:process").on("SIGTERM", () => {});
const fs = require("node:fs");
const path = ${JSON.stringify(pidFile)};
fs.writeFileSync(path + ".writing", String(process.pid));
fs.renameSync(path + ".writing", path);
setInterval(() => {}, 50);
`,
        { mode: 0o700 },
      );
      const ready = waitForFile(parent, "pid");
      const lease = makeLinuxPublicationLease({ executable });
      const fiber = Effect.runFork(
        lease.hold(
          { canonicalParent: parent, logicalLeaf: PUBLICATION_LEAF },
          Effect.die("interrupted acquisition entered publication scope"),
        ),
      );

      try {
        await ready;
        const pid = Number(readFileSync(pidFile, "utf8"));
        expect(pid).toBeGreaterThan(0);
        await Effect.runPromise(Fiber.interrupt(fiber));
        expect(() => process.kill(pid, 0)).toThrow(/ESRCH/);
      } finally {
        await Effect.runPromise(Fiber.interrupt(fiber));
        rmSync(parent, { recursive: true, force: true });
      }
    }, 15_000);

    it.each([
      [
        "reports a helper exit",
        "exit 23",
        { kind: "processExit", code: 23, signal: null },
      ],
      [
        "terminates a helper past the acquisition deadline",
        "exec sleep 60",
        { kind: "acquisitionDeadline" },
      ],
    ] as const)("%s", async (_label, command, cause) => {
      const parent = mkdtempSync(
        join(tmpdir(), "surface-acquisition-failure-"),
      );
      try {
        const executable = join(parent, "acquisition-helper");
        writeFileSync(executable, `#!/bin/sh\n${command}\n`, { mode: 0o700 });
        const lease = makeLinuxPublicationLease({
          executable,
          acquisitionMilliseconds: 100,
        });
        const result = await Effect.runPromise(
          Effect.result(
            lease.hold(
              { canonicalParent: parent, logicalLeaf: PUBLICATION_LEAF },
              Effect.die("failed acquisition entered publication scope"),
            ),
          ),
        );
        expect(Result.isFailure(result) && result.failure).toMatchObject({
          kind: "lease",
          phase: "acquire",
          cause,
        });
      } finally {
        rmSync(parent, { recursive: true, force: true });
      }
    });

    it("returns a typed process acquisition failure when flock cannot start", async () => {
      const parent = mkdtempSync(join(tmpdir(), "surface-missing-flock-"));
      try {
        const lease = makeLinuxPublicationLease({
          executable: join(parent, "missing"),
        });
        const result = await Effect.runPromise(
          Effect.result(
            lease.hold(
              { canonicalParent: parent, logicalLeaf: PUBLICATION_LEAF },
              Effect.die("failed acquisition entered publication scope"),
            ),
          ),
        );
        expect(Result.isFailure(result) && result.failure).toMatchObject({
          kind: "lease",
          phase: "acquire",
          cause: { kind: "system", operation: "spawn" },
        });
      } finally {
        rmSync(parent, { recursive: true, force: true });
      }
    });
  },
);
