// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// A persistent area's damage rolls are damage rolls of its casting: each one
// offers a feature's spell damage roll modifier until one of the casting's
// rolls takes it (ASSUMPTIONS.md A95).
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import type { DamageType } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import cloudkillInput from "../../surface/content/cloudkill.json";
import elementalAffinityInput from "../../surface/content/sorcerer_elemental_affinity.json";
import spiritGuardiansInput from "../../surface/content/spirit_guardians.json";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleState,
  BattleTranslatingPersistentAreaSaveDamageTrigger,
} from "./battle-state-execution.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import { battleAreaId } from "./identity.ts";
import {
  cloudkillUnitId,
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
  cloudkillAreaFill,
  cloudkillAreaHazardSaveAct,
  damageTypeChoiceFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";

const TARGET_HP = 100;

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;

function spellRecordFrom(input: unknown): SpellRecord {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "spell") throw new Error("Expected a spell.");
  return unit;
}

function offeredModifiers(hole: RolledDiceHole) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function withChosenModifier(
  roll: RolledDiceFill,
  option: BattleSpellDamageRollAbilityModifierOption,
): RolledDiceFill {
  return {
    ...roll,
    spellDamageRollAbilityModifiers: [
      { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
    ],
  };
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function hp(state: BattleState): number {
  return Number(requireCombatant(state, spellTargetId).hp);
}

/** A Sorcerer 6 (Charisma 16) with Elemental Affinity, who casts Cloudkill. */
function cloudkillCast(damageType: DamageType) {
  const session = spellBattle({
    preparedSpells: [spellRecordFrom(cloudkillInput)],
    spellSlots: [{ spellLevel: 5, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(damageType)],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: cloudkillUnitId, slotLevel: 5 });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        cloudkillAreaFill(requireHole(act.initialHoles, "spellAreaChoice")),
      ],
    }),
  ).state;
  return { session, cast };
}

/** A Cloudkill save on the trigger, up to its damage roll hole. */
function cloudkillDamageRoll(
  session: ReturnType<typeof cloudkillCast>["session"],
  state: BattleState,
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
  succeeded = false,
) {
  const saveAct = cloudkillAreaHazardSaveAct(
    battleRuntimeSessionForTest({ ...session, state }),
    spellTargetId,
    trigger,
  );
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireHole(saveAct.initialHoles, "savingThrowOutcome"),
    spellTargetId,
    succeeded,
  );
  const hole = requireResultHole(
    resolveBattleSubject({
      state,
      subject: saveAct.subject,
      fills: [saveFill],
    }),
    "rolledDice",
  );
  return {
    hole,
    // 5d8 rolled as 6 each: 30.
    roll: damageRollFillWithGroups(hole, [[6, 6, 6, 6, 6]]),
    resolve: (roll: RolledDiceFill) =>
      resolveBattleSubject({
        state,
        subject: saveAct.subject,
        fills: [saveFill, roll],
      }),
  };
}

function requireOption(hole: RolledDiceHole) {
  const [option, ...others] = offeredModifiers(hole) ?? [];
  if (option === undefined) throw new Error("Expected an offered modifier.");
  expect(others).toEqual([]);
  return option;
}

describe("battle runtime: the modifier on a persistent area's damage rolls", () => {
  test("offers it on Cloudkill's roll when the area appears and adds it once", () => {
    const { session, cast } = cloudkillCast("poison");
    const { hole, roll, resolve } = cloudkillDamageRoll(
      session,
      cast,
      "appearsInArea",
    );
    const option = requireOption(hole);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    const after = requireResolved(
      resolve(withChosenModifier(roll, option)),
    ).state;
    // 30 rolled, plus Charisma +3.
    expect(hp(after)).toBe(TARGET_HP - 33);
    const caster = requireCombatant(after, spellCasterId);
    expect(
      caster.origin.kind === "character"
        ? caster.origin.spellDamageRollAbilityModifierUses
        : [],
    ).toEqual([
      expect.objectContaining({
        featureProcedureRef: option.procedureRef,
        casting: expect.objectContaining({
          castOn: { actorId: spellCasterId, round: cast.initiative.round },
        }),
      }),
    ]);
  });

  test("halves the modifier with the roll on a successful save", () => {
    const { session, cast } = cloudkillCast("poison");
    const { hole, roll, resolve } = cloudkillDamageRoll(
      session,
      cast,
      "appearsInArea",
      true,
    );
    const after = requireResolved(
      resolve(withChosenModifier(roll, requireOption(hole))),
    ).state;
    // (30 + 3) halved, rounded down.
    expect(hp(after)).toBe(TARGET_HP - 16);
  });

  test("offers it on a later turn's roll when the appearance roll didn't take it", () => {
    const { session, cast } = cloudkillCast("poison");
    const appearance = cloudkillDamageRoll(session, cast, "appearsInArea");
    const afterAppearance = requireResolved(
      appearance.resolve(appearance.roll),
    ).state;
    const targetTurn = endedTurn(afterAppearance);
    const later = cloudkillDamageRoll(session, targetTurn, "endsTurnInArea");
    const option = requireOption(later.hole);
    const after = requireResolved(
      later.resolve(withChosenModifier(later.roll, option)),
    ).state;
    expect(hp(after)).toBe(hp(targetTurn) - 33);
  });

  test("offers nothing on a later turn's roll once the appearance roll took it", () => {
    const { session, cast } = cloudkillCast("poison");
    const appearance = cloudkillDamageRoll(session, cast, "appearsInArea");
    const option = requireOption(appearance.hole);
    const targetTurn = endedTurn(
      requireResolved(
        appearance.resolve(withChosenModifier(appearance.roll, option)),
      ).state,
    );
    const later = cloudkillDamageRoll(session, targetTurn, "endsTurnInArea");
    expect(offeredModifiers(later.hole)).toBeUndefined();
    expect(later.resolve(withChosenModifier(later.roll, option))).toMatchObject(
      {
        tag: "invalid",
        reason: "invalidFill",
        message: "The spell damage roll doesn't offer that ability modifier.",
      },
    );
  });

  test("offers nothing on Cloudkill for an Elemental Affinity of another type", () => {
    const { session, cast } = cloudkillCast("fire");
    expect(
      offeredModifiers(
        cloudkillDamageRoll(session, cast, "appearsInArea").hole,
      ),
    ).toBeUndefined();
  });
});

type SpiritGuardiansEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached";
  }
>;

/**
 * A synthetic Radiant affinity: Elemental Affinity's record with its Acid
 * option dealing Radiant damage, so an Emanation dealing Radiant damage
 * qualifies.
 */
function radiantAffinityUnitRef() {
  const radiant = decodeUnitRecordSync(
    JSON.parse(
      JSON.stringify(elementalAffinityInput).replaceAll('"acid"', '"radiant"'),
    ),
  );
  if (radiant.kind !== "class_feature") {
    throw new Error("Expected the class feature.");
  }
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: {
      unitId: radiant.id,
      selectedOption: { kind: "classFeatureOption", optionId: "radiant" },
    },
    unit: radiant,
    classLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return unitRef.success;
}

function spiritGuardiansCast() {
  const session = spellBattle({
    preparedSpells: [spellRecordFrom(spiritGuardiansInput)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [radiantAffinityUnitRef()],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: "spirit_guardians", slotLevel: 3 });
  const areaFill: BattleFill = {
    kind: "spellAreaChoice",
    holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
    value: {
      kind: "casterDesignatedSelfEmanationArea",
      areaId: battleAreaId("spell-damage-roll-modifier-spirit-guardians"),
      unaffectedCreatureIds: [],
    },
  };
  const damageType = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill],
    }),
    "damageTypeChoice",
  );
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill, damageTypeChoiceFill(damageType, "radiant")],
    }),
  ).state;
  return { cast };
}

function spiritGuardiansEffect(state: BattleState): SpiritGuardiansEffect {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate): candidate is SpiritGuardiansEffect =>
      candidate.kind === "persistentAreaSaveDamage" &&
      candidate.lifecycle === "originAttached",
  );
  if (effect === undefined) throw new Error("Expected Spirit Guardians.");
  return effect;
}

/** The target's end-of-turn save in the Emanation, up to its damage roll. */
function spiritGuardiansEndTurnDamageRoll(state: BattleState) {
  const effect = spiritGuardiansEffect(state);
  const subject = {
    tag: "runtimeCommand" as const,
    actorId: spellTargetId,
    command: "persistentAreaSaveDamageSave" as const,
    areaMembershipTrigger: {
      kind: "turnEndInArea" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
  };
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    spellTargetId,
    false,
  );
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [saveFill] }),
    "rolledDice",
  );
  return {
    hole,
    // 3d8 rolled as 6 each: 18.
    roll: damageRollFillWithGroups(hole, [[6, 6, 6]]),
    resolve: (roll: RolledDiceFill) =>
      resolveBattleSubject({ state, subject, fills: [saveFill, roll] }),
  };
}

describe("battle runtime: the modifier on an Emanation's damage rolls", () => {
  test("records the turn the Emanation was cast on", () => {
    const { cast } = spiritGuardiansCast();
    expect(spiritGuardiansEffect(cast).castOn).toEqual({
      actorId: spellCasterId,
      round: cast.initiative.round,
    });
  });

  test("offers it on a later turn's roll, adds it and offers nothing after", () => {
    const { cast } = spiritGuardiansCast();
    const targetTurn = endedTurn(cast);
    const first = spiritGuardiansEndTurnDamageRoll(targetTurn);
    const option = requireOption(first.hole);
    const afterFirst = requireResolved(
      first.resolve(withChosenModifier(first.roll, option)),
    ).state;
    // 18 rolled, plus Charisma +3.
    expect(hp(afterFirst)).toBe(TARGET_HP - 21);

    const nextTargetTurn = endedTurn(endedTurn(afterFirst));
    expect(currentActorId(nextTargetTurn)).toBe(spellTargetId);
    expect(
      offeredModifiers(spiritGuardiansEndTurnDamageRoll(nextTargetTurn).hole),
    ).toBeUndefined();
  });
});
