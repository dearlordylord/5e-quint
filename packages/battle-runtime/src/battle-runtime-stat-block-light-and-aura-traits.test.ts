// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE
// RAW: .references/srd-5.2.1/monsters-A-Z.md
// - "Kobold Warrior", Sunlight Sensitivity: "While in sunlight, the kobold has
//   Disadvantage on ability checks and attack rolls."
// - "Shadow", Sunlight Weakness: "While in sunlight, the shadow has
//   Disadvantage on D20 Tests."
// - "Cloaker", Light Sensitivity: "While in Bright Light, the cloaker has
//   Disadvantage on attack rolls."
// - "Hobgoblin Captain", Aura of Authority: "While in a 10-foot Emanation
//   originating from the hobgoblin, the hobgoblin and its allies have Advantage
//   on attack rolls and saving throws, provided the hobgoblin doesn't have the
//   Incapacitated condition."
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import { requiredInitiativeRollModeForCombatant } from "./battle-reducer/api-lifecycle.ts";
import { abilityCheckRollModeContributions } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  attackRollModeContributions,
  type AttackRollModeTarget,
} from "./battle-reducer/attack-roll-mode-collector.ts";
import { battleEmanationAuras } from "./battle-reducer/emanation-aura-membership.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import { concentrationSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import type { BattleTraitLight } from "./battle-action-options.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import {
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  combatantId,
  discoverBattleActs,
  fighterId,
  resolveBattleSubject,
  snapshotBattle,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./identity.ts";
import { battleObjectId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const creatureId = combatantId("trait-creature");
const secondCreatureId = combatantId("trait-second-creature");
const allyId = combatantId("trait-ally");
const objectTarget: AttackRollModeTarget = {
  kind: "object",
  objectId: battleObjectId("synthetic-light-and-aura-target"),
  attackerCanSeeObject: true,
};
const traitDisadvantage = {
  source: "statBlockTrait",
  mode: "disadvantage",
} as const;
const auraAdvantage = { source: "emanationAura", mode: "advantage" } as const;

function creatureInit(
  id: string,
  creature: CombatantId,
  initiative: number,
): ReturnType<typeof statBlockCreatureInit> {
  const record = assertStatBlockForTest(statBlockCatalog, statBlockId(id));
  return statBlockCreatureInit({
    combatantId: creature,
    // Some of these creatures leave Medium or Small to the table.
    statBlock: {
      ...record,
      statBlock: { ...record.statBlock, size: "medium" },
    },
    initiative,
  });
}

/** The SRD creature, first in Initiative, and a Fighter. */
function sessionWith(
  id: string,
  extra: readonly ReturnType<typeof statBlockCreatureInit>[] = [],
) {
  return startBattleSessionRight({
    battleId: battleId("battle-light-and-aura-traits"),
    combatants: [
      creatureInit(id, creatureId, 20),
      characterSeed({ initiative: 10 }),
      ...extra,
    ],
  });
}

function attackContributions(
  state: BattleState,
  attackerId: CombatantId = creatureId,
  target?: AttackRollModeTarget,
) {
  return attackRollModeContributions(state, {
    attackerId,
    target: target ?? {
      kind: "creature",
      creature: requireCombatant(
        state,
        attackerId === fighterId ? creatureId : fighterId,
      ),
    },
    means: {
      kind: "attack",
      attack: firstMeleeAttack(state, attackerId),
      opportunityAttack: false,
    },
    targetSpatialFacts: [],
    ranged: { longRange: false, closeCombat: false },
  });
}

function saveRollModes(state: BattleState, targetId: CombatantId = creatureId) {
  return savingThrowTargetModifiers(
    state,
    { ability: "wis", against: AGAINST_NONMAGICAL_EFFECT },
    [targetId],
  ).targetRollModes;
}

const strengthCheck = (state: BattleState) =>
  abilityCheckRollModeContributions(state, creatureId, { ability: "str" });

function concentrationRollMode(state: BattleState, id: CombatantId) {
  return concentrationSavingThrowHole(
    state,
    {
      ...requireCombatant(state, id),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-concentration",
        ),
        effectKind: "spellEffect",
      },
    },
    4,
  )?.rollMode;
}

function reportLight(
  state: BattleState,
  light: BattleTraitLight,
  inLight: boolean,
  reportedId: CombatantId = creatureId,
) {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: creatureId,
      command: "reportLightExposure",
      creatureId: reportedId,
      light,
      inLight,
    },
    fills: [],
  });
}

function resolvedState(
  result: ReturnType<typeof resolveBattleSubject>,
): BattleState {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

const lit = (state: BattleState, light: BattleTraitLight = "sunlight") =>
  resolvedState(reportLight(state, light, true));

describe("Sunlight Sensitivity", () => {
  const { state } = sessionWith("stat_block_kobold_warrior");

  test("does nothing until the table reports the Kobold in sunlight", () => {
    expect(attackContributions(state)).toEqual([]);
    expect(strengthCheck(state)).toEqual([]);
    expect(requiredInitiativeRollModeForCombatant(state, creatureId)).toBe(
      undefined,
    );
  });

  test("gives it Disadvantage on attack rolls, an object's too, and ability checks", () => {
    const inSunlight = lit(state);
    expect(attackContributions(inSunlight)).toEqual([traitDisadvantage]);
    expect(attackContributions(inSunlight, creatureId, objectTarget)).toEqual([
      traitDisadvantage,
    ]);
    expect(strengthCheck(inSunlight)).toEqual([traitDisadvantage]);
    expect(requiredInitiativeRollModeForCombatant(inSunlight, creatureId)).toBe(
      "disadvantage",
    );
  });

  test("leaves its saving throws and attack rolls against it alone", () => {
    const inSunlight = lit(state);
    expect(saveRollModes(inSunlight)).toEqual([]);
    expect(attackContributions(inSunlight, fighterId)).toEqual([]);
  });

  test("ends when the table reports the Kobold out of the sunlight", () => {
    const inSunlight = lit(state);
    // Saying again what is already so changes nothing.
    expect(lit(inSunlight).combatants).toEqual(inSunlight.combatants);
    const inShade = resolvedState(reportLight(inSunlight, "sunlight", false));
    expect(attackContributions(inShade)).toEqual([]);
    expect(requireCombatant(inShade, creatureId)).toEqual(
      requireCombatant(state, creatureId),
    );
  });

  test.each([
    "stat_block_drider",
    "stat_block_specter",
    "stat_block_wight",
    "stat_block_wraith",
  ])("reaches %s the same way", (id) => {
    const inSunlight = lit(sessionWith(id).state);
    expect(strengthCheck(inSunlight)).toEqual([traitDisadvantage]);
    expect(saveRollModes(inSunlight)).toEqual([]);
  });
});

describe("Sunlight Weakness", () => {
  test("gives the Shadow Disadvantage on every D20 Test in sunlight", () => {
    const { state } = sessionWith("stat_block_shadow");
    const disadvantage = [{ targetId: creatureId, rollMode: "disadvantage" }];
    const inSunlight = lit(state);
    expect(saveRollModes(state)).toEqual([]);
    expect(attackContributions(inSunlight)).toEqual([traitDisadvantage]);
    expect(strengthCheck(inSunlight)).toEqual([traitDisadvantage]);
    expect(saveRollModes(inSunlight)).toEqual(disadvantage);
    expect(concentrationRollMode(state, creatureId)).toBeUndefined();
    expect(concentrationRollMode(inSunlight, creatureId)).toBe("disadvantage");
  });
});

describe("Light Sensitivity", () => {
  test("gives the Cloaker Disadvantage on attack rolls only, in Bright Light", () => {
    const { state } = sessionWith("stat_block_cloaker");
    const inBrightLight = lit(state, "brightLight");
    expect(attackContributions(state)).toEqual([]);
    expect(attackContributions(inBrightLight)).toEqual([traitDisadvantage]);
    expect(strengthCheck(inBrightLight)).toEqual([]);
    expect(saveRollModes(inBrightLight)).toEqual([]);
  });
});

describe("reporting a creature's light", () => {
  const session = sessionWith("stat_block_kobold_warrior", [
    creatureInit("stat_block_cloaker", secondCreatureId, 5),
  ]);
  const { state } = session;

  test("names a light one of the creature's traits names", () => {
    expect(reportLight(state, "brightLight", true)).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(reportLight(state, "sunlight", true, fighterId)).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(
      reportLight(state, "sunlight", true, combatantId("trait-nobody")),
    ).toMatchObject({ tag: "invalid", reason: "missingCombatant" });
  });

  const offered = (current: BattleState) =>
    discoverBattleActs(
      battleRuntimeSessionForTest({ ...session, state: current }),
    ).flatMap(({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "reportLightExposure"
        ? [
            {
              creatureId: subject.creatureId,
              light: subject.light,
              inLight: subject.inLight,
            },
          ]
        : [],
    );

  test("is offered for each creature with such a trait, as last reported", () => {
    const cloaker = {
      creatureId: secondCreatureId,
      light: "brightLight",
      inLight: false,
    };
    expect(offered(state)).toEqual([
      { creatureId, light: "sunlight", inLight: false },
      cloaker,
    ]);
    expect(offered(lit(state))).toEqual([
      { creatureId, light: "sunlight", inLight: true },
      cloaker,
    ]);
  });
});

function auraRefOf(state: BattleState, originId: CombatantId) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === originId,
  );
  if (aura === undefined) throw new Error("Expected the Captain's aura.");
  return aura.auraRef;
}

function reportAura(
  state: BattleState,
  memberIds: readonly CombatantId[],
  originId: CombatantId = creatureId,
): BattleState {
  return resolvedState(
    resolveBattleSubject({
      state,
      subject: {
        tag: "runtimeCommand",
        actorId: creatureId,
        command: "reportEmanationAuraMembers",
        originId,
        auraRef: auraRefOf(state, originId),
        memberIds,
      },
      fills: [],
    }),
  );
}

describe("Aura of Authority", () => {
  const session = sessionWith("stat_block_hobgoblin_captain", [
    creatureInit("stat_block_hobgoblin_warrior", allyId, 8),
    creatureInit("stat_block_hobgoblin_captain", secondCreatureId, 5),
  ]);
  const { state } = session;
  const withAlly = reportAura(state, [allyId]);
  const advantageFor = (targetId: CombatantId) => [
    { targetId, rollMode: "advantage" },
  ];

  test("is a 10-foot Emanation from the Captain", () => {
    expect(
      battleEmanationAuras(state).map(({ originId, radiusFeet }) => ({
        originId,
        radiusFeet: Number(radiusFeet),
      })),
    ).toEqual([
      { originId: creatureId, radiusFeet: 10 },
      { originId: secondCreatureId, radiusFeet: 10 },
    ]);
    expect(snapshotBattle(state).emanationAuras).toMatchObject([
      { originId: creatureId, active: true, memberIds: [] },
      { originId: secondCreatureId, active: true, memberIds: [] },
    ]);
  });

  test("gives the Captain Advantage on attack rolls and saving throws without a report", () => {
    expect(attackContributions(state)).toContainEqual(auraAdvantage);
    expect(attackContributions(state, creatureId, objectTarget)).toEqual([
      auraAdvantage,
    ]);
    expect(saveRollModes(state)).toEqual(advantageFor(creatureId));
    expect(strengthCheck(state)).toEqual([]);
  });

  test("gives it to an ally only while the table reports it in the aura", () => {
    expect(attackContributions(state, allyId)).not.toContainEqual(
      auraAdvantage,
    );
    expect(saveRollModes(state, allyId)).toEqual([]);
    expect(attackContributions(withAlly, allyId)).toContainEqual(auraAdvantage);
    expect(saveRollModes(withAlly, allyId)).toEqual(advantageFor(allyId));
    expect(concentrationRollMode(withAlly, allyId)).toBe("advantage");
    expect(saveRollModes(reportAura(withAlly, []), allyId)).toEqual([]);
  });

  test("gives attack rolls against its members nothing", () => {
    expect(attackContributions(withAlly, fighterId)).toEqual([]);
  });

  const withCaptain = (
    current: BattleState,
    change: (
      captain: ReturnType<typeof requireCombatant>,
    ) => ReturnType<typeof requireCombatant>,
  ): BattleState => ({
    ...current,
    combatants: new Map(current.combatants).set(
      creatureId,
      change(requireCombatant(current, creatureId)),
    ),
  });
  const incapacitated = (current: BattleState) =>
    withCaptain(current, (captain) =>
      testBattleCreatureStateWithConditions(
        captain,
        applyCondition(captain.standaloneConditions, "incapacitated"),
      ),
    );

  test("gives nothing while the Captain is Incapacitated", () => {
    const current = incapacitated(withAlly);
    expect(saveRollModes(current)).toEqual([]);
    expect(saveRollModes(current, allyId)).toEqual([]);
    expect(attackContributions(current, allyId)).not.toContainEqual(
      auraAdvantage,
    );
  });

  test("gives nothing once the Captain is dead", () => {
    const dead = withCaptain(withAlly, (captain) => {
      if (captain.positiveHpUnconscious !== null) {
        throw new Error("Expected a creature that isn't Knocked Out.");
      }
      return { ...captain, hp: Hp(0) };
    });
    expect(saveRollModes(dead, allyId)).toEqual([]);
    expect(attackContributions(dead, allyId)).not.toContainEqual(auraAdvantage);
  });

  test("the battle's snapshot carries the aura through its codec", () => {
    const snapshot = snapshotBattle(withAlly);
    expect(
      Schema.decodeUnknownSync(BattleSnapshotSchema)(
        Schema.encodeUnknownSync(BattleSnapshotSchema)(snapshot),
      ),
    ).toEqual(snapshot);
  });

  test("a battle with a synthetic creature that has the aura twice restores", () => {
    const captain = creatureInit(
      "stat_block_hobgoblin_captain",
      creatureId,
      20,
    );
    const aura = captain.statBlock.statBlock.traits?.find(
      ({ name }) => name === "Aura of Authority",
    );
    if (aura === undefined) throw new Error("Expected the Captain's aura.");
    const twice = startBattleSessionRight({
      battleId: battleId("battle-two-equal-auras"),
      combatants: [
        {
          ...captain,
          statBlock: {
            ...captain.statBlock,
            statBlock: {
              ...captain.statBlock.statBlock,
              traits: [aura, aura],
            },
          },
        },
        characterSeed({ initiative: 10 }),
      ],
    });
    expect(snapshotBattle(twice.state).emanationAuras).toHaveLength(2);
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(twice, null),
    );
    expect(
      Result.getOrThrow(restoreBattleRuntimeContinuation(saved)).session.state,
    ).toEqual(twice.state);
  });

  test("a creature in two Captains' auras keeps the Advantage while either lasts", () => {
    const inBoth = reportAura(withAlly, [allyId, creatureId], secondCreatureId);
    expect(
      attackContributions(inBoth, allyId).filter(
        ({ source }) => source === "emanationAura",
      ),
    ).toEqual([auraAdvantage]);
    const oneLeft = incapacitated(inBoth);
    expect(saveRollModes(oneLeft, allyId)).toEqual(advantageFor(allyId));
    expect(saveRollModes(oneLeft)).toEqual(advantageFor(creatureId));
  });
});
