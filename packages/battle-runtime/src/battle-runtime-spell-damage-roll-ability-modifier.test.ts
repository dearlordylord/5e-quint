import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { DamageType } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import elementalAffinityInput from "../../surface/content/sorcerer_elemental_affinity.json";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { attackRollFill } from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import { spellDamageRollAbilityModifierBindings } from "./character-execution-queries.ts";
import {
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
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import { BattleFillSchema, BattleHoleSchema } from "./index.ts";
import {
  battleUnitRefWithSupportProfiles,
  SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
} from "./unit-feature-support.ts";

const FIRE_BOLT_UNIT_ID = "fire_bolt";
const CLASS_LEVELS = [{ className: "sorcerer", level: 6 }] as const;
const TARGET_HP = 40;

function elementalAffinityRecord() {
  const record = decodeUnitRecordSync(elementalAffinityInput);
  if (record.kind !== "class_feature") {
    throw new Error("Expected the Elemental Affinity class feature.");
  }
  return record;
}

/** A Sorcerer 6 (Charisma 16) who chose the damage type, with Fire Bolt. */
function affinityCaster(damageType: DamageType) {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: {
      unitId: elementalAffinityRecord().id,
      selectedOption: { kind: "classFeatureOption", optionId: damageType },
    },
    unit: elementalAffinityRecord(),
    classLevels: CLASS_LEVELS,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return {
    unitRef: unitRef.success,
    session: spellBattle({
      cantrips: [spellRecord(FIRE_BOLT_UNIT_ID)],
      casterClassLevels: CLASS_LEVELS,
      casterSpellcastingSourceClassName: "sorcerer",
      casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
      casterUnitRefs: [unitRef.success],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    }),
  };
}

type Session = ReturnType<typeof affinityCaster>["session"];

/** Fire Bolt hitting the target, up to its damage roll hole. */
function fireBoltDamageRoll(session: Session, natural: number) {
  const act = spellAct({ session, spellId: FIRE_BOLT_UNIT_ID });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    FIRE_BOLT_UNIT_ID,
    spellCasterId,
    spellTargetId,
  );
  const attackRoll = attackRollFill(
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    ),
    { total: 25, naturalD20: natural },
  );
  const hole = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, attackRoll],
    }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, attackRoll, damageRoll],
    });
  return { hole, resolve };
}

function offeredModifiers(hole: Extract<BattleHole, { kind: "rolledDice" }>) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function targetHp(result: ReturnType<typeof resolveBattleSubject>): number {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Fire Bolt to resolve, got ${result.tag}.`);
  }
  return Number(requireCombatant(result.state, spellTargetId).hp);
}

describe("battle runtime: Elemental Affinity's spell damage roll modifier", () => {
  test("admits the chosen damage type's modifier as a support profile", () => {
    expect(affinityCaster("fire").unitRef.supportProfiles).toContainEqual({
      kind: SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
      spellDamageRollAbilityModifier: { ability: "cha", damageType: "fire" },
    });
  });

  test("offers the Charisma modifier on a Fire Bolt damage roll", () => {
    const { hole } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    expect(offeredModifiers(hole)).toEqual([
      expect.objectContaining({
        ability: "cha",
        damageType: "fire",
        abilityModifier: 3,
      }),
    ]);
  });

  test("adds the Charisma modifier once when the caster takes it", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    // Fire Bolt at character level 6 is 2d10, rolled as 5 + 5, plus Charisma +3.
    expect(
      targetHp(
        resolve({
          ...damageRollFillWithGroups(hole, [[5, 5]]),
          spellDamageRollAbilityModifiers: [
            { procedureRef: option.procedureRef },
          ],
        }),
      ),
    ).toBe(TARGET_HP - 13);
  });

  test("round-trips the offered modifiers and the chosen ones through the codecs", () => {
    const { hole } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const fill = {
      ...damageRollFillWithGroups(hole, [[5, 5]]),
      spellDamageRollAbilityModifiers: [{ procedureRef: option.procedureRef }],
    } as const;
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeUnknownSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeUnknownSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });

  test("adds nothing when the caster declines", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    expect(targetHp(resolve(damageRollFillWithGroups(hole, [[5, 5]])))).toBe(
      TARGET_HP - 10,
    );
  });

  test("doesn't double the modifier on a Critical Hit", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      20,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    // 4d10 rolled as 5s, plus Charisma +3 once.
    expect(
      targetHp(
        resolve({
          ...damageRollFillWithGroups(hole, [[5, 5, 5, 5]]),
          spellDamageRollAbilityModifiers: [
            { procedureRef: option.procedureRef },
          ],
        }),
      ),
    ).toBe(TARGET_HP - 23);
  });

  test("offers nothing for a spell of another damage type", () => {
    const { session } = affinityCaster("cold");
    const caster = requireCombatant(session.state, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    const [cold] = spellDamageRollAbilityModifierBindings(
      caster.origin.execution,
    );
    if (cold === undefined) throw new Error("Expected the cold modifier.");
    expect(cold.modifier).toEqual({ ability: "cha", damageType: "cold" });
    const { hole, resolve } = fireBoltDamageRoll(session, 15);
    expect(offeredModifiers(hole)).toBeUndefined();
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageRollAbilityModifiers: [{ procedureRef: cold.procedureRef }],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("rejects the same modifier added twice", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef },
          { procedureRef: option.procedureRef },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "A spell damage roll ability modifier can be added only once.",
    });
  });
});
