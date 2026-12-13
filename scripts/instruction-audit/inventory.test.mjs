import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { inventory } from "./inventory.mjs";

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "instruction-inventory-"));
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  execFileSync("git", ["init", "--quiet", root]);
  try {
    run({ root, write });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("discovers ignored controls, untracked docs, and alias identity", () => {
  fixture(({ root, write }) => {
    const content = "# Rules\n\nUse café.\nKeep context.\n\nAnother claim.\n";
    write("CLAUDE.md", content);
    write(".gitignore", "AGENTS.local.md\n.agents/\n.cursor/\nprivate/\n");
    write("AGENTS.local.md", "Local judgment.\n");
    write(".agents/skills/example/SKILL.md", "Skill.\n");
    write(".cursor/rules/project.mdc", "Cursor rule.\n");
    write(".cursorrules", "Classic cursor rule.\n");
    write("docs/architecture.mdx", "Untracked architecture.\n");
    write("private/secret.md", "Ignored ordinary document.\n");
    symlinkSync("CLAUDE.md", join(root, "AGENTS.md"));
    execFileSync("git", ["add", "CLAUDE.md", "AGENTS.md", ".gitignore"], {
      cwd: root,
    });
    const result = inventory(root);
    assert.deepEqual(
      result.files.map((file) => file.path),
      [
        ".agents/skills/example/SKILL.md",
        ".cursor/rules/project.mdc",
        ".cursorrules",
        "AGENTS.local.md",
        "AGENTS.md",
        "CLAUDE.md",
        "docs/architecture.mdx",
      ],
    );
    assert.deepEqual(
      result.metadataOnlyFiles.map((file) => file.path),
      ["private/secret.md"],
    );
    assert.equal(
      result.metadataOnlyFiles[0].metadataOnlyReason,
      "ignored-ordinary-document",
    );
    assert.equal(
      result.metadataOnlyFiles[0].bytes,
      Buffer.byteLength("Ignored ordinary document.\n"),
    );
    assert.equal("claimCandidates" in result.metadataOnlyFiles[0], false);
    const alias = result.files.find((file) => file.path === "AGENTS.md");
    assert.equal(alias.tracked, true);
    assert.equal(alias.aliasOf, "CLAUDE.md");
    assert.equal(alias.linkTarget, "CLAUDE.md");
    assert.equal(alias.bytes, Buffer.byteLength(content));
    assert.equal(
      alias.sha256,
      createHash("sha256").update(content).digest("hex"),
    );
    assert.deepEqual(alias.claimCandidates, [
      { startLine: 1, endLine: 1, text: "# Rules", classification: "pending" },
      {
        startLine: 3,
        endLine: 4,
        text: "Use café.\nKeep context.",
        classification: "pending",
      },
      {
        startLine: 6,
        endLine: 6,
        text: "Another claim.",
        classification: "pending",
      },
    ]);
    assert.equal(
      result.files.find((file) => file.path === "AGENTS.local.md").tracked,
      false,
    );
    assert.deepEqual(inventory(root), result);
  });
});

test("lists reference and generated metadata but skips dependencies and Git", () => {
  fixture(({ root, write }) => {
    for (const path of [
      "node_modules/tool/SKILL.md",
      ".scratch/project/.venv/lib/python3.11/site-packages/typer/.agents/SKILL.md",
      ".scratch/project/uv-cache/tool/.agents/SKILL.md",
      "venv/library/README.md",
      "site-packages/tool/README.md",
      ".audit/notes.md",
      ".scratch/source/README.md",
      ".artifacts/review.md",
      ".references/srd/README.md",
      "dist/README.md",
      "scripts/raw-swarm/out/notes.md",
      ".git/cache/AGENTS.md",
    ])
      write(path, "Excluded.\n");
    write("docs/README.md", "Included.\n");
    execFileSync("git", ["add", "dist/README.md", "docs/README.md"], {
      cwd: root,
    });
    const result = inventory(root);
    assert.deepEqual(
      result.files.map((file) => file.path),
      ["docs/README.md"],
    );
    assert.deepEqual(
      result.metadataOnlyFiles.map((file) => file.path),
      [
        ".artifacts/review.md",
        ".audit/notes.md",
        ".references/srd/README.md",
        ".scratch/source/README.md",
        "dist/README.md",
        "scripts/raw-swarm/out/notes.md",
      ],
    );
    assert.ok(
      result.metadataOnlyFiles.every(
        (file) =>
          file.bytes > 0 &&
          file.sha256.length === 64 &&
          !("claimCandidates" in file),
      ),
    );
    assert.equal(
      result.metadataOnlyFiles.find(
        (file) => file.path === ".references/srd/README.md",
      ).pathRole,
      "reference",
    );
    assert.equal(
      result.metadataOnlyFiles.find(
        (file) => file.path === ".artifacts/review.md",
      ).pathRole,
      "generated-or-output",
    );
    assert.equal(result.files[0].pathRole, "authored-candidate");
    assert.equal(result.totals.discoveredFiles, 7);
  });
});

test("does not follow directory symlinks or read external targets", () => {
  fixture(({ root, write }) => {
    write("docs/file.md", "Included.\n");
    symlinkSync("docs", join(root, "linked-docs"));
    symlinkSync("/etc/hosts", join(root, "external.md"));
    symlinkSync("missing.md", join(root, "broken.md"));
    const files = inventory(root).files;
    assert.equal(
      files.some((file) => file.path.startsWith("linked-docs/")),
      false,
    );
    assert.equal(
      files.find((file) => file.path === "external.md").status,
      "excluded-external-target",
    );
    assert.equal(
      files.find((file) => file.path === "broken.md").status,
      "unreadable",
    );
  });
});

test("keeps fenced blocks together across blank lines", () => {
  fixture(({ root, write }) => {
    write(
      "spec.md",
      "Intro.\n\n```ts\nconst x = 1;\n\n// example\n```\n\nAfter.\n",
    );
    const candidates = inventory(root).files[0].claimCandidates;
    assert.equal(candidates.length, 3);
    assert.equal(candidates[1].startLine, 3);
    assert.equal(candidates[1].endLine, 7);
    assert.match(candidates[1].text, /\n\n/);
    assert.ok(
      candidates.every((candidate) => candidate.classification === "pending"),
    );
  });
});

test(
  "reports direct and aliased FIFOs without opening them",
  { skip: process.platform === "win32" },
  () => {
    fixture(({ root }) => {
      execFileSync("mkfifo", [join(root, "AGENTS.local.md")]);
      symlinkSync("AGENTS.local.md", join(root, "fifo-alias.md"));
      const execution = spawnSync(
        process.execPath,
        [fileURLToPath(new URL("./inventory.mjs", import.meta.url)), root],
        {
          encoding: "utf8",
          timeout: 2000,
        },
      );
      assert.ifError(execution.error);
      assert.equal(execution.status, 0, execution.stderr);
      const result = JSON.parse(execution.stdout);
      assert.equal(result.files.length, 2);
      assert.ok(
        result.files.every((file) => file.status === "unsupported-file-kind"),
      );
      const alias = result.files.find((file) => file.path === "fifo-alias.md");
      assert.equal(alias.linkTarget, "AGENTS.local.md");
      assert.equal(alias.aliasOf, "AGENTS.local.md");
      assert.equal("bytes" in alias, false);
    });
  },
);
