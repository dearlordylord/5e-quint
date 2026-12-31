// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
import { execFile, execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Match } from "effect";
import { afterAll, describe, expect, test } from "vitest";
import { buildSync } from "esbuild";

import {
  CAPABILITY_PROJECTION_SCHEMA_VERSION,
  capabilityContextForRole,
} from "../capability-projection.ts";
import { benchmarkContextForRole } from "../benchmark-context.ts";
import { isJsonRecord, repoRoot } from "../transcript.ts";
import { attemptSource } from "./attempt-source.ts";
import {
  assertPublicDeclarationBundle,
  assertEffectDeclarationCompilerSupport,
  buildConsumerDistribution,
  EFFECT_DECLARATION_COMPILER_SUPPORT_MANIFEST,
  PUBLIC_DECLARATION_BUNDLE_FORBIDDEN_PATHS,
  PUBLIC_DECLARATION_BUNDLE_MAX_BYTES,
  PUBLIC_DECLARATION_BUNDLE_MAX_FILES,
  PUBLIC_DECLARATION_BUNDLE_REVIEWED_BYTE_MARGIN,
  PUBLIC_DECLARATION_BUNDLE_REVIEWED_MEASURE,
  retainReachableDeclarations,
  publicDeclarationBundleManifest,
} from "./consumer-distribution.ts";
import { evaluateScenarioCharacters } from "./scenario-character-runtime.ts";
import { evaluateScenarioSetup } from "./scenario-setup-runtime.ts";
import { parseSdkTranscript } from "./sdk-transcript.ts";
import {
  CONSUMER_DISTRIBUTION_BUILD_ENTRYPOINTS,
  CONSUMER_DISTRIBUTION_RUNTIME_ENTRYPOINTS,
} from "../lane-classification.cjs";

const CONSUMER_SCENARIO_ID = "ready-mixed-consumer";
const SUPERVISOR_HANDOFF_STARTED_AT = "2026-08-21T08:00:00.000Z";
const CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS = 10 * 60 * 1_000;
const CANONICAL_PLAYER_SCENARIO_PATH = resolve(
  repoRoot,
  "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.md",
);
const execFileAsync = promisify(execFile);

async function waitForPath(path: string): Promise<void> {
  const deadline = Date.now() + CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS;
  while (!existsSync(path)) {
    if (Date.now() >= deadline)
      throw new Error(`Timed out waiting for ${path}.`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));
  }
}

function filesBelow(directory: string): readonly string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesBelow(path) : [path];
  });
}

function copyDistribution(source: string, destination: string): void {
  cpSync(source, destination, { recursive: true });
}

type PristineCanonicalPlayerDistribution = {
  readonly publicDistribution: string;
  readonly trustedDistribution: string;
};

type PristineCanonicalPlayerDistributionState =
  | { readonly tag: "uninitialized" }
  | {
      readonly tag: "initialized";
      readonly temporaryRoot: string;
      readonly preparation: Promise<PristineCanonicalPlayerDistribution>;
    };

let pristineCanonicalPlayerDistributionState: PristineCanonicalPlayerDistributionState =
  { tag: "uninitialized" };

function pristineCanonicalPlayerDistribution(): Promise<PristineCanonicalPlayerDistribution> {
  return Match.value(pristineCanonicalPlayerDistributionState).pipe(
    Match.when({ tag: "initialized" }, ({ preparation }) => preparation),
    Match.when({ tag: "uninitialized" }, () => {
      const temporaryRoot = mkdtempSync(
        join(tmpdir(), "dnd-player-pristine-distribution-"),
      );
      const publicDistribution = join(temporaryRoot, "player");
      const trustedDistribution = join(temporaryRoot, "trusted");
      mkdirSync(publicDistribution);
      mkdirSync(trustedDistribution);
      const preparation = execFileAsync(
        "pnpm",
        [
          "exec",
          "tsx",
          CONSUMER_DISTRIBUTION_RUNTIME_ENTRYPOINTS.cli,
          publicDistribution,
          trustedDistribution,
          CANONICAL_PLAYER_SCENARIO_PATH,
        ],
        {
          cwd: repoRoot,
          timeout: CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
        },
      ).then(() => ({ publicDistribution, trustedDistribution }));
      pristineCanonicalPlayerDistributionState = {
        tag: "initialized",
        temporaryRoot,
        preparation,
      };
      return preparation;
    }),
    Match.exhaustive,
  );
}

async function copyPristineCanonicalPlayerDistribution(
  publicDistribution: string,
  trustedDistribution: string,
): Promise<void> {
  const pristine = await pristineCanonicalPlayerDistribution();
  copyDistribution(pristine.publicDistribution, publicDistribution);
  copyDistribution(pristine.trustedDistribution, trustedDistribution);
}

function writeDeclaration(
  directory: string,
  relativePath: string,
  source: string,
): void {
  const path = join(directory, relativePath);
  mkdirSync(resolve(path, ".."), { recursive: true });
  writeFileSync(path, source);
}

describe("SDK player consumer distribution", () => {
  afterAll(async () => {
    await Match.value(pristineCanonicalPlayerDistributionState).pipe(
      Match.when({ tag: "uninitialized" }, async () => undefined),
      Match.when(
        { tag: "initialized" },
        async ({ preparation, temporaryRoot }) => {
          await preparation.catch(() => undefined);
          rmSync(temporaryRoot, { recursive: true, force: true });
        },
      ),
      Match.exhaustive,
    );
  }, CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS + 10_000);

  test("bounds the declaration bundle to accessible declaration files", () => {
    expect(PUBLIC_DECLARATION_BUNDLE_MAX_FILES).toBe(1_000);
    expect(PUBLIC_DECLARATION_BUNDLE_MAX_BYTES).toBe(13 * 1024 * 1024);
    expect(PUBLIC_DECLARATION_BUNDLE_REVIEWED_BYTE_MARGIN).toBe(
      PUBLIC_DECLARATION_BUNDLE_MAX_BYTES -
        PUBLIC_DECLARATION_BUNDLE_REVIEWED_MEASURE.bytes,
    );
    const directory = mkdtempSync(join(tmpdir(), "dnd-declaration-gate-"));
    writeFileSync(
      join(directory, "allowed.d.ts"),
      "x".repeat(PUBLIC_DECLARATION_BUNDLE_MAX_BYTES),
    );
    expect(assertPublicDeclarationBundle(directory)).toEqual({
      files: 1,
      bytes: PUBLIC_DECLARATION_BUNDLE_MAX_BYTES,
    });
    appendFileSync(join(directory, "allowed.d.ts"), "x");
    expect(() => assertPublicDeclarationBundle(directory)).toThrow(
      new RegExp(
        `Public declaration bundle has ${String(PUBLIC_DECLARATION_BUNDLE_MAX_BYTES + 1)} bytes; maximum is ${String(PUBLIC_DECLARATION_BUNDLE_MAX_BYTES)}`,
      ),
    );
    writeFileSync(join(directory, "allowed.d.ts"), "export {};\n");
    writeFileSync(join(directory, "README.md"), "not a declaration\n");
    expect(() => assertPublicDeclarationBundle(directory)).toThrow(
      /non-declaration file/,
    );

    const fileCapDirectory = mkdtempSync(
      join(tmpdir(), "dnd-declaration-file-gate-"),
    );
    for (let index = 0; index < PUBLIC_DECLARATION_BUNDLE_MAX_FILES; index++) {
      writeFileSync(join(fileCapDirectory, `${String(index)}.d.ts`), "");
    }
    expect(assertPublicDeclarationBundle(fileCapDirectory)).toEqual({
      files: PUBLIC_DECLARATION_BUNDLE_MAX_FILES,
      bytes: 0,
    });
    writeFileSync(
      join(
        fileCapDirectory,
        `${String(PUBLIC_DECLARATION_BUNDLE_MAX_FILES)}.d.ts`,
      ),
      "",
    );
    expect(() => assertPublicDeclarationBundle(fileCapDirectory)).toThrow(
      new RegExp(
        `Public declaration bundle has ${String(PUBLIC_DECLARATION_BUNDLE_MAX_FILES + 1)} files; maximum is ${String(PUBLIC_DECLARATION_BUNDLE_MAX_FILES)}`,
      ),
    );
  });

  test("declaration ledgers are invariant under an aliased root and keep rejecting linked files", () => {
    const parent = mkdtempSync(join(tmpdir(), "declaration-ledger-alias-"));
    try {
      const physical = join(parent, "physical");
      const alias = join(parent, "alias");
      mkdirSync(physical);
      writeDeclaration(physical, "entry.d.ts", "export {};\n");
      symlinkSync(physical, alias, "dir");
      const expected = {
        measure: { files: 1, bytes: 11 },
        pathLedgerSha256: createHash("sha256")
          .update("entry.d.ts\n")
          .digest("hex"),
        contentLedgerSha256: createHash("sha256")
          .update(
            `entry.d.ts\t${createHash("sha256").update("export {};\n").digest("hex")}\n`,
          )
          .digest("hex"),
      };
      expect(publicDeclarationBundleManifest(physical)).toEqual(expected);
      expect(publicDeclarationBundleManifest(alias)).toEqual(expected);
      symlinkSync(join(physical, "entry.d.ts"), join(physical, "linked.d.ts"));
      expect(() => publicDeclarationBundleManifest(alias)).toThrow(
        /symbolic link/,
      );
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  test("compiler support aliases produce the same review diagnostics", () => {
    const parent = mkdtempSync(join(tmpdir(), "compiler-support-alias-"));
    try {
      const physical = join(parent, "physical");
      const alias = join(parent, "alias");
      mkdirSync(physical);
      for (const [name, version] of Object.entries(
        EFFECT_DECLARATION_COMPILER_SUPPORT_MANIFEST.versions,
      )) {
        mkdirSync(join(physical, name));
        writeFileSync(
          join(physical, name, "package.json"),
          JSON.stringify({ version }),
        );
        writeFileSync(
          join(physical, name, "LICENSE"),
          "synthetic fixture license\n",
        );
      }
      symlinkSync(physical, alias, "dir");
      const diagnostic = (directory: string): string => {
        try {
          assertEffectDeclarationCompilerSupport(directory);
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          expect(error.message).toContain(
            "Effect declaration compiler support differs",
          );
          return error.message;
        }
        throw new Error(
          "The fixture omits the reviewed declarations and must fail admission.",
        );
      };
      expect(diagnostic(alias)).toBe(diagnostic(physical));
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  test("declaration diagnostic inspects an aliased tree without running a compiler", () => {
    const parent = mkdtempSync(join(tmpdir(), "declaration-diagnostic-"));
    try {
      const physical = join(parent, "physical");
      const alias = join(parent, "alias");
      mkdirSync(physical);
      writeDeclaration(physical, "entry.d.ts", "export {};\n");
      symlinkSync(physical, alias, "dir");
      const result = spawnSync(
        process.execPath,
        [
          resolve(repoRoot, "scripts/raw-swarm/declaration-diagnostics.mjs"),
          "--inspect",
          alias,
        ],
        { encoding: "utf8" },
      );
      expect(result.status).toBe(1);
      const report = JSON.parse(result.stdout);
      expect(report).toMatchObject({
        mode: "inspect",
        matchesReview: false,
        actual: { measure: { files: 1, bytes: 11 } },
      });
      expect(report).not.toHaveProperty("cache");
      expect(report.actual).toEqual(publicDeclarationBundleManifest(physical));
      expect(readdirSync(physical)).toEqual(["entry.d.ts"]);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  test("declaration diagnostic rejects invalid emission destinations before starting verification", () => {
    const result = spawnSync(
      process.execPath,
      [
        resolve(repoRoot, "scripts/raw-swarm/declaration-diagnostics.mjs"),
        "--out",
        "../not-an-artifact",
      ],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(64);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("beneath .audit");
  });

  test("retains exactly the declarations reachable from public roots", () => {
    const directory = mkdtempSync(join(tmpdir(), "dnd-declaration-graph-"));
    writeDeclaration(
      directory,
      "root.d.ts",
      'export type { Kept } from "./kept.ts";\n',
    );
    writeDeclaration(directory, "kept.d.ts", "export type Kept = string;\n");
    writeDeclaration(
      directory,
      "forbidden.d.ts",
      "export type Broad = string;\n",
    );
    writeDeclaration(
      directory,
      "implementation-only.d.ts",
      "export type Internal = string;\n",
    );

    retainReachableDeclarations(directory, ["root.d.ts"], ["forbidden.d.ts"]);

    expect(existsSync(join(directory, "root.d.ts"))).toBe(true);
    expect(existsSync(join(directory, "kept.d.ts"))).toBe(true);
    expect(existsSync(join(directory, "forbidden.d.ts"))).toBe(false);
    expect(existsSync(join(directory, "implementation-only.d.ts"))).toBe(false);
  });

  test("rejects an emitted forbidden declaration reachable from a root", () => {
    const directory = mkdtempSync(join(tmpdir(), "dnd-declaration-graph-"));
    writeDeclaration(
      directory,
      "root.d.ts",
      'export type { Broad } from "./forbidden.ts";\n',
    );
    writeDeclaration(
      directory,
      "forbidden.d.ts",
      "export type Broad = string;\n",
    );

    expect(() =>
      retainReachableDeclarations(directory, ["root.d.ts"], ["forbidden.d.ts"]),
    ).toThrow(/reaches forbidden runtime\/data owner forbidden\.d\.ts/);
    expect(existsSync(join(directory, "forbidden.d.ts"))).toBe(true);
  });

  test("rejects an unresolved internal declaration edge", () => {
    const directory = mkdtempSync(join(tmpdir(), "dnd-declaration-graph-"));
    writeDeclaration(
      directory,
      "root.d.ts",
      'export type { Missing } from "./missing.ts";\n',
    );

    expect(() =>
      retainReachableDeclarations(directory, ["root.d.ts"], []),
    ).toThrow(/unresolved internal edge root\.d\.ts -> \.\/missing\.ts/);
  });

  test("retains ordinary declarations reachable from a root", () => {
    const directory = mkdtempSync(join(tmpdir(), "dnd-declaration-graph-"));
    writeDeclaration(
      directory,
      "root.d.ts",
      'export type { Kept } from "./kept.ts";\n',
    );
    writeDeclaration(directory, "kept.d.ts", "export type Kept = string;\n");

    retainReachableDeclarations(directory, ["root.d.ts"], []);

    expect(existsSync(join(directory, "kept.d.ts"))).toBe(true);
  });

  test(
    "uses the caller's exact profile context for the player consumer",
    () => {
      const destination = mkdtempSync(join(tmpdir(), "dnd-profile-player-"));
      const trustedDestination = mkdtempSync(
        join(tmpdir(), "dnd-profile-player-trusted-"),
      );
      buildConsumerDistribution({
        destination,
        trustedDestination,
        scenarioPath: CANONICAL_PLAYER_SCENARIO_PATH,
        contextDelivery: {
          tag: "benchmarkContext",
          profile: "boundedCapabilityProjection",
          role: "player",
        },
      });
      expect(readFileSync(join(destination, "BENCHMARK_CONTEXT.md"))).toEqual(
        Buffer.from(
          benchmarkContextForRole("boundedCapabilityProjection", "player"),
        ),
      );
      const compilerPaths = JSON.parse(
        readFileSync(join(destination, "tsconfig.json"), "utf8"),
      ).compilerOptions.paths;
      const publicConfig = readFileSync(
        join(destination, "tsconfig.json"),
        "utf8",
      );
      expect(publicConfig).toBe(
        readFileSync(join(trustedDestination, "tsconfig.json"), "utf8"),
      );
      expect(publicConfig).not.toContain(destination);
      expect(publicConfig).not.toContain(trustedDestination);
      expect(JSON.parse(publicConfig).compilerOptions).toMatchObject({
        baseUrl: ".",
        skipLibCheck: false,
      });
      expect(compilerPaths).not.toHaveProperty("@dnd/shared/*");
      expect(compilerPaths).not.toHaveProperty("@dnd/shared-algebras/*");
      expect(compilerPaths).not.toHaveProperty("@dnd/surface/*");
      expect(compilerPaths).toHaveProperty("@dnd/shared/types");
      expect(compilerPaths).toHaveProperty("@dnd/surface/surface/types");
      expect(compilerPaths).not.toHaveProperty(
        "@dnd/surface/surface/catalog-install",
      );
      expect(compilerPaths).toHaveProperty(
        "@dnd/character-sheet-runtime/battle-init-protocol",
        [
          "./declarations/packages/character-sheet-runtime/src/battle-init-protocol.d.ts",
        ],
      );
      const compilerSupport = join(destination, "node_modules");
      assertEffectDeclarationCompilerSupport(compilerSupport);
      expect(filesBelow(compilerSupport)).toHaveLength(
        EFFECT_DECLARATION_COMPILER_SUPPORT_MANIFEST.files,
      );
      expect(
        filesBelow(compilerSupport).every(
          (path) =>
            path.endsWith(".d.ts") ||
            path.endsWith(".d.cts") ||
            path.endsWith("/LICENSE") ||
            path.endsWith("/THIRD_PARTY_NOTICES.md") ||
            path.endsWith("/package.json"),
        ),
      ).toBe(true);
      expect(() =>
        execFileSync(
          process.execPath,
          ["--input-type=module", "--eval", 'await import("effect")'],
          { cwd: destination, stdio: "pipe" },
        ),
      ).toThrow();
    },
    10 * 60 * 1_000,
  );

  test(
    "runs typed continuations, freezes observed source, and replays SDK calls",
    async () => {
      const destination = mkdtempSync(join(tmpdir(), "dnd-player-consumer-"));
      const trustedDestination = mkdtempSync(
        join(tmpdir(), "dnd-player-supervisor-"),
      );
      await copyPristineCanonicalPlayerDistribution(
        destination,
        trustedDestination,
      );
      const declarationMeasure = assertPublicDeclarationBundle(
        join(destination, "declarations"),
      );
      expect(declarationMeasure).toEqual(
        PUBLIC_DECLARATION_BUNDLE_REVIEWED_MEASURE,
      );
      const declarationRoot = join(destination, "declarations");
      for (const retainedOwner of [
        "scripts/raw-swarm/sdk-player/consumer-entry.d.ts",
        "packages/character-battle-runtime/src/battle-character-build-projection.d.ts",
        "packages/character-battle-runtime/src/battle-creature-init.d.ts",
        "packages/character-sheet-runtime/src/battle-init-protocol.d.ts",
        "packages/character-sheet-runtime/src/druid-features-core.d.ts",
        "packages/character-sheet-runtime/src/fresh-character-sheet-schema.d.ts",
        "packages/surface/src/surface/mechanics-admission.d.ts",
      ]) {
        expect(existsSync(join(declarationRoot, retainedOwner))).toBe(true);
      }
      for (const removedBroadDependency of [
        "packages/character-battle-runtime/src/index.d.ts",
        "packages/character-battle-runtime/src/companion-handoff.d.ts",
        "packages/character-battle-runtime/src/battle-handoff-issue.d.ts",
        "packages/character-battle-runtime/src/character-battle-route.d.ts",
        "packages/character-battle-runtime/src/origin-feat-selected-reference-projection.d.ts",
        "packages/character-sheet-runtime/src/character-build-shape.d.ts",
        "packages/character-sheet-runtime/src/fresh-character-sheet-construction-core.d.ts",
        "packages/character-sheet-runtime/src/record-shape.d.ts",
        ...PUBLIC_DECLARATION_BUNDLE_FORBIDDEN_PATHS,
        "scripts/raw-swarm/transcript.d.ts",
        "scripts/raw-swarm/raw-swarm-identities.d.ts",
      ]) {
        expect(existsSync(join(declarationRoot, removedBroadDependency))).toBe(
          false,
        );
      }
      expect(
        assertPublicDeclarationBundle(join(trustedDestination, "declarations")),
      ).toEqual(declarationMeasure);
      expect(
        JSON.parse(readFileSync(join(destination, "OBSERVATION.json"), "utf8")),
      ).toEqual({
        kind: "awaitingFirstContinuation",
        tacticalNote: "",
        guidance:
          "No SDK call has been recorded. Replace the attempt.ts starter body with the first tactical continuation.",
      });
      expect(readFileSync(join(destination, "CAPABILITY_CONTEXT.md"))).toEqual(
        Buffer.from(capabilityContextForRole("player")),
      );
      const characterBoundaryPath = join(destination, "character-boundary.ts");
      copyFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
        ),
        characterBoundaryPath,
      );
      buildSync({
        entryPoints: [
          resolve(
            repoRoot,
            CONSUMER_DISTRIBUTION_BUILD_ENTRYPOINTS.scenarioCharacterClient,
          ),
        ],
        outfile: join(destination, "character-client.mjs"),
        bundle: true,
        platform: "node",
        format: "esm",
        target: "node24",
        logLevel: "silent",
      });
      expect(
        execFileSync(
          process.execPath,
          [join(destination, "character-client.mjs"), characterBoundaryPath],
          { cwd: destination, encoding: "utf8" },
        ),
      ).toContain('"tag": "ready"');
      const externalCharacters = await evaluateScenarioCharacters(
        characterBoundaryPath,
      );
      expect(externalCharacters.tag).toBe("ready");
      if (externalCharacters.tag !== "ready") return;
      const mixedSetupPath = join(destination, "external-mixed-setup.ts");
      copyFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
        ),
        mixedSetupPath,
      );
      await expect(
        evaluateScenarioSetup(
          mixedSetupPath,
          externalCharacters.characterSheets,
        ),
      ).resolves.toMatchObject({
        tag: "ready",
        observation: { combatants: 2 },
      });
      const readyRoot = mkdtempSync(join(tmpdir(), "dnd-player-ready-mixed-"));
      const readyPlayer = join(readyRoot, "player");
      const readyTrusted = join(readyRoot, "trusted");
      copyDistribution(destination, readyPlayer);
      copyDistribution(trustedDestination, readyTrusted);
      mkdirSync(join(readyTrusted, "evidence"));
      copyFileSync(
        characterBoundaryPath,
        join(readyTrusted, "evidence/characters.ts"),
      );
      copyFileSync(mixedSetupPath, join(readyTrusted, "evidence/setup.ts"));
      const readySupervisor = join(readyTrusted, "supervisor.mjs");
      execFileSync(
        process.execPath,
        [
          readySupervisor,
          "init",
          "ready-mixed-scenario",
          "a".repeat(40),
          "instructionalFallback",
          SUPERVISOR_HANDOFF_STARTED_AT,
          "b".repeat(64),
          "c".repeat(64),
          "d".repeat(64),
        ],
        { cwd: readyTrusted, stdio: "pipe" },
      );
      const readyTranscript = readFileSync(
        join(readyTrusted, "evidence/sdk-calls.jsonl"),
        "utf8",
      );
      expect(readyTranscript).toContain('"characterOutcome":"ready"');
      expect(readyTranscript).toContain(
        `"startedAt":"${SUPERVISOR_HANDOFF_STARTED_AT}"`,
      );
      expect(readyTranscript).toContain('"raw-swarm:external-fighter"');
      expect(readyTranscript).toContain('"setupOutcome":"ready"');
      expect(
        execFileSync(process.execPath, [readySupervisor, "replay"], {
          cwd: readyTrusted,
          encoding: "utf8",
        }),
      ).toContain("SDK player replay deterministic: 0 call(s) matched");
      rmSync(characterBoundaryPath);
      rmSync(mixedSetupPath);
      writeFileSync(join(destination, "SCENARIO_REVIEW.json"), "{}\n");
      const obstructionRoot = mkdtempSync(
        join(tmpdir(), "dnd-player-obstruction-"),
      );
      const obstructionPlayer = join(obstructionRoot, "player");
      const obstructionTrusted = join(obstructionRoot, "trusted");
      copyDistribution(destination, obstructionPlayer);
      copyDistribution(trustedDestination, obstructionTrusted);
      mkdirSync(join(obstructionTrusted, "evidence"));
      writeFileSync(
        join(obstructionTrusted, "evidence/characters.ts"),
        `import type { ScenarioCharacters } from "@dnd/scenario-character-sdk";

export const composeScenarioCharacters: ScenarioCharacters = () => ({
  kind: "obstructed",
  obstruction: "Required character composition is unavailable.",
  observation: { missing: "character-build" },
});
`,
      );
      const obstructionSupervisor = join(obstructionTrusted, "supervisor.mjs");
      execFileSync(
        process.execPath,
        [
          obstructionSupervisor,
          "init",
          "obstructed-scenario",
          "a".repeat(40),
          "instructionalFallback",
          SUPERVISOR_HANDOFF_STARTED_AT,
          "b".repeat(64),
          "c".repeat(64),
          "d".repeat(64),
        ],
        { cwd: obstructionTrusted, stdio: "pipe" },
      );
      expect(
        execFileSync(process.execPath, [obstructionSupervisor, "replay"], {
          cwd: obstructionTrusted,
          encoding: "utf8",
        }),
      ).toContain("SDK character-composition obstruction replay deterministic");
      expect(
        readFileSync(
          join(obstructionTrusted, "evidence/sdk-calls.jsonl"),
          "utf8",
        ),
      ).toContain('"characterOutcome":"obstructed"');
      mkdirSync(join(trustedDestination, "evidence"));
      copyFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
        ),
        join(trustedDestination, "evidence/characters.ts"),
      );
      copyFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
        ),
        join(trustedDestination, "evidence/setup.ts"),
      );

      expect(
        filesBelow(destination)
          .filter((path) => path.endsWith(".ts") && !path.endsWith(".d.ts"))
          .map((path) => path.slice(destination.length + 1)),
      ).toEqual(["attempt.ts"]);
      expect(readFileSync(join(destination, "SCENARIO.md"))).toEqual(
        readFileSync(CANONICAL_PLAYER_SCENARIO_PATH),
      );
      const capabilityContext = readFileSync(
        join(destination, "CAPABILITY_CONTEXT.md"),
        "utf8",
      );
      expect(capabilityContext).toContain(
        `Raw Swarm capability projection v${String(CAPABILITY_PROJECTION_SCHEMA_VERSION)}`,
      );
      expect(capabilityContext).toContain("Role: player");
      expect(capabilityContext).not.toContain("README.md");
      expect(existsSync(join(destination, "FILL_TYPES.json"))).toBe(false);
      expect(existsSync(join(destination, "PUBLIC_SDK.md"))).toBe(false);
      expect(
        filesBelow(destination).some((path) => path.endsWith("supervisor.mjs")),
      ).toBe(false);
      expect(
        filesBelow(destination).some((path) =>
          path.endsWith("player-client.mjs"),
        ),
      ).toBe(true);
      expect(existsSync(join(trustedDestination, "FILL_TYPES.json"))).toBe(
        false,
      );
      expect(existsSync(join(destination, "FRONTIER_FILL_TYPES.md"))).toBe(
        false,
      );
      expect(
        existsSync(join(trustedDestination, "FRONTIER_FILL_TYPES.md")),
      ).toBe(false);
      writeFileSync(
        join(destination, "attempt.ts"),
        `import type { PlayerContinuation } from "@dnd/player-sdk";

export const continueBattle: PlayerContinuation = (context) => {
  const acts = context.sdk.discoverBattleActs(context.session);
  return {
    kind: "continue",
    session: context.session,
    tacticalNote: "Observed " + acts.length + " acts.",
  };
};
`,
      );

      const supervisor = join(trustedDestination, "supervisor.mjs");
      const supervisorOptions = {
        cwd: trustedDestination,
        env: { ...process.env, RAW_SWARM_PLAYER_ROOT: destination },
        stdio: "pipe" as const,
      };
      execFileSync(
        process.execPath,
        [
          supervisor,
          "init",
          CONSUMER_SCENARIO_ID,
          "a".repeat(40),
          "instructionalFallback",
          SUPERVISOR_HANDOFF_STARTED_AT,
          "b".repeat(64),
          "c".repeat(64),
          "d".repeat(64),
        ],
        supervisorOptions,
      );
      const evidenceDirectory = join(trustedDestination, "evidence");
      const evidenceBeforeRejectedInit = filesBelow(evidenceDirectory)
        .map((path) => [path, readFileSync(path)] as const)
        .sort(([left], [right]) => left.localeCompare(right));
      const playerObservationBeforeRejectedInit = readFileSync(
        join(destination, "OBSERVATION.json"),
      );
      const rejectedInit = (() => {
        try {
          execFileSync(
            process.execPath,
            [
              supervisor,
              "init",
              "generated-battle-123",
              "a".repeat(40),
              "instructionalFallback",
              SUPERVISOR_HANDOFF_STARTED_AT,
              "b".repeat(64),
              "c".repeat(64),
              "d".repeat(64),
            ],
            supervisorOptions,
          );
          return undefined;
        } catch (error) {
          return error;
        }
      })();
      expect(rejectedInit).toBeInstanceOf(Error);
      if (rejectedInit instanceof Error) {
        expect("status" in rejectedInit ? rejectedInit.status : undefined).toBe(
          1,
        );
        expect(
          "stderr" in rejectedInit ? String(rejectedInit.stderr) : "",
        ).toContain("Invalid scenario id");
      }
      expect(
        filesBelow(evidenceDirectory)
          .map((path) => [path, readFileSync(path)] as const)
          .sort(([left], [right]) => left.localeCompare(right)),
      ).toEqual(evidenceBeforeRejectedInit);
      expect(readFileSync(join(destination, "OBSERVATION.json"))).toEqual(
        playerObservationBeforeRejectedInit,
      );
      const initialObservation: unknown = JSON.parse(
        readFileSync(
          join(trustedDestination, "evidence/initial-observation.json"),
          "utf8",
        ),
      );
      expect(
        JSON.parse(readFileSync(join(destination, "OBSERVATION.json"), "utf8")),
      ).toEqual(initialObservation);
      expect(initialObservation).toMatchObject({
        kind: "awaitingFirstContinuation",
        continuation: 0,
        projection: {
          continuation: 0,
          callSequences: [],
          frontier: { kind: "acts" },
        },
      });
      writeFileSync(
        join(destination, "attempt.ts"),
        attemptSource('  const invalid: number = "not a number";'),
      );
      expect(() =>
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        ),
      ).toThrow();
      expect(
        JSON.parse(
          readFileSync(
            join(trustedDestination, "evidence/frozen-prefix.json"),
            "utf8",
          ),
        ).continuationCount,
      ).toBe(0);

      const discoveryAttempt = attemptSource(
        `  const acts = context.sdk.discoverBattleActs(context.session);
  return {
    kind: "continue",
    session: context.session,
    tacticalNote: "Observed " + acts.length + " acts.",
  };`,
      );
      writeFileSync(join(destination, "attempt.ts"), discoveryAttempt);
      const requestsDirectory = join(destination, ".requests");
      const responsesDirectory = join(destination, ".responses");
      mkdirSync(requestsDirectory);
      mkdirSync(responsesDirectory);
      const server = spawn(
        process.execPath,
        [supervisor, "serve", requestsDirectory, responsesDirectory],
        supervisorOptions,
      );
      try {
        writeFileSync(
          join(requestsDirectory, "malformed.request.json"),
          "{partial",
        );
        const malformedResponsePath = join(
          responsesDirectory,
          "malformed.response.json",
        );
        await waitForPath(malformedResponsePath);
        expect(JSON.parse(readFileSync(malformedResponsePath, "utf8"))).toEqual(
          { tag: "error", message: "Player request is invalid." },
        );
        writeFileSync(
          join(destination, "attempt.ts"),
          attemptSource(`  context.sdk.discoverBattleActs(context.session);
  throw new Error("Failure after an observed SDK call");`),
        );
        expect(() =>
          execFileSync(
            process.execPath,
            [join(destination, "player-client.mjs"), "attempt.ts"],
            { cwd: destination, stdio: "pipe" },
          ),
        ).toThrow();
        const executionErrorResponse: unknown = JSON.parse(
          readFileSync(join(destination, "OBSERVATION.json"), "utf8"),
        );
        expect(executionErrorResponse).toMatchObject({
          tag: "error",
          observation: {
            continuation: 1,
            kind: "executionError",
            message: "Failure after an observed SDK call",
            projection: expect.objectContaining({ continuation: 1 }),
            tacticalNote: "",
          },
        });
        if (
          typeof executionErrorResponse !== "object" ||
          executionErrorResponse === null ||
          !("observation" in executionErrorResponse)
        ) {
          throw new Error("Expected the frozen execution observation.");
        }
        expect(
          readFileSync(join(destination, "OBSERVATION.json"), "utf8"),
        ).toBe(
          readFileSync(
            join(trustedDestination, "player-response.json"),
            "utf8",
          ),
        );
        writeFileSync(join(destination, "attempt.ts"), discoveryAttempt);
        execFileSync(
          process.execPath,
          [join(destination, "player-client.mjs"), "attempt.ts"],
          { cwd: destination, stdio: "pipe" },
        );
        const successfulResponse: unknown = JSON.parse(
          readFileSync(join(destination, "OBSERVATION.json"), "utf8"),
        );
        if (
          typeof successfulResponse !== "object" ||
          successfulResponse === null ||
          !("observation" in successfulResponse)
        ) {
          throw new Error("Expected the successful continuation observation.");
        }

        const queuedObservationSha256 = createHash("sha256")
          .update(readFileSync(join(destination, "OBSERVATION.json"), "utf8"))
          .digest("hex");
        for (const requestId of ["a", "b"] as const) {
          writeFileSync(
            join(requestsDirectory, `${requestId}.request.json`),
            `${JSON.stringify({
              requestId,
              source: discoveryAttempt,
              expectedObservationSha256: queuedObservationSha256,
            })}\n`,
          );
        }
        const firstQueuedResponsePath = join(
          responsesDirectory,
          "a.response.json",
        );
        const secondQueuedResponsePath = join(
          responsesDirectory,
          "b.response.json",
        );
        await waitForPath(firstQueuedResponsePath);
        await waitForPath(secondQueuedResponsePath);
        const firstQueuedResponse: unknown = JSON.parse(
          readFileSync(firstQueuedResponsePath, "utf8"),
        );
        const secondQueuedResponse: unknown = JSON.parse(
          readFileSync(secondQueuedResponsePath, "utf8"),
        );
        expect(firstQueuedResponse).toMatchObject({ tag: "ok" });
        expect(secondQueuedResponse).toEqual({
          tag: "error",
          message:
            "Player request does not follow the latest published observation.",
        });
        writeFileSync(
          join(destination, "OBSERVATION.json"),
          readFileSync(firstQueuedResponsePath, "utf8"),
        );

        const observationsPath = join(
          trustedDestination,
          "evidence/observations.jsonl",
        );
        const latestObservationPublicationPath = join(
          trustedDestination,
          "OBSERVATION.json",
        );
        const observationsBeforeLatestPublicationFailure = readFileSync(
          observationsPath,
          "utf8",
        )
          .trim()
          .split("\n").length;
        rmSync(latestObservationPublicationPath);
        mkdirSync(latestObservationPublicationPath);
        const latestPublicationFailureRequestId =
          "latest-observation-publication-failure";
        writeFileSync(
          join(
            requestsDirectory,
            `${latestPublicationFailureRequestId}.request.json`,
          ),
          `${JSON.stringify({
            requestId: latestPublicationFailureRequestId,
            source: discoveryAttempt,
            expectedObservationSha256: createHash("sha256")
              .update(
                readFileSync(join(destination, "OBSERVATION.json"), "utf8"),
              )
              .digest("hex"),
          })}\n`,
        );
        const latestPublicationFailureResponsePath = join(
          responsesDirectory,
          `${latestPublicationFailureRequestId}.response.json`,
        );
        await waitForPath(latestPublicationFailureResponsePath);
        const latestPublicationFailureResponse: unknown = JSON.parse(
          readFileSync(latestPublicationFailureResponsePath, "utf8"),
        );
        expect(latestPublicationFailureResponse).toMatchObject({
          tag: "error",
          observation: { kind: "continue" },
        });
        expect(
          readFileSync(observationsPath, "utf8").trim().split("\n").length,
        ).toBe(observationsBeforeLatestPublicationFailure + 1);
        if (
          typeof latestPublicationFailureResponse !== "object" ||
          latestPublicationFailureResponse === null ||
          !("observation" in latestPublicationFailureResponse)
        ) {
          throw new Error("Expected the committed latest observation.");
        }
        rmSync(latestObservationPublicationPath, { recursive: true });
        writeFileSync(
          latestObservationPublicationPath,
          `${JSON.stringify(latestPublicationFailureResponse.observation, null, 2)}\n`,
        );
        writeFileSync(
          join(destination, "OBSERVATION.json"),
          readFileSync(latestPublicationFailureResponsePath, "utf8"),
        );
        rmSync(
          join(trustedDestination, "observation-publication-failure.json"),
        );
      } finally {
        const stopped = new Promise<void>((resolveStopped) => {
          server.once("exit", () => resolveStopped());
        });
        server.kill("SIGTERM");
        await stopped;
      }
      expect(
        execFileSync(process.execPath, [supervisor, "replay"], {
          cwd: trustedDestination,
          encoding: "utf8",
        }),
      ).toContain("4 call(s) matched");

      writeFileSync(
        join(destination, "attempt.ts"),
        attemptSource(`  const acts = context.sdk.discoverBattleActs(context.session);
  try {
    Function(
      "sdk",
      "session",
      "return sdk.resolveBattleRuntimeSubject({ session, subject: {}, fills: [] })",
    )(context.sdk, context.session);
  } catch {}
  const endTurn = acts.find(
    (act) => act.subject.tag === "runtimeCommand" && act.subject.command === "endTurn",
  );
  if (endTurn === undefined) throw new Error("Expected End Turn");
  const advanced = context.sdk.endBattleRuntimeTurn({
    session: context.session,
    actorId: endTurn.subject.actorId,
  });
  const skeletonActs = context.sdk.discoverBattleActs(advanced.session);
  const skeletonMove = skeletonActs.find(
    (act) =>
      act.subject.tag === "runtimeCommand" &&
      act.subject.command === "move" &&
      act.subject.actorId === "external-skeleton",
  );
  if (skeletonMove === undefined || skeletonMove.subject.tag !== "runtimeCommand" || skeletonMove.subject.command !== "move") {
    throw new Error("Expected skeleton Move");
  }
  const awaitingOpportunity = context.sdk.resolveScenarioMovement({
    kind: "route",
    session: advanced.session,
    subject: skeletonMove.subject,
    route: [{ x: 2, y: 0 }],
    speedKind: "walk",
    fills: [],
  });
  if (
    awaitingOpportunity.tag !== "needsHoles" ||
    awaitingOpportunity.envelope.frontier.kind !== "interruptDecision"
  ) {
    throw new Error("Expected Opportunity Attack decision");
  }
  const decisionHole = awaitingOpportunity.envelope.frontier.decisionHole;
  const prematureContinuation = context.sdk.resolveScenarioMovement({
    kind: "continue",
    session: awaitingOpportunity.session,
    fills: [],
  });
  const invalid = context.sdk.resolveBattleRuntimeInterrupt({
    session: prematureContinuation.session,
    fill: {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: { kind: "decline", responderId: skeletonMove.subject.actorId },
    },
  });
  const moved = context.sdk.resolveBattleRuntimeInterrupt({
    session: invalid.session,
    fill: {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: { kind: "decline", responderId: endTurn.subject.actorId },
    },
  });
  return {
    kind: "continue",
    session: moved.session,
    tacticalNote: "Invalid interrupt: " + invalid.tag + "; premature continuation: " + prematureContinuation.tag + "; movement: " + moved.tag + ".",
  };`),
      );
      execFileSync(
        process.execPath,
        [supervisor, "attempt", join(destination, "attempt.ts")],
        supervisorOptions,
      );
      expect(
        execFileSync(process.execPath, [supervisor, "replay"], {
          cwd: trustedDestination,
          encoding: "utf8",
        }),
      ).toContain("12 call(s) matched");

      const prefixPath = join(
        trustedDestination,
        "evidence/frozen-prefix.json",
      );
      const prefixBeforeLimit: Readonly<Record<string, unknown>> = JSON.parse(
        readFileSync(prefixPath, "utf8"),
      );
      writeFileSync(
        prefixPath,
        `${JSON.stringify({
          ...prefixBeforeLimit,
          continuationCount: 128,
        })}\n`,
      );
      writeFileSync(
        join(destination, "OBSERVATION.json"),
        readFileSync(
          join(trustedDestination, "player-published-observation.json"),
          "utf8",
        ),
      );
      const limitServer = spawn(
        process.execPath,
        [supervisor, "serve", requestsDirectory, responsesDirectory],
        supervisorOptions,
      );
      try {
        expect(
          execFileSync(
            process.execPath,
            [join(destination, "player-client.mjs"), "attempt.ts"],
            { cwd: destination, encoding: "utf8" },
          ),
        ).toContain('"tag": "terminalObstruction"');
      } finally {
        const stopped = new Promise<void>((resolveStopped) => {
          limitServer.once("exit", () => resolveStopped());
        });
        limitServer.kill("SIGTERM");
        await stopped;
      }
      expect(JSON.parse(readFileSync(prefixPath, "utf8"))).toMatchObject({
        run: {
          kind: "playerObstructed",
          obstruction: {
            kind: "continuationLimit",
            limit: 128,
            message: "Player continuation limit 128 reached.",
          },
        },
      });
      writeFileSync(prefixPath, `${JSON.stringify(prefixBeforeLimit)}\n`);

      writeFileSync(
        join(destination, "attempt.ts"),
        attemptSource(`  return {
    kind: "playerConcluded",
    session: context.session,
    tacticalNote: "The focused consumer run is complete.",
    conclusion: " Focused consumer run complete. ",
  };`),
      );
      expect(() =>
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        ),
      ).toThrow(/Continuation outcome kind or conclusion is invalid/);

      writeFileSync(
        join(destination, "attempt.ts"),
        attemptSource(`  context.sdk.discoverBattleActs(context.session);
  return {
    kind: "playerConcluded",
    session: context.session,
    tacticalNote: "The focused consumer run is complete.",
    conclusion: "Focused consumer run complete.",
  };`),
      );
      execFileSync(
        process.execPath,
        [supervisor, "attempt", join(destination, "attempt.ts")],
        supervisorOptions,
      );
      expect(() =>
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        ),
      ).toThrow(/already concluded its run/);
      expect(
        execFileSync(process.execPath, [supervisor, "replay"], {
          cwd: trustedDestination,
          encoding: "utf8",
        }),
      ).toContain("13 call(s) matched");
      const callEvidence = readFileSync(
        join(trustedDestination, "evidence/sdk-calls.jsonl"),
        "utf8",
      );
      expect(callEvidence).toContain('"tag":"invalid"');
      expect(callEvidence).toContain('"rejection":"operationFailure"');
      expect(callEvidence).toContain(
        '"operation":"resolveBattleRuntimeInterrupt"',
      );
      expect(callEvidence).toContain('"operation":"resolveScenarioMovement"');
      expect(callEvidence).toContain('"$set"');
      const [header, ...calls] = callEvidence
        .trim()
        .split("\n")
        .map((line): Readonly<Record<string, unknown>> => JSON.parse(line));
      expect(header?.initialSession).toMatchObject({
        battlefield: {
          ambientIllumination: "brightLight",
          objects: [],
          spatial: {
            kind: "geometryDerived",
            arena: { cellSizeFeet: 5 },
            space: { revision: 2 },
          },
        },
      });
      expect(header?.initialTurnProjection).toEqual(
        (initialObservation as { readonly projection: unknown }).projection,
      );
      for (const call of calls) {
        if (call.outcome === "returned") {
          expect(call.outputSession).toMatchObject({
            battlefield: {
              ambientIllumination: "brightLight",
              objects: [],
              spatial: {
                kind: "geometryDerived",
                arena: { cellSizeFeet: 5 },
              },
            },
          });
        }
      }
      expect(calls.at(-1)?.outputSession).toMatchObject({
        battlefield: {
          spatial: { kind: "geometryDerived", space: { revision: 3 } },
        },
        movementResolution: { kind: "idle" },
      });
      const pendingMovementCalls = calls.filter(
        (call) =>
          call.operation === "resolveScenarioMovement" ||
          call.operation === "resolveBattleRuntimeInterrupt",
      );
      expect(pendingMovementCalls.slice(0, 3)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            outputSession: expect.objectContaining({
              battlefield: expect.objectContaining({
                spatial: expect.objectContaining({
                  kind: "geometryDerived",
                  space: expect.objectContaining({ revision: 2 }),
                }),
              }),
              movementResolution: expect.objectContaining({
                kind: "geometryDerivedPending",
              }),
            }),
          }),
        ]),
      );
      expect(
        pendingMovementCalls
          .slice(0, 3)
          .every((call) =>
            JSON.stringify(call.outputSession).includes(
              '"kind":"geometryDerivedPending"',
            ),
          ),
      ).toBe(true);

      const programPath = join(trustedDestination, "evidence/program.ts");
      const frozenProgram = readFileSync(programPath, "utf8");
      appendFileSync(programPath, "// forbidden rewrite\n");
      expect(() =>
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        ),
      ).toThrow();
      writeFileSync(programPath, frozenProgram);
      expect(
        execFileSync(process.execPath, [supervisor, "replay"], {
          cwd: trustedDestination,
          encoding: "utf8",
        }),
      ).toContain("13 call(s) matched");
    },
    CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
  );

  test(
    "runs and replays the retained Table-authored terminal movement transcript",
    async () => {
      const destination = mkdtempSync(join(tmpdir(), "dnd-player-table-"));
      const trustedDestination = mkdtempSync(
        join(tmpdir(), "dnd-player-table-supervisor-"),
      );
      try {
        await copyPristineCanonicalPlayerDistribution(
          destination,
          trustedDestination,
        );
        mkdirSync(join(trustedDestination, "evidence"), {
          recursive: true,
        });
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
          ),
          join(trustedDestination, "evidence/characters.ts"),
        );
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/table-authored-movement.setup.ts",
          ),
          join(trustedDestination, "evidence/setup.ts"),
        );
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/table-authored-movement.attempt.ts",
          ),
          join(destination, "attempt.ts"),
        );

        const supervisor = join(trustedDestination, "supervisor.mjs");
        const supervisorOptions = {
          cwd: trustedDestination,
          env: { ...process.env, RAW_SWARM_PLAYER_ROOT: destination },
          stdio: "pipe" as const,
        };
        execFileSync(
          process.execPath,
          [
            supervisor,
            "init",
            "table-authored-movement-transcript",
            "a".repeat(40),
            "instructionalFallback",
            SUPERVISOR_HANDOFF_STARTED_AT,
            "b".repeat(64),
            "c".repeat(64),
            "d".repeat(64),
          ],
          supervisorOptions,
        );
        const initialTranscript = readFileSync(
          join(trustedDestination, "evidence/sdk-calls.jsonl"),
          "utf8",
        )
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line) as Readonly<Record<string, unknown>>);
        expect(initialTranscript).toHaveLength(1);
        expect(initialTranscript[0]).toMatchObject({
          setupOutcome: "ready",
          initialSession: {
            battlefield: { spatial: { kind: "tableAuthored" } },
          },
        });

        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        );
        const transcript = readFileSync(
          join(trustedDestination, "evidence/sdk-calls.jsonl"),
          "utf8",
        )
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line) as Readonly<Record<string, unknown>>);
        const calls = transcript.slice(1);
        expect(calls).toHaveLength(2);
        expect(calls.map((call) => call.operation)).toEqual([
          "discoverBattleActs",
          "resolveScenarioMovement",
        ]);
        expect(calls[1]).toMatchObject({
          outcome: "returned",
          input: {
            kind: "route",
            route: [{ x: 1, y: 0 }],
          },
          outputSession: {
            battlefield: { spatial: { kind: "tableAuthored" } },
            movementResolution: { kind: "idle" },
          },
        });
        expect(
          JSON.parse(
            readFileSync(
              join(trustedDestination, "evidence/final.json"),
              "utf8",
            ),
          ),
        ).toMatchObject({
          kind: "playerConcluded",
          conclusion:
            "The retained Table movement transcript reached terminal resolution.",
        });
        expect(
          execFileSync(process.execPath, [supervisor, "replay"], {
            cwd: trustedDestination,
            encoding: "utf8",
          }),
        ).toContain("2 call(s) matched");
      } finally {
        rmSync(destination, { recursive: true, force: true });
        rmSync(trustedDestination, { recursive: true, force: true });
      }
    },
    CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
  );

  test(
    "projects the geometry attack target frontier through a supervisor continuation",
    async () => {
      const destination = mkdtempSync(join(tmpdir(), "dnd-player-attack-"));
      const trustedDestination = mkdtempSync(
        join(tmpdir(), "dnd-player-attack-supervisor-"),
      );
      try {
        await copyPristineCanonicalPlayerDistribution(
          destination,
          trustedDestination,
        );
        mkdirSync(join(trustedDestination, "evidence"), {
          recursive: true,
        });
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
          ),
          join(trustedDestination, "evidence/characters.ts"),
        );
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
          ),
          join(trustedDestination, "evidence/setup.ts"),
        );
        writeFileSync(
          join(destination, "attempt.ts"),
          attemptSource(`  const attack = context.sdk
    .discoverBattleActs(context.session)
    .find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === "external-fighter",
    );
  if (
    attack === undefined ||
    attack.subject.tag !== "action" ||
    attack.subject.action !== "attack"
  ) {
    throw new Error("Expected External Fighter attack");
  }
  const awaitingTarget = context.sdk.resolveBattleRuntimeSubject({
    session: context.session,
    subject: attack.subject,
    fills: [],
  });
  if (awaitingTarget.tag !== "needsHoles") {
    throw new Error("Expected an attack target frontier");
  }
  if (awaitingTarget.envelope.frontier.kind !== "holes") {
    throw new Error("Expected an attack target Hole frontier");
  }
  const targetHole = awaitingTarget.envelope.frontier.holes.find(
    (hole: { kind: string; attack?: unknown }) =>
      hole.kind === "targetChoice" && hole.attack !== undefined,
  );
  if (targetHole?.kind !== "targetChoice") {
    throw new Error("Expected an attack target hole");
  }
  if (targetHole.requiresTableSpatialFact !== undefined) {
    throw new Error("Geometry attack target retained a Table spatial hole");
  }
  if (
    targetHole.choices.length !== 1 ||
    targetHole.choices[0] !== "external-skeleton"
  ) {
    throw new Error("Expected only the in-reach Skeleton target");
  }
  return {
    kind: "continue",
    session: awaitingTarget.session,
    tacticalNote: "Geometry attack target frontier retained the in-reach target.",
  };`),
        );

        const supervisor = join(trustedDestination, "supervisor.mjs");
        const supervisorOptions = {
          cwd: trustedDestination,
          env: { ...process.env, RAW_SWARM_PLAYER_ROOT: destination },
          stdio: "pipe" as const,
        };
        execFileSync(
          process.execPath,
          [
            supervisor,
            "init",
            "geometry-target-frontier",
            "a".repeat(40),
            "instructionalFallback",
            SUPERVISOR_HANDOFF_STARTED_AT,
            "b".repeat(64),
            "c".repeat(64),
            "d".repeat(64),
          ],
          supervisorOptions,
        );
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        );

        const transcriptRecords = readFileSync(
          join(trustedDestination, "evidence/sdk-calls.jsonl"),
          "utf8",
        )
          .trim()
          .split("\n")
          .map((line): unknown => JSON.parse(line));
        const parsedTranscript = parseSdkTranscript(transcriptRecords);
        expect(parsedTranscript.tag).toBe("valid");
        if (parsedTranscript.tag !== "valid") {
          throw new Error(parsedTranscript.message);
        }
        expect(parsedTranscript.value.calls).toHaveLength(2);
        const targetCall = parsedTranscript.value.calls[1];
        expect(targetCall).toMatchObject({
          operation: "resolveBattleRuntimeSubject",
          outcome: "returned",
          result: { tag: "needsHoles" },
        });
        if (targetCall === undefined || targetCall.outcome !== "returned") {
          throw new Error("Expected projected battle resolution call");
        }
        const result = targetCall.result;
        if (!isJsonRecord(result)) {
          throw new Error("Expected projected battle resolution result");
        }
        const envelope = result.envelope;
        const holes =
          isJsonRecord(envelope) &&
          isJsonRecord(envelope.frontier) &&
          envelope.frontier.kind === "holes"
            ? envelope.frontier.holes
            : undefined;
        if (!Array.isArray(holes)) {
          throw new Error("Expected projected battle resolution holes");
        }
        const targetHole = holes.find(
          (hole) => isJsonRecord(hole) && hole.kind === "targetChoice",
        );
        expect(targetHole).toMatchObject({
          choices: ["external-skeleton"],
        });
        expect(targetHole).not.toHaveProperty("requiresTableSpatialFact");
        expect(
          execFileSync(process.execPath, [supervisor, "replay"], {
            cwd: trustedDestination,
            encoding: "utf8",
          }),
        ).toContain("2 call(s) matched");
      } finally {
        rmSync(destination, { recursive: true, force: true });
        rmSync(trustedDestination, { recursive: true, force: true });
      }
    },
    CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
  );

  test(
    "accepts a public spread of a static Stat Block attack selection in its distance witness",
    async () => {
      const destination = mkdtempSync(
        join(tmpdir(), "dnd-player-static-attack-"),
      );
      const trustedDestination = mkdtempSync(
        join(tmpdir(), "dnd-player-static-attack-supervisor-"),
      );
      try {
        await copyPristineCanonicalPlayerDistribution(
          destination,
          trustedDestination,
        );
        mkdirSync(join(trustedDestination, "evidence"), {
          recursive: true,
        });
        copyFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
          ),
          join(trustedDestination, "evidence/characters.ts"),
        );
        const mixedSetup = readFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
          ),
          "utf8",
        )
          .replace(
            'preferredComponentNotation: "rolled"',
            'preferredComponentNotation: "static"',
          )
          .replace(
            "initiative: sdk.initiativeScore(10)",
            "initiative: sdk.initiativeScore(20)",
          );
        writeFileSync(
          join(trustedDestination, "evidence/setup.ts"),
          mixedSetup,
        );
        writeFileSync(
          join(destination, "attempt.ts"),
          attemptSource(`  const usesOnlyStaticDamageComponents = (
    selection: unknown,
  ): boolean =>
    Array.isArray(selection) &&
    selection.length > 0 &&
    selection.every(
      (component: unknown) =>
        typeof component === "object" &&
        component !== null &&
        "notation" in component &&
        component.notation === "static",
    );
  const attack = context.sdk
    .discoverBattleActs(context.session)
    .find(
      ({ subject, initialHoles }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === "external-skeleton" &&
        subject.attackAbility === undefined &&
        usesOnlyStaticDamageComponents(subject.statBlockDamageSelection) &&
        initialHoles.some(
          (hole: (typeof initialHoles)[number]) =>
            hole.kind === "targetChoice" &&
            hole.attack?.targetConstraint.kind === "rangedRange",
        ),
    );
  if (
    attack === undefined ||
    attack.subject.tag !== "action" ||
    attack.subject.action !== "attack" ||
    attack.subject.attackAbility !== undefined ||
    !usesOnlyStaticDamageComponents(
      attack.subject.statBlockDamageSelection,
    )
  ) {
    throw new Error("Expected the static External Skeleton attack");
  }
  const awaitingTarget = context.sdk.resolveBattleRuntimeSubject({
    session: context.session,
    subject: attack.subject,
    fills: [],
  });
  if (awaitingTarget.tag !== "needsHoles") {
    throw new Error("Expected a static Stat Block attack target frontier");
  }
  if (awaitingTarget.envelope.frontier.kind !== "holes") {
    throw new Error("Expected a static Stat Block attack target Hole frontier");
  }
  const targetHole = awaitingTarget.envelope.frontier.holes.find(
    (hole: (typeof attack.initialHoles)[number]) =>
      hole.kind === "targetChoice" && hole.attack !== undefined,
  );
  if (targetHole?.kind !== "targetChoice" || targetHole.attack === undefined) {
    throw new Error("Expected a static Stat Block attack target hole");
  }
  const targetId = targetHole.choices[0];
  if (targetId === undefined) {
    throw new Error("Expected a static Stat Block attack target");
  }
  if (targetHole.attack.targetConstraint.kind !== "rangedRange") {
    throw new Error("Expected the static Stat Block attack to be ranged");
  }
  const targetFill = {
    kind: "targetChoice" as const,
    holeId: targetHole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance" as const,
        actorId: targetHole.attack.actorId,
        targetId,
        ...targetHole.attack.selection,
        distanceFeet: targetHole.attack.targetConstraint.normalFeet,
      },
      {
        kind: "rangedAttackEnemyProximity" as const,
        attackerId: targetHole.attack.actorId,
        procedureRef: targetHole.attack.selection.procedureRef,
        enemies: [],
      },
    ],
  };
  const resolved = context.sdk.resolveBattleRuntimeSubject({
    session: awaitingTarget.session,
    subject: awaitingTarget.envelope.frontier.replaySubject,
    fills: [targetFill],
  });
  if (resolved.tag !== "needsHoles") {
    throw new Error("Expected the static Stat Block attack roll frontier");
  }
  return {
    kind: "continue",
    session: resolved.session,
    tacticalNote:
      "The public static Stat Block selection spread into the distance witness and reached the attack roll frontier.",
  };`),
        );

        const supervisor = join(trustedDestination, "supervisor.mjs");
        const supervisorOptions = {
          cwd: trustedDestination,
          env: { ...process.env, RAW_SWARM_PLAYER_ROOT: destination },
          stdio: "pipe" as const,
        };
        execFileSync(
          process.execPath,
          [
            supervisor,
            "init",
            "static-attack-distance-witness",
            "a".repeat(40),
            "instructionalFallback",
            SUPERVISOR_HANDOFF_STARTED_AT,
            "b".repeat(64),
            "c".repeat(64),
            "d".repeat(64),
          ],
          supervisorOptions,
        );
        execFileSync(
          process.execPath,
          [supervisor, "attempt", join(destination, "attempt.ts")],
          supervisorOptions,
        );

        const transcriptRecords = readFileSync(
          join(trustedDestination, "evidence/sdk-calls.jsonl"),
          "utf8",
        )
          .trim()
          .split("\n")
          .map((line): unknown => JSON.parse(line));
        const parsedTranscript = parseSdkTranscript(transcriptRecords);
        expect(parsedTranscript.tag).toBe("valid");
        if (parsedTranscript.tag !== "valid") {
          throw new Error(parsedTranscript.message);
        }
        expect(parsedTranscript.value.calls).toHaveLength(3);
        expect(
          parsedTranscript.value.calls.map(({ operation }) => operation),
        ).toEqual([
          "discoverBattleActs",
          "resolveBattleRuntimeSubject",
          "resolveBattleRuntimeSubject",
        ]);
        const targetCall = parsedTranscript.value.calls[2];
        expect(targetCall).toMatchObject({
          operation: "resolveBattleRuntimeSubject",
          outcome: "returned",
          result: {
            tag: "needsHoles",
            envelope: {
              frontier: {
                kind: "holes",
                holes: [{ kind: "attackRoll" }],
              },
            },
          },
          input: {
            fills: [
              {
                kind: "targetChoice",
                spatialFacts: [
                  {
                    kind: "attackTargetDistance",
                    statBlockDamageSelection: [
                      expect.objectContaining({ notation: "static" }),
                    ],
                  },
                  { kind: "rangedAttackEnemyProximity", enemies: [] },
                ],
              },
            ],
          },
        });
        expect(
          execFileSync(process.execPath, [supervisor, "replay"], {
            cwd: trustedDestination,
            encoding: "utf8",
          }),
        ).toContain("3 call(s) matched");
      } finally {
        rmSync(destination, { recursive: true, force: true });
        rmSync(trustedDestination, { recursive: true, force: true });
      }
    },
    CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
  );
});

test(
  "continues a chosen Brutal roll through the documented SDK ordinary replay",
  async () => {
    const destination = mkdtempSync(join(tmpdir(), "dnd-brutal-sdk-player-"));
    const trustedDestination = mkdtempSync(
      join(tmpdir(), "dnd-brutal-sdk-owner-"),
    );
    try {
      await copyPristineCanonicalPlayerDistribution(
        destination,
        trustedDestination,
      );
      mkdirSync(join(trustedDestination, "evidence"), { recursive: true });
      let characters = readFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-fighter.characters.ts",
        ),
        "utf8",
      )
        .replaceAll("class_fighter", "class_barbarian")
        .replace("pass < 8", "pass < 40")
        .replace("throughClassLevel >= 1", "throughClassLevel >= 9")
        .replace(
          "classPath: [classId] as const",
          "classPath: [classId, classId, classId, classId, classId, classId, classId, classId, classId] as const",
        );
      characters = characters.replace(
        "observation: { finalization: finalized.tag }",
        "observation: { finalization: JSON.stringify(finalized) }",
      );
      const choiceStart = characters.indexOf(
        "      const optionIds = requested.map",
      );
      const choiceEnd = characters.indexOf(
        '      return { kind: "choice"',
        choiceStart,
      );
      expect(choiceStart).toBeGreaterThan(0);
      expect(choiceEnd).toBeGreaterThan(choiceStart);
      characters =
        characters.slice(0, choiceStart) +
        `      const count = hole.cardinality.tag === "exactly"
        ? hole.cardinality.count : hole.cardinality.min;
      const preferred = ["ability_score:con:+2:max20", ...requested].flatMap((id) => hole.options.filter((option) => option.optionId === id));
      const ranked = [...preferred, ...hole.options.filter((option) => !preferred.includes(option))];
      const optionIds = ranked.slice(0, count).map((option) => option.optionId);
` +
        characters.slice(choiceEnd);
      writeFileSync(
        join(trustedDestination, "evidence/characters.ts"),
        characters,
      );
      copyFileSync(
        resolve(
          repoRoot,
          "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
        ),
        join(trustedDestination, "evidence/setup.ts"),
      );
      writeFileSync(
        join(destination, "attempt.ts"),
        attemptSource(`
  const act = context.sdk.discoverBattleActs(context.session).find(({ subject }) =>
    subject.tag === "action" && subject.action === "attack" && subject.actorId === "external-fighter");
  if (act === undefined) throw new Error("Expected the admitted Barbarian attack.");
  const fills: Parameters<typeof context.sdk.resolveBattleRuntimeSubject>[0]["fills"][number][] = [];
  let session = context.session;
  let acceptedRoll = false;
  let continuedRoll = false;
  let choseBrutal = false;
  for (let step = 0; step < 12; step += 1) {
    const result = context.sdk.resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
    if (result.tag === "resolved") {
      if (!acceptedRoll || !continuedRoll) throw new Error("Expected the accepted roll's continuation.");
      return { kind: "continue", session: result.session,
        tacticalNote: "The documented current session and accepted prefix completed the chosen Brutal attack." };
    }
    if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
      throw new Error("Expected a legal ordinary attack continuation: " + result.tag);
    session = result.session;
    if (acceptedRoll) continuedRoll = true;
    const holes = result.envelope.frontier.holes;
    const effect = holes.find((hole) => hole.kind === "triggeredUseDecision");
    if (effect?.kind === "triggeredUseDecision") {
      const choice = effect.choices.find((choice) => choice === "hamstring_blow")
        ?? effect.choices.find((choice) => choice === "decline");
      if (choice === undefined) throw new Error("Expected an offered hit decision.");
      fills.push({ kind: "triggeredUseDecision", holeId: effect.holeId, value: choice });
      continue;
    }
    const damage = holes.find((hole) => hole.kind === "rolledDice" && "damageDice" in hole);
    if (damage?.kind === "rolledDice" && "damageDice" in damage) {
      const groups = damage.damageDice.groups.map((group) => ({ results: Array.from({ length: group.dice }, () =>
        1 as Extract<(typeof fills)[number], { kind: "rolledDice" }>["value"][number]["results"][number]) }));
      const [first, ...remaining] = groups;
      if (first === undefined) throw new Error("Expected offered damage dice.");
      fills.push({ kind: "rolledDice", holeId: damage.holeId, value: [first, ...remaining] });
      continue;
    }
    const target = holes.find((hole) => hole.kind === "targetChoice");
    if (target?.kind === "targetChoice") {
      const value = target.choices.find((id) => id === "external-skeleton");
      if (value === undefined) throw new Error("Expected the offered target.");
      fills.push({ kind: "targetChoice", holeId: target.holeId, value });
      continue;
    }
    const brutal = holes.find((hole) => hole.kind === "unitFeatureDecision" && hole.label === "Use Brutal Strike");
    if (brutal?.kind === "unitFeatureDecision") {
      fills.push({ kind: "unitFeatureDecision", holeId: brutal.holeId, value: "use" });
      choseBrutal = true;
      continue;
    }
    const roll = holes.find((hole) => hole.kind === "attackRoll");
    if (roll?.kind === "attackRoll") {
      if (!choseBrutal) throw new Error("Expected Brutal Strike chosen before the roll.");
      const activation = roll.ongoingFeatureActivations?.[0];
      if (activation === undefined) throw new Error("Expected offered Reckless activation.");
      fills.push({ kind: "attackRoll", holeId: roll.holeId, value: {
        total: 15 + roll.attackBonus, d20TestRoll: { tag: "single", naturalD20: 15 as Extract<NonNullable<Extract<(typeof fills)[number], { kind: "attackRoll" }>["value"]["d20TestRoll"]>, { tag: "single" }>["naturalD20"] },
        activatedOngoingFeatureProcedureRef: activation.procedureRef,
      }});
      const afterRoll = context.sdk.resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
      if (afterRoll.tag !== "needsHoles" || afterRoll.envelope.frontier.kind !== "holes")
        throw new Error("Expected an accepted roll and an ordinary effect question.");
      session = afterRoll.session;
      const order = afterRoll.envelope.frontier.holes.find((hole) => hole.kind === "simultaneousEffectOrder");
      if (order?.kind === "simultaneousEffectOrder") {
        const copyEffect = (effect: (typeof order.effects)[number]) => effect.kind === "attackDamage"
          ? { kind: effect.kind } : { kind: effect.kind, useRef: effect.useRef };
        const [first, second, ...remaining] = order.effects;
        fills.push({ kind: "simultaneousEffectOrder", holeId: order.holeId, value: {
          effects: [copyEffect(first), copyEffect(second), ...remaining.map(copyEffect)],
        } });
      } else {
        const effect = afterRoll.envelope.frontier.holes.find((hole) => hole.kind === "triggeredUseDecision");
        if (effect?.kind !== "triggeredUseDecision") throw new Error("Expected the offered Brutal effect.");
        const choice = effect.choices.find((choice) => choice === "hamstring_blow");
        if (choice === undefined) throw new Error("Expected offered Hamstring Blow.");
        fills.push({ kind: "triggeredUseDecision", holeId: effect.holeId, value: choice });
      }
      acceptedRoll = true;
      continue;
    }
    throw new Error("Unexpected attack frontier: " + holes.map((hole) => hole.kind).join(","));
  }
  throw new Error("Expected a bounded ordinary continuation.");`),
      );
      const supervisor = join(trustedDestination, "supervisor.mjs");
      const options = {
        cwd: trustedDestination,
        env: { ...process.env, RAW_SWARM_PLAYER_ROOT: destination },
        encoding: "utf8" as const,
      };
      execFileSync(
        process.execPath,
        [
          supervisor,
          "init",
          "brutal-sdk-ordinary",
          "a".repeat(40),
          "instructionalFallback",
          SUPERVISOR_HANDOFF_STARTED_AT,
          "b".repeat(64),
          "c".repeat(64),
          "d".repeat(64),
        ],
        options,
      );
      const attempted = spawnSync(
        process.execPath,
        [supervisor, "attempt", join(destination, "attempt.ts")],
        options,
      );
      const transcript = readFileSync(
        join(trustedDestination, "evidence/sdk-calls.jsonl"),
        "utf8",
      );
      const receipt = process.env.BEDR_SDK_RECEIPT;
      if (receipt !== undefined) writeFileSync(receipt, transcript);
      console.log(
        "brutal-sdk-attempt",
        attempted.status,
        attempted.stderr.slice(-1500),
      );
      expect(attempted.status, attempted.stderr).toBe(0);
      const records = transcript
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      const calls = records.filter(
        (record) =>
          record.type === "sdk-call" &&
          record.operation === "resolveBattleRuntimeSubject",
      );
      expect(calls.length).toBeGreaterThanOrEqual(4);
      const acceptedIndex = calls.findIndex((call) =>
        call.input.fills.some(
          (fill: { kind: string }) => fill.kind === "attackRoll",
        ),
      );
      const accepted = calls[acceptedIndex];
      const returned = calls[acceptedIndex + 1];
      const completed = calls.at(-1);
      expect(accepted.result.tag).toBe("needsHoles");
      expect(returned.result.tag).toBe("needsHoles");
      expect(
        accepted.result.envelope.frontier.holes.map(
          (hole: { kind: string }) => hole.kind,
        ),
      ).toContain("simultaneousEffectOrder");
      expect(
        returned.result.envelope.frontier.holes.map(
          (hole: { kind: string }) => hole.kind,
        ),
      ).toContain("triggeredUseDecision");
      // Ordinary replay returns the original checkpoint, not the reducer's partial state.
      expect(returned.outputSession).toEqual(accepted.outputSession);
      expect(
        accepted.outputSession.battle.state.currentTurnResources
          .attackRollMadeThisTurn,
      ).toBe(false);
      expect(completed.result.tag).toBe("resolved");
      expect(
        completed.outputSession.battle.state.currentTurnResources,
      ).toMatchObject({
        actionTakenThisTurn: true,
        attackRollMadeThisTurn: true,
        brutalStrike: { kind: "spent" },
        actionResources: [{ remainingAttacks: 1 }],
      });
      const creatures = new Map(
        completed.outputSession.battle.state.combatants.$map,
      );
      expect(creatures.get("external-skeleton")).toMatchObject({
        hp: 8,
        reactionAvailable: true,
      });
      expect(creatures.get("external-fighter")).toMatchObject({
        hp: 104,
        reactionAvailable: true,
      });
    } finally {
      rmSync(destination, { recursive: true, force: true });
      rmSync(trustedDestination, { recursive: true, force: true });
    }
  },
  CONSUMER_DISTRIBUTION_TEST_TIMEOUT_MILLISECONDS,
);
