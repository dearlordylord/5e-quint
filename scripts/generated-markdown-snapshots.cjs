const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

function createGeneratedMarkdownSnapshots({
  root,
  receiptPath,
  write,
  render,
}) {
  const digests = new Map();
  return {
    record(reportPath, text) {
      const relative = path
        .relative(root, reportPath)
        .split(path.sep)
        .join("/");
      if (
        relative.startsWith("../") ||
        path.isAbsolute(relative) ||
        /[\r\n]/.test(relative)
      ) {
        throw new Error(
          `Generated report is outside the repository: ${reportPath}`,
        );
      }
      if (digests.has(relative))
        throw new Error(`Duplicate generated report: ${relative}`);
      digests.set(
        relative,
        createHash("sha256").update(text, "utf8").digest("hex"),
      );
      if (render) {
        fs.mkdirSync(path.dirname(reportPath), { recursive: true });
        fs.writeFileSync(reportPath, text, "utf8");
      }
    },
    finish() {
      const expected = [...digests.keys()]
        .sort()
        .map((name) => `${digests.get(name)}  ${name}\n`)
        .join("");
      if (write) {
        fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
        fs.writeFileSync(receiptPath, expected, "utf8");
        return [];
      }
      const actual = fs.existsSync(receiptPath)
        ? fs.readFileSync(receiptPath, "utf8")
        : undefined;
      return actual === expected
        ? []
        : [
            `${path.relative(root, receiptPath)} is missing or stale. Regenerate the report receipts with this check's --write flag.`,
          ];
    },
  };
}

module.exports = { createGeneratedMarkdownSnapshots };
