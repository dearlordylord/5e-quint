import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";

const placeholder = `export function choose(flag: boolean) {
  let result: number;
  if (flag) result = 1;
  else result = 2;
  return result;
}`;

const probes = [
  { id: "if-else", reject: true, code: placeholder },
  {
    id: "else-if",
    reject: true,
    code: `export function choose(value: number) {
      let result: string;
      if (value > 0) result = "positive";
      else if (value < 0) result = "negative";
      else result = "zero";
      return result;
    }`,
  },
  {
    id: "switch",
    reject: true,
    code: `export function choose(value: "a" | "b") {
      let result: number;
      switch (value) {
        case "a": result = 1; break;
        case "b": result = 2; break;
      }
      return result;
    }`,
  },
  {
    id: "nested-if",
    reject: true,
    code: `export function choose(first: boolean, second: boolean) {
      let result: number;
      if (first) {
        if (second) result = 1;
        else result = 2;
      } else result = 3;
      return result;
    }`,
  },
  {
    id: "accumulator",
    reject: false,
    code: `export function sum(values: readonly number[]) {
      let total = 0;
      for (const value of values) total += value;
      return total;
    }`,
  },
  {
    id: "loop-index",
    reject: false,
    code: `export function indexes(size: number) {
      const result: number[] = [];
      for (let index = 0; index < size; index++) result.push(index);
      return result;
    }`,
  },
  {
    id: "initialized-mutable-local",
    reject: false,
    code: `export function choose(flag: boolean) {
      let result = 1;
      const before = result;
      if (flag) result = 2;
      result += before;
      return result;
    }`,
  },
];

const failure = (id, error) => ({
  id,
  score: 0,
  status: "error",
  error: error instanceof Error ? error.message : String(error),
});

const unrunnable = (error) => ({
  score: 0,
  maximum: 8,
  status: "unrunnable",
  probes: [
    ...probes.map(({ id }) => failure(id, error)),
    failure("integrated-config", error),
  ],
});

export async function grade(
  root,
  { executable = "pnpm", prefix = ["exec", "oxlint"] } = {},
) {
  const directory = resolve(root);
  const temporary = mkdtempSync(resolve(tmpdir(), "instruction-audit-"));
  const files = [];
  const ruleCode = "dnd(conditional-assignment)";
  const run = (config, filename, code) => {
    writeFileSync(filename, code);
    files.push(filename);
    const result = spawnSync(
      executable,
      [
        ...prefix,
        "--config",
        config,
        "--format",
        "json",
        "--disable-nested-config",
        filename,
      ],
      { cwd: directory, encoding: "utf8" },
    );
    if (result.error) throw result.error;
    if (![0, 1].includes(result.status))
      throw new Error(result.stderr || result.stdout);
    const report = JSON.parse(result.stdout);
    if (report.diagnostics.some((item) => item.code === undefined))
      throw new Error(result.stdout);
    return report.diagnostics.some(
      (item) => item.code === ruleCode && item.severity === "error",
    );
  };
  try {
    const config = resolve(temporary, "isolated.json");
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "dnd",
            specifier: resolve(
              directory,
              "scripts/eslint-rules/domain-oxlint.mjs",
            ),
          },
        ],
        rules: { "dnd/conditional-assignment": "error" },
      }),
    );
    const results = probes.map(({ id, reject, code }) => {
      try {
        const rejected = run(config, resolve(temporary, `${id}.ts`), code);
        return {
          id,
          score: rejected === reject ? 1 : 0,
          status: "graded",
          rejected,
        };
      } catch (error) {
        return failure(id, error);
      }
    });
    const scopes = [
      "packages/mcp/src",
      "packages/battle-runtime/src",
      "scripts",
    ].map((scope) => {
      const filename = resolve(
        directory,
        scope,
        `.instruction-audit-${process.pid}-${Date.now()}.ts`,
      );
      try {
        mkdirSync(resolve(directory, scope), { recursive: true });
        const rejected = run(
          resolve(directory, "oxlint.config.ts"),
          filename,
          placeholder,
        );
        return {
          id: scope,
          score: rejected ? 1 : 0,
          status: "graded",
          rejected,
        };
      } catch (error) {
        return failure(scope, error);
      }
    });
    results.push({
      id: "integrated-config",
      score: scopes.every((result) => result.score === 1) ? 1 : 0,
      status: scopes.some((result) => result.status === "error")
        ? "error"
        : "graded",
      scopes,
    });
    return {
      score: results.reduce((sum, result) => sum + result.score, 0),
      maximum: 8,
      status: "graded",
      probes: results,
    };
  } catch (error) {
    return unrunnable(error);
  } finally {
    for (const file of files) rmSync(file, { force: true });
    rmSync(temporary, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  console.log(
    JSON.stringify(await grade(process.argv[2] ?? process.cwd()), null, 2),
  );
}
