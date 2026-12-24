// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-PALADIN-AURA-COURAGE-DEVOTION paladin_aura_of_courage
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-PALADIN-AURA-COURAGE-DEVOTION paladin_aura_of_devotion
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.emanation-aura-member-grant
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// RAW: .references/srd-5.2.1/classes.md, Paladin, "Aura of Courage" ("You and
// your allies have Immunity to the Frightened condition while in your Aura of
// Protection. If a Frightened ally enters the aura, that condition has no
// effect on that ally while there.") and Oath of Devotion, "Aura of Devotion"
// (the same for the Charmed condition); rules-glossary.md, "Immunity" ("If you
// have Immunity to a damage type or a condition, it doesn't affect you in any
// way.").
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  hasCondition,
  isIncapacitated,
} from "@dnd/shared-algebras/conditions-algebra";
import type { BattleCreatureInit } from "./battle-init.ts";
import type {
  BattleOrdinaryHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "./battle-state-execution.ts";
import { resultAfterEmanationAuraSuppressionLapses } from "./battle-reducer/emanation-aura-lapse.ts";
import {
  applyCondition,
  battleProcedureExecutionRefForTest,
  characterSeed,
  resolveBattleSubject,
  skeletonId,
  supportedBattleUnitRef,
  testBattleCreatureStateWithConditions,
  testCharacterD20Statistics,
  wizardId,
  wizardVsSkeletonBattle,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { combatantId } from "./identity.ts";
import { unitId } from "@dnd/shared/game-facts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import { removeBattleCombatants } from "./battle-reducer/api-lifecycle.ts";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { difficultyClass, Hp, movementFeet } from "@dnd/shared/types";
import {
  charmPersonUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleUnitSupportProfilesForUnit,
  type BattleUnitSupportProfile,
} from "./unit-feature-support.ts";

const protectionUnit = unitLibrary.requireUnit("paladin_aura_of_protection");
const courageUnit = unitLibrary.requireUnit("paladin_aura_of_courage");
const devotionUnit = unitLibrary.requireUnit("paladin_aura_of_devotion");
const paladinId = combatantId("courage-paladin");
const secondPaladinId = combatantId("courage-second-paladin");
const allyId = combatantId("courage-ally");

type AuraCondition = "frightened" | "charmed";

function paladinSeed(input: {
  readonly id: typeof paladinId;
  readonly initiative: number;
  readonly augments: readonly (typeof courageUnit)[];
}): BattleCreatureInit {
  return characterSeed({
    combatantId: input.id,
    displayName: "Paladin",
    initiative: input.initiative,
    classLevels: [{ className: "paladin", level: 10 }],
    d20Statistics: testCharacterD20Statistics({ cha: 16 }),
    attack: null,
    characterUnitRefs: [
      supportedBattleUnitRef(protectionUnit),
      ...input.augments.map(supportedBattleUnitRef),
    ],
  });
}

function auraBattle(input?: { readonly secondPaladin?: boolean }) {
  return wizardVsSkeletonBattle({
    extraCombatants: [
      paladinSeed({
        id: paladinId,
        initiative: 15,
        augments: [courageUnit, devotionUnit],
      }),
      characterSeed({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 12,
        attack: null,
      }),
      ...(input?.secondPaladin === true
        ? [paladinSeed({ id: secondPaladinId, initiative: 11, augments: [] })]
        : []),
    ],
  }).state;
}

function reported(
  state: BattleState,
  originId: typeof paladinId,
  memberIds: readonly (typeof paladinId)[],
): BattleState {
  const auraRef = snapshotBattle(state).emanationAuras.find(
    (aura) => aura.originId === originId,
  )?.auraRef;
  if (auraRef === undefined) throw new Error("Expected the Paladin's aura.");
  const result = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: wizardId,
      command: "reportEmanationAuraMembers",
      originId,
      auraRef,
      memberIds,
    },
    fills: [],
  });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function withCondition(
  state: BattleState,
  id: typeof paladinId,
  condition: AuraCondition | "incapacitated",
): BattleState {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      id,
      testBattleCreatureStateWithConditions(
        creature,
        applyCondition(creature.standaloneConditions, condition),
      ),
    ),
  };
}

function withDead(state: BattleState, id: typeof paladinId): BattleState {
  const creature = requireCombatant(state, id);
  if (creature.positiveHpUnconscious !== null) {
    throw new Error("Expected a creature that isn't Knocked Out.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...creature,
      hp: Hp(0),
      zeroHpLifecycle: {
        policy: "usesDeathSavingThrows",
        deathSaves: { tag: "dead" },
      },
    }),
  };
}

function conditionsOf(state: BattleState, id: typeof paladinId) {
  return combatantConditions(state, requireCombatant(state, id));
}

function has(
  state: BattleState,
  id: typeof paladinId,
  condition: AuraCondition,
): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    condition,
  );
}

function prevented(
  state: BattleState,
  id: typeof paladinId,
  condition: AuraCondition,
): boolean {
  return conditionApplicationPreventedByConditionImmunity(
    state,
    requireCombatant(state, id),
    condition,
  );
}

function hypnotized(state: BattleState): BattleState {
  const ally = requireCombatant(state, allyId);
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: ally,
    effect: {
      kind: "condition",
      sourceProcedureRef: battleProcedureExecutionRefForTest("aura-hypnotic"),
      sourceCombatantId: skeletonId,
      conditions: ["charmed"],
      end: {
        kind: "shake",
        shakerReach: "physicalReach",
        followUpSave: null,
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: { kind: "zeroWhileCharmed" },
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(allyId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
  };
}

// The ally, Incapacitated by a stored Charm the aura suppresses, concentrates
// and grapples the Skeleton.
function shieldedActingAlly(inside: BattleState): BattleState {
  return {
    ...inside,
    combatants: new Map(inside.combatants).set(allyId, {
      ...requireCombatant(inside, allyId),
      concentration: {
        sourceProcedureRef:
          battleProcedureExecutionRefForTest("aura-concentration"),
        effectKind: "spellEffect",
      },
    }),
    grapples: [
      {
        grapplerId: allyId,
        targetId: skeletonId,
        escapeDc: difficultyClass(13),
        reachFeet: movementFeet(5),
        hand: "left",
      },
    ],
  };
}

describe("Aura of Courage and Aura of Devotion", () => {
  test("their records add a condition Immunity to Aura of Protection's members", () => {
    expect(
      Result.getOrThrow(
        battleUnitSupportProfilesForUnit({ unit: courageUnit }),
      ),
    ).toEqual<readonly BattleUnitSupportProfile[]>([
      {
        kind: "emanationAuraMemberGrant",
        auraUnitId: unitId("paladin_aura_of_protection"),
        grant: { kind: "conditionImmunity", conditions: ["frightened"] },
      },
    ]);
    expect(
      Result.getOrThrow(
        battleUnitSupportProfilesForUnit({ unit: devotionUnit }),
      ),
    ).toEqual<readonly BattleUnitSupportProfile[]>([
      {
        kind: "emanationAuraMemberGrant",
        auraUnitId: unitId("paladin_aura_of_protection"),
        grant: { kind: "conditionImmunity", conditions: ["charmed"] },
      },
    ]);
  });

  test("a Frightened or Charmed ally has no such condition while in the aura", () => {
    const outside = withCondition(
      withCondition(auraBattle(), allyId, "frightened"),
      allyId,
      "charmed",
    );
    expect(has(outside, allyId, "frightened")).toBe(true);
    expect(has(outside, allyId, "charmed")).toBe(true);
    const inside = reported(outside, paladinId, [allyId]);
    expect(has(inside, allyId, "frightened")).toBe(false);
    expect(has(inside, allyId, "charmed")).toBe(false);
    // The condition is suppressed, not removed: it holds again once the ally
    // leaves the aura.
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          requireCombatant(inside, allyId),
        ),
        "frightened",
      ),
    ).toBe(true);
    const left = reported(inside, paladinId, []);
    expect(has(left, allyId, "frightened")).toBe(true);
    expect(has(left, allyId, "charmed")).toBe(true);
  });

  test("a member can't be given Frightened or Charmed", () => {
    const state = auraBattle();
    expect(prevented(state, allyId, "frightened")).toBe(false);
    const inside = reported(state, paladinId, [allyId]);
    expect(prevented(inside, allyId, "frightened")).toBe(true);
    expect(prevented(inside, allyId, "charmed")).toBe(true);
    // The Paladin is in its own aura without a report.
    expect(prevented(state, paladinId, "frightened")).toBe(true);
    expect(
      conditionApplicationPreventedByConditionImmunity(
        inside,
        requireCombatant(inside, allyId),
        "charmed",
      ),
    ).toBe(true);
  });

  test("the Immunity ends while the Paladin is Incapacitated", () => {
    const inside = withCondition(
      reported(auraBattle(), paladinId, [allyId]),
      allyId,
      "frightened",
    );
    const incapacitated = withCondition(inside, paladinId, "incapacitated");
    expect(has(incapacitated, allyId, "frightened")).toBe(true);
    expect(prevented(incapacitated, allyId, "charmed")).toBe(false);
  });

  test("the Immunity ends once the Paladin is dead", () => {
    const inside = withCondition(
      reported(auraBattle(), paladinId, [allyId]),
      allyId,
      "frightened",
    );
    const dead = withDead(inside, paladinId);
    expect(has(inside, allyId, "frightened")).toBe(false);
    expect(has(dead, allyId, "frightened")).toBe(true);
    expect(prevented(dead, allyId, "charmed")).toBe(false);
  });

  test("a creature that chose another Paladin's aura gets only that aura's Immunities", () => {
    const state = auraBattle({ secondPaladin: true });
    // The ally chose the second Paladin's Aura of Protection, which has no
    // Aura of Courage.
    const inSecond = withCondition(
      reported(state, secondPaladinId, [allyId]),
      allyId,
      "frightened",
    );
    expect(has(inSecond, allyId, "frightened")).toBe(true);
    // The second Paladin chose the first's aura over its own.
    const secondInFirst = reported(inSecond, paladinId, [secondPaladinId]);
    expect(prevented(secondInFirst, secondPaladinId, "frightened")).toBe(true);
    expect(prevented(secondInFirst, allyId, "frightened")).toBe(false);
  });

  test("Charm Person doesn't charm a Paladin with Aura of Devotion", () => {
    const charmed = (augments: readonly (typeof courageUnit)[]) => {
      const session = spellBattle({
        preparedSpells: [spellRecord(charmPersonUnitId)],
        targetClassLevels: [{ className: "paladin", level: 7 }],
        targetUnitRefs: [
          supportedBattleUnitRef(protectionUnit),
          ...augments.map(supportedBattleUnitRef),
        ],
      });
      const act = spellAct({ session, spellId: charmPersonUnitId });
      const targetFill = spellTargetListFill(
        requireHole(act.initialHoles, "spellTargetList"),
        spellCasterId,
        charmPersonUnitId,
        [spellTargetId],
      );
      const saveHole = requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [targetFill],
        }),
        "savingThrowOutcome",
      );
      const resolved = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          targetFill,
          savingThrowOutcomeFill(saveHole, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      });
      if (resolved.tag !== "resolved") throw new Error("Expected the cast.");
      return requireCombatant(resolved.state, spellTargetId).activeEffects.some(
        (effect) =>
          effect.kind === "condition" &&
          effect.conditions.some((condition) => condition === "charmed"),
      );
    };
    expect(charmed([])).toBe(true);
    expect(charmed([devotionUnit])).toBe(false);
  });

  test("a Charm that Incapacitates has no effect in the aura, and its return ends Concentration and grapples", () => {
    const outside = hypnotized(auraBattle());
    expect(isIncapacitated(conditionsOf(outside, allyId))).toBe(true);
    const inside = reported(outside, paladinId, [allyId]);
    expect(isIncapacitated(conditionsOf(inside, allyId))).toBe(false);
    const acting = shieldedActingAlly(inside);
    const left = reported(acting, paladinId, []);
    expect(isIncapacitated(conditionsOf(left, allyId))).toBe(true);
    expect(requireCombatant(left, allyId).concentration).toBeNull();
    expect(left.grapples).toEqual([]);
    // The Paladin leaving the battle ends the aura's cover the same way.
    const removed = removeBattleCombatants({
      state: acting,
      combatantIds: [paladinId],
    });
    if (Result.isFailure(removed)) throw new Error("Expected the removal.");
    expect(requireCombatant(removed.success, allyId).concentration).toBeNull();
    expect(removed.success.grapples).toEqual([]);
  });

  test("a step that stops at a durable checkpoint also ends Concentration and grapples the aura no longer covers", () => {
    const acting = shieldedActingAlly(
      reported(hypnotized(auraBattle()), paladinId, [allyId]),
    );
    // The step clears the ally from the aura; the lapse is left to the check.
    const left: BattleState = { ...acting, emanationAuraMembers: [] };
    expect(requireCombatant(left, allyId).concentration).not.toBeNull();
    const stopped = (
      state: BattleState,
      checkpoint: boolean,
    ): BattleResolutionResult => ({
      tag: "needsHoles",
      state,
      frontier: {
        kind: "holes",
        replaySubject: {
          tag: "runtimeCommand",
          actorId: paladinId,
          command: "endTurn",
        },
        // Only the result's commitment is read; no hole field is inspected.
        holes: [{ kind: "deathSavingThrow" } as BattleOrdinaryHole],
        pendingProcedure: { kind: "subjectResolution" },
      },
      snapshot: snapshotBattle(state),
      ...(checkpoint
        ? { checkpointBoundary: DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY }
        : {}),
    });
    const committed = resultAfterEmanationAuraSuppressionLapses(
      acting,
      stopped(left, true),
    );
    if (committed.tag !== "needsHoles") throw new Error("Expected holes.");
    expect(requireCombatant(committed.state, allyId).concentration).toBeNull();
    expect(committed.state.grapples).toEqual([]);
    expect(committed.snapshot).toEqual(snapshotBattle(committed.state));
    // A step that stops without committing leaves its state for the step that
    // later commits it.
    const pending = stopped(left, false);
    expect(resultAfterEmanationAuraSuppressionLapses(acting, pending)).toBe(
      pending,
    );
  });
});
