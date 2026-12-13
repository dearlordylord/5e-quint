import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { workspacePrivateManifestIssues } from "./workspace-private-manifests.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "dnd-private-manifests-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "packages"));
  writeFileSync(
    join(root, "pnpm-workspace.yaml"),
    'packages:\n  - "packages/**"\n',
  );
  return root;
}

function manifest(root, path, value) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), JSON.stringify(value));
}

test("root and every internal package require literal private true", (t) => {
  const root = fixture(t);
  manifest(root, "package.json", {});
  manifest(root, "packages/runtime/package.json", {
    private: false,
    dndWorkspacePackageKind: "production",
  });
  manifest(root, "packages/prototype/package.json", {
    private: "true",
    dndWorkspacePackageKind: "throwawayPrototype",
  });
  manifest(root, "packages/unclassified/package.json", {});
  assert.deepEqual(workspacePrivateManifestIssues(root), [
    "package.json",
    "packages/prototype/package.json",
    "packages/runtime/package.json",
    "packages/unclassified/package.json",
  ]);
  for (const path of workspacePrivateManifestIssues(root)) {
    manifest(root, path, { private: true });
  }
  assert.deepEqual(workspacePrivateManifestIssues(root), []);
});

test("distribution inputs and nested dependencies are outside internal manifest scope", (t) => {
  const root = fixture(t);
  manifest(root, "package.json", { private: true });
  manifest(root, "packages/runtime/package.json", { private: true });
  for (const path of [
    "distribution/sdk/package.json",
    "distribution/mcp/package.json",
    "packages/runtime/node_modules/dependency/package.json",
  ]) {
    manifest(root, path, { private: false });
  }
  mkdirSync(join(root, "packages", "not-a-package"));
  assert.deepEqual(workspacePrivateManifestIssues(root), []);
});

test("uses pnpm membership for nested packages, other roots and exclusions", (t) => {
  const root = fixture(t);
  writeFileSync(
    join(root, "pnpm-workspace.yaml"),
    'packages:\n  - "packages/nested/*"\n  - "modules/*"\n  - "!modules/excluded"\n',
  );
  manifest(root, "package.json", { private: true });
  manifest(root, "packages/nested/runtime/package.json", { private: false });
  manifest(root, "modules/library/package.json", { private: "true" });
  manifest(root, "modules/excluded/package.json", { private: false });
  manifest(root, "packages/outside/package.json", { private: false });
  assert.deepEqual(workspacePrivateManifestIssues(root), [
    "modules/library/package.json",
    "packages/nested/runtime/package.json",
  ]);
  manifest(root, "modules/library/package.json", { private: true });
  manifest(root, "packages/nested/runtime/package.json", { private: true });
  assert.deepEqual(workspacePrivateManifestIssues(root), []);
});

test("failed workspace discovery is not treated as an empty private workspace", (t) => {
  const root = fixture(t);
  manifest(root, "package.json", { private: true });
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: [\n");
  assert.throws(() => workspacePrivateManifestIssues(root));
});
