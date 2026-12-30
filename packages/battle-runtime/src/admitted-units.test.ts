// Which published Units the battle has, and by which reader. A reader that
// meets a word it doesn't know drops the Unit without an error, so a change of
// a record can cost it its place in battle unnoticed. Bane and Enthrall nearly
// went that way when their records learned to say that the caster must see the
// target. A Unit that leaves the list fails here; after a wanted change, review
// the diff that `vitest -u` makes of the list.
import { srdUnitCollection } from "@dnd/surface/surface/unit-catalog";
import { classLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { registeredSpellProcedureDeclarations } from "./battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import {
  battleUnitSupportProfilesForUnit,
  type BattleUnitSupportSource,
} from "./unit-feature-support.ts";

type Unit = (typeof srdUnitCollection.units)[number];

function readersOf(unit: Unit): readonly string[] {
  if (unit.kind === "spell") {
    const { mechanics } = unit;
    const source = {
      mechanics,
      spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
    };
    return Object.entries(registeredSpellProcedureDeclarations()).flatMap(
      ([procedure, { admission }]) =>
        admission.kind === "authored" &&
        admission.admitMechanics(source).tag === "supported"
          ? [procedure]
          : [],
    );
  }
  const profiles = battleUnitSupportProfilesForUnit({
    unit: unit as BattleUnitSupportSource,
    classLevels:
      "className" in unit
        ? [{ className: unit.className, level: classLevel(20) }]
        : [],
  });
  return Result.isFailure(profiles)
    ? []
    : profiles.success.map((profile) =>
        typeof profile === "string" ? profile : profile.kind,
      );
}

test("every published Unit that had a reader in battle still has it", async () => {
  const list = srdUnitCollection.units
    .flatMap((unit) => {
      const readers = readersOf(unit);
      return readers.length === 0 ? [] : [`${unit.id}: ${readers.join(", ")}`];
    })
    .sort();
  await expect(`${list.join("\n")}\n`).toMatchFileSnapshot(
    "./admitted-units.snap.txt",
  );
});
