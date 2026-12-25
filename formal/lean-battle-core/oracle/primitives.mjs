// Quint function versus Lean function on the same table of inputs.
// Usage: node primitives.mjs <production repo> <oracle-primitives binary>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const [repo, leanBinary, ...only] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const ruleCore = path.join(repo, "packages/shared-algebras/proofs/rule-core");
const primitives = JSON.parse(fs.readFileSync(path.join(here, "primitives.json"), "utf8"))
  .filter((p) => !only.length || only.includes(p.name));

const product = (inputs) => Object.entries(inputs).reduce(
  (rows, [key, values]) => rows.flatMap((row) => values.map((v) => ({ ...row, [key]: v }))), [{}]);
const quintValue = (v) => (typeof v === "number" && v < 0 ? `(${v})` : String(v));

/** All rows of a table in one REPL call. The rows are data and the expression stands there once,
because parsing one copy per row took minutes. */
function quint({ file, module, inputs, quint: template }, rows) {
  const keys = Object.keys(inputs);
  // A second element keeps a row of one input a tuple.
  const data = rows.map((row) => `(${[...keys.map((k) => quintValue(row[k])), 0].join(", ")})`);
  const body = template.replace(/\$(\w+)/g, (_, key) => `row._${keys.indexOf(key) + 1}`);
  const expression = `[${data.join(", ")}].foldl([], (results, row) => results.append({ ${body} }))`;
  return new Promise((resolve, reject) => {
    const child = spawn("quint", ["-r", `${path.join(ruleCore, file)}::${module}`], { cwd: os.tmpdir() });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", reject);
    child.on("close", () => {
      // The REPL prints `>>> [(1, true), ...]`, over several lines when it is long.
      const text = out.slice(out.indexOf(">>>") + 3).replace(/>>>[\s\S]*$/, "").trim();
      try {
        resolve(JSON.parse(text.replaceAll("(", "[").replaceAll(")", "]").replace(/,\s*\]/g, "]")).map((r) => [r].flat()));
      } catch {
        reject(new Error(`Quint: ${out.slice(0, 600)}`));
      }
    });
    child.stdin.end(`${expression}\n`);
  });
}

const tables = primitives.map((p) => ({ name: p.name, rows: product(p.inputs) }));
const tableFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "oracle-")), "table.json");
fs.writeFileSync(tableFile, JSON.stringify(tables));
const lean = execFileSync(leanBinary, [tableFile], { encoding: "utf8" }).trim().split("\n").map((l) => JSON.parse(l));

const counts = { ok: 0, DIFF: 0, SKIP: 0 };
await Promise.all(primitives.map(async (p, i) => {
  const { rows } = tables[i], started = performance.now();
  let status = "ok", note = "";
  try {
    if (!lean[i]) throw new Error("no Lean function with this name");
    const expected = await quint(p, rows);
    if (expected.length !== rows.length) throw new Error(`Quint answered ${expected.length} of ${rows.length} rows`);
    const bad = rows.flatMap((_, k) => (JSON.stringify(expected[k]) === JSON.stringify(lean[i][k]) ? [] : [k]));
    if (bad.length) {
      status = "DIFF";
      note = `${bad.length} rows, first ${JSON.stringify(rows[bad[0]])}: Quint ${JSON.stringify(expected[bad[0]])} Lean ${JSON.stringify(lean[i][bad[0]])}`;
    }
  } catch (e) {
    [status, note] = ["SKIP", e.message];
  }
  counts[status]++;
  const ms = `${Math.round(performance.now() - started)} ms`;
  console.log(`${status.padEnd(5)} ${`quint:${p.name}`.padEnd(28)} ${`${rows.length} rows, ${ms}`.padEnd(24)} ${note}`);
}));
console.log(`primitives: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", ")}`);
process.exitCode = counts.DIFF || counts.SKIP ? 1 : 0; // without a working Quint nothing is compared
