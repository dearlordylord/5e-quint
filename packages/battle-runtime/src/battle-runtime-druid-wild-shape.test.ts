import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import { attackRollModeContributions } from "./battle-reducer/attack-roll-mode-collector.ts";
import { opportunityAttackExecutionCandidates } from "./battle-reducer/movement-speed.ts";
import { savingThrowContributions } from "./battle-reducer/saving-throw-modifier-collector.ts";
import { BATTLE_WITHOUT_AURAS } from "./condition-ledger.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import { pickUpLoadoutWeapon } from "./loadout-weapon-pickup.test-support.ts";
import {
  battleGroundObjectState,
  battleObjectIsOnGround,
} from "./battle-reducer/object-custody-queries.ts";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  statBlockId,
  unitId as parseSharedUnitId,
  statBlockId as parseSharedStatBlockId,
} from "@dnd/shared/game-facts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.druid-wild-shape-known-form
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-score
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-D20-STAT-PROJECTION druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-BEAST-SPELLS-CASTING druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-STAT-BLOCK-MULTI-DAMAGE druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-STAT-BLOCK-TRAIT-ADVANTAGE druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-STAT-BLOCK-ATTACK-HIT-RIDERS druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-STAT-BLOCK-SIZE-GATED-CONDITION-RIDERS druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-STAT-BLOCK-NON-ATTACK-ACTIONS druid_wild_shape
import {
  battleActSpellPresentation,
  discoverBattleActsWithStatBlockProjectionIssues,
  battleSubjectPresentation,
} from "./battle-act-composition.ts";
import {
  armorClass,
  armorClassDelta,
  defaultArmorClassState,
  defaultUnarmoredArmorClassBase,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  wornItemArmorClassBonuses,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  abilityModifier,
  attackBonus,
  ClassLevel,
  D6RollResult,
  Hp,
  Integer,
  movementFeet,
  OwnedItemInstanceIdSchema,
  PositiveInteger,
  abilityScore,
} from "@dnd/shared/types";
import type { SpellRecord, StatBlockRecord } from "@dnd/surface/surface/types";
import {
  decodeUnitRecordSync,
  StatBlockProcedureOrdinalSchema,
  StatBlockProcedureResourceOrdinalSchema,
} from "@dnd/surface/surface/schema";
import druidWildShapeInput from "../../surface/content/druid_wild_shape.json";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import { resolveReplayContinuationFromState } from "./battle-execution-composition.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "./character-battle-resource-execution.ts";
import type { CharacterBattleClassLevel } from "./character-class-level.ts";
import {
  isNonSpellStatBlockProcedureBinding,
  spendStatBlockProcedureResources,
} from "./stat-block-execution-state.ts";
import { projectAuthoredStatBlock } from "./stat-block-authored-projection.ts";
import {
  statBlockProcedurePresentationsForActor,
  statBlockProjectionIssuesForActor,
} from "./stat-block-presentation.ts";
import type { BattleRuntimeContext } from "./battle-runtime-context.ts";
import { spendAmmunitionForAcceptedAttack } from "./battle-ammunition.ts";

type CharacterSeedInput = Parameters<typeof characterSeed>[0];

import {
  activeDruidWildShape,
  combatantSkillProficiencies,
  mapActiveDruidWildShapeExecution,
} from "./battle-reducer/druid-wild-shape.ts";
import { damageAmountAfterTargetAdjustments } from "./battle-reducer/damage-helpers.ts";
import {
  javelinOfLightning,
  javelinUnitId,
} from "./battle-reducer/thrown-weapon-bolt.test-support.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./battle-reducer/spell-condition-effects-helpers.ts";
import { applyStatBlockAttackHitConditionRiders } from "./battle-reducer/statblock-attack-hit-condition-riders.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { sacredWeaponHeldMeleeWeapons } from "./battle-reducer/unit-feature-discovery.ts";
import { combatantHandUses } from "./battle-reducer/creature-state-leaves.ts";
import { weaponGripChangeAdmission } from "./battle-reducer/weapon-grip.ts";
import {
  attackInitialTargetHole,
  attackExecutionSelectionForSubjectForTest,
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleFrontierInterruptDecisionForState,
  battleObjectId,
  battleTablePositionId,
  characterSeed,
  combatantId,
  damageRollFill,
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  findHole,
  goblinAttackSubject,
  goblinId,
  movementFill,
  requireHole,
  requireOrdinaryFrontier,
  requireNonSwarmStatBlockRecordForTest,
  requireResolved,
  resolveBattleSubject,
  resource,
  snapshotBattle,
  spellRecord,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  targetFill,
  testCharacterWeaponAttackForUnit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  admitCharacterWeaponAttackExecutionWeapon,
  admitCharacterWeaponAttackExecutionWeaponWithSyntheticMastery,
} from "./battle-runtime.test-support.ts";
import {
  BattleHoleSchema,
  activeDruidWildShapeEffect,
  activeDruidWildShapeForm,
  battleDruidWildShapeKnownFormSupportForUnit,
  battleStateWithGroundObjects,
  battleAvailableDruidWildShapeKnownForms,
  battleCheckpointFrontierEnvelope,
  wildShapeKnownFormsIssueMessage,
  BattleFillSchema,
  BattleCheckpointFrontierEnvelopeSchema,
  battleShapeShiftedRuntimeState,
  combatantAbilityCheckModifier,
  combatantD20AbilityScore,
  characterEffectiveLoadout,
  heldItemBattleObjectId,
  combatantHasActiveDruidWildShape,
  combatantIsShapeShifted,
  combatantSavingThrowModifier,
  combatantSkillModifier,
  parseSupportedUnitFeatureProfile,
  removeBattleRuntimeCombatants,
  revertShapeShiftedCombatantToTrueForm,
  revertShapeShiftedRuntimeState,
  startBattle,
  validateWildShapeEquipmentDispositionFill,
  wildShapeFormActionSurfaceInventory,
  wildShapeLoadoutObjectRefs,
  wildShapeEquipmentObjectRefs,
  type BattleCreatureState,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CharacterBattleCreatureState,
  type CharacterBattleD20Statistics,
  type CharacterWeaponAttackActionOption,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
} from "./index.ts";
import { canonicalHeldObjectIdsForActor } from "./battle-reducer/compelled-behavior-discovery.ts";
import { statBlockProcedurePresentations } from "./stat-block-presentation.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { DRUID_BEAST_SPELLS_CLASS_LEVEL } from "./unit-feature-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { shillelaghUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { bonusSpellAct } from "./unit-profile-admission-spell-fill.test-support.ts";

import {
  wornItemAbilityCheckTerms,
  wornItemSavingThrowTerms,
} from "./battle-reducer/worn-items.ts";
import { stateWithOwnedWeaponChange } from "./battle-reducer/owned-weapon-custody.ts";

const druidId = combatantId("wild-shape-druid");
const ratId = statBlockId("stat_block_rat");
const ridingHorseId = statBlockId("stat_block_riding_horse");
const lizardId = statBlockId("stat_block_lizard");
const catId = statBlockId("stat_block_cat");

type DruidWildShapeInputPhase =
  (typeof druidWildShapeInput.mechanics.phases)[number];

function syntheticDruidWildShapeUnit(
  id: string,
  mutatePhase: (phase: DruidWildShapeInputPhase) => unknown,
) {
  return decodeUnitRecordSync({
    ...druidWildShapeInput,
    id,
    name: id,
    provenance: { kind: "synthetic-test", section: id },
    mechanics: {
      ...druidWildShapeInput.mechanics,
      phases: druidWildShapeInput.mechanics.phases.map(mutatePhase),
    },
  });
}
const wolfId = statBlockId("stat_block_wolf");
const spiderId = statBlockId("stat_block_spider");
const syntheticNonLiteralSizeFormId = "synthetic_non_literal_size_form";
const syntheticCoordinatedShapeId = "synthetic_coordinated_shape";
const syntheticUntypedCoordinatedShapeId =
  "synthetic_untyped_coordinated_shape";
const syntheticActionSectionFormId = "synthetic_action_section_form";
const syntheticSupportedNonAttackFormId = "synthetic_supported_non_attack_form";
const syntheticTraitProjectionFormId = "synthetic_trait_projection_form";
const syntheticTypedRidersFormId = "synthetic_typed_riders_form";
const packAllyId = combatantId("wild-shape-pack-ally");
const druidGroundPositionId = battleTablePositionId(
  "wild-shape-druid-ground-position",
);
const druidOffHandGroundPositionId = battleTablePositionId(
  "wild-shape-druid-off-hand-ground-position",
);
const incapacitatedPackAllyId = combatantId(
  "wild-shape-incapacitated-pack-ally",
);

type AttackProcedureEntry = Extract<
  NonNullable<StatBlockRecord["statBlock"]["actions"]>[number],
  { readonly kind: "executable" }
> & {
  readonly procedure: Extract<
    Extract<
      NonNullable<StatBlockRecord["statBlock"]["actions"]>[number],
      { readonly kind: "executable" }
    >["procedure"],
    { readonly kind: "attack_roll" }
  >;
};

function testProcedureOrdinal(value: number) {
  return Schema.decodeSync(StatBlockProcedureOrdinalSchema)(value);
}

function testResourceOrdinal(value: number) {
  return Schema.decodeSync(StatBlockProcedureResourceOrdinalSchema)(value);
}

test("replay rejects a Wild Shape subject bound to an unrelated procedure", () => {
  const state = druidWildShapeBattle();
  const subject = wildShapeSubject(state, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const actor = requireCharacter(state, druidId);
  const unrelatedProcedureRef = actor.origin.execution.procedureBindings.find(
    (binding) => binding.procedureRef !== subject.procedureRef,
  )?.procedureRef;
  if (unrelatedProcedureRef === undefined) {
    throw new Error("Expected an unrelated Druid procedure binding.");
  }

  expect(
    resolveReplayContinuationFromState(
      state,
      {
        kind: "replay",
        subject: { ...subject, procedureRef: unrelatedProcedureRef },
        fills: [],
      },
      { trigger: "attackHit" },
      [],
    ),
  ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
});

test("assumes, reuses, and dismisses a known Beast Wild Shape form", () => {
  const initial = druidWildShapeBattle();
  const assumeRidingHorse = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });

  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(initial, assumeRidingHorse),
  );
  const activeDruid = requireCharacter(assumed.state, druidId);
  const initialDruid = requireCharacter(initial, druidId);
  const firstWildShapeEffect = activeDruid.activeEffects.find(
    (effect) => effect.kind === "druidWildShapeForm",
  );
  expect(firstWildShapeEffect).toHaveProperty("effectRef");
  expect(Number(activeDruid.nextEffectOrdinal)).toBe(
    Number(initialDruid.nextEffectOrdinal) + 1,
  );
  const activeForm = activeDruidWildShapeForm(
    BATTLE_WITHOUT_AURAS,
    activeDruid,
  );
  expect(activeForm?.id).toBe(ridingHorseId);
  expect(Number(activeDruid.tempHp)).toBe(2);
  expect(druidWildShapeUsesRemaining(activeDruid)).toBe(1);
  expect(assumed.state.currentTurnResources.currentHasBonusAction).toBe(false);
  expect(
    assumed.routeEvents?.filter(
      (event) => "subject" in event && event.subject === "activeFormLifecycle",
    ),
  ).toEqual([
    expect.objectContaining({
      fill: "wildShapeEquipmentDisposition",
      owner: "battleActionEconomy",
    }),
    expect.objectContaining({ owner: "battleFeatureResource" }),
    expect.objectContaining({ owner: "battleTemporaryHitPoint" }),
    expect.objectContaining({ owner: "battleActiveEffect" }),
    expect.objectContaining({ owner: "battleCreatureState" }),
    expect.objectContaining({ owner: "battleMovementResource" }),
  ]);

  const activeSnapshot = snapshotCreature(assumed.snapshot, druidId);
  expect(activeSnapshot.size).toBe("large");
  expect(Number(activeSnapshot.armorClass)).toBe(11);
  expect(Number(activeSnapshot.movement.speedFeet)).toBe(60);

  const activeActs = discoverBattleActCandidates(assumed.state);
  expect(
    activeActs.some((act) =>
      isAttackActForProcedure(
        act,
        wildShapeStatBlockAttackProcedureRef(assumed.state, "Hooves"),
      ),
    ),
  ).toBe(true);
  expect(
    activeActs.some(
      (act) =>
        act.subject.tag === "actionSpell" ||
        isAttackActForProcedure(
          act,
          trueFormMainAttackProcedureRef(assumed.state),
        ),
    ),
  ).toBe(false);

  const nextTurn = restoreBonusAction(assumed.state);
  const assumeCat = wildShapeSubject(nextTurn, {
    action: "assumeForm",
    formStatBlockId: catId,
  });
  const reused = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(nextTurn, assumeCat),
  );
  const reusedDruid = requireCharacter(reused.state, druidId);
  const secondWildShapeEffect = reusedDruid.activeEffects.find(
    (effect) => effect.kind === "druidWildShapeForm",
  );
  expect(secondWildShapeEffect).toHaveProperty("effectRef");
  const firstWildShapeRef =
    firstWildShapeEffect !== undefined && "effectRef" in firstWildShapeEffect
      ? firstWildShapeEffect.effectRef
      : undefined;
  const secondWildShapeRef =
    secondWildShapeEffect !== undefined && "effectRef" in secondWildShapeEffect
      ? secondWildShapeEffect.effectRef
      : undefined;
  expect(secondWildShapeRef).not.toBe(firstWildShapeRef);
  expect(Number(reusedDruid.nextEffectOrdinal)).toBe(
    Number(activeDruid.nextEffectOrdinal) + 1,
  );
  expect(activeDruidWildShapeForm(BATTLE_WITHOUT_AURAS, reusedDruid)?.id).toBe(
    catId,
  );
  expect(
    discoverBattleActCandidates(reused.state).some((act) =>
      isAttackActForProcedure(
        act,
        wildShapeStatBlockAttackProcedureRef(reused.state, "Scratch"),
      ),
    ),
  ).toBe(true);
  expect(
    reusedDruid.activeEffects.filter(
      (effect) => effect.kind === "druidWildShapeForm",
    ),
  ).toHaveLength(1);
  expect(druidWildShapeUsesRemaining(reusedDruid)).toBe(0);

  const dismissTurn = restoreBonusAction(reused.state);
  const dismiss = wildShapeSubject(dismissTurn, { action: "dismiss" });
  const dismissed = requireResolved(
    resolveDruidWildShape(dismissTurn, dismiss),
  );
  const dismissedDruid = requireCharacter(dismissed.state, druidId);
  expect(
    combatantHasActiveDruidWildShape(BATTLE_WITHOUT_AURAS, dismissedDruid),
  ).toBe(false);
  expect(druidWildShapeUsesRemaining(dismissedDruid)).toBe(0);
  expect(
    dismissed.routeEvents?.filter(
      (event) => "subject" in event && event.subject === "activeFormLifecycle",
    ),
  ).toEqual([
    expect.objectContaining({ owner: "battleActionEconomy" }),
    expect.objectContaining({ owner: "battleActiveEffect" }),
    expect.objectContaining({ owner: "battleCreatureState" }),
    expect.objectContaining({ owner: "battleMovementResource" }),
  ]);

  const dismissedSnapshot = snapshotCreature(dismissed.snapshot, druidId);
  expect(dismissedSnapshot.size).toBe("medium");
  expect(Number(dismissedSnapshot.movement.speedFeet)).toBe(30);
});

test("roundtrips a runtime-produced Wild Shape Opportunity Attack frontier", () => {
  const initial = druidWildShapeBattle();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const wildShapeAttack = discoverBattleActCandidates(assumed.state).find(
    (act) =>
      isAttackActForProcedure(
        act,
        wildShapeStatBlockAttackProcedureRef(assumed.state, "Hooves"),
      ),
  );
  if (
    wildShapeAttack?.subject.tag !== "action" ||
    wildShapeAttack.subject.action !== "attack"
  ) {
    throw new Error("Expected the active Wild Shape form attack.");
  }
  const goblinTurn = requireResolved(
    endTurn({ state: assumed.state, actorId: druidId }),
  ).state;
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({
      state: goblinTurn,
      subject: moveSubject,
      fills: [],
    }),
    "movement",
  );
  const awaitingOpportunity = resolveBattleSubject({
    state: goblinTurn,
    subject: moveSubject,
    fills: [
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: druidId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              wildShapeAttack.subject,
            ),
          },
        ],
      }),
    ],
  });
  if (awaitingOpportunity.tag !== "needsHoles") {
    throw new Error("Expected a Wild Shape Opportunity Attack interrupt.");
  }
  const frontier = battleFrontierInterruptDecisionForState(
    awaitingOpportunity.state,
  );
  const choice = frontier?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "opportunityAttack" &&
      candidate.subject.reactorId === druidId,
  );
  if (
    choice === undefined ||
    choice.kind !== "nestedProcedure" ||
    choice.subject.command !== "opportunityAttack"
  ) {
    throw new Error("Expected the Wild Shape Opportunity Attack choice.");
  }
  expect(choice.subject.procedureRef).toBe(
    wildShapeAttack.subject.procedureRef,
  );

  const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
    battleCheckpointFrontierEnvelope(awaitingOpportunity.state),
  );
  expect(
    Result.isSuccess(
      Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
        encoded,
      ),
    ),
  ).toBe(true);
});

test("projects active Wild Shape lifecycle ownership when turn control returns to the druid", () => {
  const initial = druidWildShapeBattle();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const targetTurn = requireResolved(
    endTurn({ state: assumed.state, actorId: druidId }),
  );
  const druidTurn = requireResolved(
    endTurn({ state: targetTurn.state, actorId: goblinId }),
  );

  expect(
    druidTurn.routeEvents?.filter(
      (event) => "subject" in event && event.subject === "activeFormLifecycle",
    ),
  ).toEqual([
    expect.objectContaining({ owner: "battleTurnBoundary" }),
    expect.objectContaining({ owner: "battleTurnBoundary" }),
    expect.objectContaining({ owner: "battleActionEconomy" }),
  ]);
});

test("rejects Wild Shape subjects when their form lifecycle becomes stale", () => {
  const initial = druidWildShapeBattle();
  const assumeSubject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const dismissSubject: Extract<
    BattleSubject,
    { readonly tag: "druidWildShape" }
  > = {
    tag: "druidWildShape",
    actorId: druidId,
    procedureRef: assumeSubject.procedureRef,
    action: "dismiss",
  };
  expect(resolveDruidWildShape(initial, dismissSubject)).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
  });

  const initialDruid = requireCharacter(initial, druidId);
  const missingResourceState = {
    ...initial,
    combatants: new Map(initial.combatants).set(druidId, {
      ...initialDruid,
      origin: {
        ...initialDruid.origin,
        resources: [],
      },
    }),
  };
  expect(
    resolveDruidWildShape(missingResourceState, assumeSubject),
  ).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
    message: "Druid Wild Shape is no longer available for the current actor.",
  });

  const unavailableFormState = {
    ...initial,
    combatants: new Map(initial.combatants).set(druidId, {
      ...initialDruid,
      origin: {
        ...initialDruid.origin,
        druidWildShapeAvailableForms: [],
      },
    }),
  };
  expect(
    resolveDruidWildShape(unavailableFormState, assumeSubject),
  ).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
  });

  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(initial, assumeSubject),
  );
  const assumedDruid = requireCharacter(assumed.state, druidId);
  const exhaustedState = restoreBonusAction({
    ...assumed.state,
    combatants: new Map(assumed.state.combatants).set(druidId, {
      ...assumedDruid,
      origin: {
        ...assumedDruid.origin,
        resources: assumedDruid.origin.resources.map((resource) =>
          resourceHasUsesRemaining(resource)
            ? spendCharacterResourceUse(resource)
            : resource,
        ),
      },
    }),
  });
  expect(resolveDruidWildShape(exhaustedState, assumeSubject)).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
  });
});

test("re-assuming a Wild Shape form preserves its committed Stat Block resources", () => {
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const limitedFormId = "synthetic_limited_wild_shape_form";
  const baseAttack = baseForm.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (baseAttack === undefined) {
    throw new Error("Expected the Riding Horse attack fixture.");
  }
  const limitedForm: StatBlockRecord = {
    ...baseForm,
    id: parseSharedStatBlockId(limitedFormId),
    name: "Synthetic Limited Wild Shape Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-limited-wild-shape-form",
    },
    statBlock: {
      ...baseForm.statBlock,
      actions: [
        {
          ...baseAttack,
          procedureOrdinal: testProcedureOrdinal(1),
          resourceRefs: {
            kind: "some",
            ordinals: [testResourceOrdinal(1)],
          },
        },
      ],
      resources: [
        {
          ordinal: testResourceOrdinal(1),
          ownership: "each",
          limit: { kind: "daily", uses: PositiveInteger(1) },
        },
      ],
    },
  };
  const initial = druidWildShapeBattle({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(limitedForm),
  });
  const assumeSubject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: limitedFormId,
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(initial, assumeSubject),
  );
  const assumedDruid = requireCharacter(assumed.state, druidId);
  const firstActive = activeDruidWildShape(BATTLE_WITHOUT_AURAS, assumedDruid);
  const limitedBinding =
    firstActive?.admission.execution.procedureBindings.find(
      (binding) => binding.resourcePoolRefs.length > 0,
    );
  const limitedPool = firstActive?.admission.execution.resourcePools.find(
    (pool) => pool.kind === "daily",
  );
  if (
    firstActive === null ||
    limitedBinding === undefined ||
    limitedPool === undefined
  ) {
    throw new Error("Expected the active limited-use form procedure.");
  }
  const spentDruid = mapActiveDruidWildShapeExecution(
    BATTLE_WITHOUT_AURAS,
    assumedDruid,
    (execution) =>
      spendStatBlockProcedureResources(execution, limitedBinding.procedureRef),
  );
  const spentActive = activeDruidWildShape(BATTLE_WITHOUT_AURAS, spentDruid);
  expect(
    spentActive?.admission.execution.resourcePools.find(
      (pool) => pool.resourcePoolRef === limitedPool.resourcePoolRef,
    ),
  ).toMatchObject({ usesRemaining: 0 });

  const spentState: BattleState = {
    ...assumed.state,
    combatants: new Map(assumed.state.combatants).set(druidId, spentDruid),
  };
  const reAssumeTurn = restoreBonusAction(spentState);
  const reAssumeSubject = wildShapeSubject(reAssumeTurn, {
    action: "assumeForm",
    formStatBlockId: limitedFormId,
  });
  const reAssumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(reAssumeTurn, reAssumeSubject),
  );
  const reAssumedActive = activeDruidWildShape(
    reAssumed.state,
    requireCharacter(reAssumed.state, druidId),
  );
  expect(reAssumedActive?.admission.execution.scopeRef).toBe(
    firstActive.admission.execution.scopeRef,
  );
  expect(
    reAssumedActive?.admission.execution.resourcePools.find(
      (pool) => pool.resourcePoolRef === limitedPool.resourcePoolRef,
    ),
  ).toMatchObject({ usesRemaining: 0 });
});

test("a Wild Shape form's thrown weapon is used up in the form", () => {
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const throwingFormId = "synthetic_throwing_wild_shape_form";
  const spear = assertStatBlockForTest(
    statBlockCatalog,
    parseSharedStatBlockId("stat_block_guard"),
  ).statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (spear?.procedure.attackType !== "melee_or_ranged") {
    throw new Error("Expected the Guard's Spear.");
  }
  // No SRD Beast throws a weapon from its Gear.
  const throwingForm: StatBlockRecord = {
    ...baseForm,
    id: parseSharedStatBlockId(throwingFormId),
    name: "Synthetic Throwing Wild Shape Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-throwing-wild-shape-form",
    },
    statBlock: {
      ...baseForm.statBlock,
      gear: [{ item: "Spear" }],
      actions: [
        {
          ...spear,
          procedureOrdinal: testProcedureOrdinal(1),
          procedure: {
            ...spear.procedure,
            thrownWeapon: { kind: "gear", gearOrdinal: PositiveInteger(1) },
          },
        },
      ],
    },
  };
  const initial = druidWildShapeBattle({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(throwingForm),
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: throwingFormId,
      }),
    ),
  ).state;
  const throwsOffered = (state: BattleState) =>
    attackActionOptionsForActor(state, druidId).filter(
      (option) =>
        option.kind === "statBlockAttack" &&
        option.attack.attackType === "ranged",
    );
  const [thrown] = throwsOffered(assumed);
  if (thrown === undefined) throw new Error("Expected the form's throw.");

  const spent = spendAmmunitionForAcceptedAttack({
    state: assumed,
    actorId: druidId,
    attack: thrown,
  });

  expect(
    activeDruidWildShape(spent, requireCharacter(spent, druidId))?.admission
      .execution.resourcePools,
  ).toMatchObject([{ kind: "thrownWeapon", usesMax: 1, usesRemaining: 0 }]);
  expect(throwsOffered(spent)).toEqual([]);
});

test("a Wild Shape form's claw holds a creature only while the form lasts", () => {
  const session = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(
      assertStatBlockForTest(
        statBlockCatalog,
        parseSharedStatBlockId("stat_block_giant_crab"),
      ),
    ),
  });
  const initial = session.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: "stat_block_giant_crab",
      }),
    ),
  ).state;
  const [claw] = attackActionOptionsForActor(assumed, druidId).filter(
    (option) =>
      option.kind === "statBlockAttack" &&
      option.attack.onHit.grappleRider !== undefined,
  );
  const target = assumed.combatants.get(goblinId);
  if (claw?.kind !== "statBlockAttack" || target === undefined) {
    throw new Error("Expected the form's Claw and its target.");
  }
  const holding = applyStatBlockAttackHitConditionRiders({
    state: assumed,
    attackerId: druidId,
    target,
    attack: claw,
  });
  expect(holding.grapples).toMatchObject([
    { grapplerId: druidId, targetId: goblinId, escapeDc: 11 },
  ]);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      battleRuntimeSessionForTest({ state: holding, context: session.context }),
      null,
    ),
  );
  expect(
    Result.getOrThrow(
      restoreBattleRuntimeContinuation(structuredClone(retained)),
    ).session.state.grapples,
  ).toEqual(holding.grapples);
  const dismissTurn = restoreBonusAction(holding);
  expect(dismissTurn.grapples).toEqual(holding.grapples);

  expect(
    requireResolved(
      resolveDruidWildShape(
        dismissTurn,
        wildShapeSubject(dismissTurn, { action: "dismiss" }),
      ),
    ).state.grapples,
  ).toEqual([]);
});

test("an active Wild Shape form restores a spent recharge action from its start-turn roll", () => {
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const rechargeFormId = "synthetic_recharge_wild_shape_form";
  const baseAttack = baseForm.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (baseAttack === undefined) {
    throw new Error("Expected the Riding Horse attack fixture.");
  }
  const rechargeForm: StatBlockRecord = {
    ...baseForm,
    id: parseSharedStatBlockId(rechargeFormId),
    name: "Synthetic Recharge Wild Shape Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-recharge-wild-shape-form",
    },
    statBlock: {
      ...baseForm.statBlock,
      actions: [
        {
          ...baseAttack,
          procedureOrdinal: testProcedureOrdinal(1),
          resourceRefs: {
            kind: "some",
            ordinals: [testResourceOrdinal(1)],
          },
        },
      ],
      resources: [
        {
          ordinal: testResourceOrdinal(1),
          ownership: "each",
          limit: { kind: "recharge", minimumRoll: 5 },
        },
      ],
    },
  };
  const initialSession = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(rechargeForm),
  });
  const initial = initialSession.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: rechargeFormId,
      }),
    ),
  );
  const assumedDruid = requireCharacter(assumed.state, druidId);
  const active = activeDruidWildShape(BATTLE_WITHOUT_AURAS, assumedDruid);
  const rechargePool = active?.admission.execution.resourcePools.find(
    (pool) => pool.kind === "recharge",
  );
  const rechargeBinding =
    rechargePool === undefined
      ? undefined
      : active?.admission.execution.procedureBindings.find(
          (binding) =>
            isNonSpellStatBlockProcedureBinding(binding) &&
            binding.resourcePoolRefs.some(
              (resourcePoolRef) =>
                resourcePoolRef === rechargePool.resourcePoolRef,
            ),
        );
  if (
    active === null ||
    rechargeBinding === undefined ||
    rechargePool === undefined
  ) {
    throw new Error("Expected the active recharge form procedure.");
  }
  const attackSubject = statBlockAttackSubject(
    assumed.state,
    baseAttack.procedure.name,
    initialSession.context,
  );
  expect(attackSubject.procedureRef).toBe(rechargeBinding.procedureRef);
  const targetHole = attackInitialTargetHole(assumed.state, attackSubject);
  const targetSelection = attackTargetFill(targetHole, druidId, goblinId);
  const attackRoll = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject: attackSubject,
      fills: [targetSelection],
    }),
    "attackRoll",
  );
  const attackRollSelection = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 15,
  });
  const damage = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject: attackSubject,
      fills: [targetSelection, attackRollSelection],
    }),
    "rolledDice",
  );
  const spentState = requireResolved(
    resolveBattleSubject({
      state: assumed.state,
      subject: attackSubject,
      fills: [targetSelection, attackRollSelection, damageRollFill(damage, 1)],
    }),
  ).state;
  expect(
    activeDruidWildShape(
      spentState,
      requireCharacter(spentState, druidId),
    )?.admission.execution.resourcePools.find(
      (pool) => pool.resourcePoolRef === rechargePool.resourcePoolRef,
    ),
  ).toMatchObject({ available: false });
  const targetTurn = requireResolved(
    endTurn({ state: spentState, actorId: druidId }),
  ).state;
  const rechargeRequest = endTurn({ state: targetTurn, actorId: goblinId });
  expect(rechargeRequest).toMatchObject({
    tag: "needsHoles",
    frontier: {
      kind: "holes",
      holes: [
        {
          kind: "statBlockRechargeRoll",
          rechargeTargets: [rechargePool.resourcePoolRef],
        },
      ],
    },
  });
  if (rechargeRequest.tag !== "needsHoles") {
    throw new Error("Expected the Wild Shape form recharge roll.");
  }
  const rechargeHole = requireHole(rechargeRequest, "statBlockRechargeRoll");
  const recharged = requireResolved(
    resolveBattleSubject({
      state: rechargeRequest.state,
      subject: requireOrdinaryFrontier(rechargeRequest).replaySubject,
      fills: [
        {
          kind: "statBlockRechargeRoll",
          holeId: rechargeHole.holeId,
          value: [
            {
              target: rechargePool.resourcePoolRef,
              roll: D6RollResult(rechargePool.minimumRoll),
            },
          ],
        },
      ],
    }),
  );
  const rechargedActive = activeDruidWildShape(
    recharged.state,
    requireCharacter(recharged.state, druidId),
  );
  expect(
    rechargedActive?.admission.execution.resourcePools.find(
      (pool) => pool.resourcePoolRef === rechargePool.resourcePoolRef,
    ),
  ).toMatchObject({ available: true });
});

test("derives Wild Shape equipment disposition candidates from selected loadout object refs", () => {
  const selectedLoadout = wildShapeSelectedLoadout();
  expect(wildShapeLoadoutObjectRefs(selectedLoadout)).toEqual([
    {
      kind: "armor",
      objectId: "armor:equipment_leather",
    },
    {
      kind: "shield",
      objectId: "shield:equipment_shield",
    },
    {
      kind: "mainWeapon",
      objectId: "main:weapon_quarterstaff",
    },
    {
      kind: "offHandWeapon",
      objectId: "offhand:weapon_dagger",
    },
  ]);
  expect(wildShapeLoadoutObjectRefs({})).toEqual([]);
});

test("Battle admission rejects a spare weapon using the held copy's object identity", () => {
  const heldItem = {
    instanceId: OwnedItemInstanceIdSchema.make("copy:one"),
    hand: "right",
  } as const;
  const initial = druidWildShapeBattle({ selectedLoadout: { heldItem } });
  const druid = requireCharacter(initial, druidId);
  const objectId = heldItemBattleObjectId(
    druid.origin.execution.scopeRef,
    heldItem.instanceId,
  );
  const result = startBattle({
    battleId: initial.battleId,
    combatants: [
      druidWildShapeCreatureInit({
        selectedLoadout: { heldItem },
        otherOwnedWeapons: [
          {
            itemId: objectId,
            attack: testCharacterWeaponAttackForUnit(
              parseSharedUnitId("weapon_dagger"),
            ),
          },
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  if (Result.isSuccess(result))
    throw new Error("Expected held item object identity conflict.");
  expect(battleInitializationIssueMessage(result.failure)).toBe(
    "Each held or worn item instance must have a distinct Battle object identity.",
  );
});

test.each([
  "falls",
  "merges",
  "worn",
  "wearFallbackFalls",
  "wearFallbackMerges",
] as const)(
  "Wild Shape resolves %s for the physical copy in the Druid's left hand",
  (choiceKind) => {
    const heldItem = {
      instanceId: OwnedItemInstanceIdSchema.make("copy:one"),
      hand: "left",
    } as const;
    const session = druidWildShapeSession({ selectedLoadout: { heldItem } });
    const initial = session.state;
    const druid = requireCharacter(initial, druidId);
    const objectId = heldItemBattleObjectId(
      druid.origin.execution.scopeRef,
      heldItem.instanceId,
    );
    expect(canonicalHeldObjectIdsForActor(initial, druidId)).toEqual([
      objectId,
    ]);
    const subject = wildShapeSubject(initial, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    const requested = resolveDruidWildShape(initial, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const item = { kind: "ownedItem", objectId } as const;
    expect(hole.candidates).toEqual([item]);
    const fall = {
      disposition: "falls",
      fallInActorSpace: {
        kind: "actorSpace",
        positionId: druidGroundPositionId,
      },
    } as const;
    const merge = { disposition: "merges" } as const;
    const choices = {
      falls: { item, ...fall },
      merges: { item, ...merge },
      worn: {
        item,
        disposition: "worn",
        practicality: { kind: "practicalToWear" },
      },
      wearFallbackFalls: {
        item,
        disposition: "worn",
        practicality: { kind: "notPracticalToWear", fallback: fall },
      },
      wearFallbackMerges: {
        item,
        disposition: "worn",
        practicality: { kind: "notPracticalToWear", fallback: merge },
      },
    } as const satisfies Record<
      typeof choiceKind,
      WildShapeEquipmentDispositionChoice
    >;
    const fill = wildShapeDispositionFill(hole, [choices[choiceKind]], {
      kind: "cannotHandleObjects",
    });
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleFillSchema)(fill)),
    ).toBe(true);
    const assumed = requireResolved(
      resolveDruidWildShape(initial, subject, [fill]),
    );
    const active = requireCharacter(assumed.state, druidId);
    const falls = choiceKind === "falls" || choiceKind === "wearFallbackFalls";
    expect(
      activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, active)
        ?.equipmentDisposition,
    ).toEqual(
      falls
        ? []
        : [{ item, disposition: choiceKind === "worn" ? "worn" : "merges" }],
    );
    expect(battleObjectIsOnGround(assumed.state, druidId, objectId)).toBe(
      falls,
    );
    expect(
      characterEffectiveLoadout(assumed.state, active).heldItem,
    ).toBeUndefined();
    expect(
      combatantHandUses(assumed.state, active, assumed.state.grapples).left,
    ).toBe("free");
    expect(canonicalHeldObjectIdsForActor(assumed.state, druidId)).toEqual([]);
    expect(wildShapeEquipmentObjectRefs(assumed.state, active)).toEqual(
      falls ? [] : [item],
    );
    const retained = retainBattleRuntimeContinuation(
      battleRuntimeSessionForTest({
        state: assumed.state,
        context: session.context,
      }),
      null,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const resumed = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(resumed)) throw new Error(resumed.failure);
    const goblinTurn = requireResolved(
      endTurn({ state: resumed.success.session.state, actorId: druidId }),
    ).state;
    const nextTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    const reverted = requireResolved(
      resolveDruidWildShape(
        nextTurn,
        wildShapeSubject(nextTurn, { action: "dismiss" }),
      ),
    );
    const restored = requireCharacter(reverted.state, druidId);
    expect(restored.origin.selectedLoadout.heldItem).toEqual(heldItem);
    expect(
      characterEffectiveLoadout(reverted.state, restored).heldItem,
    ).toEqual(falls ? undefined : heldItem);
    expect(
      combatantHandUses(reverted.state, restored, reverted.state.grapples).left,
    ).toBe(falls ? "free" : "ownedItem");
    expect(canonicalHeldObjectIdsForActor(reverted.state, druidId)).toEqual(
      falls ? [] : [objectId],
    );
  },
);

// RAW: classes.md, "Wild Shape": "Worn equipment functions as normal" and
// "Equipment that merges with the form has no effect while you're in that
// form."
test.each(["falls", "merges", "worn"] as const)(
  "a worn magic item that %s counts in Wild Shape form only while worn",
  (disposition) => {
    const cloak: WornItem = {
      instanceId: OwnedItemInstanceIdSchema.make("cloak:one"),
      unitId: parseSharedUnitId("magic_item_cloak_of_protection"),
      benefits: [
        { kind: "armorClassBonus", bonus: 1 },
        { kind: "savingThrowBonus", bonus: 1 },
        { kind: "abilityCheckBonus", bonus: 1 },
        // No published item gives all of these; one item keeps the test short.
        { kind: "damageImmunity", damageType: "poison" },
        { kind: "conditionImmunity", condition: "poisoned" },
      ],
    };
    const initial = druidWildShapeBattle({
      armorClass: {
        ...defaultArmorClassState(),
        bonuses: wornItemArmorClassBonuses(cloak),
      },
      selectedLoadout: { wornItems: [cloak] },
    });
    const subject = wildShapeSubject(initial, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    const requested = resolveDruidWildShape(initial, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const item = {
      kind: "ownedItem",
      objectId: heldItemBattleObjectId(
        requireCharacter(initial, druidId).origin.execution.scopeRef,
        cloak.instanceId,
      ),
    } as const;
    expect(hole.candidates).toEqual([item]);
    const choices = {
      falls: {
        item,
        disposition: "falls",
        fallInActorSpace: {
          kind: "actorSpace",
          positionId: druidGroundPositionId,
        },
      },
      merges: { item, disposition: "merges" },
      worn: {
        item,
        disposition: "worn",
        practicality: { kind: "practicalToWear" },
      },
    } as const;
    const assumed = requireResolved(
      resolveDruidWildShape(initial, subject, [
        wildShapeDispositionFill(hole, [choices[disposition]]),
      ]),
    );
    const benefits = (state: BattleState) => ({
      armorClass: Number(
        snapshotCreature(snapshotBattle(state), druidId).armorClass,
      ),
      saves: wornItemSavingThrowTerms(state, requireCharacter(state, druidId))
        .length,
      checks: wornItemAbilityCheckTerms(state, requireCharacter(state, druidId))
        .length,
      poisonDamage: damageAmountAfterTargetAdjustments(
        state,
        requireCharacter(state, druidId),
        9,
        "poison",
      ),
      immuneToPoisoned: conditionApplicationPreventedByConditionImmunity(
        state,
        requireCharacter(state, druidId),
        "poisoned",
      ),
    });
    const noDefense = {
      saves: 0,
      checks: 0,
      poisonDamage: 9,
      immuneToPoisoned: false,
    };
    const defense = {
      saves: 1,
      checks: 1,
      poisonDamage: 0,
      immuneToPoisoned: true,
    };
    // The horse's Armor Class is 11.
    expect(benefits(assumed.state)).toEqual(
      disposition === "worn"
        ? { armorClass: 12, ...defense }
        : { armorClass: 11, ...noDefense },
    );

    const reverted = requireResolved(
      resolveDruidWildShape(
        nextDruidTurn(assumed.state),
        wildShapeSubject(nextDruidTurn(assumed.state), { action: "dismiss" }),
      ),
    ).state;
    // Unarmored, 10 and the cloak's 1.
    expect(benefits(reverted)).toEqual(
      disposition === "falls"
        ? { armorClass: 10, ...noDefense }
        : { armorClass: 11, ...defense },
    );
  },
);

/** A Riding Horse whose Stat Block prints a Strength save and Athletics. */
function ridingHorseWithPrintedStrengthModifiers() {
  const ridingHorse = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  return druidWildShapeKnownFormsReplacingRidingHorse({
    ...ridingHorse,
    statBlock: {
      ...ridingHorse.statBlock,
      savingThrowModifiers: [{ ability: "str", modifier: Integer(5) }],
      skillModifiers: [{ skill: "athletics", modifier: Integer(7) }],
    },
  });
}

function printedStrengthModifiers(state: BattleState) {
  const druid = requireCharacter(state, druidId);
  return {
    save: combatantSavingThrowModifier(state, druid, "str"),
    athletics: combatantSkillModifier(state, druid, "athletics"),
  };
}

// RAW: .references/srd-5.2.1/magic-items.md, "Gauntlets of Ogre Power" ("Your
// Strength is 19 while you wear these gauntlets") and "Headband of Intellect";
// classes.md, Druid, Wild Shape, "Objects." The gauntlets can't fall: the
// Druid's attack bonuses were worked out with them (ASSUMPTIONS.md A117).
test.each(["merges", "worn"] as const)(
  "worn items that set ability scores and %s with a Wild Shape form",
  (disposition) => {
    const settingScore = (
      id: string,
      ability: "str" | "int",
      unattuned?: true,
    ): WornItem => ({
      instanceId: OwnedItemInstanceIdSchema.make(id),
      unitId: parseSharedUnitId(`synthetic_${ability}_item`),
      benefits: [
        { kind: "abilityScoreFloor", ability, score: abilityScore(19) },
      ],
      ...(unattuned === undefined ? {} : { unattuned }),
    });
    const gauntlets = settingScore("gauntlets:one", "str");
    const headband = settingScore("headband:one", "int");
    const unattuned = settingScore("gauntlets:two", "str", true);
    const quarterstaff = {
      itemId: battleObjectId("main:weapon_quarterstaff"),
      unitId: parseSharedUnitId("weapon_quarterstaff"),
      grip: "one_handed",
    } as const;
    const initial = druidWildShapeBattle({
      knownForms: ridingHorseWithPrintedStrengthModifiers(),
      attack: weakTrueFormWeaponAttack("weapon_quarterstaff", "canonical"),
      selectedLoadout: {
        weapon: quarterstaff,
        wornItems: [gauntlets, headband, unattuned],
      },
    });
    const subject = wildShapeSubject(initial, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    const requested = resolveDruidWildShape(initial, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const { scopeRef } = requireCharacter(initial, druidId).origin.execution;
    const keptIds = [gauntlets, headband].map(({ instanceId }) =>
      heldItemBattleObjectId(scopeRef, instanceId),
    );
    expect(hole.cannotFall).toEqual(
      keptIds.map((objectId) => ({ kind: "ownedItem", objectId })),
    );
    // Its codec keeps every field of the hole.
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeUnknownSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    const practicalToWear = {
      disposition: "worn",
      practicality: { kind: "practicalToWear" },
    } as const;
    const falls = {
      disposition: "falls",
      fallInActorSpace: {
        kind: "actorSpace",
        positionId: druidGroundPositionId,
      },
    } as const;
    const notPracticalToWear = {
      disposition: "worn",
      practicality: { kind: "notPracticalToWear", fallback: falls },
    } as const;
    const assumeWith = (
      kept:
        | typeof falls
        | typeof notPracticalToWear
        | typeof practicalToWear
        | { readonly disposition: "merges" },
    ) =>
      resolveDruidWildShape(initial, subject, [
        wildShapeDispositionFill(
          hole,
          hole.candidates.map((item) => ({
            item,
            // The staff stays in hand, and the unattuned pair may fall.
            ...(keptIds.includes(item.objectId)
              ? kept
              : item.objectId === quarterstaff.itemId
                ? practicalToWear
                : falls),
          })),
        ),
      ]);
    for (const refused of [falls, notPracticalToWear])
      expect(assumeWith(refused)).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining(
          "can't drop a worn item that sets an ability score",
        ),
      });

    const { state } = requireResolved(
      assumeWith(
        disposition === "worn" ? practicalToWear : { disposition: "merges" },
      ),
    );
    const druid = requireCharacter(state, druidId);
    const ownIntelligence = druid.origin.d20Statistics.abilityScores.int;
    expect(ownIntelligence).toBeLessThan(19);
    const { str, int, weaponAttackBonus } = {
      str: combatantD20AbilityScore(state, druid, "str"),
      int: combatantD20AbilityScore(state, druid, "int"),
      weaponAttackBonus: attackActionOptionsForActor(state, druidId).flatMap(
        (attack) =>
          attack.kind === "weapon" ? [Number(attack.attackBonus)] : [],
      )[0],
    };
    // The horse's Strength is 16. The Druid's Proficiency Bonus is 2.
    expect({ str, int, weaponAttackBonus }).toEqual(
      disposition === "worn"
        ? { str: 19, int: 19, weaponAttackBonus: 2 + 4 }
        : { str: 16, int: ownIntelligence, weaponAttackBonus: 2 + 3 },
    );
    // Worn gauntlets raise the horse's printed modifiers too (A135).
    expect(printedStrengthModifiers(state)).toEqual(
      disposition === "worn"
        ? { save: 6, athletics: 8 }
        : { save: 5, athletics: 7 },
    );
  },
);

// RAW: .references/srd-5.2.1/magic-items.md, "Potion of Giant Strength" ("The
// potion has no effect on you if your Strength is equal to or greater than
// that score"); classes.md, Druid, Wild Shape: "If a skill or saving throw
// modifier in the Beast's stat block is higher than yours, use the one in the
// stat block."
test("a Potion of Giant Strength raises a Wild Shape form's Strength", () => {
  const initial = druidWildShapeBattle({
    knownForms: ridingHorseWithPrintedStrengthModifiers(),
  });
  const { state: assumed } = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const strengthWith = (score: number) => {
    const state = battleStateWithAllocatedEffectForTest({
      state: assumed,
      ownerId: druidId,
      effect: {
        kind: "abilityScoreFloor",
        ability: "str",
        score: abilityScore(score),
        sourceCombatantId: druidId,
        sourceProcedureRef: battleProcedureExecutionRefForTest("potion"),
        outlivesSource: true,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      },
    });
    const druid = requireCharacter(state, druidId);
    return {
      score: combatantD20AbilityScore(state, druid, "str"),
      ...printedStrengthModifiers(state),
    };
  };
  // The horse's own Strength is 16.
  expect(strengthWith(15)).toEqual({ score: 16, save: 5, athletics: 7 });
  expect(strengthWith(21)).toEqual({ score: 21, save: 7, athletics: 9 });
});

test.each(["falls", "merges", "worn"] as const)(
  "Wild Shape gives a carried spare weapon its own %s choice without equipping it",
  (disposition) => {
    const spareId = battleObjectId("main:weapon_dagger");
    const initial = druidWildShapeBattle({
      otherOwnedWeapons: [
        {
          itemId: spareId,
          attack: testCharacterWeaponAttackForUnit(
            parseSharedUnitId("weapon_dagger"),
          ),
        },
      ],
    });
    const subject = wildShapeSubject(initial, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    if (subject.action !== "assumeForm")
      throw new Error("Expected Wild Shape assume-form subject.");
    const requested = resolveDruidWildShape(initial, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const item = hole.candidates.find(
      (candidate) => candidate.kind === "carriedWeapon",
    );
    if (item === undefined)
      throw new Error("Expected carried Dagger candidate.");
    expect(hole.candidates).toEqual([
      { kind: "carriedWeapon", objectId: spareId },
    ]);
    const advertised = discoverBattleActCandidates(initial).find(
      (act) =>
        act.subject.tag === "druidWildShape" &&
        act.subject.action === "assumeForm" &&
        act.subject.formExecutionRef === subject.formExecutionRef,
    );
    expect(advertised?.initialHoles).toEqual([hole]);
    expect(
      validateWildShapeEquipmentDispositionFill({
        candidates: hole.candidates,
        value: { formLimbs: { kind: "canHandleObjects" }, choices: [] },
      }),
    ).toMatchObject({ tag: "invalid" });
    const choice: WildShapeEquipmentDispositionChoice =
      disposition === "falls"
        ? {
            item,
            disposition,
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: druidGroundPositionId,
            },
          }
        : disposition === "worn"
          ? { item, disposition, practicality: { kind: "practicalToWear" } }
          : { item, disposition };
    const fill = wildShapeDispositionFill(hole, [choice]);
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleFillSchema)(fill)),
    ).toBe(true);
    const assumed = requireResolved(
      resolveDruidWildShape(initial, subject, [fill]),
    );
    const active = requireCharacter(assumed.state, druidId);
    expect(active.origin.selectedLoadout).toEqual({});
    expect(
      attackActionOptionsForActor(assumed.state, druidId).some(
        (attack) =>
          attack.kind === "weapon" && attack.weaponObjectId === spareId,
      ),
    ).toBe(false);
    expect(battleObjectIsOnGround(assumed.state, druidId, spareId)).toBe(
      disposition === "falls",
    );
    expect(
      activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, active)
        ?.equipmentDisposition,
    ).toEqual(disposition === "falls" ? [] : [{ item, disposition }]);
    expect(assumed.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    const goblinTurn = requireResolved(
      endTurn({ state: assumed.state, actorId: druidId }),
    ).state;
    const dismissible = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    expect(dismissible.currentTurnResources.currentHasBonusAction).toBe(true);
    const reverted = requireResolved(
      resolveDruidWildShape(
        dismissible,
        wildShapeSubject(dismissible, { action: "dismiss" }),
      ),
    );
    expect(
      activeDruidWildShapeEffect(
        reverted.state,
        requireCharacter(reverted.state, druidId),
      ),
    ).toBeNull();
    expect(battleObjectIsOnGround(reverted.state, druidId, spareId)).toBe(
      disposition === "falls",
    );
    expect(
      requireCharacter(
        reverted.state,
        druidId,
      ).origin.otherOwnedWeaponAttacks.map(
        ({ weaponObjectId }) => weaponObjectId,
      ),
    ).toContain(spareId);
  },
);

test.each(["falls", "merges", "worn"] as const)(
  "Wild Shape settles a stowed selected weapon that %s without drawing it",
  (disposition) => {
    const objectId = battleObjectId("main:weapon_quarterstaff");
    const initial = druidWildShapeBattle({
      attack: testCharacterWeaponAttackForUnit(
        parseSharedUnitId("weapon_quarterstaff"),
      ),
      selectedLoadout: {
        weapon: {
          itemId: objectId,
          unitId: parseSharedUnitId("weapon_quarterstaff"),
          grip: "one_handed",
        },
      },
    });
    const stowed = stateWithOwnedWeaponChange(initial, druidId, {
      kind: "stow",
      objectId,
    });
    if (stowed.tag !== "applied") throw new Error(stowed.message);

    const subject = wildShapeSubject(stowed.state, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    const requested = resolveDruidWildShape(stowed.state, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const item = { kind: "carriedWeapon", objectId } as const;
    expect(hole.candidates).toEqual([item]);
    const choice: WildShapeEquipmentDispositionChoice =
      disposition === "falls"
        ? {
            item,
            disposition,
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: druidGroundPositionId,
            },
          }
        : disposition === "worn"
          ? { item, disposition, practicality: { kind: "practicalToWear" } }
          : { item, disposition };
    const assumed = requireResolved(
      resolveDruidWildShape(stowed.state, subject, [
        wildShapeDispositionFill(hole, [choice]),
      ]),
    ).state;
    const active = requireCharacter(assumed, druidId);
    expect(
      activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, active)
        ?.equipmentDisposition,
    ).toEqual(disposition === "falls" ? [] : [{ item, disposition }]);
    const custodyKind = disposition === "falls" ? "onGround" : "stowed";
    expect(assumed.objectCustody.get(druidId)?.get(objectId)?.kind).toBe(
      custodyKind,
    );
    expect(characterEffectiveLoadout(assumed, active).weapon).toBeUndefined();

    const goblinTurn = requireResolved(
      endTurn({ state: assumed, actorId: druidId }),
    ).state;
    const dismissible = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    const dismissed = requireResolved(
      resolveDruidWildShape(
        dismissible,
        wildShapeSubject(dismissible, { action: "dismiss" }),
      ),
    ).state;
    const restored = requireCharacter(dismissed, druidId);
    expect(restored.origin.selectedLoadout.weapon?.itemId).toBe(objectId);
    expect(
      characterEffectiveLoadout(dismissed, restored).weapon,
    ).toBeUndefined();
    expect(dismissed.objectCustody.get(druidId)?.get(objectId)?.kind).toBe(
      custodyKind,
    );
  },
);

test("Wild Shape leaves a spare weapon already on the ground out of its equipment choice", () => {
  const spareId = battleObjectId("main:weapon_dagger");
  const initial = druidWildShapeBattle({
    otherOwnedWeapons: [
      {
        itemId: spareId,
        attack: testCharacterWeaponAttackForUnit(
          parseSharedUnitId("weapon_dagger"),
        ),
      },
    ],
  });
  const placement = battleStateWithGroundObjects(initial, [
    {
      actorId: druidId,
      objectId: spareId,
      positionId: druidGroundPositionId,
      source: { kind: "attackWeaponChange" },
    },
  ]);
  if (placement.tag !== "applied") throw new Error(placement.message);
  const actor = requireCharacter(placement.state, druidId);
  expect(wildShapeEquipmentObjectRefs(placement.state, actor)).toEqual([]);
  const subject = wildShapeSubject(placement.state, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const requested = resolveDruidWildShape(placement.state, subject);
  if (requested.tag !== "needsHoles")
    throw new Error("Expected Wild Shape equipment choice.");
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(requested),
  );
  expect(hole.candidates).toEqual([]);
  expect(battleObjectIsOnGround(placement.state, druidId, spareId)).toBe(true);
});

test("decodes Wild Shape worn equipment disposition fills for selected loadout objects", () => {
  const decodeFill = Schema.decodeUnknownResult(BattleFillSchema);
  expect(
    Result.isSuccess(
      decodeFill({
        kind: "wildShapeEquipmentDisposition",
        holeId: "wild-shape-equipment-hole",
        value: {
          formLimbs: { kind: "canHandleObjects" },
          choices: [
            {
              item: {
                kind: "shield",
                objectId: "shield:equipment_shield",
                unitId: "equipment_shield",
              },
              disposition: "worn",
              practicality: { kind: "practicalToWear" },
            },
          ],
        },
      }),
    ),
  ).toBe(true);
  expect(
    Result.isSuccess(
      decodeFill({
        kind: "wildShapeEquipmentDisposition",
        holeId: "wild-shape-equipment-hole",
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: [
            {
              item: {
                kind: "mainWeapon",
                objectId: "main:weapon_quarterstaff",
                unitId: "weapon_quarterstaff",
              },
              disposition: "merges",
            },
          ],
        },
      }),
    ),
  ).toBe(true);

  for (const wornWeaponKind of ["mainWeapon", "offHandWeapon"] as const) {
    expect(
      Result.isSuccess(
        decodeFill({
          kind: "wildShapeEquipmentDisposition",
          holeId: "wild-shape-equipment-hole",
          value: {
            formLimbs: { kind: "canHandleObjects" },
            choices: [
              {
                item: {
                  kind: wornWeaponKind,
                  objectId:
                    wornWeaponKind === "mainWeapon"
                      ? "main:weapon_quarterstaff"
                      : "offhand:weapon_dagger",
                  unitId:
                    wornWeaponKind === "mainWeapon"
                      ? "weapon_quarterstaff"
                      : "weapon_dagger",
                },
                disposition: "worn",
                practicality: { kind: "practicalToWear" },
              },
            ],
          },
        }),
      ),
    ).toBe(true);
  }
});

test("requires and validates Wild Shape equipment disposition fills for selected loadout equipment", () => {
  const initial = druidWildShapeBattle({
    armorClass: shieldArmorClassState({ rightHandUse: "mainWeapon" }),
    selectedLoadout: wildShapeBattleSelectedLoadout(),
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  if (!("procedureRef" in subject) || subject.action !== "assumeForm") {
    throw new Error("Expected admitted Wild Shape procedure.");
  }

  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  expect(dispositionHole.candidates.map((candidate) => candidate.kind)).toEqual(
    ["armor", "shield", "mainWeapon"],
  );
  expect(druidWildShapeUsesRemaining(requireCharacter(initial, druidId))).toBe(
    2,
  );

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(
        dispositionHole,
        dispositionHole.candidates.map((item) => ({
          item,
          disposition: "merges" as const,
        })),
      ),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  const effect = activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, activeDruid);
  expect(effect?.equipmentDisposition).toEqual(
    dispositionHole.candidates.map((item) => ({ item, disposition: "merges" })),
  );
  expect(effect?.formLimbs).toEqual({ kind: "canHandleObjects" });
  expect(druidWildShapeUsesRemaining(activeDruid)).toBe(1);
  expect(Number(snapshotCreature(resolved.snapshot, druidId).armorClass)).toBe(
    11,
  );
  expect(
    combatantHandUses(resolved.state, activeDruid, resolved.state.grapples),
  ).toEqual({ left: "free", right: "free" });

  const activeActs = discoverBattleActCandidates(resolved.state);
  expect(
    activeActs.some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(resolved.state),
      ),
    ),
  ).toBe(false);
});

test("rejects Wild Shape equipment disposition fills from a different form hole", () => {
  const initial = druidWildShapeBattle({
    selectedLoadout: wildShapeBattleSelectedLoadout(),
  });
  const ridingHorseSubject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const catSubject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: catId,
  });

  const ridingHorseNeedsDisposition = resolveDruidWildShape(
    initial,
    ridingHorseSubject,
  );
  const catNeedsDisposition = resolveDruidWildShape(initial, catSubject);
  if (
    ridingHorseNeedsDisposition.tag !== "needsHoles" ||
    catNeedsDisposition.tag !== "needsHoles"
  ) {
    throw new Error("Expected Wild Shape equipment disposition holes.");
  }
  const ridingHorseHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(ridingHorseNeedsDisposition),
  );
  const catHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(catNeedsDisposition),
  );

  expect(catHole.holeId).not.toBe(ridingHorseHole.holeId);
  expect(
    resolveDruidWildShape(initial, catSubject, [
      wildShapeDispositionFill(
        ridingHorseHole,
        ridingHorseHole.candidates.map((item) => ({
          item,
          disposition: "merges" as const,
        })),
      ),
    ]),
  ).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "Druid Wild Shape equipment disposition fill must match the equipment disposition hole.",
  });
});

test("projects practical worn Wild Shape equipment into the effective loadout", () => {
  const initial = druidWildShapeBattle({
    armorClass: shieldArmorClassState({ rightHandUse: "mainWeapon" }),
    selectedLoadout: {
      shield: {
        itemId: battleObjectId("shield:equipment_shield"),
        unitId: parseSharedUnitId("equipment_shield"),
      },
      weapon: {
        itemId: battleObjectId("main:weapon_quarterstaff"),
        unitId: parseSharedUnitId("weapon_quarterstaff"),
        grip: "one_handed",
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const shield = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "shield",
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (shield === undefined || mainWeapon === undefined) {
    throw new Error("Expected shield and main weapon disposition candidates.");
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: shield,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
        {
          item: mainWeapon,
          disposition: "merges",
        },
      ]),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  const effect = activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, activeDruid);
  expect(effect?.equipmentDisposition).toEqual([
    { item: shield, disposition: "worn" },
    { item: mainWeapon, disposition: "merges" },
  ]);
  expect(Number(snapshotCreature(resolved.snapshot, druidId).armorClass)).toBe(
    13,
  );
  expect(
    combatantHandUses(resolved.state, activeDruid, resolved.state.grapples),
  ).toEqual({ left: "shield", right: "free" });
  expect(
    discoverBattleActCandidates(resolved.state).some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(resolved.state),
      ),
    ),
  ).toBe(false);
});

test("uses a practical worn Wild Shape weapon when form limbs can handle objects", () => {
  const initial = druidWildShapeBattle({
    attack: {
      ...weakTrueFormLongswordAttack(),
      alternateAbilityChoices: [
        {
          ability: "dex",
          abilityModifier: abilityModifier(2),
          attackBonus: attackBonus(4),
          damageAbilityModifier: abilityModifier(2),
        },
      ],
    },
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId("main:weapon_longsword"),
        unitId: parseSharedUnitId("weapon_longsword"),
        grip: "one_handed",
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (mainWeapon === undefined) {
    throw new Error("Expected main weapon disposition candidate.");
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: mainWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  expect(
    activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, activeDruid)
      ?.equipmentDisposition,
  ).toEqual([{ item: mainWeapon, disposition: "worn" }]);
  expect(
    weaponGripChangeAdmission(resolved.state, activeDruid, "two_handed"),
  ).toMatchObject({
    _tag: "Failure",
    failure: { reason: "activeFormGripUnsupported" },
  });

  const activeActs = discoverBattleActCandidates(resolved.state);
  expect(
    activeActs.some((act) =>
      isAttackActForProcedure(
        act,
        wildShapeStatBlockAttackProcedureRef(resolved.state, "Hooves"),
      ),
    ),
  ).toBe(true);
  expect(
    activeActs.some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(resolved.state),
      ),
    ),
  ).toBe(true);

  const longswordAct = activeActs.find((act) =>
    isAttackActForProcedure(
      act,
      trueFormMainAttackProcedureRef(resolved.state),
    ),
  );
  if (longswordAct?.subject.tag !== "action") {
    throw new Error("Expected Longsword attack act.");
  }
  const target = findHole(longswordAct.initialHoles, "targetChoice");
  const targetChoice = attackTargetFill(target, druidId, goblinId);
  const needsAttackRoll = resolveBattleSubject({
    state: resolved.state,
    subject: longswordAct.subject,
    fills: [targetChoice],
  });
  if (needsAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected weapon_longsword attack roll hole.");
  }
  const attackRoll = findHole(
    battleResolutionHolesForTest(needsAttackRoll),
    "attackRoll",
  );
  if (attackRoll.kind !== "attackRoll") {
    throw new Error("Expected weapon_longsword attack roll hole.");
  }
  if (!("attack" in attackRoll)) {
    throw new Error("Expected weapon attack roll hole.");
  }
  expect(Number(attackRoll.attackBonus)).toBe(5);
  expect(attackRoll.attack).toMatchObject({
    kind: "weapon",
    ability: "str",
    abilityModifier: 3,
    attackBonus: 5,
    damageAbilityModifier: 3,
  });
  expect(
    attackActionOptionsForActor(resolved.state, druidId).find(
      (attack) => attack.kind === "weapon" && attack.ability === "dex",
    ),
  ).toMatchObject({
    kind: "weapon",
    ability: "dex",
    abilityModifier: 1,
    attackBonus: 3,
    damageAbilityModifier: 1,
  });

  const needsDamage = resolveBattleSubject({
    state: resolved.state,
    subject: longswordAct.subject,
    fills: [
      targetChoice,
      attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    ],
  });
  if (needsDamage.tag !== "needsHoles") {
    throw new Error("Expected weapon_longsword damage hole.");
  }
  const damage = findHole(
    battleResolutionHolesForTest(needsDamage),
    "rolledDice",
  );
  if (damage.kind !== "rolledDice") {
    throw new Error("Expected weapon_longsword damage hole.");
  }
  expect(damage.label).toBe("weapon_longsword damage (1d8+3-slashing)");
});

// RAW: classes.md, "Wild Shape": "Worn equipment functions as normal".
test.each([
  ["worn by a form that can handle it", "worn", "canHandleObjects", true],
  ["worn by a form that can't handle it", "worn", "cannotHandleObjects", false],
  ["merged into the form", "merges", "canHandleObjects", false],
] as const)(
  "a Javelin of Lightning %s: thrown as a bolt or not",
  (_, disposition, limbs, throwsBolt) => {
    const itemId = battleObjectId("main:weapon_javelin");
    const initial = druidWildShapeBattle({
      attack: javelinOfLightning(),
      selectedLoadout: {
        weapon: { itemId, unitId: javelinUnitId, grip: "one_handed" },
      },
    });
    const bolts = (state: BattleState) =>
      discoverBattleActCandidates(state).filter(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "throwWeaponAsBolt",
      );
    expect(bolts(initial)).toHaveLength(1);
    const subject = wildShapeSubject(initial, {
      action: "assumeForm",
      formStatBlockId: ridingHorseId,
    });
    const requested = resolveDruidWildShape(initial, subject);
    if (requested.tag !== "needsHoles")
      throw new Error("Expected Wild Shape equipment choice.");
    const hole = requireWildShapeEquipmentDispositionHole(
      battleResolutionHolesForTest(requested),
    );
    const { state } = requireResolved(
      resolveDruidWildShape(initial, subject, [
        wildShapeDispositionFill(
          hole,
          hole.candidates.map((item) =>
            disposition === "worn"
              ? {
                  item,
                  disposition,
                  practicality: { kind: "practicalToWear" as const },
                }
              : { item, disposition },
          ),
          { kind: limbs },
        ),
      ]),
    );
    const [act] = bolts(state);
    expect(act !== undefined).toBe(throwsBolt);
    if (act === undefined) return;
    const save = findHole(act.initialHoles, "savingThrowOutcome");
    const thrown = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: save.holeId,
          value: {
            area: { originAnchorId: druidId, affectedTargetIds: [goblinId] },
            outcomes: [
              { targetId: goblinId, succeeded: false, withoutRoll: true },
            ],
          },
        },
      ],
    });
    if (thrown.tag !== "needsHoles") throw new Error("Expected the damage.");
    const damage = findHole(battleResolutionHolesForTest(thrown), "rolledDice");
    expect(damage.label).toBe("Thrown weapon bolt damage (4d6 lightning)");
  },
);

test("drops a worn Wild Shape Dagger's attacks once the Dagger is thrown to the ground", () => {
  const daggerId = battleObjectId("main:weapon_dagger");
  const initial = druidWildShapeBattle({
    attack: weakTrueFormDaggerAttack(),
    selectedLoadout: {
      weapon: {
        itemId: daggerId,
        unitId: parseSharedUnitId("weapon_dagger"),
        grip: "one_handed",
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (mainWeapon === undefined) {
    throw new Error("Expected main weapon disposition candidate.");
  }
  const shaped = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: mainWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  ).state;
  const daggerDeliveries = (state: BattleState) =>
    attackActionOptionsForActor(state, druidId).flatMap((attack) =>
      attack.kind === "weapon" ? [attack.weaponDelivery?.kind] : [],
    );
  expect(daggerDeliveries(shaped)).toEqual([undefined, "thrown"]);

  const thrown = attackActionOptionsForActor(shaped, druidId).find(
    (attack) =>
      attack.kind === "weapon" && attack.weaponDelivery?.kind === "thrown",
  );
  if (thrown?.kind !== "weapon") {
    throw new Error("Expected the worn Dagger's thrown attack.");
  }
  const landed = battleStateWithGroundObjects(shaped, [
    {
      actorId: druidId,
      objectId: daggerId,
      positionId: battleTablePositionId("thrown-dagger-landing"),
      source: { kind: "thrownWeaponAttack", procedureRef: thrown.procedureRef },
    },
  ]);
  if (landed.tag !== "applied") {
    throw new Error("Expected the Dagger to land.");
  }
  expect(daggerDeliveries(landed.state)).toEqual([]);
});

test("keeps worn Wild Shape off-hand weapons in the Light-property Bonus Action lane with form statistics", () => {
  const initial = druidWildShapeBattle({
    includeUnrelatedResource: true,
    armorClass: {
      ...defaultArmorClassState(),
      leftHandUse: "offWeapon",
      rightHandUse: "mainWeapon",
    },
    attack: weakTrueFormShortswordAttack(),
    offHandAttack: weakTrueFormDaggerAttack(),
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId("main:weapon_shortsword"),
        unitId: parseSharedUnitId("weapon_shortsword"),
        grip: "one_handed",
      },
      offHandWeapon: {
        itemId: battleObjectId("offhand:weapon_dagger"),
        unitId: parseSharedUnitId("weapon_dagger"),
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  const offHandWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "offHandWeapon",
  );
  if (mainWeapon === undefined || offHandWeapon === undefined) {
    throw new Error(
      "Expected main and off-hand weapon disposition candidates.",
    );
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: mainWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
        {
          item: offHandWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  expect(
    sacredWeaponHeldMeleeWeapons(resolved.state, activeDruid).map(
      ({ itemId }) => itemId,
    ),
  ).toEqual([
    battleObjectId("main:weapon_shortsword"),
    battleObjectId("offhand:weapon_dagger"),
  ]);
  expect(
    combatantHandUses(resolved.state, activeDruid, resolved.state.grapples),
  ).toEqual({ left: "offWeapon", right: "mainWeapon" });
  const battleReadyState = restoreBonusAction(resolved.state);

  const activeActs = discoverBattleActCandidates(battleReadyState);
  expect(
    activeActs.some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(battleReadyState),
      ),
    ),
  ).toBe(true);
  expect(
    activeActs.some(
      (act) =>
        isAttackActForProcedure(
          act,
          trueFormOffHandAttackProcedureRef(battleReadyState),
        ) && act.subject.tag === "action",
    ),
  ).toBe(false);
  expect(
    activeActs.some(
      (act) =>
        isAttackActForProcedure(
          act,
          trueFormOffHandAttackProcedureRef(battleReadyState),
        ) && act.subject.tag === "bonusAction",
    ),
  ).toBe(false);

  const shortswordAct = activeActs.find((act) =>
    isAttackActForProcedure(
      act,
      trueFormMainAttackProcedureRef(battleReadyState),
    ),
  );
  if (shortswordAct?.subject.tag !== "action") {
    throw new Error("Expected Shortsword attack act.");
  }
  const shortswordTarget = findHole(shortswordAct.initialHoles, "targetChoice");
  const shortswordTargetChoice = attackTargetFill(
    shortswordTarget,
    druidId,
    goblinId,
  );
  const needsShortswordAttackRoll = resolveBattleSubject({
    state: battleReadyState,
    subject: shortswordAct.subject,
    fills: [shortswordTargetChoice],
  });
  if (needsShortswordAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected Shortsword attack roll hole.");
  }
  const shortswordAttackRoll = findHole(
    battleResolutionHolesForTest(needsShortswordAttackRoll),
    "attackRoll",
  );
  const afterQualifyingAttack = requireResolved(
    resolveBattleSubject({
      state: battleReadyState,
      subject: shortswordAct.subject,
      fills: [
        shortswordTargetChoice,
        attackRollFill(shortswordAttackRoll, { total: 1, naturalD20: 1 }),
      ],
    }),
  ).state;

  const afterLightActs = discoverBattleActCandidates(afterQualifyingAttack);
  expect(
    afterLightActs.some(
      (act) =>
        isAttackActForProcedure(
          act,
          trueFormOffHandAttackProcedureRef(afterQualifyingAttack),
        ) && act.subject.tag === "action",
    ),
  ).toBe(false);
  const daggerAct = afterLightActs.find(
    (act) =>
      isAttackActForProcedure(
        act,
        trueFormOffHandAttackProcedureRef(afterQualifyingAttack),
      ) && act.subject.tag === "bonusAction",
  );
  if (daggerAct?.subject.tag !== "bonusAction") {
    throw new Error("Expected Dagger off-hand Bonus Action act.");
  }
  const daggerTarget = findHole(daggerAct.initialHoles, "targetChoice");
  const daggerTargetChoice = attackTargetFill(daggerTarget, druidId, goblinId);
  const needsDaggerAttackRoll = resolveBattleSubject({
    state: afterQualifyingAttack,
    subject: daggerAct.subject,
    fills: [daggerTargetChoice],
  });
  if (needsDaggerAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected weapon_dagger attack roll hole.");
  }
  const daggerAttackRoll = findHole(
    battleResolutionHolesForTest(needsDaggerAttackRoll),
    "attackRoll",
  );
  if (daggerAttackRoll.kind !== "attackRoll") {
    throw new Error("Expected weapon_dagger attack roll hole.");
  }
  if (!("attack" in daggerAttackRoll)) {
    throw new Error("Expected weapon attack roll hole.");
  }
  expect(Number(daggerAttackRoll.attackBonus)).toBe(5);
  expect(daggerAttackRoll.attack).toMatchObject({
    kind: "weapon",
    ability: "str",
    abilityModifier: 3,
    attackBonus: 5,
    damageAbilityModifier: 0,
  });

  const needsDamage = resolveBattleSubject({
    state: afterQualifyingAttack,
    subject: daggerAct.subject,
    fills: [
      daggerTargetChoice,
      attackRollFill(daggerAttackRoll, { total: 15, naturalD20: 10 }),
    ],
  });
  if (needsDamage.tag !== "needsHoles") {
    throw new Error("Expected weapon_dagger damage hole.");
  }
  const damage = findHole(
    battleResolutionHolesForTest(needsDamage),
    "rolledDice",
  );
  if (damage.kind !== "rolledDice") {
    throw new Error("Expected weapon_dagger damage hole.");
  }
  expect(damage.label).toBe("weapon_dagger damage (1d4-piercing)");
  expect(
    resolveBattleSubject({
      state: afterQualifyingAttack,
      subject: daggerAct.subject,
      fills: [
        daggerTargetChoice,
        attackRollFill(daggerAttackRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(damage, 4),
      ],
    }),
  ).toMatchObject({ tag: "resolved" });
});

test("blocks worn Wild Shape weapon use when form limbs cannot handle objects", () => {
  const initial = druidWildShapeBattle({
    armorClass: {
      ...defaultArmorClassState(),
      rightHandUse: "mainWeapon",
    },
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId("main:weapon_longsword"),
        unitId: parseSharedUnitId("weapon_longsword"),
        grip: "one_handed",
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (mainWeapon === undefined) {
    throw new Error("Expected main weapon disposition candidate.");
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(
        dispositionHole,
        [
          {
            item: mainWeapon,
            disposition: "worn",
            practicality: { kind: "practicalToWear" },
          },
        ],
        { kind: "cannotHandleObjects" },
      ),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  expect(
    combatantHandUses(resolved.state, activeDruid, resolved.state.grapples),
  ).toEqual({ left: "free", right: "free" });

  expect(
    discoverBattleActCandidates(resolved.state).some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(resolved.state),
      ),
    ),
  ).toBe(false);
});

/** A Druid whose Quarterstaff has Shillelagh, with its Bonus Action again. */
function druidWithShillelagh(): BattleState {
  const selectedLoadout = {
    weapon: {
      itemId: battleObjectId("main:weapon_quarterstaff"),
      unitId: parseSharedUnitId("weapon_quarterstaff"),
      grip: "one_handed" as const,
    },
  };
  const session = druidWildShapeSession({
    armorClass: {
      ...defaultArmorClassState(),
      rightHandUse: "mainWeapon",
    },
    attack: testCharacterWeaponAttackForUnit(selectedLoadout.weapon.unitId),
    cantrips: [spellRecord(shillelaghUnitId)],
    selectedLoadout,
  });
  const shillelaghAct = bonusSpellAct({
    session,
    spellId: shillelaghUnitId,
  });
  return restoreBonusAction(
    requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: shillelaghAct.subject,
        fills: [],
      }),
    ).state,
  );
}

/** The Druid takes its form, and the table says what becomes of its Quarterstaff. */
function shapedWithQuarterstaff(
  readyToShape: BattleState,
  disposition: "worn" | "merges" | "falls",
): BattleState {
  const subject = wildShapeSubject(readyToShape, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(readyToShape, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (mainWeapon === undefined) {
    throw new Error("Expected Quarterstaff disposition candidate.");
  }
  return requireResolved(
    resolveDruidWildShape(readyToShape, subject, [
      wildShapeDispositionFill(dispositionHole, [
        disposition === "worn"
          ? {
              item: mainWeapon,
              disposition,
              practicality: { kind: "practicalToWear" },
            }
          : disposition === "falls"
            ? {
                item: mainWeapon,
                disposition,
                fallInActorSpace: {
                  kind: "actorSpace",
                  positionId: druidGroundPositionId,
                },
              }
            : { item: mainWeapon, disposition },
      ]),
    ]),
  ).state;
}

test("retains Shillelagh only while Wild Shape can keep holding its worn Quarterstaff", () => {
  const readyToShape = druidWithShillelagh();

  for (const disposition of ["worn", "merges", "falls"] as const) {
    expect(
      requireCharacter(
        shapedWithQuarterstaff(readyToShape, disposition),
        druidId,
      ).activeEffects.some(
        (effect) => effect.kind === "spellWeaponAttackOverride",
      ),
    ).toBe(disposition === "worn");
  }
});

test("a walk past a Wild Shape form that holds a Quarterstaff with Shillelagh provokes each of its attacks once", () => {
  const goblinTurn = requireResolved(
    endTurn({
      state: shapedWithQuarterstaff(druidWithShillelagh(), "worn"),
      actorId: druidId,
    }),
  ).state;
  const subject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const;
  const movement = requireHole(
    resolveBattleSubject({ state: goblinTurn, subject, fills: [] }),
    "movement",
  );
  if (movement.kind !== "movement") throw new Error("Expected the walk.");
  const walked = resolveBattleSubject({
    state: goblinTurn,
    subject,
    fills: [
      movementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [
          { reactorId: druidId, distanceFeet: movementFeet(5) },
        ],
      }),
    ],
  });
  if (walked.tag !== "needsHoles") throw new Error(JSON.stringify(walked));
  const offered = battleFrontierInterruptDecisionForState(
    walked.state,
  )?.choices.map((choice) => JSON.stringify(choice));
  // The Quarterstaff deals Force or Bludgeoning damage. The Hooves and the
  // Unarmed Strike are the form's.
  expect(offered).toHaveLength(5);
  expect(new Set(offered).size).toBe(5);
});

test("projects practical worn Wild Shape armor into the effective loadout", () => {
  const initial = druidWildShapeBattle({
    armorClass: heavyArmorClassState(),
    selectedLoadout: {
      armor: {
        itemId: battleObjectId("armor:equipment_chain_mail"),
        unitId: parseSharedUnitId("equipment_chain_mail"),
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const armor = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "armor",
  );
  if (armor === undefined) {
    throw new Error("Expected armor disposition candidate.");
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: armor,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  const effect = activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, activeDruid);
  expect(effect?.equipmentDisposition).toEqual([
    { item: armor, disposition: "worn" },
  ]);
  expect(Number(snapshotCreature(resolved.snapshot, druidId).armorClass)).toBe(
    16,
  );
});

test("returns Wild Shape fallen equipment at the explicit object boundary", () => {
  const initial = druidWildShapeBattle({
    unarmoredArmorClassBases: {
      shielded: defaultUnarmoredArmorClassBase(),
      unshielded: {
        kind: "ability_sum",
        base: armorClass(13),
        abilityModifiers: ["dex"],
        source: "unarmored_defense",
        sourceUnitId: "synthetic_unshielded_defense",
      },
    },
    selectedLoadout: {
      shield: {
        itemId: battleObjectId("shield:equipment_shield"),
        unitId: parseSharedUnitId("equipment_shield"),
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  if (!("procedureRef" in subject) || subject.action !== "assumeForm") {
    throw new Error("Expected admitted Wild Shape procedure.");
  }
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const shield = dispositionHole.candidates[0];
  if (shield === undefined) {
    throw new Error("Expected shield disposition candidate.");
  }

  const resolved = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: shield,
          disposition: "falls",
          fallInActorSpace: {
            kind: "actorSpace",
            positionId: druidGroundPositionId,
          },
        },
      ]),
    ]),
  );
  const activeDruid = requireCharacter(resolved.state, druidId);
  const effect = activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, activeDruid);
  expect(effect?.equipmentDisposition).toEqual([]);
  expect(resolved.droppedObjects).toEqual([
    {
      kind: "objectDropped",
      actorId: druidId,
      objectId: shield.objectId,
      source: {
        kind: "druidWildShape",
        procedureRef: subject.procedureRef,
        formExecutionRef: subject.formExecutionRef,
      },
    },
  ]);
  expect(
    battleGroundObjectState(resolved.state, druidId, shield.objectId),
  ).toEqual({
    positionId: druidGroundPositionId,
    source: {
      kind: "druidWildShape",
      procedureRef: subject.procedureRef,
      formExecutionRef: subject.formExecutionRef,
    },
  });
  expect(Number(snapshotCreature(resolved.snapshot, druidId).armorClass)).toBe(
    11,
  );
  expect(canonicalHeldObjectIdsForActor(resolved.state, druidId)).toEqual([]);
  const otherActor = {
    ...activeDruid,
    combatantId: combatantId("wild-shape-ground-object-collision-peer"),
  };
  const collisionState = {
    ...resolved.state,
    combatants: new Map(resolved.state.combatants).set(
      otherActor.combatantId,
      otherActor,
    ),
  };
  expect(characterEffectiveLoadout(collisionState, otherActor).shield).toEqual(
    activeDruid.origin.selectedLoadout.shield,
  );
  expect(
    battleStateWithGroundObjects(resolved.state, [
      {
        actorId: druidId,
        objectId: shield.objectId,
        positionId: druidGroundPositionId,
        source: {
          kind: "druidWildShape",
          procedureRef: subject.procedureRef,
          formExecutionRef: subject.formExecutionRef,
        },
      },
    ]),
  ).toMatchObject({
    tag: "conflict",
    actorId: druidId,
    objectId: shield.objectId,
  });

  const dismissTurn = restoreBonusAction(resolved.state);
  const reverted = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  );
  expect(Number(snapshotCreature(reverted.snapshot, druidId).armorClass)).toBe(
    13,
  );
  expect(canonicalHeldObjectIdsForActor(reverted.state, druidId)).toEqual([]);
});

test("does not turn fallen Heavy armor into worn armor through weapon pickup", () => {
  const armorObjectId = battleObjectId("armor:equipment_chain_mail");
  const initial = druidWildShapeBattle({
    armorClass: heavyArmorClassState(),
    selectedLoadout: {
      armor: {
        itemId: armorObjectId,
        unitId: parseSharedUnitId("equipment_chain_mail"),
      },
    },
  });
  const assume = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, assume);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const armor = hole.candidates.find(isWildShapeArmorLoadoutObjectRef);
  if (armor === undefined) {
    throw new Error("Expected Heavy armor disposition candidate.");
  }
  const fallen = requireResolved(
    resolveDruidWildShape(initial, assume, [
      wildShapeDispositionFill(hole, [
        {
          item: armor,
          disposition: "falls",
          fallInActorSpace: {
            kind: "actorSpace",
            positionId: druidGroundPositionId,
          },
        },
      ]),
    ]),
  );
  const dismissTurn = restoreBonusAction(fallen.state);
  const reverted = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  );

  const invalidWeaponPickup = pickUpLoadoutWeapon(
    reverted.state,
    druidId,
    armorObjectId,
  );

  expect(invalidWeaponPickup).toMatchObject({
    tag: "invalid",
    reason: "notOwnedWeapon",
  });
  expect(battleObjectIsOnGround(reverted.state, druidId, armorObjectId)).toBe(
    true,
  );
  expect(Number(snapshotCreature(reverted.snapshot, druidId).armorClass)).toBe(
    10,
  );
});

test("does not turn a fallen Shield into a wielded Shield through weapon pickup", () => {
  const shieldObjectId = battleObjectId("shield:equipment_shield");
  const initial = druidWildShapeBattle({
    selectedLoadout: {
      shield: {
        itemId: shieldObjectId,
        unitId: parseSharedUnitId("equipment_shield"),
      },
    },
  });
  const assume = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, assume);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const shield = hole.candidates.find(isWildShapeShieldLoadoutObjectRef);
  if (shield === undefined) {
    throw new Error("Expected Shield disposition candidate.");
  }
  const fallen = requireResolved(
    resolveDruidWildShape(initial, assume, [
      wildShapeDispositionFill(hole, [
        {
          item: shield,
          disposition: "falls",
          fallInActorSpace: {
            kind: "actorSpace",
            positionId: druidGroundPositionId,
          },
        },
      ]),
    ]),
  );
  const dismissTurn = restoreBonusAction(fallen.state);
  const reverted = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  );

  expect(
    pickUpLoadoutWeapon(reverted.state, druidId, shieldObjectId),
  ).toMatchObject({
    tag: "invalid",
    reason: "notOwnedWeapon",
  });
  expect(battleObjectIsOnGround(reverted.state, druidId, shieldObjectId)).toBe(
    true,
  );
});

test("held-weapon pickup reports boundary failures and preserves other fallen objects", () => {
  const mainWeaponItemId = battleObjectId("main:weapon_quarterstaff");
  const offHandWeaponItemId = battleObjectId("offhand:weapon_dagger");
  const initial = druidWildShapeBattle({
    selectedLoadout: {
      weapon: {
        itemId: mainWeaponItemId,
        unitId: parseSharedUnitId("weapon_quarterstaff"),
        grip: "one_handed",
      },
      offHandWeapon: {
        itemId: offHandWeaponItemId,
        unitId: parseSharedUnitId("weapon_dagger"),
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  if (subject.action !== "assumeForm") {
    throw new Error("Expected admitted Wild Shape assume-form subject.");
  }
  const droppedSource = {
    kind: "druidWildShape" as const,
    procedureRef: subject.procedureRef,
    formExecutionRef: subject.formExecutionRef,
  };
  const placed = battleStateWithGroundObjects(initial, [
    {
      actorId: druidId,
      objectId: mainWeaponItemId,
      positionId: druidGroundPositionId,
      source: droppedSource,
    },
    {
      actorId: druidId,
      objectId: offHandWeaponItemId,
      positionId: druidOffHandGroundPositionId,
      source: droppedSource,
    },
  ]);
  if (placed.tag !== "applied") {
    throw new Error(placed.message);
  }
  const placedDruid = requireCharacter(placed.state, druidId);
  expect(characterEffectiveLoadout(placed.state, placedDruid)).toEqual({});
  const pickup = (actorId: typeof druidId, objectId: typeof mainWeaponItemId) =>
    pickUpLoadoutWeapon(placed.state, actorId, objectId);

  expect(
    pickup(combatantId("missing-pickup-actor"), mainWeaponItemId),
  ).toMatchObject({ tag: "invalid", reason: "missingCombatant" });
  expect(pickup(goblinId, mainWeaponItemId)).toMatchObject({
    tag: "invalid",
    reason: "actorNotCharacter",
  });
  expect(
    pickup(druidId, battleObjectId("missing-ground-object")),
  ).toMatchObject({ tag: "invalid", reason: "notOwnedWeapon" });

  const pickedUp = pickup(druidId, mainWeaponItemId);
  if (pickedUp.tag !== "applied") {
    throw new Error(pickedUp.message);
  }
  const remainingGroundObjects = pickedUp.state.objectCustody.get(druidId);
  if (remainingGroundObjects === undefined) {
    throw new Error("Expected the off-hand weapon to remain on the ground.");
  }
  expect([...remainingGroundObjects.entries()]).toEqual([
    [
      offHandWeaponItemId,
      {
        kind: "onGround",
        positionId: druidOffHandGroundPositionId,
        source: droppedSource,
      },
    ],
  ]);

  const offHandPickedUp = pickup(druidId, offHandWeaponItemId);
  if (offHandPickedUp.tag !== "applied") {
    throw new Error(offHandPickedUp.message);
  }
  const remainingAfterOffHandPickup =
    offHandPickedUp.state.objectCustody.get(druidId);
  if (remainingAfterOffHandPickup === undefined) {
    throw new Error("Expected the main weapon to remain on the ground.");
  }
  expect([...remainingAfterOffHandPickup.keys()]).toEqual([mainWeaponItemId]);
});

test("uses the Shield-compatible unarmored base when armor falls but the Shield remains worn", () => {
  const armoredWithShield = {
    ...heavyArmorClassState(),
    bonuses: [
      {
        kind: "shield" as const,
        bonus: armorClassDelta(2),
        handUse: "shield" as const,
        trainingRequired: "shield" as const,
      },
    ],
    armorTraining: new Set(["heavy", "shield"] as const),
    leftHandUse: "shield" as const,
  };
  const shieldCompatibleBase = {
    kind: "ability_sum" as const,
    base: armorClass(13),
    abilityModifiers: ["dex"] as const,
    source: "unarmored_defense" as const,
    sourceUnitId: "synthetic_shield_compatible_unarmored_defense",
  };
  const initial = druidWildShapeBattle({
    armorClass: armoredWithShield,
    unarmoredArmorClassBases: {
      shielded: shieldCompatibleBase,
      unshielded: defaultUnarmoredArmorClassBase(),
    },
    selectedLoadout: {
      armor: {
        itemId: battleObjectId("armor:equipment_chain_mail"),
        unitId: parseSharedUnitId("equipment_chain_mail"),
      },
      shield: {
        itemId: battleObjectId("shield:equipment_shield"),
        unitId: parseSharedUnitId("equipment_shield"),
      },
    },
  });
  const subject = wildShapeSubject(initial, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(initial, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const armor = hole.candidates.find(isWildShapeArmorLoadoutObjectRef);
  const shield = hole.candidates.find(isWildShapeShieldLoadoutObjectRef);
  if (armor === undefined || shield === undefined) {
    throw new Error("Expected armor and Shield disposition candidates.");
  }
  const assumed = requireResolved(
    resolveDruidWildShape(initial, subject, [
      wildShapeDispositionFill(hole, [
        {
          item: armor,
          disposition: "falls",
          fallInActorSpace: {
            kind: "actorSpace",
            positionId: druidGroundPositionId,
          },
        },
        {
          item: shield,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  );
  const dismissTurn = restoreBonusAction(assumed.state);
  const reverted = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  );

  expect(Number(snapshotCreature(reverted.snapshot, druidId).armorClass)).toBe(
    15,
  );
});

test("rejects invalid Wild Shape equipment disposition choices and converts impossible worn choices to RAW fallback", () => {
  const candidates = wildShapeLoadoutObjectRefs({
    armor: {
      itemId: battleObjectId("armor:equipment_leather"),
      unitId: parseSharedUnitId("equipment_leather"),
    },
    shield: {
      itemId: battleObjectId("shield:equipment_shield"),
      unitId: parseSharedUnitId("equipment_shield"),
    },
  });
  const armor = candidates.find(isWildShapeArmorLoadoutObjectRef);
  const shield = candidates.find(isWildShapeShieldLoadoutObjectRef);
  if (armor === undefined || shield === undefined) {
    throw new Error("Expected armor and shield candidates.");
  }

  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates,
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [{ item: armor, disposition: "merges" }],
      },
    }),
  ).toMatchObject({ tag: "invalid" });

  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates,
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [
          {
            item: armor,
            disposition: "falls",
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: druidGroundPositionId,
            },
          },
          { item: armor, disposition: "merges" },
        ],
      },
    }),
  ).toMatchObject({ tag: "invalid" });

  const unknown = {
    kind: "mainWeapon",
    objectId: battleObjectId("main:weapon_synthetic"),
  } as const satisfies WildShapeLoadoutObjectRef;
  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates,
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [
          { item: armor, disposition: "merges" },
          {
            item: unknown,
            disposition: "falls",
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: druidGroundPositionId,
            },
          },
        ],
      },
    }),
  ).toMatchObject({ tag: "invalid" });

  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates,
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [
          {
            item: armor,
            disposition: "worn",
            practicality: {
              kind: "notPracticalToWear",
              fallback: { disposition: "merges" },
            },
          },
          {
            item: shield,
            disposition: "worn",
            practicality: {
              kind: "notPracticalToWear",
              fallback: {
                disposition: "falls",
                fallInActorSpace: {
                  kind: "actorSpace",
                  positionId: druidGroundPositionId,
                },
              },
            },
          },
        ],
      },
    }),
  ).toEqual({
    tag: "valid",
    dispositions: [
      { item: armor, disposition: "merges" },
      {
        item: shield,
        disposition: "falls",
        fallInActorSpace: {
          kind: "actorSpace",
          positionId: druidGroundPositionId,
        },
      },
    ],
  });

  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates,
      value: {
        formLimbs: { kind: "cannotHandleObjects" },
        choices: [
          {
            item: armor,
            disposition: "worn",
            practicality: {
              kind: "notPracticalToWear",
              fallback: { disposition: "merges" },
            },
          },
          { item: shield, disposition: "merges" },
        ],
      },
    }),
  ).toEqual({
    tag: "valid",
    dispositions: [
      { item: armor, disposition: "merges" },
      { item: shield, disposition: "merges" },
    ],
  });

  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates: [shield],
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [
          {
            item: shield,
            disposition: "worn",
            practicality: { kind: "practicalToWear" },
          },
        ],
      },
    }),
  ).toEqual({
    tag: "valid",
    dispositions: [{ item: shield, disposition: "worn" }],
  });

  const [mainWeapon] = wildShapeLoadoutObjectRefs({
    weapon: {
      itemId: battleObjectId("main:weapon_quarterstaff"),
      unitId: parseSharedUnitId("weapon_quarterstaff"),
      grip: "one_handed",
    },
  });
  if (mainWeapon?.kind !== "mainWeapon") {
    throw new Error("Expected main weapon candidate.");
  }
  const practicalWornMainWeapon: WildShapeEquipmentDispositionChoice = {
    item: mainWeapon,
    disposition: "worn",
    practicality: { kind: "practicalToWear" },
  };
  expect(
    validateWildShapeEquipmentDispositionFill({
      candidates: [mainWeapon],
      value: {
        formLimbs: { kind: "canHandleObjects" },
        choices: [practicalWornMainWeapon],
      },
    }),
  ).toEqual({
    tag: "valid",
    dispositions: [{ item: mainWeapon, disposition: "worn" }],
  });
});

test("uses Beast Strength for Shove while in Wild Shape", () => {
  const initial = druidWildShapeBattle();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const subject: BattleSubject = {
    tag: "action",
    actorId: druidId,
    action: "shove",
  };
  const target = requireHole(
    resolveBattleSubject({ state: assumed.state, subject, fills: [] }),
    "targetChoice",
  );
  const outcome = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject,
      fills: [
        targetFill(target, goblinId, [
          {
            kind: "shoveTargetWithinReach",
            shoverId: druidId,
            targetId: goblinId,
          },
        ]),
      ],
    }),
    "shoveOutcome",
  );
  if (outcome.kind !== "shoveOutcome") {
    throw new Error("Expected Shove outcome.");
  }

  expect(outcome.dc).toBe(13);
});

test("projects Beast physical and retained character mental Ability Scores", () => {
  const initial = druidWildShapeBattle({
    d20Statistics: {
      abilityScores: {
        str: 8,
        dex: 8,
        con: 8,
        int: 16,
        wis: 14,
        cha: 12,
      },
      savingThrowProficiencies: [],
      skillProficiencies: [],
      skillExpertise: [],
    },
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const druid = requireCharacter(assumed.state, druidId);

  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "str")).toBe(16);
  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "dex")).toBe(13);
  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "con")).toBe(12);
  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "int")).toBe(16);
  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "wis")).toBe(14);
  expect(combatantD20AbilityScore(BATTLE_WITHOUT_AURAS, druid, "cha")).toBe(12);
});

// RAW: .references/srd-5.2.1/classes.md, Druid, Wild Shape, "Game Statistics.":
// "You also retain your skill and saving throw proficiencies and use your
// Proficiency Bonus for them, in addition to gaining the proficiencies of the
// creature."
test("projects retained and Beast Skill modifiers and proficiencies while in Wild Shape", () => {
  const ridingHorseWithSkills: StatBlockRecord = {
    ...assertStatBlockForTest(statBlockCatalog, ridingHorseId),
    statBlock: {
      ...assertStatBlockForTest(statBlockCatalog, ridingHorseId).statBlock,
      skillModifiers: [
        { modifier: Integer(5), skill: "perception" },
        { modifier: Integer(4), skill: "stealth" },
      ],
    },
  };
  const initial = druidWildShapeBattle({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(
      ridingHorseWithSkills,
    ),
    d20Statistics: {
      abilityScores: {
        str: 8,
        dex: 10,
        con: 10,
        int: 16,
        wis: 14,
        cha: 10,
      },
      savingThrowProficiencies: [],
      skillProficiencies: ["nature", "stealth"],
      skillExpertise: ["stealth"],
    },
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const druid = requireCharacter(assumed.state, druidId);

  expect(
    combatantAbilityCheckModifier(BATTLE_WITHOUT_AURAS, druid, {
      ability: "int",
      skill: "nature",
    }),
  ).toBe(5);
  expect(combatantSkillModifier(BATTLE_WITHOUT_AURAS, druid, "stealth")).toBe(
    5,
  );
  expect(
    combatantSkillModifier(BATTLE_WITHOUT_AURAS, druid, "perception"),
  ).toBe(5);
  expect(combatantSkillProficiencies(BATTLE_WITHOUT_AURAS, druid)).toEqual([
    "nature",
    "perception",
    "stealth",
  ]);
});

test("projects retained and higher Beast Saving Throw modifiers while in Wild Shape", () => {
  const ridingHorseWithSavingThrows: StatBlockRecord = {
    ...assertStatBlockForTest(statBlockCatalog, ridingHorseId),
    statBlock: {
      ...assertStatBlockForTest(statBlockCatalog, ridingHorseId).statBlock,
      savingThrowModifiers: [
        { ability: "dex", modifier: Integer(6) },
        { ability: "wis", modifier: Integer(1) },
      ],
    },
  };
  const initial = druidWildShapeBattle({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(
      ridingHorseWithSavingThrows,
    ),
    d20Statistics: {
      abilityScores: {
        str: 8,
        dex: 10,
        con: 10,
        int: 10,
        wis: 14,
        cha: 12,
      },
      savingThrowProficiencies: ["dex", "wis"],
      skillProficiencies: [],
      skillExpertise: [],
    },
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const druid = requireCharacter(assumed.state, druidId);

  expect(combatantSavingThrowModifier(BATTLE_WITHOUT_AURAS, druid, "dex")).toBe(
    6,
  );
  expect(combatantSavingThrowModifier(BATTLE_WITHOUT_AURAS, druid, "wis")).toBe(
    4,
  );
  expect(combatantSavingThrowModifier(BATTLE_WITHOUT_AURAS, druid, "cha")).toBe(
    1,
  );
});

test("offers one assume-form act for each known Beast form", () => {
  const initial = druidWildShapeBattle();
  const acts = discoverBattleActCandidates(initial);
  expect(
    acts.filter(
      (act) =>
        act.subject.tag === "druidWildShape" &&
        act.subject.action === "assumeForm",
    ),
  ).toHaveLength(4);
});

test("offers no assume-form acts when no Wild Shape forms are battle-available", () => {
  const initial = druidWildShapeBattle({ knownForms: [] });
  const acts = discoverBattleActCandidates(initial);
  expect(
    acts.filter(
      (act) =>
        act.subject.tag === "druidWildShape" &&
        act.subject.action === "assumeForm",
    ),
  ).toEqual([]);
});

test("rejects omitted Wild Shape available-form subset for a direct battle init", () => {
  const result = startBattle({
    battleId: battleId("battle-druid-wild-shape-omitted-forms"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(battleInitializationIssueMessage(result.failure)).toBe(
      "Druid Wild Shape battle initialization requires an available known-form subset.",
    );
  }
});

test("rejects duplicate Wild Shape resources through the shared resource admission", () => {
  const wildShape = unitLibrary.requireUnit("druid_wild_shape");
  const result = startBattle({
    battleId: battleId("battle-druid-wild-shape-duplicate-resource"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        resources: [{ unit: wildShape }, { unit: wildShape }],
        druidWildShapeAvailableForms: druidWildShapeKnownFormsWith(catId),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(battleInitializationIssueMessage(result.failure)).toBe(
      "Duplicate character battle resource unit: druid_wild_shape",
    );
  }
});

test("rejects ineligible known Beast forms before battle initialization", () => {
  const wildShapeUnit = unitLibrary.requireUnit("druid_wild_shape");
  expect(parseSupportedUnitFeatureProfile(wildShapeUnit, [])).toBeNull();
  expect(
    parseSupportedUnitFeatureProfile(wildShapeUnit, [
      { className: "druid", level: ClassLevel.make(1) },
    ]),
  ).toBeNull();
  const profile = parseSupportedUnitFeatureProfile(wildShapeUnit, [
    { className: "druid", level: ClassLevel.make(2) },
  ]);
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [
      assertStatBlockForTest(statBlockCatalog, ratId),
      assertStatBlockForTest(statBlockCatalog, ridingHorseId),
      assertStatBlockForTest(statBlockCatalog, catId),
      assertStatBlockForTest(
        statBlockCatalog,
        parseSharedStatBlockId("stat_block_skeleton"),
      ),
    ],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
      "Druid Wild Shape battle forms require eligible Beast Stat Blocks.",
    );
  }
});

test("projects canonical level-2 Wild Shape access and rejects a transform-free synthetic record", () => {
  const wildShape = unitLibrary.requireUnit("druid_wild_shape");
  const levelTwo = [
    { className: "druid", level: ClassLevel.make(2) },
  ] as const satisfies readonly CharacterBattleClassLevel[];
  const withoutTransform = syntheticDruidWildShapeUnit(
    "synthetic_druid_wild_shape_without_transform",
    (phase) => ({
      ...phase,
      effects: phase.effects.filter(
        (effect) => effect.kind !== "transform_target",
      ),
    }),
  );

  expect(parseSupportedUnitFeatureProfile(wildShape, levelTwo)).toEqual({
    kind: "druidWildShapeKnownForm",
    unit: wildShape,
    classLevel: 2,
    knownFormRoster: {
      creatureType: "beast",
      count: 4,
      maxChallengeRating: 0.25,
      flySpeed: "forbidden",
    },
  });
  expect(
    parseSupportedUnitFeatureProfile(withoutTransform, levelTwo),
  ).toBeNull();

  const validInit = characterSeed({
    combatantId: druidId,
    displayName: "Druid",
    initiative: 20,
    classLevels: [{ className: "druid", level: 2 }],
    resources: [{ unit: wildShape }],
    druidWildShapeAvailableForms: druidWildShapeKnownFormsWith(catId),
  });
  const battle = startBattle({
    battleId: battleId("battle-druid-wild-shape-transform-free-resource"),
    combatants: [
      {
        ...validInit,
        creatureInit: {
          ...validInit.creatureInit,
          resources: [{ unit: withoutTransform }],
        },
      },
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  expect(Result.isFailure(battle)).toBe(true);
  if (Result.isFailure(battle)) {
    expect(battleInitializationIssueMessage(battle.failure)).toBe(
      "Unsupported Wild Shape mechanics fact: activationPhase. Unsupported Wild Shape mechanics fact: transformation. Unsupported Wild Shape mechanics fact: knownFormRoster. Unsupported Wild Shape mechanics fact: reversion. Unsupported Wild Shape mechanics fact: temporaryHitPoints.",
    );
  }
});

test("rejects decoded synthetic Wild Shape mechanics outside the admitted support profile", () => {
  const classLevels = [
    { className: "druid", level: ClassLevel.make(2) },
  ] as const satisfies readonly CharacterBattleClassLevel[];
  const unsupportedTemporaryHitPoints = syntheticDruidWildShapeUnit(
    "synthetic_druid_wild_shape_temp_hp",
    (phase) => ({
      ...phase,
      effects: phase.effects.map((effect) =>
        "amount" in effect && effect.kind === "grant_temp_hp"
          ? {
              ...effect,
              amount: {
                ...effect.amount,
                base: { ...effect.amount.base, flat: 2 },
              },
            }
          : effect,
      ),
    }),
  );
  const additionalChoiceEncoding = syntheticDruidWildShapeUnit(
    "synthetic_druid_wild_shape_additional_choices",
    (phase) => ({
      ...phase,
      effects: phase.effects.map((effect) =>
        "newForm" in effect &&
        effect.kind === "transform_target" &&
        effect.newForm.kind === "known_forms_roster"
          ? {
              ...effect,
              newForm: {
                ...effect.newForm,
                knownForms: {
                  kind: "class_level_additional_choices",
                  initial: 1,
                  increases: [{ atLevel: ClassLevel.make(3), choose: 1 }],
                },
              },
            }
          : effect,
      ),
    }),
  );

  expect(
    battleDruidWildShapeKnownFormSupportForUnit(unsupportedTemporaryHitPoints),
  ).toBe("unsupported");
  expect(
    parseSupportedUnitFeatureProfile(
      unsupportedTemporaryHitPoints,
      classLevels,
    ),
  ).toBeNull();
  expect(
    battleDruidWildShapeKnownFormSupportForUnit(additionalChoiceEncoding),
  ).toBe("unsupported");
  expect(
    parseSupportedUnitFeatureProfile(additionalChoiceEncoding, classLevels),
  ).toBeNull();
});

test("filters unsupported Wild Shape procedure forms without dropping later supported forms", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const unsupportedForm = syntheticActionSectionForm();
  const projection = projectAuthoredStatBlock(unsupportedForm);
  if (Result.isSuccess(projection)) {
    throw new Error(
      "Expected the synthetic action-section form to be unsupported.",
    );
  }
  expect(projection.failure.reason).toBe("unsupportedProcedureBinding");
  if (projection.failure.reason !== "unsupportedProcedureBinding") {
    throw new Error("Expected accumulated unsupported procedure bindings.");
  }
  expect(projection.failure.issues.length).toBeGreaterThan(1);

  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [
      unsupportedForm,
      assertStatBlockForTest(statBlockCatalog, ridingHorseId),
    ],
  });

  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isSuccess(result)) {
    expect(result.success.map((form) => form.id)).toEqual([ridingHorseId]);
  }
});

test("rejects duplicate supplied Wild Shape form records before battle initialization", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [
      assertStatBlockForTest(statBlockCatalog, ratId),
      assertStatBlockForTest(statBlockCatalog, ratId),
    ],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
      "Druid Wild Shape battle initialization requires distinct available known forms.",
    );
  }
});

test("rejects known Beast forms without promoted movement facts", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const ridingHorse = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const noWalkSpeedForm = {
    ...ridingHorse,
    statBlock: {
      ...ridingHorse.statBlock,
      speeds: [
        {
          kind: "swim" as const,
          feet: { kind: "literal" as const, value: PositiveInteger(30) },
        },
      ] as const,
    },
  };
  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [
      assertStatBlockForTest(statBlockCatalog, ratId),
      noWalkSpeedForm,
      assertStatBlockForTest(statBlockCatalog, lizardId),
      assertStatBlockForTest(statBlockCatalog, catId),
    ],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
      "Druid Wild Shape battle forms require literal Walk Speed.",
    );
  }
});

test("rejects known Beast forms without literal Size", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const baseForm = requireNonSwarmStatBlockRecordForTest(
    assertStatBlockForTest(statBlockCatalog, ratId),
  );
  const nonLiteralSizeForm: StatBlockRecord = {
    ...baseForm,
    id: parseSharedStatBlockId(syntheticNonLiteralSizeFormId),
    name: "Synthetic Nonliteral Size Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-non-literal-size-form",
    },
    statBlock: {
      ...baseForm.statBlock,
      size: {
        kind: "alternatives",
        options: ["small", "medium"],
      },
    },
  };
  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [nonLiteralSizeForm],
  });

  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
      "Druid Wild Shape battle forms require literal Size.",
    );
  }
});

test("admits selected Beast forms with multi-component attack damage and typed hit riders", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [
      assertStatBlockForTest(statBlockCatalog, ratId),
      assertStatBlockForTest(statBlockCatalog, ridingHorseId),
      assertStatBlockForTest(statBlockCatalog, spiderId),
      assertStatBlockForTest(statBlockCatalog, wolfId),
    ],
  });

  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isSuccess(result)) {
    expect(result.success.map((form) => form.id)).toEqual([
      ratId,
      ridingHorseId,
      spiderId,
      wolfId,
    ]);
  }
});

test("retains text-only traits without inferring typed attack-roll support", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const traitAdvantageForm = {
    ...baseForm,
    id: parseSharedStatBlockId(syntheticUntypedCoordinatedShapeId),
    provenance: {
      kind: "synthetic-test" as const,
      section: "synthetic-untyped-coordinated-shape",
    },
    statBlock: {
      ...baseForm.statBlock,
      traits: [
        {
          name: "Coordinated Strike",
          description:
            "The form has Advantage on attack rolls against a creature if an ally is next to the creature.",
        },
      ],
    },
  } satisfies StatBlockRecord;

  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [baseForm, traitAdvantageForm],
  });

  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isSuccess(result)) {
    expect(result.success.map((form) => form.id)).toEqual([
      ridingHorseId,
      syntheticUntypedCoordinatedShapeId,
    ]);
  }
});

test("admits typed trait-derived attack-roll advantage from battle-available forms", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const traitAdvantageForm = syntheticCoordinatedShape();

  const result = battleAvailableDruidWildShapeKnownForms({
    profile,
    forms: [baseForm, traitAdvantageForm],
  });

  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isSuccess(result)) {
    expect(result.success.map((form) => form.id)).toEqual([
      ridingHorseId,
      syntheticCoordinatedShapeId,
    ]);
  }
});

test("a form's Magic Resistance lasts as long as the form", () => {
  const form = syntheticCoordinatedShape([
    {
      name: "Magic Resistance",
      description:
        "The form has Advantage on saving throws against spells and other magical effects.",
      effect: {
        kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
      },
    },
  ]);
  const initial = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(form),
  }).state;
  const contributions = (state: BattleState) =>
    savingThrowContributions(state, requireCharacter(state, druidId), {
      ability: "wis",
      against: { kind: "spell" },
    });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: syntheticCoordinatedShapeId,
      }),
    ),
  ).state;
  const dismissTurn = restoreBonusAction(assumed);
  const dismissed = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  ).state;

  expect(contributions(initial)).toEqual([]);
  expect(contributions(assumed)).toEqual([
    { role: "rollMode", source: "statBlockTrait", mode: "advantage" },
  ]);
  expect(contributions(dismissed)).toEqual([]);
});

test("a form's Bloodied trait reads the druid's Hit Points while it is in the form", () => {
  const form = syntheticCoordinatedShape([
    {
      name: "Bloodied Fury",
      description: "While Bloodied, the form has Advantage on attack rolls.",
      effect: { kind: "attack_roll_advantage_while_bloodied" },
    },
  ]);
  const initial = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(form),
  }).state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: syntheticCoordinatedShapeId,
      }),
    ),
  ).state;
  const contributionsAt = (state: BattleState, hp: number) => {
    const druid = requireCharacter(state, druidId);
    if (druid.positiveHpUnconscious !== null) {
      throw new Error("Expected a druid that isn't Knocked Out.");
    }
    return attackRollModeContributions(
      {
        ...state,
        combatants: new Map(state.combatants).set(druidId, {
          ...druid,
          hp: Hp(hp),
        }),
      },
      {
        attackerId: druidId,
        target: {
          kind: "object",
          objectId: battleObjectId("synthetic-form-target"),
          attackerCanSeeObject: true,
        },
        means: {
          kind: "attack",
          attack: firstMeleeAttack(state, druidId),
          opportunityAttack: false,
        },
        targetSpatialFacts: [],
        ranged: { longRange: false, closeCombat: false },
      },
    );
  };
  const half = Math.floor(Number(requireCharacter(initial, druidId).maxHp) / 2);

  expect(contributionsAt(initial, half)).toEqual([]);
  expect(contributionsAt(assumed, half + 1)).toEqual([]);
  expect(contributionsAt(assumed, half)).toEqual([
    { source: "statBlockTrait", mode: "advantage" },
  ]);
});

test.each([
  {
    trait: {
      name: "Agile",
      description:
        "The form doesn't provoke an Opportunity Attack when it moves out of an enemy's reach.",
      effect: { kind: "movement_does_not_provoke_opportunity_attacks" },
    },
    inForm: { walk: false, fly: false },
  },
  {
    trait: {
      name: "Flyby",
      description:
        "The form doesn't provoke an Opportunity Attack when it flies out of an enemy's reach.",
      effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
    },
    inForm: { walk: true, fly: false },
  },
] as const)(
  "a form's $trait.name decides whether the druid provokes Opportunity Attacks as long as the form lasts",
  ({ trait, inForm }) => {
    const initial = druidWildShapeSession({
      knownForms: druidWildShapeKnownFormsReplacingRidingHorse(
        syntheticCoordinatedShape([trait]),
      ),
    }).state;
    const provokes = (state: BattleState) => {
      const provokesWith = (speedKind: "walk" | "fly") =>
        opportunityAttackExecutionCandidates(
          state,
          goblinId,
          druidId,
          undefined,
          speedKind,
        ).length > 0;
      return { walk: provokesWith("walk"), fly: provokesWith("fly") };
    };
    const assumed = requireResolved(
      resolveDruidWildShapeWithoutLoadoutEquipment(
        initial,
        wildShapeSubject(initial, {
          action: "assumeForm",
          formStatBlockId: syntheticCoordinatedShapeId,
        }),
      ),
    ).state;
    const dismissTurn = restoreBonusAction(assumed);
    const dismissed = requireResolved(
      resolveDruidWildShape(
        dismissTurn,
        wildShapeSubject(dismissTurn, { action: "dismiss" }),
      ),
    ).state;

    expect(provokes(initial)).toEqual({ walk: true, fly: true });
    expect(provokes(assumed)).toEqual(inForm);
    expect(provokes(dismissed)).toEqual({ walk: true, fly: true });
  },
);

test("a new form is in no light until the table reports it", () => {
  const form = syntheticCoordinatedShape([
    {
      name: "Sunlight Weakness",
      description: "While in sunlight, the form has Disadvantage on D20 Tests.",
      effect: { kind: "d20_test_disadvantage_in_sunlight" },
    },
  ]);
  const initial = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(form),
  }).state;
  const assume = (state: BattleState) =>
    requireResolved(
      resolveDruidWildShapeWithoutLoadoutEquipment(
        state,
        wildShapeSubject(state, {
          action: "assumeForm",
          formStatBlockId: syntheticCoordinatedShapeId,
        }),
      ),
    ).state;
  const saveModes = (state: BattleState) =>
    savingThrowContributions(state, requireCharacter(state, druidId), {
      ability: "wis",
      against: { kind: "spell" },
    });
  const assumed = assume(initial);
  const inSunlight = requireResolved(
    resolveBattleSubject({
      state: assumed,
      subject: {
        tag: "runtimeCommand",
        actorId: druidId,
        command: "reportLightExposure",
        creatureId: druidId,
        light: "sunlight",
        inLight: true,
      },
      fills: [],
    }),
  ).state;
  const dismissTurn = restoreBonusAction(inSunlight);
  const dismissed = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  ).state;

  expect(saveModes(assumed)).toEqual([]);
  expect(saveModes(inSunlight)).toEqual([
    { role: "rollMode", source: "statBlockTrait", mode: "disadvantage" },
  ]);
  expect(saveModes(dismissed)).toEqual([]);
  expect(saveModes(assume(restoreBonusAction(dismissed)))).toEqual([]);
});

test("threads typed trait-derived attack-roll advantage through caller spatial witnesses", () => {
  const form = syntheticCoordinatedShape();
  const initialSession = druidWildShapeSession({
    knownForms: druidWildShapeKnownFormsReplacingRidingHorse(form),
    extraCombatants: [
      characterSeed({
        combatantId: packAllyId,
        displayName: "Pack Ally",
        initiative: 5,
        attack: null,
      }),
      characterSeed({
        combatantId: incapacitatedPackAllyId,
        displayName: "Incapacitated Pack Ally",
        initiative: 4,
        attack: null,
        conditions: ["incapacitated"],
      }),
    ],
  });
  const initial = initialSession.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: syntheticCoordinatedShapeId,
      }),
    ),
  );
  const subject = statBlockAttackSubject(
    assumed.state,
    "Hooves",
    initialSession.context,
  );
  const targetHole = attackInitialTargetHole(assumed.state, subject);
  const rollWithoutWitness = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject,
      fills: [attackTargetFill(targetHole, druidId, goblinId)],
    }),
    "attackRoll",
  );
  expect(rollWithoutWitness).not.toMatchObject({ rollMode: "advantage" });

  const rollWithIncapacitatedWitness = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject,
      fills: [
        attackTargetFill(targetHole, druidId, goblinId, undefined, [
          {
            kind: "attackerAllyWithin5FeetOfTarget",
            attackerId: druidId,
            targetId: goblinId,
            allyId: incapacitatedPackAllyId,
          },
        ]),
      ],
    }),
    "attackRoll",
  );
  expect(rollWithIncapacitatedWitness).not.toMatchObject({
    rollMode: "advantage",
  });

  const rollWithWitness = requireHole(
    resolveBattleSubject({
      state: assumed.state,
      subject,
      fills: [
        attackTargetFill(targetHole, druidId, goblinId, undefined, [
          {
            kind: "attackerAllyWithin5FeetOfTarget",
            attackerId: druidId,
            targetId: goblinId,
            allyId: packAllyId,
          },
        ]),
      ],
    }),
    "attackRoll",
  );
  expect(rollWithWitness).toMatchObject({ rollMode: "advantage" });
});

test("classifies eligible Wild Shape Beast action surfaces without making ids the category owner", () => {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(2) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected Druid Wild Shape support profile.");
  }
  const inventory = wildShapeFormActionSurfaceInventory({
    forms: [
      ...statBlockCatalog.listStatBlocks(),
      assertStatBlockForTest(
        statBlockCatalog,
        parseSharedStatBlockId("stat_block_skeleton"),
      ),
      syntheticTypedRidersForm(),
      syntheticActionSectionForm(),
    ],
    profile,
  });

  expect(inventory).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        category: "simpleLiteralAttackSingleDamage",
        exampleStatBlockIds: expect.arrayContaining([ratId, ridingHorseId]),
      }),
      expect.objectContaining({
        category: "multiDamageComponentsOnHit",
        exampleStatBlockIds: expect.arrayContaining([spiderId]),
      }),
      expect.objectContaining({
        category: "attackHitTargetSizeConditionRider",
        exampleStatBlockIds: expect.arrayContaining([
          wolfId,
          syntheticTypedRidersFormId,
        ]),
      }),
      expect.objectContaining({
        category: "alternativeDamageOnHit",
        exampleStatBlockIds: expect.arrayContaining([
          parseSharedStatBlockId("stat_block_goat"),
          parseSharedStatBlockId("stat_block_swarm_of_rats"),
        ]),
      }),
      expect.objectContaining({
        category: "traitDerivedConditionalAttackRollAdvantage",
        exampleStatBlockIds: expect.arrayContaining([wolfId]),
      }),
      expect.objectContaining({
        category: "printedConditionalAttackRollAdvantage",
        exampleStatBlockIds: expect.arrayContaining([
          parseSharedStatBlockId("stat_block_piranha"),
        ]),
      }),
      expect.objectContaining({
        category: "attackHitOtherRider",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticTypedRidersFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("attack-hit rider owner"),
          reason: expect.stringContaining("typed payload"),
        }),
      }),
      expect.objectContaining({
        category: "traitDerivedUnprovokingMovement",
        exampleStatBlockIds: expect.arrayContaining([ratId]),
      }),
      expect.objectContaining({
        category: "tableOrProseOnlyTrait",
        exampleStatBlockIds: expect.arrayContaining([spiderId]),
      }),
      expect.objectContaining({
        category: "statBlockActionMultiattack",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("Multiattack control owner"),
          reason: expect.stringContaining("actions.multiattacks"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockActionSaveGate",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("save-gated action procedure owner"),
          reason: expect.stringContaining("actions.saves"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockActionSupport",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("support-action procedure owner"),
          reason: expect.stringContaining("actions.supports"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockActionOption",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("action-option procedure owner"),
          reason: expect.stringContaining("generic Utilize"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockSpecialAction",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("special-action payload"),
          reason: expect.stringContaining("Surface specials"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockBonusActionSection",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("Bonus Action lifecycle"),
          reason: expect.stringContaining("bonusActions"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockReactionSection",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("Reaction trigger"),
          reason: expect.stringContaining("Surface reactions"),
        }),
      }),
      expect.objectContaining({
        category: "statBlockLegendaryActionSection",
        exampleStatBlockIds: expect.arrayContaining([
          syntheticActionSectionFormId,
        ]),
        closedBoundary: expect.objectContaining({
          owner: expect.stringContaining("Legendary Action lifecycle"),
          reason: expect.stringContaining("legendaryActions"),
        }),
      }),
    ]),
  );
  const srdEligibleInventory = wildShapeFormActionSurfaceInventory({
    forms: statBlockCatalog.listStatBlocks(),
    profile,
  });
  expect(srdEligibleInventory.map((entry) => entry.category)).not.toEqual(
    expect.arrayContaining([
      "statBlockActionMultiattack",
      "statBlockActionSaveGate",
      "statBlockActionSupport",
      "statBlockActionOption",
      "statBlockSpecialAction",
      "statBlockBonusActionSection",
      "statBlockReactionSection",
      "statBlockLegendaryActionSection",
    ]),
  );
  expect(
    inventory.some((entry) => entry.category === "attackHitConditionRider"),
  ).toBe(false);
  expect(
    inventory.some(
      (entry) => entry.category === "attackHitForcedMovementRider",
    ),
  ).toBe(false);
});

function syntheticTypedRidersForm(): StatBlockRecord {
  const base = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const hooves = base.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (hooves === undefined) {
    throw new Error("Expected Riding Horse Hooves fixture.");
  }
  return {
    ...base,
    id: parseSharedStatBlockId(syntheticTypedRidersFormId),
    name: "Synthetic Typed Riders Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-typed-riders-form",
    },
    statBlock: {
      ...base.statBlock,
      actions: [
        {
          ...hooves,
          procedure: {
            ...hooves.procedure,
            onHit: [
              ...hooves.procedure.onHit,
              {
                kind: "apply_condition_if_target_size_at_most",
                condition: "prone",
                maxCreatureSize: "medium",
              },
              {
                kind: "conditional_bonus_damage",
                when: { kind: "attack_roll_had_advantage" },
                damageType: "bludgeoning",
                amount: { kind: "fixed", static: PositiveInteger(1) },
              },
            ],
            name: "Synthetic Rider Strike",
          },
        },
      ],
    },
  };
}

function syntheticActionSectionForm(): StatBlockRecord {
  const base = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const hooves = base.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (hooves === undefined) {
    throw new Error("Expected Riding Horse Hooves fixture.");
  }
  return {
    ...base,
    id: parseSharedStatBlockId(syntheticActionSectionFormId),
    name: "Synthetic Action Section Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-action-section-form",
    },
    statBlock: {
      ...base.statBlock,
      actions: [
        hooves,
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(2),
          procedure: {
            kind: "multiattack",
            name: "Synthetic Multiattack",
            dispatches: [
              {
                procedureOrdinal: hooves.procedureOrdinal,
                count: { kind: "literal", value: PositiveInteger(1) },
              },
            ],
          },
          resourceRefs: { kind: "none" },
        },
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(3),
          procedure: {
            kind: "save",
            name: "Synthetic Save Pulse",
            ability: "dex",
            dc: { kind: "fixed", dc: PositiveInteger(12) },
            target: {
              kind: "one_creature_in_range",
              rangeFeet: PositiveInteger(5),
            },
            onFail: {
              kind: "damage",
              damageType: "bludgeoning",
              amount: { kind: "fixed", static: PositiveInteger(1) },
            },
            onSuccess: { kind: "half_damage" },
          },
          resourceRefs: { kind: "none" },
        },
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(4),
          procedure: {
            kind: "support",
            name: "Synthetic Self Aid",
            target: "self",
            effect: {
              kind: "damage",
              damageType: "bludgeoning",
              amount: {
                kind: "fixed",
                static: PositiveInteger(1),
              },
            },
          },
          resourceRefs: { kind: "none" },
        },
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(5),
          procedure: {
            kind: "action_option",
            name: "Synthetic Action Option",
            options: ["disengage", "utilize"],
          },
          resourceRefs: { kind: "none" },
        },
        {
          kind: "textOnly",
          procedureOrdinal: testProcedureOrdinal(6),
          name: "Synthetic Special",
          description: "The form attempts a table-adjudicated special action.",
          reason: "required_table_adjudication",
          resourceRefs: { kind: "none" },
        },
      ],
      bonusActions: [
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(1),
          procedure: {
            kind: "action_option",
            name: "Synthetic Quick Option",
            options: ["disengage", "hide"],
          },
          resourceRefs: { kind: "none" },
        },
      ],
      reactions: [
        {
          kind: "textOnly",
          procedureOrdinal: testProcedureOrdinal(1),
          name: "Synthetic Response",
          description: "The form responds to a table-supplied trigger.",
          reason: "required_table_adjudication",
          resourceRefs: { kind: "none" },
        },
      ],
      legendaryActions: {
        uses: { kind: "fixed", uses: PositiveInteger(1) },
        entries: [
          {
            kind: "textOnly",
            procedureOrdinal: testProcedureOrdinal(1),
            name: "Synthetic Legendary Move",
            description: "The form uses a table-adjudicated legendary action.",
            reason: "required_table_adjudication",
            resourceRefs: { kind: "none" },
          },
        ],
      },
    },
  };
}

function syntheticSupportedNonAttackForm(): StatBlockRecord {
  const base = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  const hooves = base.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll",
  );
  if (hooves === undefined) {
    throw new Error("Expected Riding Horse Hooves fixture.");
  }
  return {
    ...base,
    id: parseSharedStatBlockId(syntheticSupportedNonAttackFormId),
    name: "Synthetic Supported Non-Attack Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-supported-non-attack-form",
    },
    statBlock: {
      ...base.statBlock,
      actions: [
        hooves,
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(2),
          procedure: {
            kind: "multiattack",
            name: "Synthetic Multiattack",
            dispatches: [
              {
                procedureOrdinal: hooves.procedureOrdinal,
                count: { kind: "literal", value: PositiveInteger(1) },
              },
            ],
          },
          resourceRefs: { kind: "none" },
        },
      ],
      bonusActions: [
        {
          kind: "executable",
          procedureOrdinal: testProcedureOrdinal(1),
          procedure: {
            kind: "action_option",
            name: "Synthetic Quick Option",
            options: ["disengage", "hide"],
          },
          resourceRefs: { kind: "none" },
        },
      ],
    },
  };
}

test("surfaces active Wild Shape typed trait projection issues", () => {
  const baseForm = syntheticSupportedNonAttackForm();
  const traitForm: StatBlockRecord = {
    ...baseForm,
    id: parseSharedStatBlockId(syntheticTraitProjectionFormId),
    name: "Synthetic Trait Projection Form",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-trait-projection-form",
    },
    statBlock: {
      ...baseForm.statBlock,
      traits: [
        {
          name: "Table Trait",
          description: "The form has a table-adjudicated trait.",
        },
      ],
    },
  };
  const initial = druidWildShapeSession({ knownForms: [traitForm] });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial.state,
      wildShapeSubject(initial.state, {
        action: "assumeForm",
        formStatBlockId: syntheticTraitProjectionFormId,
      }),
    ),
  );

  expect(
    statBlockProjectionIssuesForActor(assumed.state, initial.context, druidId),
  ).toEqual([
    {
      tag: "statBlockProjectionIssue",
      source: { kind: "trait", nonExecutableReason: "textOnlyTrait" },
    },
  ]);
  expect(
    discoverBattleActsWithStatBlockProjectionIssues(
      battleRuntimeSessionForTest({
        state: assumed.state,
        context: initial.context,
      }),
    ).statBlockProjectionIssues,
  ).toEqual([
    {
      combatantId: druidId,
      issues: [
        {
          tag: "statBlockProjectionIssue",
          source: { kind: "trait", nonExecutableReason: "textOnlyTrait" },
        },
      ],
    },
  ]);
});

test("surfaces active Wild Shape non-attack presentation join issues", () => {
  const initial = startBattleSessionRight({
    battleId: battleId("battle-druid-wild-shape-presentation-join"),
    combatants: [
      druidWildShapeCreatureInit({
        knownForms: [syntheticSupportedNonAttackForm()],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial.state,
      wildShapeSubject(initial.state, {
        action: "assumeForm",
        formStatBlockId: syntheticSupportedNonAttackFormId,
      }),
    ),
  );
  const activeDruid = requireCharacter(assumed.state, druidId);
  const activeForm = activeDruidWildShape(BATTLE_WITHOUT_AURAS, activeDruid);
  if (activeForm === null) {
    throw new Error("Expected active Wild Shape form.");
  }
  const druidContext = initial.context.characters.get(druidId);
  if (druidContext === undefined) {
    throw new Error("Expected Druid presentation context.");
  }
  const formPresentations = druidContext.druidWildShapeFormPresentations;
  if (formPresentations === undefined) {
    throw new Error("Expected Wild Shape form presentations.");
  }
  const source = formPresentations.get(activeForm.admission.execution.scopeRef);
  if (source === undefined) {
    throw new Error("Expected active Wild Shape presentation source.");
  }

  for (const joinMode of ["missing", "mismatch"] as const) {
    for (const procedureCase of [
      {
        action: "multiattack",
        presentationKind: "multiattack",
        executionKind: "multiattack",
      },
      {
        action: "statBlockActionOption",
        presentationKind: "bonusActionOption",
        executionKind: "bonusActionOption",
      },
    ] as const) {
      const binding = activeForm.admission.execution.procedureBindings.find(
        ({ procedure }) => procedure.kind === procedureCase.executionKind,
      );
      if (binding === undefined || !("procedureOrdinal" in binding.procedure)) {
        throw new Error(
          `Expected active Wild Shape ${procedureCase.executionKind} binding.`,
        );
      }
      const subject =
        procedureCase.action === "multiattack"
          ? {
              tag: "action" as const,
              actorId: druidId,
              action: "multiattack" as const,
              procedureRef: binding.procedureRef,
            }
          : binding.procedure.kind === "bonusActionOption"
            ? {
                tag: "bonusAction" as const,
                actorId: druidId,
                action: "statBlockActionOption" as const,
                procedureRef: binding.procedureRef,
                standardAction: binding.procedure.standardActions[0],
              }
            : (() => {
                throw new Error(
                  "Expected the active Wild Shape bonus action option binding.",
                );
              })();
      const selectedPresentation = source.orderedProcedures.find(
        ({ kind }) => kind === procedureCase.presentationKind,
      );
      if (selectedPresentation === undefined) {
        throw new Error(
          `Expected ${procedureCase.presentationKind} presentation.`,
        );
      }
      const executionProcedureOrdinal = binding.procedure.procedureOrdinal;
      const orderedProcedures = source.orderedProcedures.map((procedure) => {
        if (procedure !== selectedPresentation) return procedure;
        if (joinMode === "missing") {
          return {
            ...procedure,
            procedureOrdinal: testProcedureOrdinal(
              procedure.procedureOrdinal + 100,
            ),
          };
        }
        return {
          section: procedure.section,
          procedureOrdinal: procedure.procedureOrdinal,
          name: `Synthetic ${procedureCase.presentationKind} mismatch`,
          description: "Synthetic text-only presentation mismatch.",
          kind: "textOnly" as const,
          reason: "required_table_adjudication" as const,
          resourceRefs: procedure.resourceRefs,
        };
      });
      const formPresentationsWithIssue = new Map(formPresentations).set(
        activeForm.admission.execution.scopeRef,
        { ...source, orderedProcedures },
      );
      const contextWithIssue = battleRuntimeContextForTest(
        new Map(initial.context.characters).set(druidId, {
          ...druidContext,
          druidWildShapeFormPresentations: formPresentationsWithIssue,
        }),
        initial.context.statBlocks,
      );
      const presentation = battleSubjectPresentation(
        battleRuntimeSessionForTest({
          state: assumed.state,
          context: contextWithIssue,
        }),
        subject,
      );
      const issue =
        joinMode === "missing"
          ? {
              tag: "statBlockProcedurePresentationJoinIssue" as const,
              reason: "missingPresentation" as const,
              section: selectedPresentation.section,
              procedureOrdinal: executionProcedureOrdinal,
              executionKind: procedureCase.executionKind,
            }
          : {
              tag: "statBlockProcedurePresentationJoinIssue" as const,
              reason: "presentationKindMismatch" as const,
              section: selectedPresentation.section,
              procedureOrdinal: executionProcedureOrdinal,
              executionKind: procedureCase.executionKind,
              presentationKind: "textOnly" as const,
            };
      expect(presentation).toEqual({
        kind: "presentationIssue",
        issue: {
          tag: "attackPresentationJoinIssue",
          reason: "statBlockProcedurePresentationJoin",
          issues: [issue],
        },
      });
    }
  }
});

test("projects automatic reversion when Wild Shape ends from Incapacitated", () => {
  const initial = druidWildShapeBattle();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const activeDruid = requireCharacter(assumed.state, druidId);
  const incapacitatedDruid: BattleCreatureState = {
    ...activeDruid,
    standaloneConditions: applyCondition(
      activeDruid.standaloneConditions,
      "incapacitated",
    ),
    positiveHpUnconscious: null,
  };
  const state: BattleState = {
    ...assumed.state,
    combatants: new Map(assumed.state.combatants).set(
      druidId,
      incapacitatedDruid,
    ),
  };

  expect(
    combatantHasActiveDruidWildShape(BATTLE_WITHOUT_AURAS, incapacitatedDruid),
  ).toBe(false);
  const snapshot = snapshotCreature(snapshotBattle(state), druidId);
  expect(snapshot.size).toBe("medium");
  expect(Number(snapshot.movement.speedFeet)).toBe(30);
});

test("reverts Wild Shape and projects the terminal route when damage causes Instant Death after exhausting its Temporary Hit Points", () => {
  const initial = druidWildShapeBattle({
    hitPointMaximum: Hp(1),
  });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const goblinTurn = requireResolved(
    endTurn({ state: assumed.state, actorId: druidId }),
  );
  const subject = goblinAttackSubject(goblinTurn.state, "Scimitar");
  const target = attackInitialTargetHole(goblinTurn.state, subject);
  const targetSelection = attackTargetFill(target, goblinId, druidId);
  const attackRoll = requireHole(
    resolveBattleSubject({
      state: goblinTurn.state,
      subject,
      fills: [targetSelection],
    }),
    "attackRoll",
  );
  const attackRollSelection = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 15,
  });
  const damage = requireHole(
    resolveBattleSubject({
      state: goblinTurn.state,
      subject,
      fills: [targetSelection, attackRollSelection],
    }),
    "rolledDice",
  );
  const damageFills = [
    targetSelection,
    attackRollSelection,
    damageRollFill(damage, 2),
  ];
  const damageResult = resolveBattleSubject({
    state: goblinTurn.state,
    subject,
    fills: damageFills,
  });
  const disposition = requireHole(damageResult, "attackDamageDisposition");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: goblinTurn.state,
      subject,
      fills: [
        ...damageFills,
        attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
      ],
    }),
  );

  const druid = requireCharacter(resolved.state, druidId);
  expect(activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, druid)).toBeNull();
  expect(Number(druid.hp)).toBe(0);
  expect(Number(druid.tempHp)).toBe(0);
  const routeEvents = resolved.routeEvents;
  if (routeEvents === undefined) {
    throw new Error("Expected Wild Shape terminal route events.");
  }
  expect(
    routeEvents.filter(
      (event) => "subject" in event && event.subject === "activeFormLifecycle",
    ),
  ).toEqual([
    expect.objectContaining({ owner: "battleHitPointAndZeroHpLifecycle" }),
    expect.objectContaining({ owner: "battleHitPointAndZeroHpLifecycle" }),
    expect.objectContaining({ owner: "battleActiveEffect" }),
    expect.objectContaining({ owner: "battleCreatureState" }),
    expect.objectContaining({ owner: "battleMovementResource" }),
  ]);
});

test("shared shape-shift owner projects and reverts active Wild Shape", () => {
  const initial = druidWildShapeBattle();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const shapeShiftedDruid = requireCharacter(assumed.state, druidId);
  expect(combatantIsShapeShifted(BATTLE_WITHOUT_AURAS, shapeShiftedDruid)).toBe(
    true,
  );
  expect(
    battleShapeShiftedRuntimeState(BATTLE_WITHOUT_AURAS, shapeShiftedDruid),
  ).toMatchObject({
    kind: "shapeShifted",
    trueForm: { kind: "combatantBaseState" },
    source: { kind: "classFeature" },
    replacementForm: { kind: "runtimeCreatureForm", creatureSize: "large" },
    reversionOwner: { kind: "druidWildShapeActiveEffect" },
  });

  const result = revertShapeShiftedCombatantToTrueForm({
    state: assumed.state,
    combatantId: druidId,
  });
  expect(result.tag).toBe("reverted");
  const revertedState = result.state;

  const revertedDruid = requireCharacter(revertedState, druidId);
  expect(combatantIsShapeShifted(BATTLE_WITHOUT_AURAS, revertedDruid)).toBe(
    false,
  );
  expect(activeDruidWildShapeForm(BATTLE_WITHOUT_AURAS, revertedDruid)).toBe(
    null,
  );
  const snapshot = snapshotCreature(snapshotBattle(revertedState), druidId);
  expect(snapshot.size).toBe("medium");
  expect(Number(snapshot.movement.speedFeet)).toBe(30);
});

test("shape-shift reversion reports a missing combatant distinctly", () => {
  const initial = druidWildShapeBattle();
  const missingId = combatantId("missing-shape-shift-combatant");
  const result = revertShapeShiftedCombatantToTrueForm({
    state: initial,
    combatantId: missingId,
  });

  expect(result).toMatchObject({
    tag: "missingCombatant",
    combatantId: missingId,
  });
});

test("active Wild Shape reversion reports an owner removed through the public roster lifecycle", () => {
  const session = druidWildShapeSession();
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      session.state,
      wildShapeSubject(session.state, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const druid = requireCharacter(assumed.state, druidId);
  const shapeShift = battleShapeShiftedRuntimeState(
    BATTLE_WITHOUT_AURAS,
    druid,
  );
  if (shapeShift.kind !== "shapeShifted") {
    throw new Error("Expected active Wild Shape runtime state.");
  }
  const retainedActive = retainBattleRuntimeContinuation(
    battleRuntimeSessionForTest({
      state: assumed.state,
      context: session.context,
    }),
    null,
  );
  if (Result.isFailure(retainedActive)) throw new Error(retainedActive.failure);
  const restoredActive = restoreBattleRuntimeContinuation(
    structuredClone(retainedActive.success),
  );
  if (Result.isFailure(restoredActive)) throw new Error(restoredActive.failure);
  expect(restoredActive.success.transaction).toBeNull();
  expect(restoredActive.success.session.state).toEqual(assumed.state);
  expect(
    battleShapeShiftedRuntimeState(
      restoredActive.success.session.state,
      requireCharacter(restoredActive.success.session.state, druidId),
    ),
  ).toEqual(shapeShift);
  const removed = removeBattleRuntimeCombatants({
    session: restoredActive.success.session,
    combatantIds: [druidId],
  });
  if (Result.isFailure(removed)) {
    throw new Error(JSON.stringify(removed.failure));
  }

  const retained = retainBattleRuntimeContinuation(removed.success, null);
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(retained.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  expect(restored.success.transaction).toBeNull();
  expect(snapshotBattle(restored.success.session.state)).toEqual(
    snapshotBattle(removed.success.state),
  );
  expect(
    revertShapeShiftedRuntimeState({
      state: restored.success.session.state,
      shapeShift,
    }),
  ).toMatchObject({
    tag: "missingCombatant",
    combatantId: druidId,
  });
});

test("Wild Shape blocks spell invocation before Beast Spells", () => {
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL - 1,
    preparedSpells: [spellRecord("cure_wounds")],
  });
  const initial = session.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: catId,
      }),
    ),
  );

  expect(
    hasActionSpell(
      battleRuntimeSessionForTest({
        state: assumed.state,
        context: session.context,
      }),
      "cure_wounds",
    ),
  ).toBe(false);
});

test("Beast Spells admits no-Material spell invocation while Wild Shape is active", () => {
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL,
    preparedSpells: [spellRecord("cure_wounds")],
  });
  const initial = session.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: catId,
      }),
    ),
  );

  expect(
    hasActionSpell(
      battleRuntimeSessionForTest({
        state: assumed.state,
        context: session.context,
      }),
      "cure_wounds",
    ),
  ).toBe(true);
});

test("Beast Spells retains the usable Shillelagh slot through resolution when held slots share an item identity", () => {
  const itemId = battleObjectId("duplicate:weapon_quarterstaff");
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL,
    cantrips: [spellRecord("shillelagh")],
    attack: weakTrueFormWeaponAttack("weapon_quarterstaff", "canonical"),
    offHandAttack: weakTrueFormWeaponAttack("weapon_quarterstaff", "canonical"),
    selectedLoadout: {
      weapon: {
        itemId,
        unitId: parseSharedUnitId("weapon_quarterstaff"),
        grip: "one_handed",
      },
      offHandWeapon: {
        itemId,
        unitId: parseSharedUnitId("weapon_quarterstaff"),
      },
    },
  });
  const preShapeShillelagh = discoverBattleActs(session).find(
    (act) =>
      battleActSpellPresentation(act)?.invocation.spellId === "shillelagh",
  );
  if (preShapeShillelagh?.subject.tag !== "bonusActionSpell") {
    throw new Error("Expected pre-shape Shillelagh act.");
  }
  const subject = wildShapeSubject(session.state, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(session.state, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const mainWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  const offHandWeapon = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "offHandWeapon",
  );
  if (mainWeapon === undefined || offHandWeapon === undefined) {
    throw new Error("Expected both Quarterstaff disposition candidates.");
  }
  const merged = requireResolved(
    resolveDruidWildShape(session.state, subject, [
      wildShapeDispositionFill(dispositionHole, [
        { item: mainWeapon, disposition: "merges" },
        { item: offHandWeapon, disposition: "merges" },
      ]),
    ]),
  );
  const mergedNextTurn = nextDruidTurn(merged.state);

  expect(
    hasSpell(
      battleRuntimeSessionForTest({
        state: mergedNextTurn,
        context: session.context,
      }),
      "shillelagh",
    ),
  ).toBe(false);
  expect(
    resolveBattleSubject({
      state: mergedNextTurn,
      subject: preShapeShillelagh.subject,
      fills: [],
    }),
  ).toMatchObject({
    tag: "invalid",
    reason: "unsupportedSubject",
  });

  const worn = requireResolved(
    resolveDruidWildShape(session.state, subject, [
      wildShapeDispositionFill(dispositionHole, [
        { item: mainWeapon, disposition: "merges" },
        {
          item: offHandWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
      ]),
    ]),
  );
  const wornNextTurn = nextDruidTurn(worn.state);
  const wornNextTurnSession = battleRuntimeSessionForTest({
    state: wornNextTurn,
    context: session.context,
  });
  const shillelaghActs = discoverBattleActs(wornNextTurnSession).filter(
    (act) =>
      battleActSpellPresentation(act)?.invocation.spellId === shillelaghUnitId,
  );
  expect(shillelaghActs).toHaveLength(1);
  const offHandShillelagh = shillelaghActs[0]!;

  const mainWorn = requireResolved(
    resolveDruidWildShape(session.state, subject, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: mainWeapon,
          disposition: "worn",
          practicality: { kind: "practicalToWear" },
        },
        { item: offHandWeapon, disposition: "merges" },
      ]),
    ]),
  );
  const mainWornNextTurn = nextDruidTurn(mainWorn.state);
  expect(
    hasSpell(
      battleRuntimeSessionForTest({
        state: mainWornNextTurn,
        context: session.context,
      }),
      "shillelagh",
    ),
  ).toBe(true);
  expect(
    resolveBattleSubject({
      state: mainWornNextTurn,
      subject: offHandShillelagh.subject,
      fills: [],
    }),
  ).toMatchObject({ tag: "invalid", reason: "unsupportedSubject" });
});

test("fallen Wild Shape weapons stay unavailable after reversion until picked up and held", () => {
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL,
    cantrips: [spellRecord("shillelagh")],
    attack: weakTrueFormWeaponAttack("weapon_quarterstaff", "canonical"),
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId("main:weapon_quarterstaff"),
        unitId: parseSharedUnitId("weapon_quarterstaff"),
        grip: "one_handed",
      },
    },
  });
  const shillelagh = discoverBattleActs(session).find(
    (act) =>
      battleActSpellPresentation(act)?.invocation.spellId === "shillelagh",
  );
  if (shillelagh?.subject.tag !== "bonusActionSpell") {
    throw new Error("Expected pre-shape Shillelagh act.");
  }
  const assume = wildShapeSubject(session.state, {
    action: "assumeForm",
    formStatBlockId: ridingHorseId,
  });
  const needsDisposition = resolveDruidWildShape(session.state, assume);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const dispositionHole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  const quarterstaff = dispositionHole.candidates.find(
    (candidate) => candidate.kind === "mainWeapon",
  );
  if (quarterstaff === undefined) {
    throw new Error("Expected Quarterstaff disposition candidate.");
  }
  const fallen = requireResolved(
    resolveDruidWildShape(session.state, assume, [
      wildShapeDispositionFill(dispositionHole, [
        {
          item: quarterstaff,
          disposition: "falls",
          fallInActorSpace: {
            kind: "actorSpace",
            positionId: druidGroundPositionId,
          },
        },
      ]),
    ]),
  );
  expect(
    pickUpLoadoutWeapon(fallen.state, druidId, quarterstaff.objectId),
  ).toMatchObject({
    tag: "invalid",
    reason: "activeFormWeaponChangeUnsupported",
  });
  // Discovery uses the same admission, so it doesn't offer the pickup.
  expect(
    discoverBattleActCandidates(fallen.state).some(
      (act) =>
        act.subject.tag === "runtimeCommand" &&
        act.subject.command === "pickUpHeldWeapon",
    ),
  ).toBe(false);
  const dismissTurn = restoreBonusAction(fallen.state);
  const dismissed = requireResolved(
    resolveDruidWildShape(
      dismissTurn,
      wildShapeSubject(dismissTurn, { action: "dismiss" }),
    ),
  );
  const revertedSession = battleRuntimeSessionForTest({
    state: restoreBonusAction(dismissed.state),
    context: session.context,
  });

  expect(hasSpell(revertedSession, "shillelagh")).toBe(false);
  const revertedMainAttacks = discoverBattleActCandidates(
    revertedSession.state,
  ).filter((act) =>
    isAttackActForProcedure(
      act,
      trueFormMainAttackProcedureRef(revertedSession.state),
    ),
  );
  // The fallen Quarterstaff can be picked up only as part of an attack with
  // it (Rules Glossary, "Attack [Action]", Equipping and Unequipping Weapons).
  expect(
    revertedMainAttacks.map((act) =>
      "weaponChange" in act.subject ? act.subject.weaponChange : undefined,
    ),
  ).toEqual([
    { kind: "equip", objectId: quarterstaff.objectId, slot: "mainWeapon" },
  ]);
  expect(
    resolveBattleSubject({
      state: revertedSession.state,
      subject: shillelagh.subject,
      fills: [],
    }),
  ).toMatchObject({
    tag: "invalid",
    reason: "unsupportedSubject",
  });

  const pickedUp = pickUpLoadoutWeapon(
    revertedSession.state,
    druidId,
    quarterstaff.objectId,
  );
  if (pickedUp.tag !== "applied") {
    throw new Error(pickedUp.message);
  }
  const restoredSession = battleRuntimeSessionForTest({
    state: pickedUp.state,
    context: session.context,
  });
  expect(hasSpell(restoredSession, "shillelagh")).toBe(true);
  expect(
    discoverBattleActCandidates(restoredSession.state).some((act) =>
      isAttackActForProcedure(
        act,
        trueFormMainAttackProcedureRef(restoredSession.state),
      ),
    ),
  ).toBe(true);
});

test("Beast Spells admits focus-replaceable Material spell invocation while Wild Shape is active", () => {
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL,
    preparedSpells: [spellRecord("animal_friendship")],
    targetStatBlock: assertStatBlockForTest(statBlockCatalog, catId),
  });
  const initial = session.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: catId,
      }),
    ),
  );

  expect(
    hasActionSpell(
      battleRuntimeSessionForTest({
        state: assumed.state,
        context: session.context,
      }),
      "animal_friendship",
    ),
  ).toBe(true);
});

test("Beast Spells rejects priced or consumed Material spells while Wild Shape is active", () => {
  const session = druidWildShapeSession({
    druidLevel: DRUID_BEAST_SPELLS_CLASS_LEVEL,
    preparedSpells: [
      spellRecord("cure_wounds"),
      spellRecord("continual_flame"),
    ],
    spellSlots: [{ spellLevel: 2, count: 2 }],
  });
  const initial = session.state;
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: catId,
      }),
    ),
  );

  const assumedSession = battleRuntimeSessionForTest({
    state: assumed.state,
    context: session.context,
  });
  expect(hasActionSpell(assumedSession, "cure_wounds")).toBe(true);
  expect(hasActionSpell(assumedSession, "continual_flame")).toBe(false);
});

test("rounds odd-level duration down through the general division rule", () => {
  const initial = druidWildShapeBattle({ druidLevel: 3 });
  const assumed = requireResolved(
    resolveDruidWildShapeWithoutLoadoutEquipment(
      initial,
      wildShapeSubject(initial, {
        action: "assumeForm",
        formStatBlockId: ridingHorseId,
      }),
    ),
  );
  const effect = activeDruidWildShapeEffect(
    assumed.state,
    requireCharacter(assumed.state, druidId),
  );
  expect(Number(effect?.expiresAt.durationTicks)).toBe(600);
});

type DruidWildShapeCreatureInput = {
  readonly druidLevel?: number;
  readonly includeUnrelatedResource?: boolean;
  readonly hitPointMaximum?: Hp;
  readonly armorClass?: ArmorClassState;
  readonly unarmoredArmorClassBases?: CharacterSeedInput["unarmoredArmorClassBases"];
  readonly attack?: CharacterSeedInput["attack"];
  readonly offHandAttack?: CharacterSeedInput["offHandAttack"];
  readonly otherOwnedWeapons?: CharacterSeedInput["otherOwnedWeapons"];
  readonly d20Statistics?: CharacterBattleD20Statistics;
  readonly knownForms?: readonly StatBlockRecord[];
  readonly preparedSpells?: readonly SpellRecord[];
  readonly cantrips?: readonly SpellRecord[];
  readonly selectedLoadout?: CharacterBattleCreatureState["origin"]["selectedLoadout"];
  readonly spellSlots?: readonly {
    readonly spellLevel: 1 | 2 | 3 | 4 | 5;
    readonly count: number;
  }[];
};

type DruidWildShapeBattleInput = DruidWildShapeCreatureInput & {
  readonly extraCombatants?: readonly ReturnType<typeof characterSeed>[];
  readonly targetStatBlock?: StatBlockRecord;
};

function druidWildShapeBattle(input?: DruidWildShapeBattleInput): BattleState {
  return druidWildShapeSession(input).state;
}

function druidWildShapeSession(
  input?: DruidWildShapeBattleInput,
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-druid-wild-shape"),
    combatants: [
      druidWildShapeCreatureInit(input),
      statBlockCreatureInit({
        initiative: 10,
        ...(input?.targetStatBlock === undefined
          ? {}
          : { statBlock: input.targetStatBlock }),
      }),
      ...(input?.extraCombatants ?? []),
    ],
  });
}

function druidWildShapeCreatureInit(input?: DruidWildShapeCreatureInput) {
  return characterSeed({
    combatantId: druidId,
    displayName: "Druid",
    initiative: 20,
    ...(input?.hitPointMaximum === undefined
      ? {}
      : {
          currentHp: input.hitPointMaximum,
          maxHp: input.hitPointMaximum,
        }),
    classLevels:
      input?.includeUnrelatedResource === true
        ? [
            { className: "druid", level: input?.druidLevel ?? 2 },
            { className: "fighter", level: 1 },
          ]
        : [{ className: "druid", level: input?.druidLevel ?? 2 }],
    resources: [
      { unit: unitLibrary.requireUnit("druid_wild_shape") },
      ...(input?.includeUnrelatedResource === true ? [resource()] : []),
    ],
    ...(input?.d20Statistics === undefined
      ? {}
      : { d20Statistics: input.d20Statistics }),
    ...(input?.armorClass === undefined
      ? {}
      : { armorClass: input.armorClass }),
    ...(input?.unarmoredArmorClassBases === undefined
      ? {}
      : { unarmoredArmorClassBases: input.unarmoredArmorClassBases }),
    attack:
      input?.attack ??
      (input?.selectedLoadout?.weapon === undefined
        ? null
        : testCharacterWeaponAttackForUnit(
            input.selectedLoadout.weapon.unitId,
          )),
    ...(input?.offHandAttack === undefined
      ? {}
      : { offHandAttack: input.offHandAttack }),
    ...(input?.otherOwnedWeapons === undefined
      ? {}
      : { otherOwnedWeapons: input.otherOwnedWeapons }),
    druidWildShapeAvailableForms:
      input?.knownForms ?? druidWildShapeKnownFormsWith(catId),
    selectedLoadout: input?.selectedLoadout ?? {},
    spellcasting: {
      ...wizardSpellcasting({
        cantrips: input?.cantrips ?? [spellRecord("produce_flame")],
        preparedSpells: input?.preparedSpells ?? [spellRecord("cure_wounds")],
        ...(input?.spellSlots === undefined
          ? {}
          : { spellSlots: input.spellSlots }),
      }),
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "druid",
        abilityModifier: 3,
      },
    },
  });
}

function hasActionSpell(
  session: BattleRuntimeSession,
  spellId: string,
): boolean {
  return discoverBattleActs(session).some(
    (act) =>
      act.subject.tag === "actionSpell" &&
      battleActSpellPresentation(act)?.invocation.spellId === spellId,
  );
}

function hasSpell(session: BattleRuntimeSession, spellId: string): boolean {
  return discoverBattleActs(session).some(
    (act) => battleActSpellPresentation(act)?.invocation.spellId === spellId,
  );
}

function nextDruidTurn(state: BattleState): BattleState {
  const targetTurn = requireResolved(endTurn({ state, actorId: druidId }));
  return requireResolved(
    endTurn({ state: targetTurn.state, actorId: goblinId }),
  ).state;
}

function weakTrueFormLongswordAttack(): NonNullable<
  CharacterSeedInput["attack"]
> {
  return weakTrueFormWeaponAttack("weapon_longsword", "canonical");
}

function weakTrueFormShortswordAttack(): NonNullable<
  CharacterSeedInput["attack"]
> {
  return weakTrueFormWeaponAttack("weapon_shortsword", "syntheticMastery");
}

function weakTrueFormDaggerAttack(): NonNullable<
  CharacterSeedInput["offHandAttack"]
> {
  return weakTrueFormWeaponAttack("weapon_dagger", "syntheticMastery");
}

function weakTrueFormWeaponAttack(
  unitId:
    | "weapon_longsword"
    | "weapon_shortsword"
    | "weapon_dagger"
    | "weapon_quarterstaff",
  masteryFixture: "canonical" | "syntheticMastery",
): CharacterWeaponAttackActionOption {
  const weapon = unitLibrary.requireUnit(unitId);
  if (weapon.kind !== "weapon") {
    throw new Error("Expected weapon Unit.");
  }
  return {
    kind: "weapon",
    ...(masteryFixture === "canonical"
      ? admitCharacterWeaponAttackExecutionWeapon(
          weapon,
          battleObjectId(`main:${weapon.id}`),
        )
      : admitCharacterWeaponAttackExecutionWeaponWithSyntheticMastery(
          weapon,
          battleObjectId(`main:${weapon.id}`),
        )),
    ability: "str",
    abilityModifier: abilityModifier(-1),
    attackBonus: attackBonus(1),
    damageAbilityModifier: abilityModifier(-1),
  };
}

function druidWildShapeKnownFormsWith(
  fourthFormId: StatBlockRecord["id"],
  fourthForm: StatBlockRecord = assertStatBlockForTest(
    statBlockCatalog,
    fourthFormId,
  ),
): readonly StatBlockRecord[] {
  return [
    assertStatBlockForTest(statBlockCatalog, ratId),
    assertStatBlockForTest(statBlockCatalog, ridingHorseId),
    assertStatBlockForTest(statBlockCatalog, lizardId),
    fourthForm,
  ];
}

function druidWildShapeKnownFormsReplacingRidingHorse(
  ridingHorse: StatBlockRecord,
): readonly StatBlockRecord[] {
  return [
    assertStatBlockForTest(statBlockCatalog, ratId),
    ridingHorse,
    assertStatBlockForTest(statBlockCatalog, lizardId),
    assertStatBlockForTest(statBlockCatalog, catId),
  ];
}

function syntheticCoordinatedShape(
  traits: StatBlockRecord["statBlock"]["traits"] = [
    {
      name: "Coordinated Strike",
      description:
        "The form has Advantage on attack rolls against a creature if a non-incapacitated ally is within 5 feet of the creature.",
      effect: {
        kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target",
      },
    },
  ],
): StatBlockRecord {
  const baseForm = assertStatBlockForTest(statBlockCatalog, ridingHorseId);
  return {
    ...baseForm,
    id: parseSharedStatBlockId(syntheticCoordinatedShapeId),
    name: "Synthetic Coordinated Shape",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic-coordinated-shape",
    },
    statBlock: {
      ...baseForm.statBlock,
      traits,
    },
  } satisfies StatBlockRecord;
}

function statBlockAttackSubject(
  state: BattleState,
  attackName: string,
  context?: BattleRuntimeContext,
): Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
> {
  const procedureRef = wildShapeStatBlockAttackProcedureRef(
    state,
    attackName,
    context,
  );
  const subject = discoverBattleActCandidates(state).find((act) =>
    isAttackActForProcedure(act, procedureRef),
  )?.subject;
  if (
    subject?.tag !== "action" ||
    subject.action !== "attack" ||
    subject.actorId !== druidId
  ) {
    throw new Error("Expected Wild Shape Stat Block attack subject.");
  }
  return subject;
}

type AttackCandidate = ReturnType<typeof discoverBattleActCandidates>[number];
type AttackProcedureRef = Extract<
  BattleSubject,
  | { readonly tag: "action"; readonly action: "attack" }
  | { readonly tag: "bonusAction"; readonly action: "offHandAttack" }
>["procedureRef"];

function isAttackActForProcedure(
  act: AttackCandidate,
  procedureRef: AttackProcedureRef | null,
): boolean {
  return (
    procedureRef !== null &&
    ((act.subject.tag === "action" && act.subject.action === "attack") ||
      (act.subject.tag === "bonusAction" &&
        act.subject.action === "offHandAttack")) &&
    act.subject.procedureRef === procedureRef
  );
}

function wildShapeStatBlockAttackProcedureRef(
  state: BattleState,
  attackName: string,
  context?: BattleRuntimeContext,
): AttackProcedureRef | null {
  const active = activeDruidWildShape(state, requireCharacter(state, druidId));
  if (active === null) return null;
  if (context !== undefined) {
    const presentations = statBlockProcedurePresentationsForActor(
      state,
      context,
      druidId,
    );
    if (presentations === null) return null;
    if (Result.isFailure(presentations)) return null;
    return (
      presentations.success.find(
        (presentation) =>
          presentation.kind === "attack" && presentation.name === attackName,
      )?.procedureRef ?? null
    );
  }
  const presentation = Result.getOrThrow(
    projectAuthoredStatBlock(
      assertStatBlockForTest(statBlockCatalog, active.admission.statBlock.id),
    ),
  ).presentation;
  return (
    Result.getOrThrow(
      statBlockProcedurePresentations({
        execution: active.admission.execution,
        presentation,
      }),
    ).find(
      (presentation) =>
        presentation.kind === "attack" && presentation.name === attackName,
    )?.procedureRef ?? null
  );
}

function trueFormMainAttackProcedureRef(
  state: BattleState,
): AttackProcedureRef | null {
  return requireCharacter(state, druidId).origin.attack?.procedureRef ?? null;
}

function trueFormOffHandAttackProcedureRef(
  state: BattleState,
): AttackProcedureRef | null {
  return (
    requireCharacter(state, druidId).origin.offHandAttack?.procedureRef ?? null
  );
}

function wildShapeSubject(
  state: BattleState,
  input:
    | {
        readonly action: "assumeForm";
        readonly formStatBlockId: string;
      }
    | { readonly action: "dismiss" },
): Extract<BattleSubject, { readonly tag: "druidWildShape" }> {
  const actor = requireCharacter(state, druidId);
  const formExecutionRef =
    input.action === "assumeForm"
      ? actor.origin.druidWildShapeAvailableForms?.find(
          (admission) => admission.statBlock.id === input.formStatBlockId,
        )?.execution.scopeRef
      : undefined;
  const subject = discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === input.action &&
      (input.action === "dismiss" ||
        (act.subject.action === "assumeForm" &&
          act.subject.formExecutionRef === formExecutionRef)),
  )?.subject;
  if (subject?.tag !== "druidWildShape") {
    throw new Error("Expected Druid Wild Shape act.");
  }
  return subject;
}

function resolveDruidWildShape(
  state: BattleState,
  subject: Extract<BattleSubject, { readonly tag: "druidWildShape" }>,
  fills: readonly BattleFill[] = [],
) {
  return resolveBattleSubject({ state, subject, fills });
}

function resolveDruidWildShapeWithoutLoadoutEquipment(
  state: BattleState,
  subject: Extract<BattleSubject, { readonly tag: "druidWildShape" }>,
) {
  const needsDisposition = resolveDruidWildShape(state, subject);
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape object handling hole.");
  }
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  expect(hole.candidates).toEqual([]);
  return resolveDruidWildShape(state, subject, [
    wildShapeDispositionFill(hole, []),
  ]);
}

function wildShapeSelectedLoadout(): CharacterBattleCreatureState["origin"]["selectedLoadout"] {
  return {
    armor: {
      itemId: battleObjectId("armor:equipment_leather"),
      unitId: parseSharedUnitId("equipment_leather"),
    },
    shield: {
      itemId: battleObjectId("shield:equipment_shield"),
      unitId: parseSharedUnitId("equipment_shield"),
    },
    weapon: {
      itemId: battleObjectId("main:weapon_quarterstaff"),
      unitId: parseSharedUnitId("weapon_quarterstaff"),
      grip: "two_handed",
    },
    offHandWeapon: {
      itemId: battleObjectId("offhand:weapon_dagger"),
      unitId: parseSharedUnitId("weapon_dagger"),
    },
  };
}

function wildShapeBattleSelectedLoadout(): CharacterBattleCreatureState["origin"]["selectedLoadout"] {
  return {
    armor: {
      itemId: battleObjectId("armor:equipment_leather"),
      unitId: parseSharedUnitId("equipment_leather"),
    },
    shield: {
      itemId: battleObjectId("shield:equipment_shield"),
      unitId: parseSharedUnitId("equipment_shield"),
    },
    weapon: {
      itemId: battleObjectId("main:weapon_quarterstaff"),
      unitId: parseSharedUnitId("weapon_quarterstaff"),
      grip: "one_handed",
    },
  };
}

function shieldArmorClassState(input?: {
  readonly rightHandUse?: ArmorClassState["rightHandUse"];
}): ArmorClassState {
  return {
    ...defaultArmorClassState(),
    bonuses: [
      {
        kind: "shield",
        bonus: armorClassDelta(2),
        handUse: "shield",
        trainingRequired: "shield",
      },
    ],
    armorTraining: new Set(["shield"]),
    leftHandUse: "shield",
    rightHandUse: input?.rightHandUse ?? "free",
  };
}

function heavyArmorClassState(): ArmorClassState {
  return {
    ...defaultArmorClassState(),
    base: {
      kind: "armor",
      category: "heavy",
      formula: { kind: "heavy_fixed", ac: 16 },
    },
    armorTraining: new Set(["heavy"]),
  };
}

function isWildShapeArmorLoadoutObjectRef(
  item: WildShapeEquipmentObjectRef,
): item is Extract<WildShapeLoadoutObjectRef, { readonly kind: "armor" }> {
  return item.kind === "armor";
}

function isWildShapeShieldLoadoutObjectRef(
  item: WildShapeEquipmentObjectRef,
): item is Extract<WildShapeLoadoutObjectRef, { readonly kind: "shield" }> {
  return item.kind === "shield";
}

function requireWildShapeEquipmentDispositionHole(
  holes: readonly BattleHole[],
): Extract<BattleHole, { readonly kind: "wildShapeEquipmentDisposition" }> {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<
      BattleHole,
      { readonly kind: "wildShapeEquipmentDisposition" }
    > => candidate.kind === "wildShapeEquipmentDisposition",
  );
  if (hole === undefined) {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  return hole;
}

function wildShapeDispositionFill(
  hole: Extract<BattleHole, { readonly kind: "wildShapeEquipmentDisposition" }>,
  choices: readonly WildShapeEquipmentDispositionChoice[],
  formLimbs: Extract<
    BattleFill,
    { readonly kind: "wildShapeEquipmentDisposition" }
  >["value"]["formLimbs"] = { kind: "canHandleObjects" },
): Extract<BattleFill, { readonly kind: "wildShapeEquipmentDisposition" }> {
  return {
    kind: "wildShapeEquipmentDisposition",
    holeId: hole.holeId,
    value: {
      formLimbs,
      choices,
    },
  };
}

function requireCharacter(
  state: BattleState,
  combatantId: typeof druidId,
): CharacterBattleCreatureState {
  const combatant = state.combatants.get(combatantId);
  if (!isCharacterBattleCreatureState(combatant)) {
    throw new Error("Expected Druid character combatant.");
  }
  return combatant;
}

function isCharacterBattleCreatureState(
  combatant: BattleCreatureState | undefined,
): combatant is CharacterBattleCreatureState {
  return combatant?.origin.kind === "character";
}

function druidWildShapeUsesRemaining(
  combatant: CharacterBattleCreatureState,
): number {
  const [resource, ...additionalResources] = combatant.origin.resources;
  if (
    resource === undefined ||
    additionalResources.length > 0 ||
    !("usesRemaining" in resource)
  ) {
    throw new Error("Expected the fixture's sole Wild Shape use resource.");
  }
  return Number(resource.usesRemaining);
}

function restoreBonusAction(state: BattleState): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      currentHasBonusAction: true,
    },
  };
}

function snapshotCreature(
  snapshot: ReturnType<typeof snapshotBattle>,
  combatantId: typeof druidId,
) {
  const creature = snapshot.combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  if (creature === undefined) {
    throw new Error("Expected Druid snapshot.");
  }
  return creature;
}
