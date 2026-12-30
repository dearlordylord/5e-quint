// Which readers native code has for the same records: the spell procedures that
// admit the mechanics, and the support profiles of everything else. Some features
// are read in other places, so a Unit without a reader here may still be played.
// Run: pnpm exec tsx native.ts
import { Result } from "effect";

import { registeredSpellProcedureDeclarations } from "../../../../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "../../../../../../packages/battle-runtime/src/procedure-admission/spell-definition-rule-facts.ts";
import { battleUnitSupportProfilesForUnit } from "../../../../../../packages/battle-runtime/src/unit-feature-support.ts";
import { catalog, thirtyOne, unitOf } from "./records";

const readers = new Map<string, readonly string[]>();
for (const id of new Set([...thirtyOne, ...catalog])) {
  const unit: any = unitOf(id);
  if (unit.kind === "spell") {
    const source: any = {
      mechanics: unit.mechanics,
      spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(unit.mechanics),
    };
    readers.set(
      id,
      Object.entries(registeredSpellProcedureDeclarations()).flatMap(
        ([procedure, { admission }]: [string, any]) =>
          admission.kind === "authored" &&
          admission.admitMechanics(source).tag === "supported"
            ? [procedure]
            : [],
      ),
    );
    continue;
  }
  const levels = unit.className
    ? [{ className: unit.className, level: 5 }]
    : [];
  const read: any = battleUnitSupportProfilesForUnit({
    unit,
    classLevels: levels as never,
  });
  readers.set(
    id,
    Result.isFailure(read)
      ? []
      : read.success.map((one: any) =>
          typeof one === "string" ? one : one.kind,
        ),
  );
}
const found = catalog.filter((id) => readers.get(id)!.length > 0);
const users = new Map<string, number>();
for (const id of found)
  for (const reader of readers.get(id)!)
    users.set(reader, (users.get(reader) ?? 0) + 1);
for (const id of thirtyOne)
  console.log(`${id}: ${readers.get(id)!.join(", ") || "read elsewhere"}`);
const many = [...users].filter(([, count]) => count > 1);
console.log(
  `${users.size} readers for ${found.length} of ${catalog.length} records, ${users.size - many.length} of them for one record`,
);
console.log(
  `the most used: ${many
    .toSorted(([, one], [, other]) => other - one)
    .slice(0, 6)
    .map(([name, count]) => `${name} ${count}`)
    .join(", ")}`,
);
