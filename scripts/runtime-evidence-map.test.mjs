import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  repositoryPaths,
  runtimeEvidenceForPaths,
} from "./runtime-evidence-map.mjs";

const matrix = JSON.parse(
  readFileSync(
    new URL("../plans/rules-kernel-coverage/matrix.json", import.meta.url),
    "utf8",
  ),
);
const runtimePath =
  "packages/battle-runtime/src/battle-reducer/movement-procedures.ts";

test("reverse join returns every declared obligation and its exact evidence routes", () => {
  const [result] = runtimeEvidenceForPaths(matrix, [runtimePath, runtimePath]);
  assert.equal(result.kind, "mapped");
  const expected = matrix.obligations.filter((row) =>
    row.runtimeOwners.includes(runtimePath),
  );
  assert.ok(expected.length > 1);
  assert.deepEqual(
    result.obligations,
    expected.map(({ id, status, qntOwners, parityWitnesses }) => ({
      id,
      status,
      qntOwners,
      parityWitnesses,
    })),
  );
  assert.ok(result.obligations.some((row) => row.parityWitnesses.length > 0));
});

test("removing an actual owner mapping produces an explicit unmapped finding", () => {
  const removed = {
    ...matrix,
    obligations: matrix.obligations.map((row) => ({
      ...row,
      runtimeOwners: row.runtimeOwners.filter((owner) => owner !== runtimePath),
    })),
  };
  assert.deepEqual(runtimeEvidenceForPaths(removed, [runtimePath]), [
    { kind: "unmapped", runtimePath },
  ]);
});

test("path boundary normalizes repository files and rejects outside paths and flags", () => {
  assert.deepEqual(repositoryPaths("/repo", ["./packages/a.ts"]), [
    "packages/a.ts",
  ]);
  for (const inputs of [
    [],
    ["../escape.ts"],
    ["/outside.ts"],
    ["--base"],
    ["."],
  ]) {
    assert.throws(() => repositoryPaths("/repo", inputs));
  }
});
