import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  readFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { controls } from "./cases/controls.ts";
import { expected, here, inspect } from "./inspect.mjs";

const classProbe = process.argv.includes("--class-probe");
const probe = classProbe || process.argv.includes("--probe");
const strict = process.argv.includes("--strict");
const local = inspect();
assert.equal(local.length, Object.values(expected).flatMap(Object.keys).length);
const runtime = controls();
const root = mkdtempSync(join(tmpdir(), "bedr-hapsland-"));
const env = {
  PATH: process.env.PATH,
  LANG: "C.UTF-8",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
  REVIEW_USER_CONFIG_PATH: join(root, "user.json"),
  XDG_CONFIG_HOME: join(root, "xdg-config"),
  XDG_CACHE_HOME: join(root, "xdg-cache"),
  XDG_STATE_HOME: join(root, "xdg-state"),
  XDG_DATA_HOME: join(root, "xdg-data"),
};
const executable = process.env.BEDR_HAPSLAND_BIN ?? "hapsland";
const records = {};

function invoke(args, input) {
  const start = performance.now();
  const proc = spawnSync(
    "python3",
    [here + "offline.py", executable, ...args],
    {
      cwd: root,
      env,
      encoding: "utf8",
      input,
      timeout: 30000,
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  if (proc.error) throw proc.error;
  let output;
  try {
    output = JSON.parse(proc.stdout);
  } catch {
    output = proc.stdout.trim();
  }
  return {
    exit: proc.status,
    ms: Math.round(performance.now() - start),
    stderr: proc.stderr,
    output,
  };
}

function check(row) {
  return invoke([
    "rules",
    "check",
    "--path",
    "cases/" + row.group + ".ts",
    "--line",
    String(row.line),
    "--id",
    "bedr/" + row.group,
    "--json",
  ]);
}

function contextProbe() {
  const file = classProbe ? "cases/classes.ts" : "cases/context.ts";
  const names = classProbe ? ["classes"] : ["context", "context-helper"];
  for (const name of names) {
    copyFileSync(
      join(here, "hapsland", name + ".ts.txt"),
      join(root, "cases", name + ".ts"),
    );
  }
  const project = {
    version: 1,
    includes: [file],
    contextIncludes: ["cases/**"],
    rules: [],
  };
  const template = JSON.parse(
    readFileSync(join(here, "hapsland/payment.json"), "utf8"),
  );
  for (const [profile, requires] of [
    ["strict", template.inputs[0].requires],
    ["body", ["signature", "body"]],
  ]) {
    const rule = {
      ...template,
      id: "bedr/" + profile,
      inputs: [{ ...template.inputs[0], requires }],
    };
    const path = "rules/" + profile + ".json";
    writeFileSync(join(root, path), JSON.stringify(rule));
    project.rules.push({ path });
  }
  writeFileSync(join(root, ".hapsland.jsonc"), JSON.stringify(project));
  records.context = {};
  for (const [index, text] of readFileSync(join(root, file), "utf8")
    .split("\n")
    .entries()) {
    const name =
      /^export function (\w+)/.exec(text)?.[1] ??
      (classProbe && text.includes("currentHP():")
        ? "classMethodRoot"
        : undefined);
    if (!name) continue;
    records.context[name] = {};
    for (const profile of ["strict", "body"]) {
      const result = invoke([
        "rules",
        "check",
        "--path",
        file,
        "--line",
        String(index + 1),
        "--id",
        "bedr/" + profile,
        "--json",
      ]);
      assert.equal(result.exit, 6, JSON.stringify(result));
      assert.equal(result.output.classifierCalls, 0);
      records.context[name][profile] = result;
      console.log(
        name,
        profile,
        result.output.reason,
        result.output.relatedSources?.join(",") ?? "",
      );
    }
  }
}

try {
  const git = spawnSync("git", ["init", "-q", "--template="], {
    cwd: root,
    env,
    encoding: "utf8",
  });
  assert.equal(git.status, 0, git.stderr);
  mkdirSync(join(root, "cases"));
  mkdirSync(join(root, "rules"));
  for (const file of ["payment.ts", "lifetime.ts", "domain.ts"]) {
    copyFileSync(join(here, "cases", file), join(root, "cases", file));
  }
  for (const group of Object.keys(expected)) {
    const rule = JSON.parse(
      readFileSync(join(here, "hapsland", group + ".json"), "utf8"),
    );
    if (!strict) rule.inputs[0].requires = ["signature", "body"];
    writeFileSync(join(root, "rules", group + ".json"), JSON.stringify(rule));
  }
  copyFileSync(
    join(here, "hapsland/project.json"),
    join(root, ".hapsland.jsonc"),
  );
  copyFileSync(join(here, "hapsland/user.json"), env.REVIEW_USER_CONFIG_PATH);

  if (probe) {
    contextProbe();
  } else {
    records.version = invoke(["--version"]);
    assert.equal(records.version.exit, 0);
    records.rules = invoke(["rules", "list", "--json"]);
    assert.equal(records.rules.exit, 0, JSON.stringify(records.rules));
    records.explain = invoke([
      "rules",
      "explain",
      "--id",
      "bedr/lifetime",
      "--path",
      "cases/lifetime.ts",
      "--json",
    ]);
    assert.equal(records.explain.exit, 0, JSON.stringify(records.explain));
    records.evaluationPlan = invoke(
      ["--evaluation-plan"],
      '{"version":1,"operation":"plan"}',
    );
    records.controlledEvaluation = invoke(
      ["--evaluation-run"],
      '{"version":1,"operation":"run"}',
    );

    records.syntax = invoke(["syntax-scan", "--cwd", root]);
    assert.deepEqual(
      [
        records.syntax.exit,
        records.syntax.output.scannedFiles,
        records.syntax.output.errors,
      ],
      [0, 3, 0],
    );
    copyFileSync(
      join(here, "hapsland/malformed.ts.txt"),
      join(root, "cases/malformed.ts"),
    );
    records.syntaxPositive = invoke(["syntax-scan", "--cwd", root]);
    assert.equal(records.syntaxPositive.output.scannedFiles, 4);
    assert(records.syntaxPositive.output.errors > 0);

    records.cases = Object.fromEntries(
      local.map((row) => [row.name, check(row)]),
    );
    const positive = local.find((row) => row.name === "payViaAlias");
    const negative = local.find((row) => row.name === "payTwiceViaAlias");
    const positiveAC = local.find((row) => row.name === "readAfterShield");
    const negativeAC = local.find((row) => row.name === "readBeforeShield");
    records.timing = [];
    for (let i = 0; i < 5; i++) {
      records.timing.push(
        Object.fromEntries(
          [positive, negative, positiveAC, negativeAC].map((row) => {
            const result = check(row);
            return [
              row.name,
              {
                ms: result.ms,
                status: result.output.status,
                calls: result.output.classifierCalls,
              },
            ];
          }),
        ),
      );
    }
    records.runtime = runtime;
    records.static = local;
    console.log("case\tbug\tcustom\tHapsland\tclassifier calls\tms\truntime");
    for (const row of local) {
      const result = records.cases[row.name];
      assert.equal(result.exit, 6, JSON.stringify(result));
      assert.equal(result.output.classifierCalls, 0);
      assert.equal(
        result.output.reason,
        strict ? "missing-evidence" : "credential-missing",
      );
      if (!strict) {
        assert.equal(result.output.declaration.name, row.name);
        assert.equal(
          result.output.input.inputContract.completeness,
          "incomplete-irrelevant",
        );
      }
      assert(runtime[row.name], "Missing runtime case " + row.name);
      console.log(
        [
          row.name,
          row.bug,
          row.findings.join(",") || "—",
          result.output.reason,
          result.output.classifierCalls,
          result.ms,
          runtime[row.name].value,
        ].join("\t"),
      );
    }
    for (const [name, { value, expected }] of Object.entries(runtime))
      assert.equal(value, expected, name);
    console.log("Runtime controls matched: " + Object.keys(runtime).length);
  }
} finally {
  const outputFile = classProbe
    ? "evidence-classes.json"
    : probe
      ? "evidence-context.json"
      : strict
        ? "evidence-strict.json"
        : "evidence.json";
  writeFileSync(
    join(here, outputFile),
    JSON.stringify(records, null, 2).replaceAll(root, "<scratch>") + "\n",
  );
  rmSync(root, { recursive: true, force: true });
}
