// Which of its own readers native code uses for the same records.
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
  let read: any;
  try {
    read = battleUnitSupportProfilesForUnit({
      unit,
      classLevels: levels as never,
    });
  } catch (error) {
    readers.set(id, [`error ${error}`]);
    continue;
  }
  readers.set(
    id,
    Result.isFailure(read)
      ? []
      : read.success.map((one: any) =>
          typeof one === "string" ? one : one.kind,
        ),
  );
}
for (const id of [...new Set([...thirtyOne, ...catalog])])
  console.log(id, readers.get(id)!.join(", ") || "-");
