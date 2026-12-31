// The kernel can't reach around its interface: by its imports, by what it is
// given, and by the words in it.
import { readFileSync } from "node:fs";
import { documents } from "../prototype/table";
import { battleWith } from "./fake-host";
import type { Host } from "./host";
import { asCore, criticalSave, nativeArmorClassAgrees } from "./judges";
import { kernelOf } from "./kernel";

const code = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8");

export function checkBoundary() {
  const checked: { line: string; problem: string | undefined }[] = [];
  const report = (ok: boolean, line: string, seen: unknown = "") =>
    checked.push({ line, problem: ok ? undefined : `${line}: ${seen}` });

  const imports = [
    ...code("kernel.ts").matchAll(/import (type )?[^;]*? from "([^"]+)"/g),
  ]
    .filter(([, isType]) => !isType)
    .map(([, , module]) => module);
  report(
    String(imports) === "../prototype/identity,./host",
    "the kernel imports only names and the interface",
    imports,
  );

  let host: Host<unknown> | undefined;
  const watched = battleWith((rules, given) => {
    host = given as Host<unknown>;
    return kernelOf(rules, given);
  });
  const save = criticalSave(asCore(kernelOf), "shield-leaves-nothing-to-dodge");
  watched.look(save, "rogue");
  const members = Object.keys(host!);
  report(members.length === 13, "it is given 13 operations", members);
  const values = Object.values(host!).filter(
    (one) => typeof one !== "function",
  );
  report(values.length === 0, "and no value beside them", values);
  const [first] = host!.rulesInForce();
  report(
    Object.isFrozen(host) && Object.isFrozen(first),
    "it can change neither them nor a rule that it was shown",
  );
  report(
    !Object.hasOwn(first, "until") && !Object.hasOwn(first, "concentration"),
    "and is not told how long the rule lasts",
  );

  const names = [...documents.values()].flatMap(({ id, name }: any) => [
    id,
    name,
  ]);
  for (const file of ["kernel.ts", "host.ts", "fake-host.ts", "native.ts"]) {
    const known = names.filter((name) => code(file).includes(name));
    report(known.length === 0, `${file} names no rule`, known);
  }
  report(
    !/kernel|rules\.get|decode/.test(
      code("native.ts").replaceAll(/^\s*(\/\/|\/?\*).*$/gm, ""),
    ),
    "a later native attack has neither the kernel nor a rule",
  );
  const differ = nativeArmorClassAgrees(asCore(kernelOf), save);
  report(differ.length === 0, "the battle's own Armor Class agrees", differ);
  return checked;
}
