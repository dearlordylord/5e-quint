import assert from "node:assert/strict";
import { test } from "node:test";
import { typecheckPlan, weakenedOptions } from "./typecheck-workspace.mjs";

const compilerOptions = {
  strict: true,
  exactOptionalPropertyTypes: true,
  noUnusedLocals: true,
  lib: ["ES2022"],
};
const shared = { include: ["packages/core/**/*.ts"], compilerOptions };
const core = {
  name: "core",
  directory: "packages/core",
  compilerOptions: { ...compilerOptions, noUnusedLocals: false },
};
const app = {
  name: "app",
  directory: "packages/app",
  compilerOptions: { ...compilerOptions, lib: ["ES2022", "DOM"] },
};

test("a package outside the shared program is checked alone", () => {
  assert.deepEqual(typecheckPlan(shared, [core, app]), { alone: [app] });
});
test("a package with a stricter option is rejected", () => {
  const stricter = {
    ...core,
    compilerOptions: { ...compilerOptions, noUncheckedIndexedAccess: true },
  };
  assert.throws(
    () => typecheckPlan(shared, [stricter]),
    /core is stricter than tsconfig\.workspace\.json/u,
  );
});
test("browser globals cannot enter the shared program", () => {
  assert.deepEqual(weakenedOptions(compilerOptions, app.compilerOptions), [
    "lib",
  ]);
});
test("the shared program may add strictness but not skip declaration checks", () => {
  assert.deepEqual(
    weakenedOptions(compilerOptions, { strict: true, lib: ["ES2022"] }),
    [],
  );
  assert.deepEqual(weakenedOptions({ skipLibCheck: true }, {}), [
    "skipLibCheck",
  ]);
});
test("partial or unknown package includes are rejected", () => {
  for (const pattern of ["packages/core/src/**/*.ts", "packages/gone/**/*.ts"])
    assert.throws(() =>
      typecheckPlan({ include: [pattern], compilerOptions }, [core]),
    );
});
