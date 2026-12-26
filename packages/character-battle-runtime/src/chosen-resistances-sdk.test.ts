// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-damage-resistance
import {
  combatantId,
  resolveBattleSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "@dnd/battle-runtime";
import type { CharacterBuild } from "@dnd/character-creation-runtime";
import {
  characterSheetId,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  rebuildCharacterSheet,
  startLongRest,
  startShortRest,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp, movementFeet, type DamageType } from "@dnd/shared/types";
import type { DruidCircleLandChoice } from "@dnd/surface/surface/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { describe, expect, test } from "vitest";

import { combatantConditions } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { damageAmountAfterTargetAdjustments } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import {
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  fiendWarlockLevelTenBuildWithoutReactions,
  landDruidLevelTenBuild,
} from "../../character-creation-runtime/src/rest-choice-level-ten-builds.test-support.ts";
import { ownedWornItem } from "../../character-creation-runtime/src/worn-item.test-support.ts";
import { druidWildShapeFixtureKnownFormStatBlockIds } from "../../character-sheet-runtime/src/test-support.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  damageRollFillWithGroups,
  levelFiveWizardBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  requireResolved,
  requireSuccess,
  spellSlotActForProcedure,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";

const warlockId = combatantId("combatant:fiend-warlock");
const druidId = combatantId("combatant:land-druid");
const wizardId = combatantId("combatant:fire-wizard");
const azerId = combatantId("combatant:azer-sentinel");

type Sheet = CharacterSheet<CharacterBuild["development"]>;

const warlockBuild = fiendWarlockLevelTenBuildWithoutReactions();
const druidBuild = landDruidLevelTenBuild();
const wizardSheet = requireSuccess(
  rebuildCharacterSheet({
    characterId: characterSheetId("character:fire-wizard"),
    build: levelFiveWizardBuild({ preparedSpells: [unitId("burning_hands")] }),
    hitPointMaximumReduction: Hp(0),
    tempHp: Hp(0),
    conditions: [],
    companion: { tag: "none" },
    unitLibrary,
  }),
);
const fireRing = ownedWornItem(
  "resistance-ring:fire",
  "magic_item_ring_of_resistance",
  "fire",
);

function warlockSheet(
  damageType: DamageType | undefined,
  build: CharacterBuild = warlockBuild,
): Sheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:fiend-warlock"),
      build,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      ...(damageType === undefined
        ? {}
        : { fiendishResilience: { damageType } }),
    }),
  );
}

function druidSheet(land: DruidCircleLandChoice): Sheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:land-druid"),
      build: druidBuild,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      druidCircleLand: { land },
      druidWildShapeKnownFormStatBlockIds: [
        ...druidWildShapeFixtureKnownFormStatBlockIds,
        statBlockId("stat_block_cat"),
        statBlockId("stat_block_frog"),
        statBlockId("stat_block_lizard"),
        statBlockId("stat_block_weasel"),
      ],
      statBlockCatalog: srdStatBlockCatalog,
    }),
  );
}

function shortRested(sheet: Sheet, damageType: DamageType) {
  const rest = requireSuccess(startShortRest({ sheet }));
  return completeShortRest({
    completion: requireSuccess(
      finishShortRest({ rest, restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS }),
    ),
    unitLibrary,
    fiendishResilienceDamageType: damageType,
  });
}

function longRested(sheet: Sheet, land: DruidCircleLandChoice): Sheet {
  const rest = requireSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  return requireSuccess(
    completeLongRest({
      completion: requireSuccess(
        finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
      ),
      unitLibrary,
      druidCircleLandChoice: land,
      statBlockCatalog: srdStatBlockCatalog,
    }),
  );
}

function battleAgainst(
  sheet: Sheet,
  targetId: CombatantId,
  firstActor: "wizard" | "azer",
): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: `battle:${sheet.characterId}-${firstActor}`,
    characters: [
      {
        sheet: wizardSheet,
        combatantId: wizardId,
        initiative: firstActor === "wizard" ? 30 : 5,
      },
      { sheet, combatantId: targetId, initiative: 10 },
    ],
    monsters: [
      monsterBattleInput(
        azerId,
        firstActor === "azer" ? 30 : 1,
        srdStatBlock(statBlockId("stat_block_azer_sentinel")),
      ),
    ],
  });
}

const hpOf = (state: BattleState, id: CombatantId) =>
  Number(requireCharacterCombatant(state, id).hp);

function hitPointsLost(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  strike: (session: BattleRuntimeSession, targetId: CombatantId) => BattleState,
) {
  return (
    hpOf(session.state, targetId) - hpOf(strike(session, targetId), targetId)
  );
}

function spellAttack(
  spellId: "fire_bolt" | "ray_of_frost" | "ray_of_sickness",
) {
  return (session: BattleRuntimeSession, targetId: CombatantId) => {
    const act =
      spellId === "ray_of_sickness"
        ? spellAct({ session, spellId, slotLevel: 1 })
        : spellAct({ session, spellId });
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
    const target = spellTargetFill(
      requireHole(run([]), "targetChoice"),
      spellId,
      wizardId,
      targetId,
    );
    const roll = attackRollFill(requireHole(run([target]), "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const damage = requireHole(run([target, roll]), "rolledDice");
    return requireResolved(
      run([target, roll, damageRollFillWithGroups(damage, [[4, 4]])]),
    ).state;
  };
}

function burningHands(session: BattleRuntimeSession, targetId: CombatantId) {
  const act = spellSlotActForProcedure(
    session,
    "burning_hands",
    1,
    "saveGatedDamage",
  );
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const save = areaSavingThrowOutcomeFill(
    requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
    wizardId,
    [{ targetId, succeeded: false, withoutRoll: true }],
  );
  const damage = requireHole(run([save]), "rolledDice");
  return requireResolved(
    run([save, damageRollFillWithGroups(damage, [[4, 4, 4]])]),
  ).state;
}

/**
 * The Azer Sentinel's Burning Hammer hits: 1d10 + 3 Bludgeoning and 1d6 Fire,
 * each die a 4.
 */
function burningHammer(session: BattleRuntimeSession, targetId: CombatantId) {
  const subject = attackSubject(session, azerId, "Burning Hammer");
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject, fills });
  const target = attackTargetFill(
    requireHole(run([]), "targetChoice"),
    azerId,
    targetId,
    "Burning Hammer",
    [],
    movementFeet(5),
  );
  const roll = attackRollFill(requireHole(run([target]), "attackRoll"), {
    total: 25,
    naturalD20: 15,
  });
  const damage = requireHole(run([target, roll]), "rolledDice");
  return requireResolved(
    run([target, roll, damageRollFillWithGroups(damage, [[4], [4]])]),
  ).state;
}

function battleResistances(state: BattleState, id: CombatantId) {
  const combatant = snapshotBattle(state).combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  );
  if (combatant?.origin.kind !== "character")
    throw new Error("Expected a character combatant.");
  return combatant.origin.execution.procedureBindings.flatMap(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "passiveDamageResistance"
        ? [procedure.execution.resistance.damageType]
        : [],
  );
}

function damageTaken(
  state: BattleState,
  id: CombatantId,
  damageType: DamageType,
) {
  return damageAmountAfterTargetAdjustments(
    state,
    requireCharacterCombatant(state, id),
    9,
    damageType,
  );
}

function savedAndLoaded(session: BattleRuntimeSession): BattleRuntimeSession {
  const saved = requireSuccess(retainBattleRuntimeContinuation(session, null));
  const tagged = JSON.stringify(saved, (_key, value: unknown) =>
    value instanceof Map
      ? { testMapEntries: [...value] }
      : value instanceof Set
        ? { testSetValues: [...value] }
        : value,
  );
  const decoded: typeof saved = JSON.parse(tagged, (_key, value: unknown) =>
    typeof value === "object" &&
    value !== null &&
    "testMapEntries" in value &&
    Array.isArray(value.testMapEntries)
      ? new Map(value.testMapEntries)
      : typeof value === "object" &&
          value !== null &&
          "testSetValues" in value &&
          Array.isArray(value.testSetValues)
        ? new Set(value.testSetValues)
        : value,
  );
  return requireSuccess(restoreBattleRuntimeContinuation(decoded)).session;
}

describe("Fiendish Resilience in a battle", () => {
  const fire = warlockSheet("fire");
  const cold = warlockSheet("cold");

  test.each([
    ["an attack", "azer", burningHammer, 11, 9],
    ["a spell", "wizard", spellAttack("fire_bolt"), 8, 4],
    ["an area", "wizard", burningHands, 12, 6],
  ] as const)(
    "a Fiend Warlock 10 who chose Fire takes half the Fire of %s",
    (_strike, firstActor, strike, coldChoiceLoss, fireChoiceLoss) => {
      const lost = (sheet: Sheet) =>
        hitPointsLost(
          battleAgainst(sheet, warlockId, firstActor),
          warlockId,
          strike,
        );
      expect({ cold: lost(cold), fire: lost(fire) }).toEqual({
        cold: coldChoiceLoss,
        fire: fireChoiceLoss,
      });
    },
  );

  test("a Warlock whose sheet names no damage type enters battle with no Resistance", () => {
    const session = battleAgainst(warlockSheet(undefined), warlockId, "wizard");
    expect(battleResistances(session.state, warlockId)).toEqual([]);
    expect(hitPointsLost(session, warlockId, spellAttack("fire_bolt"))).toBe(8);
  });

  test("the battle shows the Resistance the Warlock chose", () => {
    expect(
      battleResistances(
        battleAgainst(fire, warlockId, "wizard").state,
        warlockId,
      ),
    ).toEqual([
      {
        kind: "restChoice",
        holeId: "warlock_fiendish_resilience_damage_type",
        value: "fire",
      },
    ]);
  });

  test("after a rest with another choice, the Resistance moves to it, and Force is never allowed", () => {
    const rested = requireSuccess(shortRested(fire, "cold"));
    const session = battleAgainst(rested, warlockId, "wizard");
    expect({
      fire: hitPointsLost(session, warlockId, spellAttack("fire_bolt")),
      cold: hitPointsLost(session, warlockId, spellAttack("ray_of_frost")),
    }).toEqual({ fire: 8, cold: 4 });
    // SRD 5.2.1 classes.md:9790: "Choose one damage type, other than Force".
    expect(shortRested(fire, "force")).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Fiendish Resilience damage type must be a non-Force damage type.",
      },
    });
  });

  test("the chosen Resistance survives saving and loading the battle", () => {
    const session = savedAndLoaded(battleAgainst(fire, warlockId, "wizard"));
    expect(hitPointsLost(session, warlockId, spellAttack("fire_bolt"))).toBe(4);
  });

  test("a Ring of Resistance to the same type halves the damage only once", () => {
    // SRD 5.2.1 playing-the-game.md:1187: "Multiple instances of Resistance
    // or Vulnerability that affect the same damage type count as only one
    // instance."
    const ringed = warlockSheet("fire", {
      ...warlockBuild,
      equipment: {
        ...warlockBuild.equipment,
        owned: [...warlockBuild.equipment.owned, fireRing],
        loadout: {
          ...warlockBuild.equipment.loadout,
          wornItems: [fireRing.instanceId],
        },
      },
    });
    const session = battleAgainst(ringed, warlockId, "wizard");
    expect(hitPointsLost(session, warlockId, spellAttack("fire_bolt"))).toBe(4);
  });
});

describe("Nature's Ward in a battle", () => {
  // SRD 5.2.1 classes.md:4546-4570, the Nature's Ward table.
  test.each([
    ["arid", "fire"],
    ["polar", "cold"],
    ["temperate", "lightning"],
    ["tropical", "poison"],
  ] as const)(
    "a Land Druid 10 of the %s land resists %s damage",
    (land, damageType) => {
      const { state } = battleAgainst(druidSheet(land), druidId, "wizard");
      expect(battleResistances(state, druidId)).toEqual([
        { kind: "restChoice", holeId: "druid_circle_land", value: damageType },
      ]);
      expect(damageTaken(state, druidId, damageType)).toBe(4);
      expect(damageTaken(state, druidId, "force")).toBe(9);
    },
  );

  test("a Land Druid 10 can't be Poisoned, and a Tropical one resists the ray's poison", () => {
    // SRD 5.2.1 classes.md:4544: "You are immune to the Poisoned condition".
    const struck = (land: DruidCircleLandChoice) => {
      const session = battleAgainst(druidSheet(land), druidId, "wizard");
      const state = spellAttack("ray_of_sickness")(session, druidId);
      return {
        lost: hpOf(session.state, druidId) - hpOf(state, druidId),
        poisoned: combatantConditions(
          state,
          requireCharacterCombatant(state, druidId),
        ).poisoned,
      };
    };
    expect(struck("polar")).toEqual({ lost: 8, poisoned: false });
    expect(struck("tropical")).toEqual({ lost: 4, poisoned: false });
  });

  test("choosing another land after a Long Rest moves the Resistance", () => {
    const rested = longRested(druidSheet("temperate"), "arid");
    const { state } = battleAgainst(rested, druidId, "wizard");
    expect({
      fire: damageTaken(state, druidId, "fire"),
      lightning: damageTaken(state, druidId, "lightning"),
    }).toEqual({ fire: 4, lightning: 9 });
  });
});
