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
import { ESLint } from "eslint";
import ts from "typescript";

const root = fileURLToPath(new URL("../../", import.meta.url));
const eslint = new ESLint({ cwd: root });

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
        expectedRule: "@typescript-eslint/no-explicit-any",
      },
      {
        code: "export const value = undefined as unknown as string;",
        expectedRule: "no-restricted-syntax",
      },
      {
        code: "export function supported(value: number): value is 4 { return ([4] as const).includes(value as 4); }",
        expectedRule: "dnd/asserted-membership",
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
        const [result] = await eslint.lintFiles([path]);
        assert.equal(
          result.fatalErrorCount,
          0,
          JSON.stringify(result.messages),
        );
        const policyErrors = result.messages.filter(
          ({ ruleId, severity }) =>
            severity === 2 &&
            (ruleId === "@typescript-eslint/no-explicit-any" ||
              ruleId === "no-restricted-syntax" ||
              ruleId === "dnd/asserted-membership"),
        );
        assert.deepEqual(
          policyErrors.map(({ ruleId }) => ruleId),
          expectedRule === undefined ? [] : [expectedRule],
          JSON.stringify(result.messages),
        );
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
}

function implicitAnyDiagnostics(configPath, cliOptions, sourceText) {
  const config = ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(
          ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
        );
      },
    },
  );
  assert(config, configPath);
  assert.equal(
    config.errors.length,
    0,
    ts.formatDiagnostics(config.errors, {
      getCanonicalFileName: (path) => path,
      getCurrentDirectory: () => root,
      getNewLine: () => "\n",
    }),
  );
  const options = {
    ...config.options,
    ...cliOptions,
    noEmit: true,
    noLib: true,
    lib: undefined,
    types: [],
    incremental: false,
    composite: false,
  };
  const fixture = join(root, "__instruction_type_probe__.ts");
  const source = ts.createSourceFile(
    fixture,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
  );
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (path) => (path === fixture ? source : undefined);
  const program = ts.createProgram([fixture], options, host);
  return program
    .getSemanticDiagnostics(source)
    .filter(({ code }) => code === 7006);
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
    const cli = ts.parseCommandLine(
      command.slice(1).filter((argument) => argument !== "--singleThreaded"),
    );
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
    assert.match(
      ts.flattenDiagnosticMessageText(rejected[0].messageText, "\n"),
      /value/,
    );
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
