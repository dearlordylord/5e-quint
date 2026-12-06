const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { performance } = require("node:perf_hooks");
const [beforeRoot, currentRoot = process.cwd()] = process.argv.slice(2);
if (!beforeRoot)
  throw new Error(
    "Usage: node benchmark-generated-reports.cjs <before-checkout> [current-checkout]",
  );
const source = path.resolve(currentRoot);
const original = JSON.parse(
  fs.readFileSync(
    path.join(
      source,
      "scripts/instruction-audit/generated-report-migration.json",
    ),
    "utf8",
  ),
);
const { execFileSync } = require("node:child_process");
const { writeOrCompare } = require(
  path.resolve(beforeRoot, "scripts/unit-profile-coverage-io.cjs"),
);
const { createGeneratedMarkdownSnapshots } = require(
  source + "/scripts/generated-markdown-snapshots.cjs",
);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "report-cost-"));
try {
  const reports = original.files.map((row) => {
    const text = execFileSync(
      "git",
      ["show", original.commit + ":" + row.path],
      { cwd: source, maxBuffer: 2000000 },
    ).toString("utf8");
    const file = path.join(root, row.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return { file, text };
  });
  const groups = [...new Set(reports.map((r) => path.dirname(r.file)))];
  for (const dir of groups)
    fs.copyFileSync(
      path.join(source, path.relative(root, dir), "generated-reports.sha256"),
      path.join(dir, "generated-reports.sha256"),
    );
  const samples = [];
  for (let pair = 1; pair <= 5; pair++)
    for (const mode of pair % 2 ? ["before", "after"] : ["after", "before"]) {
      const cpu = process.cpuUsage(),
        start = performance.now();
      if (mode === "before")
        for (const { file, text } of reports)
          writeOrCompare({ root, write: false }, file, text);
      else
        for (const dir of groups) {
          const snapshot = createGeneratedMarkdownSnapshots({
            root,
            receiptPath: path.join(dir, "generated-reports.sha256"),
            write: false,
            render: false,
          });
          for (const { file, text } of reports.filter(
            (r) => path.dirname(r.file) === dir,
          ))
            snapshot.record(file, text);
          const issues = snapshot.finish();
          if (issues.length) throw Error(issues.join("\n"));
        }
      const elapsed = performance.now() - start,
        used = process.cpuUsage(cpu);
      samples.push({
        pair,
        mode,
        wallMilliseconds: elapsed,
        cpuMilliseconds: (used.user + used.system) / 1000,
      });
    }
  console.log(
    JSON.stringify(
      {
        scope:
          "Only the exact rendered-output comparison, not report generation, source scanning, lock waits, self-tests or the complete public checks. Same process, cached input strings, warm filesystem, five alternating pairs, original 32 committed UTF-8 reports. Before uses the original real writeOrCompare; after uses current aggregate receipt implementation. No whole-check latency claim.",
        reportCount: reports.length,
        bytes: original.files.reduce((n, r) => n + r.bytes, 0),
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        samples,
      },
      null,
      2,
    ),
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
