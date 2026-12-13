const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  createGeneratedMarkdownSnapshots,
} = require("./generated-markdown-snapshots.cjs");

function runSelfTest() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "generated-markdown-"));
  const receiptPath = path.join(root, "reports.sha256");
  const report = path.join(root, "plans", "REPORT.md");
  const text = "# Fixture\n\n| Fact | Value |\n| --- | --- |\n| α | 2 |\n";
  const emit = (options = {}, entries = [[report, text]]) => {
    const snapshot = createGeneratedMarkdownSnapshots({
      root,
      receiptPath,
      write: false,
      render: false,
      ...options,
    });
    for (const [name, contents] of entries) snapshot.record(name, contents);
    return snapshot.finish();
  };
  try {
    assert.equal(emit().length, 1, "missing receipt must fail");
    assert.deepEqual(emit({ write: true }), []);
    assert.equal(
      fs.existsSync(report),
      false,
      "normal generation must not recreate Markdown",
    );
    const original = fs.readFileSync(receiptPath, "utf8");
    assert.equal(
      original,
      `${createHash("sha256").update(text, "utf8").digest("hex")}  plans/REPORT.md\n`,
    );
    assert.deepEqual(emit(), []);
    for (const entries of [
      [[report, text + "\n"]],
      [],
      [[report + ".renamed", text]],
      [
        [report, text],
        [path.join(root, "ADDED.md"), "new\n"],
      ],
    ]) {
      assert.equal(
        emit({}, entries).length,
        1,
        "changed bytes or report membership must fail",
      );
      assert.equal(
        fs.readFileSync(receiptPath, "utf8"),
        original,
        "checks must not rewrite expected receipts",
      );
    }
    assert.throws(
      () =>
        emit({}, [
          [report, text],
          [report, text],
        ]),
      /Duplicate/,
    );
    assert.deepEqual(emit({ render: true }), []);
    assert.equal(
      fs.readFileSync(report, "utf8"),
      text,
      "on-demand Markdown retains exact UTF-8 bytes",
    );
    fs.writeFileSync(receiptPath, "corrupted\n");
    assert.equal(emit().length, 1, "corrupted receipt must fail");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

if (require.main === module) {
  runSelfTest();
  console.log("Generated Markdown snapshots self-test OK.");
}
module.exports = { runSelfTest };
