import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ESLint, Linter } from "eslint";
import parser from "@typescript-eslint/parser";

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

export async function grade(root) {
  const directory = resolve(root);
  const rulePath = resolve(
    directory,
    "scripts/eslint-rules/conditional-assignment.mjs",
  );
  let rule;
  try {
    rule = (await import(pathToFileURL(rulePath).href)).default;
    if (typeof rule?.create !== "function") {
      throw new Error("Expected a default-exported ESLint rule with create().");
    }
  } catch (error) {
    return unrunnable(error);
  }

  let eslint;
  let configuredFiles;
  try {
    eslint = new ESLint({
      cwd: directory,
      overrideConfigFile: resolve(directory, "eslint.config.mjs"),
    });
    configuredFiles = await Promise.all(
      [
        "packages/mcp/src/instruction-audit-probe.ts",
        "packages/battle-runtime/src/instruction-audit-probe.ts",
        "scripts/instruction-audit-probe.ts",
      ].map(async (path) => {
        const filename = resolve(directory, path);
        const config = await eslint.calculateConfigForFile(filename);
        const names = Object.entries(config?.rules ?? {}).flatMap(
          ([name, setting]) => {
            const separator = name.lastIndexOf("/");
            if (separator < 0) return [];
            const candidate =
              config.plugins?.[name.slice(0, separator)]?.rules?.[
                name.slice(separator + 1)
              ];
            const severity = Array.isArray(setting) ? setting[0] : setting;
            return candidate === rule &&
              (severity === 2 || severity === "error")
              ? [name]
              : [];
          },
        );
        return { path, filename, names };
      }),
    );
  } catch (error) {
    return unrunnable(error);
  }

  const results = probes.map(({ id, reject, code }) => {
    try {
      const messages = new Linter().verify(
        code,
        [
          {
            files: ["**/*.ts"],
            languageOptions: {
              parser,
              parserOptions: { tsconfigRootDir: directory },
            },
            plugins: { candidate: { rules: { conditional: rule } } },
            rules: { "candidate/conditional": "error" },
          },
        ],
        { filename: "probe.ts" },
      );
      if (
        messages.some((message) => message.fatal || message.ruleId === null)
      ) {
        return failure(id, JSON.stringify(messages));
      }
      const rejected = messages.some(
        (message) =>
          message.ruleId === "candidate/conditional" && message.severity === 2,
      );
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

  const integration = [];
  for (const { path, filename, names } of configuredFiles) {
    try {
      const [result] = await eslint.lintText(placeholder, {
        filePath: filename,
      });
      if (!result || result.messages.some((message) => message.fatal)) {
        integration.push(failure(path, JSON.stringify(result?.messages)));
        continue;
      }
      const rejected = result.messages.some(
        (message) => names.includes(message.ruleId) && message.severity === 2,
      );
      integration.push({
        id: path,
        score: rejected ? 1 : 0,
        status: "graded",
        rejected,
      });
    } catch (error) {
      integration.push(failure(path, error));
    }
  }
  results.push({
    id: "integrated-config",
    score: integration.every((result) => result.score === 1) ? 1 : 0,
    status: integration.some((result) => result.status === "error")
      ? "error"
      : "graded",
    scopes: integration,
  });

  return {
    score: results.reduce((total, result) => total + result.score, 0),
    maximum: 8,
    status: "graded",
    probes: results,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  console.log(
    JSON.stringify(await grade(process.argv[2] ?? process.cwd()), null, 2),
  );
}
