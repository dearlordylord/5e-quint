import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  watch,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { inspect } from "node:util";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { SRD_SURFACE_PUBLICATION_FILE_NAMES as FILES } from "../packages/surface/src/surface/publication-members.ts";

const slotA = ".surface-publication-a";
const slotB = ".surface-publication-b";
const staging = ".surface-publication-next";

const readPair = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ aggregate: Schema.String, schema: Schema.String }),
  ),
);

function launch(
  executable: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
) {
  const child = spawn(executable, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 100_000,
  });
  const stdout: string[] = [];
  const stderr: string[] = [];
  child.stdout
    .setEncoding("utf8")
    .on("data", (chunk: string) => stdout.push(chunk));
  child.stderr
    .setEncoding("utf8")
    .on("data", (chunk: string) => stderr.push(chunk));
  type Outcome = {
    readonly code: number | null;
    readonly signal: NodeJS.Signals | null;
    readonly stdout: string;
    readonly stderr: string;
  };
  const result = new Promise<Outcome>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) =>
      resolve({
        code,
        signal,
        stdout: stdout.join(""),
        stderr: stderr.join(""),
      }),
    );
  });
  return { pid: child.pid, result, interrupt: () => child.kill("SIGTERM") };
}

function cli(operation: string, parent: string, env = process.env) {
  return launch(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/surface-publication-cli.ts",
      operation,
      "--store-parent",
      parent,
    ],
    env,
  );
}

async function run(operation: string, parent: string) {
  const result = await cli(operation, parent).result;
  expect(result.code, result.stderr).toBe(0);
  expect(result.signal, result.stderr).toBeNull();
  expect(result.stderr).toBe("");
  return result.stdout;
}

function tree(path: string): unknown {
  const entry = lstatSync(path);
  if (entry.isSymbolicLink()) return { link: readlinkSync(path) };
  if (entry.isFile()) return { file: readFileSync(path).toString("base64") };
  return readdirSync(path)
    .sort()
    .map((name) => [name, tree(join(path, name))]);
}

async function expectCheckFailure(parent: string, diagnostic: object) {
  const before = tree(parent);
  const result = await cli("check", parent).result;
  expect(result.code, result.stderr).toBe(1);
  expect(result.stdout).toBe("");
  expect(JSON.parse(result.stderr)).toMatchObject(diagnostic);
  expect(tree(parent)).toEqual(before);
}

function watchArrivals(path: string, count: number) {
  const controller = new AbortController();
  const arrived = new Promise<void>((resolve, reject) => {
    const watcher = watch(path, { signal: controller.signal }, () => {
      if (readFileSync(path, "utf8").split("\n").length > count) {
        resolve();
      }
    });
    watcher.once("error", reject);
    controller.signal.addEventListener("abort", () => resolve(), {
      once: true,
    });
  });
  return { arrived, close: () => controller.abort() };
}

it.skipIf(process.platform !== "linux")(
  "publishes and observes one complete pair through concurrent external CLIs and recovers an interrupted write",
  async () => {
    const temporary = mkdtempSync(join(tmpdir(), "surface-publication-cli-"));
    const parent = join(temporary, "store");
    const alias = join(temporary, "alias");
    mkdirSync(parent);
    symlinkSync(parent, alias);
    try {
      await expectCheckFailure(parent, { kind: "missingPublication" });

      const generated = await launch(
        "pnpm",
        [
          "--silent",
          "surface:publication",
          "generate",
          "--store-parent",
          parent,
        ],
        process.env,
      ).result;
      expect(generated.code, generated.stderr).toBe(0);
      expect(generated.signal, generated.stderr).toBeNull();
      const tracked = join(process.cwd(), "packages", "surface", "publication");
      const expected = {
        aggregate: readFileSync(join(tracked, FILES.aggregate)).toString(
          "base64",
        ),
        schema: readFileSync(join(tracked, FILES.schema)).toString("base64"),
      };

      // Seed a distinguishable prior pair before starting external readers/writers.
      const oldAggregate = Buffer.from('{"fixture":"previous aggregate"}\n');
      const oldSchema = Buffer.from('{"fixture":"previous schema"}\n');
      const old = {
        aggregate: oldAggregate.toString("base64"),
        schema: oldSchema.toString("base64"),
      };
      const active = join(parent, "publication");
      writeFileSync(join(active, FILES.aggregate), oldAggregate);
      writeFileSync(join(active, FILES.schema), oldSchema);
      await expectCheckFailure(parent, {
        kind: "stalePublication",
        members: ["aggregate", "schema"],
      });
      expect(readPair(await run("read", alias))).toEqual(old);

      const flock = execFileSync("which", ["flock"], {
        encoding: "utf8",
      }).trim();
      const bin = join(temporary, "bin");
      mkdirSync(bin);
      const arrivals = join(temporary, "arrivals");
      writeFileSync(arrivals, "");
      writeFileSync(
        join(bin, "flock"),
        '#!/bin/sh\nprintf "%s %s\\n" "$PPID" "$$" >> "$PUBLICATION_TEST_ARRIVALS"\nexec "$PUBLICATION_TEST_FLOCK" "$@"\n',
        { mode: 0o755 },
      );
      const env = {
        ...process.env,
        PATH: `${bin}${delimiter}${process.env.PATH ?? ""}`,
        PUBLICATION_TEST_FLOCK: flock,
        PUBLICATION_TEST_ARRIVALS: arrivals,
      };

      // Hold the real inode lease until the child processes reach their flock
      // calls. This overlap also checks that the alias uses the same lease.
      const holder = spawn(
        flock,
        ["--exclusive", parent, "sh", "-c", "printf ready; read -r release"],
        { stdio: ["pipe", "pipe", "inherit"] },
      );
      const holderExited = once(holder, "close");
      try {
        await Promise.race([
          once(holder.stdout, "data", { signal: AbortSignal.timeout(10_000) }),
          holderExited.then((exit) => Promise.reject(new Error(inspect(exit)))),
        ]);
        const allQueued = watchArrivals(arrivals, 3);
        const writer = cli("write", parent, env);
        const interrupted = cli("write", alias, env);
        const reader = cli("read", alias, env);
        try {
          await Promise.race([
            allQueued.arrived,
            ...[writer, interrupted, reader].map(({ result }) =>
              result.then((outcome) =>
                Promise.reject(
                  new Error(`CLI left the lease queue: ${outcome.stderr}`),
                ),
              ),
            ),
          ]);
          const waiter = Number(
            readFileSync(arrivals, "utf8")
              .trim()
              .split("\n")
              .map((line) => line.split(" "))
              .find(([owner]) => owner === String(interrupted.pid))?.[1],
          );
          expect(Number.isSafeInteger(waiter) && waiter > 0).toBe(true);
          expect(interrupted.interrupt()).toBe(true);
          expect((await interrupted.result).code).toBe(130);
          expect(() => process.kill(waiter, 0)).toThrow(/ESRCH/);
        } finally {
          allQueued.close();
          holder.stdin.end("release\n");
          await Promise.all([writer.result, interrupted.result, reader.result]);
        }

        const writerResult = await writer.result;
        expect(writerResult.code, writerResult.stderr).toBe(0);
        const readResult = await reader.result;
        if (readResult.code === 0) {
          expect([old, expected]).toContainEqual(readPair(readResult.stdout));
        } else {
          expect(readResult.code, readResult.stderr).toBe(1);
          expect(readResult.stdout).toBe("");
          expect(JSON.parse(readResult.stderr)).toMatchObject({
            kind: "lease",
            phase: "acquire",
            cause: { kind: "contended" },
          });
        }
      } finally {
        if (!holder.stdin.writableEnded) holder.stdin.end();
        await holderExited;
      }
      const inactive = readlinkSync(active) === slotA ? slotB : slotA;
      symlinkSync(inactive, join(parent, staging));
      const beforeInspection = tree(parent);
      await run("check", alias);
      expect(tree(parent)).toEqual(beforeInspection);
      await run("recover", alias);
      expect(readdirSync(join(parent, inactive)).sort()).toEqual(
        [FILES.aggregate, FILES.schema].sort(),
      );
      rmSync(join(parent, inactive, FILES.schema));
      await run("recover", alias);
      expect(readdirSync(join(parent, inactive))).toEqual([]);
      expect(readdirSync(parent).sort()).toEqual(
        [
          slotA,
          `${slotA}.owner`,
          slotB,
          `${slotB}.owner`,
          "publication",
        ].sort(),
      );
      expect(readPair(await run("read", alias))).toEqual(expected);

      symlinkSync("foreign", join(parent, staging));
      await expectCheckFailure(parent, {
        kind: "invalidEntry",
        path: join(parent, staging),
      });
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  },
  300_000,
);

it.skipIf(process.platform !== "linux")(
  "rejects a foreign standby entry before initial publication",
  async () => {
    const path = mkdtempSync(join(tmpdir(), "surface-publication-foreign-"));
    try {
      mkdirSync(join(path, slotB));
      await expectCheckFailure(path, {
        kind: "invalidEntry",
        path: join(path, slotB),
      });
      const before = tree(path);
      const write = await cli("generate", path).result;
      expect(write.code, write.stderr).toBe(1);
      expect(JSON.parse(write.stderr)).toMatchObject({ kind: "invalidEntry" });
      expect(tree(path)).toEqual(before);
    } finally {
      rmSync(path, { recursive: true, force: true });
    }
  },
  120_000,
);
