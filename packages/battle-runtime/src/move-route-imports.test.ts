// The transaction is the only holder of a Move that names an implementation. The
// entries that choose the native damage by themselves are for callers without a
// transaction. If the transaction used one, a selected Move could fall back to
// the native writer without a sign of it.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const source = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

/** The functions of a module that choose native, by name. */
function nativeByThemselves(path: string): readonly string[] {
  return source(path)
    .split(/^(?=(?:export )?(?:function|const|class|type) )/mu)
    .flatMap((declaration) => {
      const name = /^(?:export )?(?:function|const) (\w+)/u.exec(declaration);
      return name?.[1] !== undefined &&
        declaration.includes("MoveDamageRoute.native")
        ? [name[1]]
        : [];
    });
}

const NATIVE = [
  "./battle-session-execution.ts",
  "./battle-execution-composition.ts",
  "./battle-reducer/dispatcher.ts",
].flatMap(nativeByThemselves);

const TRANSACTION = source("./battle-runtime-transaction.ts");

test("finds the entries that choose the native damage", () => {
  expect(NATIVE).toEqual(
    expect.arrayContaining([
      "resolveBattleRuntimeSubject",
      "resolveBattleRuntimeSubjectForReplay",
      "resolveBattleRuntimeInterrupt",
      "resolveBattleSubject",
      "resolveAdmittedBattleSubject",
      "completeContinuedBattleSubject",
      "resolveBattleInterrupt",
    ]),
  );
});

test("the transaction names none of them", () => {
  const words = new Set(TRANSACTION.match(/\w+/gu));
  expect(NATIVE.filter((name) => words.has(name))).toEqual([]);
  // Nor can it reach them all at once.
  expect(TRANSACTION).not.toMatch(/import \* as|from "\.\/index\.ts"/u);
});

test("the transaction chooses native only for a fall, which begins no Move", () => {
  const chosen = TRANSACTION.split(/^(?=(?:export )?function )/mu).filter(
    (declaration) => declaration.includes("MoveDamageRoute.native"),
  );
  expect(
    chosen.map((declaration) => /function (\w+)/u.exec(declaration)?.[1]),
  ).toEqual(["settleCreatureFallsRuntimeTransaction"]);
});
