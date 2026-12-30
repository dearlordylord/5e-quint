import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  attackExecutionSelectionForSubjectForTest,
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  characterAttackSubjectForTest,
  cuttingWordsResource,
  cuttingWordsUnit,
  movementFeet,
  reactionModifierUnitRef,
  testBattleCreatureStateWithConditions,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import {
  battleAreaId,
  battleLineDirectionId,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "../index.ts";
import {
  sphereAllyId as allyId,
  sphereBattle,
  withEnclosingBarrier,
} from "../resilient-sphere.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  zeroAbilityWeaponAttack,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "../unit-profile-admission.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  enclosingBarrierFillIssue,
  enclosingBarrierSubjectIssue,
} from "./enclosing-barrier-acts.ts";
import { failedSavingThrowReactionRerollOptions } from "./failed-saving-throw-reaction-reroll.ts";
import { fallingCreatureReactionRequestsField } from "./falling-creature-reaction-requests.ts";
import { mayCrossCreatureSpace } from "./movement-fact-requests.ts";
import {
  spellCastInterruptionReactionCapableReactors,
  spellCastReactionFactsHole,
} from "./spell-cast-interruption-reaction-discovery.ts";
import { abilityCheckReductionCandidates } from "./reaction-modifiers.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";
import { livingCombatantIdsReachableBy } from "./enclosing-barrier.ts";

const { state: open } = sphereBattle({
  targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
});
const longsword = attackExecutionSelectionForSubjectForTest(
  characterAttackSubjectForTest(open, spellTargetId, "Longsword"),
);
const casterEnclosed = withEnclosingBarrier(open, spellCasterId);
const targetEnclosed = withEnclosingBarrier(open, spellTargetId);
const allyEnclosed = withEnclosingBarrier(open, allyId);

const command = { tag: "runtimeCommand", actorId: spellCasterId } as const;
const procedureRef = battleProcedureExecutionRefForTest("subject");

describe("which acts a barrier stops", () => {
  const stops = (state: BattleState, subject: BattleSubject) =>
    enclosingBarrierSubjectIssue(state, subject) !== null;

  test("a Reaction between its taker and its target, whoever's turn it is", () => {
    const subject: BattleSubject = {
      ...command,
      command: "retaliationAttack",
      reactorId: spellTargetId,
      targetId: allyId,
      ...longsword,
    };
    expect(stops(open, subject)).toBe(false);
    expect(stops(casterEnclosed, subject)).toBe(false);
    expect(stops(targetEnclosed, subject)).toBe(true);
    expect(stops(allyEnclosed, subject)).toBe(true);
  });

  const place = {
    areaId: battleAreaId("area"),
    effectRef: battleEffectExecutionRefForTest("effect"),
  };
  const areaMembershipTrigger = { kind: "firstEntryOnTurn", ...place } as const;
  const line = { ...place, directionId: battleLineDirectionId("north") };

  // The caster is the creature whose turn it is: the area is outside its barrier.
  test.each<BattleSubject>([
    {
      ...command,
      ...place,
      command: "persistentAreaSaveConditionSave",
      trigger: "entersArea",
    },
    {
      ...command,
      ...place,
      command: "persistentAreaSaveConditionEscapeSave",
      trigger: "entersArea",
    },
    {
      ...command,
      command: "persistentAreaSaveCompositeSave",
      areaMembershipTrigger,
    },
    {
      ...command,
      command: "persistentAreaSaveDamageSave",
      areaMembershipTrigger,
    },
    {
      ...command,
      ...line,
      command: "directionalPersistentAreaSave",
      trigger: "endsTurnInLine",
    },
    {
      ...command,
      ...line,
      command: "directionalPersistentAreaDirectionChange",
    },
    { ...command, ...place, command: "movableZoneSave", trigger: "entersArea" },
    { ...command, ...place, command: "movableZoneReposition" },
    { ...command, command: "designateDirectedMove" },
  ])("$command, for the enclosed creature only", (subject) => {
    expect(stops(casterEnclosed, subject)).toBe(true);
    expect(stops(targetEnclosed, subject)).toBe(false);
  });

  // Each is the caster's act on the target, or one that the target set off.
  test.each<BattleSubject>([
    {
      ...command,
      ...place,
      command: "movableZoneRam",
      targetId: spellTargetId,
      trigger: "rammedBySphere",
    },
    {
      ...command,
      command: "creatureTypeProtectionConditionAttempt",
      sourceCombatantId: spellTargetId,
      condition: "charmed",
    },
    {
      ...command,
      command: "creatureTypeProtectionPossessionAttempt",
      sourceCombatantId: spellTargetId,
    },
    {
      ...command,
      command: "controlledVerticalSuspensionAltitudeControl",
      effectRef: place.effectRef,
      targetId: spellTargetId,
    },
    {
      ...command,
      command: "opportunityAttack",
      reactorId: spellCasterId,
      targetId: spellTargetId,
      distanceFeet: movementFeet(5),
      ...longsword,
    },
    {
      ...command,
      command: "releaseReadiedAttack",
      reactorId: spellCasterId,
      targetId: spellTargetId,
      procedureRef: longsword.procedureRef,
    },
    {
      tag: "spawnedCompanionTouchSpellProxy",
      actorId: spellCasterId,
      procedureRef,
      companionId: spellTargetId,
      spellAction: "action",
      mode: { tag: "cast" },
    },
    {
      tag: "spawnedCompanionSharedSenses",
      actorId: spellCasterId,
      familiarId: spellTargetId,
    },
  ])("an act between two creatures: %o", (subject) => {
    expect(stops(open, subject)).toBe(false);
    expect(stops(allyEnclosed, subject)).toBe(false);
    expect(stops(casterEnclosed, subject)).toBe(true);
    expect(stops(targetEnclosed, subject)).toBe(true);
  });

  test("not the acts a creature does by itself, or on its own turn", () => {
    const subjects: readonly BattleSubject[] = [
      { ...command, command: "endTurn" },
      { ...command, command: "endConcentration" },
      { ...command, command: "dropProne" },
      // It rolled its barrier out of Moonbeam, and can shape-shift again.
      { ...command, ...place, command: "persistentAreaSaveDamageExit" },
      { tag: "action", actorId: spellCasterId, action: "dodge" },
      // The table's reports of what an earlier spell does on its target.
      { ...command, command: "dealPhantasmDamage", targetId: spellTargetId },
      {
        ...command,
        command: "completeSuggestedActivity",
        effectRef: place.effectRef,
        targetId: spellTargetId,
      },
      // Letting go of a creature needs no way to it.
      { ...command, command: "releaseGrapple", targetId: spellTargetId },
    ];
    for (const subject of subjects)
      expect(stops(casterEnclosed, subject)).toBe(false);
  });
});

describe("which creatures the fills may name", () => {
  const issue = (
    state: BattleState,
    subject: BattleSubject,
    value: CombatantId,
  ) =>
    enclosingBarrierFillIssue({
      state,
      subject,
      fills: [{ kind: "targetChoice", holeId: ATTACK_TARGET_HOLE_ID, value }],
    });
  const cast: BattleSubject = {
    tag: "actionSpell",
    actorId: spellCasterId,
    procedureRef,
    mode: { tag: "cast" },
  };

  test("those on the actor's side of every barrier", () => {
    expect(issue(targetEnclosed, cast, allyId)).toBeNull();
    expect(issue(targetEnclosed, cast, spellTargetId)).not.toBeNull();
    expect(issue(casterEnclosed, cast, allyId)).not.toBeNull();
    expect(issue(casterEnclosed, cast, spellCasterId)).toBeNull();
  });

  test("at the end of an enclosed creature's turn, any that isn't enclosed", () => {
    const endTurn: BattleSubject = { ...command, command: "endTurn" };
    expect(issue(casterEnclosed, endTurn, allyId)).toBeNull();
    expect(issue(targetEnclosed, endTurn, spellTargetId)).not.toBeNull();
  });
});

test("a barrier around either caster keeps Counterspell from the other", () => {
  const { state } = sphereBattle({
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("counterspell")],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    }),
  });
  const [invocation] = supportedSpellActs(
    state,
    requireCombatant(state, spellCasterId),
  );
  if (invocation === undefined) throw new Error("Expected the caster's spell.");
  const canBeInterrupted = (battle: BattleState) =>
    spellCastReactionFactsHole({
      state: battle,
      casterId: spellCasterId,
      invocation,
      reactors: spellCastInterruptionReactionCapableReactors(battle),
    }) !== null;
  expect(canBeInterrupted(state)).toBe(true);
  expect(canBeInterrupted(withEnclosingBarrier(state, allyId))).toBe(true);
  expect(canBeInterrupted(withEnclosingBarrier(state, spellTargetId))).toBe(
    false,
  );
  expect(canBeInterrupted(withEnclosingBarrier(state, spellCasterId))).toBe(
    false,
  );
});

describe("what reaches a creature only on the same side", () => {
  test("the touch of Lay On Hands", () => {
    expect(livingCombatantIdsReachableBy(open, spellCasterId)).toEqual([
      spellCasterId,
      spellTargetId,
      allyId,
    ]);
    expect(
      livingCombatantIdsReachableBy(targetEnclosed, spellCasterId),
    ).toEqual([spellCasterId, allyId]);
    expect(
      livingCombatantIdsReachableBy(casterEnclosed, spellCasterId),
    ).toEqual([spellCasterId]);
  });

  test("Feather Fall, for a creature that falls in its sphere", () => {
    const { state } = sphereBattle({
      preparedSpells: [spellRecord("feather_fall")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const reactors = (battle: BattleState) =>
      (
        fallingCreatureReactionRequestsField(battle, spellTargetId)
          .fallingCreatureReactionRequests ?? []
      ).map(({ reactorId }) => reactorId);
    expect(reactors(state)).toEqual([spellCasterId]);
    expect(reactors(withEnclosingBarrier(state, spellTargetId))).toEqual([]);
    expect(reactors(withEnclosingBarrier(state, spellCasterId))).toEqual([]);
  });

  test("Countercharm, but the enclosed Bard's own save can be rerolled", () => {
    const unit = unitLibrary.requireUnit("bard_countercharm");
    const { state } = sphereBattle({
      targetClassLevels: [{ className: "bard", level: 7 }],
      targetUnitRefs: [
        Result.getOrThrow(
          battleUnitRefWithSupportProfiles({
            unitRef: { unitId: unit.id },
            unit,
          }),
        ),
      ],
    });
    const reactors = (battle: BattleState, rollerId: CombatantId) =>
      failedSavingThrowReactionRerollOptions({
        state: battle,
        scope: { kind: "oneStep" },
        roll: { holeId: ATTACK_TARGET_HOLE_ID, rollerId },
        context: {
          failedSaveConditions: ["frightened"],
          rollerRollMode: undefined,
          committedReactorIds: [],
          recorded: false,
        },
      }).map(({ reactorId }) => reactorId);
    const bardEnclosed = withEnclosingBarrier(state, spellTargetId);
    expect(reactors(state, allyId)).toEqual([spellTargetId]);
    expect(reactors(withEnclosingBarrier(state, allyId), allyId)).toEqual([]);
    expect(reactors(bardEnclosed, allyId)).toEqual([]);
    expect(reactors(bardEnclosed, spellTargetId)).toEqual([spellTargetId]);
  });

  test("Cutting Words, on an ability check", () => {
    const { state } = sphereBattle({
      targetClassLevels: [{ className: "bard", level: 3 }],
      targetResources: [cuttingWordsResource()],
      targetUnitRefs: [reactionModifierUnitRef(cuttingWordsUnit().id)],
    });
    const bards = (battle: BattleState) =>
      abilityCheckReductionCandidates(battle, spellCasterId, undefined).length;
    expect(bards(state)).toBe(1);
    expect(bards(withEnclosingBarrier(state, allyId))).toBe(1);
    expect(bards(withEnclosingBarrier(state, spellTargetId))).toBe(0);
    expect(bards(withEnclosingBarrier(state, spellCasterId))).toBe(0);
  });

  test("no movement through the space of an Incapacitated creature", () => {
    const crosses = (battle: BattleState) => {
      const occupant = requireCombatant(battle, spellTargetId);
      return mayCrossCreatureSpace(
        battle,
        requireCombatant(battle, spellCasterId),
        testBattleCreatureStateWithConditions(
          occupant,
          applyCondition(occupant.standaloneConditions, "incapacitated"),
        ),
      );
    };
    expect(crosses(open)).toBe(true);
    expect(crosses(targetEnclosed)).toBe(false);
  });
});
