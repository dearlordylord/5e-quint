import type { ClassName } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { syntheticClassFeatureForTest } from "./battle-runtime.test-support.ts";
import { characterUnitProcedureBindings } from "./character-execution-admission.ts";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import { CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE } from "./unit-feature-support.ts";

const CLASS_LEVELS = [{ className: "cleric", level: 7 }] as const;
const TARGET_HP = 30;

/**
 * A synthetic record shaped like Blessed Strikes: one option adds the Wisdom
 * modifier to the damage of Cleric cantrips, the other is passive.
 */
function chosenFeatureRecord(): Extract<
  UnitRecord,
  { readonly kind: "class_feature" }
> {
  const record = decodeUnitRecordSync({
    id: "synthetic_cantrip_potency_feature",
    kind: "class_feature",
    name: "Synthetic Cantrip Potency Feature",
    className: "cleric",
    acquiredAtLevel: 7,
    provenance: {
      kind: "synthetic-test",
      section: "battle class cantrip damage modifier fixture",
    },
    mechanics: {
      family: "class_feature_acquisition_choice",
      choiceKey: "synthetic_cantrip_potency_feature",
      timing: "class_feature_acquisition",
      options: [
        {
          id: "synthetic_potency",
          displayName: "Synthetic Potency",
          mechanics: {
            family: "class_cantrip_damage_ability_modifier",
            cantripSourceClassName: "cleric",
            ability: "wis",
          },
        },
        {
          id: "synthetic_study",
          displayName: "Synthetic Study",
          mechanics: { family: "passive", grants: [] },
        },
      ],
    },
  });
  if (record.kind !== "class_feature") {
    throw new Error("Expected a synthetic class feature record.");
  }
  return record;
}

/**
 * A Cleric 7 with Wisdom 16 (+3) who chose the cantrip damage option, casting
 * through the named class's spellcasting (a level in it if it is not Cleric).
 */
function potencyCaster(spellcastingClassName: ClassName) {
  const potency = syntheticClassFeatureForTest(
    chosenFeatureRecord(),
    CLASS_LEVELS,
    { kind: "classFeatureOption", optionId: "synthetic_potency" },
  );
  return {
    potency,
    session: spellBattle({
      cantrips: [spellRecord(sacredFlameUnitId)],
      casterClassLevels:
        spellcastingClassName === "cleric"
          ? CLASS_LEVELS
          : [...CLASS_LEVELS, { className: spellcastingClassName, level: 1 }],
      casterSpellcastingSourceClassName: spellcastingClassName,
      casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
      casterUnitRefs: [potency.unitRef],
      casterUnitFeatures: [potency.feature],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    }),
  };
}

/** Sacred Flame on a failed save, with both d8s rolling 4. */
function targetHpAfterFailedSacredFlame(
  session: ReturnType<typeof potencyCaster>["session"],
): number {
  const act = spellAct({ session, spellId: sacredFlameUnitId });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    sacredFlameUnitId,
    spellCasterId,
    spellTargetId,
  );
  const saveFill = savingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    ),
    [{ targetId: spellTargetId, succeeded: false, withoutRoll: true as const }],
  );
  const damageRoll = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  const resolved = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      targetFill,
      saveFill,
      damageRollFillWithGroups(damageRoll, [[4, 4]]),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Sacred Flame to resolve.");
  }
  return Number(requireCombatant(resolved.state, spellTargetId).hp);
}

describe("battle runtime: ability modifier added to a class's cantrip damage", () => {
  test("runs the chosen option as the caster's cantrip damage modifier", () => {
    const { potency, session } = potencyCaster("cleric");

    expect(potency.unitRef.unit).toMatchObject({
      mechanics: { family: "class_cantrip_damage_ability_modifier" },
    });
    expect(potency.unitRef.supportProfiles).toContainEqual({
      kind: CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE,
      classCantripDamageModifier: { className: "cleric", ability: "wis" },
    });
    const caster = requireCombatant(session.state, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    expect(
      characterUnitProcedureBindings(caster.origin.execution).filter(
        ({ procedure }) =>
          procedure.kind === "unitFeature" &&
          procedure.execution.kind === "classCantripDamageModifier",
      ),
    ).toHaveLength(1);
  });

  test("adds the Wisdom modifier to the damage of a Cleric cantrip", () => {
    // 2d8 at character level 7, rolled as 4 + 4, plus Wisdom +3.
    expect(
      targetHpAfterFailedSacredFlame(potencyCaster("cleric").session),
    ).toBe(TARGET_HP - 11);
  });

  test("adds nothing to a cantrip cast through another class's spellcasting", () => {
    // Character level 8 still rolls 2d8.
    expect(
      targetHpAfterFailedSacredFlame(potencyCaster("wizard").session),
    ).toBe(TARGET_HP - 8);
  });
});
