import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { lintLive } from "./live-oxlint-test-support.mjs";
import { API } from "@typescript/native/sync";

const root = fileURLToPath(new URL("../../", import.meta.url));

for (const filePath of [
  "packages/battle-runtime/src/index.ts",
  "packages/mcp/src/index.ts",
  "packages/surface/src/interpreter/mermaid.ts",
  "packages/app/src/admin-mirror/AdminMirrorPage.test.tsx",
  "scripts/check-srd-stat-block-aggregate.test.ts",
]) {
  test(`live workspace lint rejects explicit any and unsafe assertions in ${filePath}`, async () => {
    const directory = mkdtempSync(
      join(dirname(resolve(root, filePath)), "instruction-type-probe-"),
    );
    const cases = [
      {
        code: "export const value: any = undefined;",
        expectedRule: "typescript(no-explicit-any)",
      },
      {
        code: "export const value = undefined as unknown as string;",
        expectedRule: "standard-policy(double-assertion)",
      },
      {
        code: "export function supported(value: number): value is 4 { return ([4] as const).includes(value as 4); }",
        expectedRule: "dnd(asserted-membership)",
      },
      { code: "export const value: unknown = undefined;" },
    ];
    try {
      const probes = cases.map((probe, index) => {
        const parent = join(directory, String(index));
        mkdirSync(parent);
        const path = join(parent, basename(filePath));
        writeFileSync(path, probe.code);
        return { ...probe, path };
      });
      for (const { path, expectedRule } of probes) {
        const result = lintLive(readFileSync(path, "utf8"), path);
        const policyErrors = result.diagnostics.filter((item) =>
          [
            "typescript(no-explicit-any)",
            "standard-policy(double-assertion)",
            "dnd(asserted-membership)",
          ].includes(item.code),
        );
        assert.deepEqual(
          policyErrors.map((item) => item.code),
          expectedRule === undefined ? [] : [expectedRule],
          JSON.stringify(result),
        );
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
}

function implicitAnyDiagnostics(configPath, cliOptions, sourceText) {
  const api = new API();
  const directory = mkdtempSync(join(root, ".scratch-type-probe-"));
  const fixture = join(directory, "fixture.ts");
  let program;
  try {
    const config = api.parseConfigFile(configPath);
    assert.equal(config.errors.length, 0, JSON.stringify(config.errors));
    writeFileSync(fixture, sourceText);
    program = api.createProgram([fixture], {
      ...config.options,
      ...cliOptions,
      noEmit: true,
      noLib: true,
      types: [],
      incremental: false,
      composite: false,
    });
    return program.getSemanticDiagnostics().filter(({ code }) => code === 7006);
  } finally {
    program?.dispose();
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

for (const directory of readdirSync(join(root, "packages"), {
  withFileTypes: true,
})) {
  if (!directory.isDirectory()) continue;
  const configPath = join(root, "packages", directory.name, "tsconfig.json");
  if (!existsSync(configPath)) continue;
  test(`the actual ${directory.name} compiler options reject implicit any`, () => {
    const manifest = JSON.parse(
      readFileSync(
        join(root, "packages", directory.name, "package.json"),
        "utf8",
      ),
    );
    const command = manifest.scripts.typecheck
      .split("&&")
      .at(-1)
      .trim()
      .split(/\s+/);
    assert.equal(
      command[0],
      "tsc",
      "Resolve the effective compiler invocation before testing its options.",
    );
    const cliApi = new API();
    const cli = cliApi.parseCommandLine(
      command.slice(1).filter((argument) => argument !== "--singleThreaded"),
    );
    cliApi.close();
    assert.equal(cli.errors.length, 0, JSON.stringify(cli.errors));
    const actualConfig =
      cli.options.project === undefined
        ? configPath
        : resolve(root, "packages", directory.name, cli.options.project);
    const rejected = implicitAnyDiagnostics(
      actualConfig,
      cli.options,
      "export function probe(value) { return value; }",
    );
    assert.equal(
      rejected.length,
      1,
      "Expected TS7006 for an untyped parameter.",
    );
    assert.match(JSON.stringify(rejected[0]), /value/);
    assert.equal(
      implicitAnyDiagnostics(
        actualConfig,
        cli.options,
        "export function probe(value: unknown) { return value; }",
      ).length,
      0,
    );
  });
}
