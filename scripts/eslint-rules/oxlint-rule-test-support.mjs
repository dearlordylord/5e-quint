import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  mkdirSync,
  existsSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import plugin from "./domain-oxlint.mjs";
const root = fileURLToPath(new URL("../../", import.meta.url));
export function lintRuleWithOxlint(
  code,
  ruleName,
  file = "packages/battle-runtime/src/index.ts",
) {
  const directory = mkdtempSync(join(tmpdir(), "dnd-rule-test-"));
  const fixture = resolve(
    root,
    ruleName === "workspace-import-direction"
      ? file
      : join(dirname(file), `.domain-${process.pid}-${ruleName}.ts`),
  );
  const previous = existsSync(fixture) ? readFileSync(fixture) : undefined;
  mkdirSync(dirname(fixture), { recursive: true });
  try {
    const config = join(directory, "oxlint.json");
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "dnd",
            specifier: resolve(root, "scripts/eslint-rules/domain-oxlint.mjs"),
          },
        ],
        rules: { [`dnd/${ruleName}`]: "error" },
      }),
    );
    writeFileSync(fixture, code);
    const result = spawnSync(
      process.env.OXLINT_BINARY ?? "oxlint",
      ["-c", config, "--format", "json", fixture],
      { cwd: root, encoding: "utf8" },
    );
    assert.equal(result.error, undefined);
    assert.ok([0, 1].includes(result.status), result.stderr);
    assert.ok(result.stdout, result.stderr);
    return JSON.parse(result.stdout)
      .diagnostics.filter((item) => item.code === `dnd(${ruleName})`)
      .map((item) => {
        const messageId = Object.entries(
          plugin.rules[ruleName].meta.messages,
        ).find(([, template]) =>
          template
            .split(/\{\{.*?\}\}/)
            .every((part) => item.message.includes(part)),
        )?.[0];
        assert.ok(messageId, item.message);
        const span = item.labels[0].span;
        return {
          message: item.message,
          ruleId: `dnd/${ruleName}`,
          messageId,
          line: span.line,
          column: span.column,
        };
      });
  } finally {
    if (previous) writeFileSync(fixture, previous);
    else rmSync(fixture, { force: true });
    rmSync(directory, { recursive: true, force: true });
  }
}
