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
import { Effect, Schema } from "effect";
import { expect, it } from "vitest";

import {
  SRD_SURFACE_PUBLICATION_FILE_NAMES as FILES,
  type SurfacePublicationArtifacts,
} from "../packages/surface/src/surface/publication-members.ts";
import { makeSurfacePublicationStore } from "../packages/surface/src/surface/publication-store.ts";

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
  const wallOrigin = new Date().toISOString();
  const origin = performance.now();
  const elapsed = () => performance.now() - origin;
  const spawnCallAtMs = elapsed();
  const child = spawn(executable, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 100_000,
  });
  let spawnAtMs: number | null = null;
  let firstStderrAtMs: number | null = null;
  let lastStderrAtMs: number | null = null;
  let exit: {
    readonly atMs: number;
    readonly code: number | null;
    readonly signal: NodeJS.Signals | null;
  } | null = null;
  child.once("spawn", () => {
    spawnAtMs = elapsed();
  });
  child.once("exit", (code, signal) => {
    exit = { atMs: elapsed(), code, signal };
  });
  const observe = (closeAtMs: number) => ({
    wallOrigin,
    spawnCallAtMs,
    spawnAtMs,
    firstStderrAtMs,
    lastStderrAtMs,
    exit,
    closeAtMs,
    killed: child.killed,
    pid: child.pid,
    executable,
    argv: [...args],
    parentNode: process.version,
    parentExecutable: process.execPath,
  });
  const stdout: string[] = [];
  const stderr: string[] = [];
  child.stdout
    .setEncoding("utf8")
    .on("data", (chunk: string) => stdout.push(chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    const atMs = elapsed();
    firstStderrAtMs ??= atMs;
    lastStderrAtMs = atMs;
    stderr.push(chunk);
  });
  type Outcome = {
    readonly code: number | null;
    readonly signal: NodeJS.Signals | null;
    readonly stdout: string;
    readonly stderr: string;
    readonly observation: ReturnType<typeof observe>;
  };
  const result = new Promise<Outcome>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) =>
      resolve({
        code,
        signal,
        stdout: stdout.join(""),
        stderr: stderr.join(""),
        observation: observe(elapsed()),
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
  console.error(
    "[surface-publication-cli-observation]",
    JSON.stringify(result),
  );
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

const previousPair = {
  aggregate: Buffer.from('{"fixture":"previous aggregate"}\n'),
  schema: Buffer.from('{"fixture":"previous schema"}\n'),
};

function checkedInPair(): SurfacePublicationArtifacts {
  const tracked = join(process.cwd(), "packages", "surface", "publication");
  return {
    aggregate: readFileSync(join(tracked, FILES.aggregate)),
    schema: readFileSync(join(tracked, FILES.schema)),
  };
}

function encodedPair(pair: SurfacePublicationArtifacts) {
  return {
    aggregate: Buffer.from(pair.aggregate).toString("base64"),
    schema: Buffer.from(pair.schema).toString("base64"),
  };
}

function expectPair(
  actual: ReturnType<typeof readPair>,
  expected: ReturnType<typeof readPair>,
) {
  for (const member of ["aggregate", "schema"] as const) {
    expect(
      actual[member] === expected[member],
      `${member} differs (base64 lengths: actual ${actual[member].length}, expected ${expected[member].length})`,
    ).toBe(true);
  }
}

function seedPair(parent: string, pair: SurfacePublicationArtifacts) {
  const store = makeSurfacePublicationStore({
    parent,
    acquireArtifacts: Effect.succeed(pair),
  });
  return Effect.runPromise(store("publish"));
}

it.skipIf(process.platform !== "linux")(
  "publishes the checked-in pair through the pnpm live CLI",
  async () => {
    const parent = mkdtempSync(join(tmpdir(), "surface-publication-generate-"));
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
      expectPair(
        readPair(await run("read", parent)),
        encodedPair(checkedInPair()),
      );
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  },
  300_000,
);

it.skipIf(process.platform !== "linux")(
  "shares the lease across concurrent readers, writers and directory aliases",
  async () => {
    const temporary = mkdtempSync(join(tmpdir(), "surface-publication-cli-"));
    const parent = join(temporary, "store");
    const alias = join(temporary, "alias");
    mkdirSync(parent);
    symlinkSync(parent, alias);
    try {
      await seedPair(parent, previousPair);
      const old = encodedPair(previousPair);
      const expected = encodedPair(checkedInPair());
      await expectCheckFailure(parent, {
        kind: "stalePublication",
        members: ["aggregate", "schema"],
      });
      expectPair(readPair(await run("read", alias)), old);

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
          const observed = readPair(readResult.stdout);
          expect(
            [old, expected].some(
              (pair) =>
                pair.aggregate === observed.aggregate &&
                pair.schema === observed.schema,
            ),
            "Reader must return exactly the old or new publication pair",
          ).toBe(true);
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
      expectPair(readPair(await run("read", alias)), expected);
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  },
  300_000,
);

it.skipIf(process.platform !== "linux")(
  "checks and recovers the inactive slot without changing the active pair",
  async () => {
    const temporary = mkdtempSync(
      join(tmpdir(), "surface-publication-recover-"),
    );
    const parent = join(temporary, "store");
    const alias = join(temporary, "alias");
    mkdirSync(parent);
    symlinkSync(parent, alias);
    try {
      const pair = checkedInPair();
      await seedPair(parent, previousPair);
      await seedPair(parent, pair);
      const expected = encodedPair(pair);
      const active = join(parent, "publication");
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
      expectPair(readPair(await run("read", alias)), expected);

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
