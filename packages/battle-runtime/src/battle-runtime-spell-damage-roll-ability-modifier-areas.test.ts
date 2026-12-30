// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// A persistent area's damage rolls are damage rolls of its casting: each one
// offers a feature's spell damage roll modifier until one of the casting's
// rolls takes it (ASSUMPTIONS.md A95).
import type { DamageType } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  heightenedStepOfTheWindCarryFillsForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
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
  syntheticElementalAffinityRecord,
} from "./elemental-affinity.test-support.ts";
import {
  battleAreaId,
  battleTablePositionId,
  type CombatantId,
  combatantId,
} from "./identity.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  cloudkillUnitId,
  flamingSphereUnitId,
  insectPlagueUnitId,
  moonbeamAreaId,
  moonbeamUnitId,
  spellCasterId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { BattleHoleSchema } from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  damageRollFillWithGroups,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  cloudkillAreaHazardSaveAct,
  damageTypeChoiceFill,
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  insectPlagueAreaFill,
  insectPlagueAreaHazardSaveAct,
  moonbeamAreaFill,
  moonbeamEndTurnSaveAct,
  spikeGrowthAreaFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import {
  monksFocusResource,
  supportedBattleUnitRef,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { movementFeet } from "./unit-profile-admission.test-support.ts";

const TARGET_HP = 100;

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;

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
    preparedSpells: [spellRecord(cloudkillUnitId)],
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

function syntheticAffinityUnitRef(damageType: DamageType) {
  return elementalAffinityUnitRef(
    damageType,
    syntheticElementalAffinityRecord(damageType),
  );
}

function spiritGuardiansCast() {
  const session = spellBattle({
    preparedSpells: [spellRecord("spirit_guardians")],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [syntheticAffinityUnitRef("radiant")],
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

function repositionAreaFill(
  spellId: string,
  area: Extract<BattleHole, { kind: "spellAreaChoice" }>,
) {
  if (spellId === flamingSphereUnitId) return flamingSphereAreaFill(area);
  if (spellId === moonbeamUnitId) return moonbeamAreaFill(area);
  return spikeGrowthAreaFill(area);
}

/** A Sorcerer 6 (Charisma 16) with the affinity, who has the spell prepared. */
function repositionCaster(
  spellId: string,
  affinity: ReturnType<typeof elementalAffinityUnitRef>,
  extraTargetIds: readonly CombatantId[] = [],
) {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [affinity],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds,
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId, slotLevel: 2 });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [repositionAreaFill(spellId, area)],
    }),
  ).state;
  return { session, cast };
}

/** The target's end-of-turn save against the moved area, up to its roll. */
function repositionEndTurnDamageRoll(
  session: ReturnType<typeof repositionCaster>["session"],
  state: BattleState,
  spellId: string,
) {
  const turnSession = battleRuntimeSessionForTest({ ...session, state });
  const saveAct =
    spellId === flamingSphereUnitId
      ? flamingSphereEndTurnAct(turnSession)
      : moonbeamEndTurnSaveAct(turnSession);
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireHole(saveAct.initialHoles, "savingThrowOutcome"),
    spellTargetId,
    false,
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
    // 2d6 or 2d10 rolled as 3 and 4: 7.
    roll: damageRollFillWithGroups(hole, [[3, 4]]),
    resolve: (roll: RolledDiceFill) =>
      resolveBattleSubject({
        state,
        subject: saveAct.subject,
        fills: [saveFill, roll],
      }),
  };
}

describe("battle runtime: the modifier on a movable area's damage rolls", () => {
  test("records the turn Flaming Sphere was cast on", () => {
    const { cast } = repositionCaster(
      flamingSphereUnitId,
      elementalAffinityUnitRef("fire"),
    );
    const sphere = requireCombatant(cast, spellCasterId).activeEffects.find(
      (effect) =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.lifecycle === "collisionReposition",
    );
    expect(sphere).toMatchObject({
      castOn: { actorId: spellCasterId, round: cast.initiative.round },
    });
  });

  test("offers it on Flaming Sphere's end-of-turn roll, then nothing once taken", () => {
    const { session, cast } = repositionCaster(
      flamingSphereUnitId,
      elementalAffinityUnitRef("fire"),
    );
    const targetTurn = endedTurn(cast);
    const first = repositionEndTurnDamageRoll(
      session,
      targetTurn,
      flamingSphereUnitId,
    );
    const option = requireOption(first.hole);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(first.hole),
      ),
    ).toEqual(first.hole);
    const afterFirst = requireResolved(
      first.resolve(withChosenModifier(first.roll, option)),
    ).state;
    // 7 rolled, plus Charisma +3.
    expect(hp(afterFirst)).toBe(TARGET_HP - 10);

    // The save ended the target's turn; the caster's turn ends next.
    const nextTargetTurn = endedTurn(afterFirst);
    expect(currentActorId(nextTargetTurn)).toBe(spellTargetId);
    const second = repositionEndTurnDamageRoll(
      session,
      nextTargetTurn,
      flamingSphereUnitId,
    );
    expect(offeredModifiers(second.hole)).toBeUndefined();
    expect(
      second.resolve(withChosenModifier(second.roll, option)),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("adds it to a ram's roll, halved with it on a successful save", () => {
    const { session, cast } = repositionCaster(
      flamingSphereUnitId,
      elementalAffinityUnitRef("fire"),
    );
    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast }),
    );
    const fills = [
      flamingSphereRamMovementFill(
        requireHole(ram.initialHoles, "movableZoneRamMovement"),
      ),
      singleTargetSavingThrowOutcomeFill(
        requireHole(ram.initialHoles, "savingThrowOutcome"),
        spellTargetId,
        true,
      ),
    ];
    const hole = requireResultHole(
      resolveBattleSubject({ state: cast, subject: ram.subject, fills }),
      "rolledDice",
    );
    const after = requireResolved(
      resolveBattleSubject({
        state: cast,
        subject: ram.subject,
        fills: [
          ...fills,
          withChosenModifier(
            damageRollFillWithGroups(hole, [[3, 4]]),
            requireOption(hole),
          ),
        ],
      }),
    ).state;
    // (7 + 3) halved.
    expect(hp(after)).toBe(TARGET_HP - 5);
  });

  test("offers it on Moonbeam's end-of-turn roll", () => {
    const { session, cast } = repositionCaster(
      moonbeamUnitId,
      syntheticAffinityUnitRef("radiant"),
    );
    const targetTurn = endedTurn(cast);
    const roll = repositionEndTurnDamageRoll(
      session,
      targetTurn,
      moonbeamUnitId,
    );
    const option = requireOption(roll.hole);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(roll.hole),
      ),
    ).toEqual(roll.hole);
    const after = requireResolved(
      roll.resolve(withChosenModifier(roll.roll, option)),
    ).state;
    expect(hp(after)).toBe(TARGET_HP - 10);
  });
});

/** The target's move with `damageDistanceFeet` of it in Spike Growth. */
function spikeGrowthMove(state: BattleState, damageDistanceFeet: number) {
  const hazard = requireCombatant(state, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "areaMovementDistanceDamage",
  );
  if (hazard === undefined) throw new Error("Expected Spike Growth.");
  const subject = {
    tag: "runtimeCommand" as const,
    actorId: spellTargetId,
    command: "move" as const,
  };
  const move = movementFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "movement",
    ),
    {
      path: testMovementPath({
        distanceFeet: damageDistanceFeet,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "areaMovementDistanceDamage",
            effectRef: hazard.effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: hazard.sourceProcedureRef,
            areaId: spikeGrowthAreaId,
            damageDistanceFeet: movementFeet(damageDistanceFeet),
          },
        ],
      },
    },
  );
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [move] }),
    "rolledDice",
  );
  return {
    hole,
    resolve: (roll: RolledDiceFill) =>
      resolveBattleSubject({ state, subject, fills: [move, roll] }),
  };
}

describe("battle runtime: the modifier on Spike Growth's movement damage", () => {
  test("offers it on a move's roll, then nothing on the casting's next roll", () => {
    const { cast } = repositionCaster(
      spikeGrowthUnitId,
      syntheticAffinityUnitRef("piercing"),
    );
    const targetTurn = endedTurn(cast);
    expect(
      requireCombatant(targetTurn, spellCasterId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "areaMovementDistanceDamage",
        castOn: { actorId: spellCasterId, round: cast.initiative.round },
      }),
    );
    const first = spikeGrowthMove(targetTurn, 5);
    const option = requireOption(first.hole);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(first.hole),
      ),
    ).toEqual(first.hole);
    const afterFirst = requireResolved(
      first.resolve(
        withChosenModifier(
          damageRollFillWithGroups(first.hole, [[1, 1]]),
          option,
        ),
      ),
    ).state;
    // 2d4 rolled as 1 and 1, plus Charisma +3.
    expect(hp(afterFirst)).toBe(TARGET_HP - 5);

    const second = spikeGrowthMove(afterFirst, 5);
    expect(offeredModifiers(second.hole)).toBeUndefined();
    expect(
      second.resolve(
        withChosenModifier(
          damageRollFillWithGroups(second.hole, [[1, 1]]),
          option,
        ),
      ),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

describe("battle runtime: the modifier on Spike Growth rolls within one move", () => {
  test("offers it on the carrier's roll, then nothing on the carried creature's", () => {
    const companionId = combatantId("spell-damage-roll-modifier-companion");
    const focusResource = monksFocusResource({ usesRemaining: 10 });
    const initial = spellBattle({
      preparedSpells: [spellRecord(spikeGrowthUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
      casterSpellcastingSourceClassName: "sorcerer",
      casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
      casterUnitRefs: [syntheticAffinityUnitRef("piercing")],
      targetClassLevels: [{ className: "monk", level: 10 }],
      targetResources: [focusResource],
      targetUnitRefs: [supportedBattleUnitRef(focusResource.unit)],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
      extraTargetIds: [companionId],
      extraTargetHp: TARGET_HP,
      extraTargetMaxHp: TARGET_HP,
    });
    const cast = spellAct({
      session: initial,
      spellId: spikeGrowthUnitId,
      slotLevel: 2,
    });
    const monkTurn = endedTurn(
      requireResolved(
        resolveBattleSubject({
          state: initial.state,
          subject: cast.subject,
          fills: [
            spikeGrowthAreaFill(
              requireHole(cast.initialHoles, "spellAreaChoice"),
            ),
          ],
        }),
      ).state,
    );
    const hazard = requireCombatant(monkTurn, spellCasterId).activeEffects.find(
      (effect) => effect.kind === "areaMovementDistanceDamage",
    );
    if (hazard?.kind !== "areaMovementDistanceDamage") {
      throw new Error("Expected Spike Growth.");
    }
    const focus = discoverBattleActs(
      battleRuntimeSessionWithState(initial, monkTurn),
    ).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.actorId === spellTargetId &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    );
    if (focus?.subject.tag !== "monkFocusOption") {
      throw new Error("Expected the paid Step of the Wind.");
    }
    const stepped = requireResolved(
      resolveBattleSubject({
        state: monkTurn,
        subject: focus.subject,
        fills: heightenedStepOfTheWindCarryFillsForTest(
          { state: monkTurn, subject: focus.subject },
          companionId,
        ),
      }),
    ).state;
    const session = battleRuntimeSessionWithState(initial, stepped);
    const move = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "move" &&
        subject.actorId === spellTargetId,
    );
    if (move === undefined) throw new Error("Expected the carrier's Move.");
    const areaSource = (feet: number) => ({
      kind: "areaMovementDistanceDamage" as const,
      effectRef: hazard.effectRef,
      areaId: hazard.areaId,
      sourceCombatantId: spellCasterId,
      sourceProcedureRef: hazard.sourceProcedureRef,
      damageDistanceFeet: movementFeet(feet),
    });
    const moveFill = {
      kind: "movement",
      holeId: requireHole(move.initialHoles, "movement").holeId,
      value: {
        speedKind: "walk",
        path: testMovementPath(
          { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
          { distanceFeet: 5 },
        ),
        provokedOpportunityAttacks: [],
        areaDifficultTerrain: {
          kind: "areaDifficultTerrain",
          sources: [areaSource(5)],
        },
        carriedCreaturePlacement: {
          combatantId: companionId,
          sourceProcedureRef: focus.subject.procedureRef,
          destinationId: battleTablePositionId("modifier-carried-destination"),
          areaCrossing: {
            kind: "movementDistanceDamage",
            sources: [areaSource(10)],
          },
        },
      },
    } satisfies BattleFill;
    const operation = (...fills: BattleFill[]) => ({
      kind: "ordinarySubject" as const,
      subject: move.subject,
      fills,
    });
    const first = pendingRoll(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: operation(moveFill),
      }),
    );
    const option = requireOption(first.hole);
    const carrierRoll = withChosenModifier(
      damageRollFillWithGroups(first.hole, [[1, 1]]),
      option,
    );
    const second = pendingRoll(
      settleBattleRuntimeTransaction({
        session: first.result.resolution.session,
        transaction: first.result.transaction,
        operation: operation(carrierRoll),
      }),
    );
    expect(offeredModifiers(second.hole)).toBeUndefined();
    const companionRoll = damageRollFillWithGroups(second.hole, [[1, 1]]);
    const settle = (roll: RolledDiceFill) =>
      settleBattleRuntimeTransaction({
        session: second.result.resolution.session,
        transaction: second.result.transaction,
        operation: operation(roll),
      });
    expect(settle(withChosenModifier(companionRoll, option)).tag).toBe(
      "invalid",
    );
    // The companion's next 5 feet ask for their own 2d4.
    const third = pendingRoll(settle(companionRoll));
    expect(offeredModifiers(third.hole)).toBeUndefined();
    const settled = settleBattleRuntimeTransaction({
      session: third.result.resolution.session,
      transaction: third.result.transaction,
      operation: operation(damageRollFillWithGroups(third.hole, [[1, 1]])),
    });
    if (settled.tag !== "settled") throw new Error("Expected the move.");
    const after = settled.resolution.session.state;
    // The carrier's 2 plus Charisma +3; the companion's 4 alone.
    expect(hp(after)).toBe(TARGET_HP - 5);
    expect(Number(requireCombatant(after, companionId).hp)).toBe(TARGET_HP - 4);
  });
});

/** The pending move's Spike Growth roll. */
function pendingRoll(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles") throw new Error("Expected a roll.");
  const frontier = result.resolution.envelope.frontier;
  if (frontier.kind !== "holes") throw new Error("Expected holes.");
  return { result, hole: requireHole(frontier.holes, "rolledDice") };
}

/** A Moonbeam save on the trigger for the creature, up to its damage roll. */
function moonbeamDamageRoll(
  state: BattleState,
  actorId: CombatantId,
  trigger: "appearsInArea" | "entersArea" | "areaMovesIntoSpace",
) {
  const moonbeam = requireCombatant(state, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "persistentAreaSaveDamage",
  );
  if (moonbeam === undefined) throw new Error("Expected Moonbeam.");
  const subject = {
    tag: "runtimeCommand" as const,
    actorId,
    command: "movableZoneSave" as const,
    areaId: moonbeamAreaId,
    effectRef: moonbeam.effectRef,
    trigger,
  };
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    actorId,
    false,
  );
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [saveFill] }),
    "rolledDice",
  );
  return {
    hole,
    // 2d10 rolled as 3 and 4: 7.
    roll: damageRollFillWithGroups(hole, [[3, 4]]),
    resolve: (roll: RolledDiceFill) =>
      resolveBattleSubject({ state, subject, fills: [saveFill, roll] }),
  };
}

describe("battle runtime: the modifier on Moonbeam's other rolls", () => {
  test.each(["appearsInArea", "entersArea", "areaMovesIntoSpace"] as const)(
    "offers it on a %s roll and adds it once",
    (trigger) => {
      const { cast } = repositionCaster(
        moonbeamUnitId,
        syntheticAffinityUnitRef("radiant"),
      );
      const roll = moonbeamDamageRoll(endedTurn(cast), spellTargetId, trigger);
      const option = requireOption(roll.hole);
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(roll.hole),
        ),
      ).toEqual(roll.hole);
      const after = requireResolved(
        roll.resolve(withChosenModifier(roll.roll, option)),
      ).state;
      expect(hp(after)).toBe(TARGET_HP - 10);
    },
  );

  test("offers nothing on a second creature's roll once the first took it", () => {
    const secondId = combatantId("spell-damage-roll-modifier-second");
    const { cast } = repositionCaster(
      moonbeamUnitId,
      syntheticAffinityUnitRef("radiant"),
      [secondId],
    );
    const first = moonbeamDamageRoll(
      endedTurn(cast),
      spellTargetId,
      "entersArea",
    );
    const option = requireOption(first.hole);
    const afterFirst = requireResolved(
      first.resolve(withChosenModifier(first.roll, option)),
    ).state;
    const secondTurn = endedTurn(afterFirst);
    expect(currentActorId(secondTurn)).toBe(secondId);
    const second = moonbeamDamageRoll(secondTurn, secondId, "entersArea");
    expect(offeredModifiers(second.hole)).toBeUndefined();
    expect(
      second.resolve(withChosenModifier(second.roll, option)),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

describe("battle runtime: the modifier on Insect Plague's rolls", () => {
  test("offers it on the roll when the area appears and adds it before halving", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(insectPlagueUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
      casterSpellcastingSourceClassName: "sorcerer",
      casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
      casterUnitRefs: [syntheticAffinityUnitRef("piercing")],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({
      session,
      spellId: insectPlagueUnitId,
      slotLevel: 5,
    });
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          insectPlagueAreaFill(
            requireHole(act.initialHoles, "spellAreaChoice"),
          ),
        ],
      }),
    ).state;
    const saveAct = insectPlagueAreaHazardSaveAct(
      battleRuntimeSessionForTest({ ...session, state: cast }),
      spellTargetId,
      "appearsInArea",
    );
    const saveFill = singleTargetSavingThrowOutcomeFill(
      requireHole(saveAct.initialHoles, "savingThrowOutcome"),
      spellTargetId,
      true,
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: cast,
        subject: saveAct.subject,
        fills: [saveFill, ...fills],
      });
    const hole = requireResultHole(resolve([]), "rolledDice");
    const option = requireOption(hole);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    const after = requireResolved(
      resolve([
        withChosenModifier(
          damageRollFillWithGroups(hole, [[5, 5, 5, 5]]),
          option,
        ),
      ]),
    ).state;
    // (20 + 3) halved, rounded down.
    expect(hp(after)).toBe(TARGET_HP - 11);
    const caster = requireCombatant(after, spellCasterId);
    expect(
      caster.origin.kind === "character"
        ? caster.origin.spellDamageRollAbilityModifierUses
        : [],
    ).toEqual([
      expect.objectContaining({
        casting: expect.objectContaining({
          castOn: { actorId: spellCasterId, round: cast.initiative.round },
        }),
      }),
    ]);
  });
});
