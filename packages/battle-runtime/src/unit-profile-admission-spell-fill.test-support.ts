import { ordinaryMovementPath } from "./battle-reducer/movement-path.ts";
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { Match } from "effect";
import {
  d20Roll,
  movementFeet,
  PositiveInteger,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability, Size } from "@dnd/surface/surface/types";
import { expect } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import {
  type BattleActiveEffect,
  type BattleD20TestRoll,
  type BattleAreaDifficultTerrainMovementFact,
  type BattlePersistentAreaSaveCompositeTrigger,
  type BattleStationaryPersistentAreaSaveDamageTrigger,
  type BattleTranslatingPersistentAreaSaveDamageTrigger,
  type BattleSpellTargetListRelationshipFact,
} from "./battle-state-execution.ts";
import {
  stationaryPersistentAreaSaveDamageSavingThrowOutcomeHole,
  translatingPersistentAreaSaveDamageSavingThrowOutcomeHole,
} from "./battle-reducer/persistent-area-save-damage.ts";
import { persistentAreaSaveCompositeSavingThrowOutcomeHole } from "./battle-reducer/persistent-spatial-spell-procedures.ts";
import {
  boundPersistentAreaSaveCompositeEffect,
  type BoundPersistentAreaSaveCompositeEffect,
} from "./battle-reducer/persistent-spell-area-binding.ts";
import {
  boundPersistentAreaSaveDamageEffect,
  type BoundPersistentAreaSaveDamageEffect,
} from "./battle-reducer/persistent-area-save-damage-binding.ts";
import {
  battleAreaId,
  battleActSpellPresentation,
  battleObjectId,
  battleTablePositionId,
  combatantId,
  discoverBattleActCandidates,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleAreaId,
  type BattleMagicSuppressionTransitWitness,
  type BattleFill,
  type BattleHole,
  type BattleLineDirectionId,
  type BattleRuntimeSession,
  type BattleObjectId,
  type BattleObjectDamageDisposition,
  type BattleObjectIgnitionDisposition,
  type BattleProcedureExecutionRef,
  type BattleSpellAreaChoice,
  type BattleSpellAreaOriginAnchor,
  type BattleSpellConditionChoiceHole,
  type BattleState,
  type BattleSubject,
  type BattleSelectedSpellInvocation,
  type BattleTargetSpatialFact,
  type CombatantId,
  type SpellInvocationRef,
} from "./index.ts";
import {
  testD20TestRoll,
  type TestD20RolledD20s,
} from "./battle-runtime.test-support.ts";

/** A point 30 feet from the caster, in the open and in Bright Light. */
export const POINT_IN_PLAIN_VIEW: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(30),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/** Explicit table distance used by these admission fixtures. */
const TEST_SPELL_TARGET_DISTANCE_FEET = movementFeet(30);

type SavingThrowOutcomeValue = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>["value"]["outcomes"][number];
type SavingThrowD20TestReroll = NonNullable<
  SavingThrowOutcomeValue["d20TestRerolls"]
>[number];
type SavingThrowSingleRollReroll = Extract<
  SavingThrowD20TestReroll,
  { readonly kind: "decline" | "reroll" }
>;
type SavingThrowSingleRollRerolls = readonly [
  SavingThrowSingleRollReroll,
  ...SavingThrowSingleRollReroll[],
];
type SavingThrowRawDiceReroll = Extract<
  SavingThrowD20TestReroll,
  { readonly kind: "decline" | "rerollRolledDie" }
>;
type SavingThrowRawDiceRerolls = readonly [
  SavingThrowRawDiceReroll,
  ...SavingThrowRawDiceReroll[],
];

type SavingThrowOutcomeInputCommon = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
};

type SavingThrowOutcomeInput =
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll: true;
      readonly d20TestRoll?: never;
      readonly naturalD20?: never;
      readonly rolledD20s?: never;
      readonly d20TestRerolls?: never;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll?: never;
      readonly naturalD20?: number;
      readonly rolledD20s?: never;
      readonly d20TestRerolls?: SavingThrowSingleRollRerolls;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll?: never;
      readonly naturalD20: 1;
      readonly rolledD20s?: never;
      readonly d20TestRerolls: SavingThrowSingleRollRerolls;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll?: never;
      readonly naturalD20?: never;
      readonly rolledD20s: TestD20RolledD20s;
      readonly d20TestRerolls?: SavingThrowRawDiceRerolls;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll: BattleD20TestRoll;
      readonly naturalD20?: never;
      readonly rolledD20s?: never;
      readonly d20TestRerolls?: never;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll: Extract<
        BattleD20TestRoll,
        { readonly tag: "single" }
      >;
      readonly naturalD20?: never;
      readonly rolledD20s?: never;
      readonly d20TestRerolls: SavingThrowSingleRollRerolls;
    })
  | (SavingThrowOutcomeInputCommon & {
      readonly withoutRoll?: never;
      readonly d20TestRoll: Extract<
        BattleD20TestRoll,
        { readonly tag: "multiple" }
      >;
      readonly naturalD20?: never;
      readonly rolledD20s?: never;
      readonly d20TestRerolls?: SavingThrowRawDiceRerolls;
    });
import type {
  ActionSpellAct,
  BonusActionDashSpellAct,
  BonusActionSpellAct,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  flamingSphereAreaId,
  greaseAreaId,
  gustOfWindAreaId,
  gustOfWindEastDirectionId,
  gustOfWindNorthDirectionId,
  insectPlagueAreaId,
  cloudkillAreaId,
  moonbeamAreaId,
  sleetStormAreaId,
  spikeGrowthAreaId,
  resistanceUnitId,
  spellCasterId,
  spellTargetId,
  thunderwaveObjectId,
  webAreaId,
} from "./unit-profile-admission-catalog.test-support.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleProcedureExecutionRefForSpellHoleForTest,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import {
  bindSelectedSpellInvocation,
  characterSpellProcedureExecution,
  characterSpellProcedure,
  type SpellProcedureExecution,
} from "./character-execution-admission.ts";
import type {
  BattleStationaryPersistentAreaSaveDamageTrigger as BattleStationaryPersistentAreaMembershipTrigger,
  BattleTranslatingPersistentAreaSaveDamageTrigger as BattleTranslatingPersistentAreaMembershipTrigger,
} from "./battle-subjects.ts";

type StationaryPersistentAreaSaveDamageSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "persistentAreaSaveDamageSave";
    readonly areaMembershipTrigger: BattleStationaryPersistentAreaMembershipTrigger;
  }
>;

type TranslatingPersistentAreaSaveDamageSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "persistentAreaSaveDamageSave";
    readonly areaMembershipTrigger: BattleTranslatingPersistentAreaMembershipTrigger;
  }
>;
export function spellInvocationForAvailableAct(
  _state: BattleState,
  act: AvailableBattleAct,
): SpellInvocationRef | undefined {
  return battleActSpellPresentation(act)?.invocation;
}

type SleetStormAreaHazardEffect = BoundPersistentAreaSaveCompositeEffect;
type InsectPlagueAreaHazardEffect = Extract<
  BoundPersistentAreaSaveDamageEffect,
  { readonly kind: "stationary" }
>["effect"] & {
  readonly save: Pick<
    Extract<
      BoundPersistentAreaSaveDamageEffect,
      { readonly kind: "stationary" }
    >["facts"],
    "ability" | "dc"
  >;
  readonly damage: Extract<
    BoundPersistentAreaSaveDamageEffect,
    { readonly kind: "stationary" }
  >["facts"]["damage"];
  readonly hazard: Extract<
    BoundPersistentAreaSaveDamageEffect,
    { readonly kind: "stationary" }
  >["facts"]["hazard"];
};
type CloudkillAreaHazardEffect = Extract<
  BoundPersistentAreaSaveDamageEffect,
  { readonly kind: "sourceTurnTranslation" }
>["effect"] & {
  readonly save: Pick<
    Extract<
      BoundPersistentAreaSaveDamageEffect,
      { readonly kind: "sourceTurnTranslation" }
    >["facts"],
    "ability" | "dc"
  >;
  readonly damage: Extract<
    BoundPersistentAreaSaveDamageEffect,
    { readonly kind: "sourceTurnTranslation" }
  >["facts"]["damage"];
};
const tableSelectedPointAreaOriginAnchor = {
  kind: "tableSelectedPoint",
} as const satisfies BattleSpellAreaOriginAnchor;

export function spellAct(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
  readonly slotLevel?: number;
  readonly componentWeaponObjectId?: BattleObjectId;
}): ActionSpellAct {
  const act = maybeSpellAct(input);
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected ${input.spellId} spell act.`);
  }
  return act;
}

export function maybeSpellAct(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
  readonly slotLevel?: number;
  readonly componentWeaponObjectId?: BattleObjectId;
}): ActionSpellAct | undefined {
  return discoverBattleActs(input.session).find(
    (candidate): candidate is ActionSpellAct => {
      const invocation = spellInvocationForAvailableAct(
        input.session.state,
        candidate,
      );
      return (
        candidate.subject.tag === "actionSpell" &&
        invocation?.spellId === input.spellId &&
        (input.slotLevel === undefined ||
          (invocation.tag === "spellSlot" &&
            Number(invocation.slotLevel) === input.slotLevel)) &&
        (input.componentWeaponObjectId === undefined ||
          characterSpellProcedureObjectId(input.session.state, candidate) ===
            input.componentWeaponObjectId)
      );
    },
  );
}

export function bonusSpellAct(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
  readonly slotLevel?: number;
}): BonusActionSpellAct {
  const act = maybeBonusSpellAct(input);
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected ${input.spellId} Bonus Action spell act.`);
  }
  return act;
}

export function maybeBonusSpellAct(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
  readonly slotLevel?: number;
}): BonusActionSpellAct | undefined {
  return discoverBattleActs(input.session).find(
    (candidate): candidate is BonusActionSpellAct => {
      const invocation = spellInvocationForAvailableAct(
        input.session.state,
        candidate,
      );
      return (
        candidate.subject.tag === "bonusActionSpell" &&
        invocation?.spellId === input.spellId &&
        (input.slotLevel === undefined ||
          (invocation.tag === "spellSlot" &&
            Number(invocation.slotLevel) === input.slotLevel))
      );
    },
  );
}

export function bonusSpellActForItem(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
  readonly componentWeaponObjectId: BattleObjectId;
}): BonusActionSpellAct {
  const act = discoverBattleActs(input.session).find(
    (candidate): candidate is BonusActionSpellAct => {
      const invocation = spellInvocationForAvailableAct(
        input.session.state,
        candidate,
      );
      return (
        candidate.subject.tag === "bonusActionSpell" &&
        invocation?.spellId === input.spellId &&
        characterSpellProcedureObjectId(input.session.state, candidate) ===
          input.componentWeaponObjectId
      );
    },
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(
      `Expected ${input.spellId} Bonus Action spell act for ${input.componentWeaponObjectId}.`,
    );
  }
  return act;
}

function characterSpellProcedureObjectId(
  state: BattleState,
  act: AvailableBattleAct,
): BattleObjectId | undefined {
  if (!("procedureRef" in act.subject)) return undefined;
  const actor = state.combatants.get(act.subject.actorId);
  if (actor?.origin.kind !== "character") return undefined;
  const procedure = characterSpellProcedure(
    actor.origin.execution,
    act.subject.procedureRef,
  );
  return procedure?.procedure === "weaponAttackOverride"
    ? procedure.activeEffect.weaponItemId
    : procedure?.procedure === "spellHostedWeaponAttack"
      ? procedure.componentWeaponObjectId
      : undefined;
}

export function weaponAttackDamageEnhancementTargetItemFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "weaponAttackDamageEnhancementTargetItem" }
  >,
  target: {
    readonly holderCombatantId: CombatantId;
    readonly itemId: BattleObjectId;
  },
): Extract<
  BattleFill,
  { readonly kind: "weaponAttackDamageEnhancementTargetItem" }
> {
  return {
    kind: "weaponAttackDamageEnhancementTargetItem",
    holeId: hole.holeId,
    value: {
      kind: "nonmagicalWeaponItem",
      holderCombatantId: target.holderCombatantId,
      itemId: target.itemId,
    },
  };
}

export function bonusActionDashSpellAct(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: string;
}): BonusActionDashSpellAct {
  const act = discoverBattleActs(input.session).find(
    (candidate): candidate is BonusActionDashSpellAct => {
      const invocation = spellInvocationForAvailableAct(
        input.session.state,
        candidate,
      );
      return (
        candidate.subject.tag === "bonusActionDashSpell" &&
        invocation?.spellId === input.spellId
      );
    },
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected ${input.spellId} Bonus Action Dash spell act.`);
  }
  return act;
}

export function fixedCostMovementReplacementAct(state: BattleState): ReturnType<
  typeof discoverBattleActCandidates
>[number] & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "fixedCostMovementReplacement";
    }
  >;
} {
  const act = maybeJumpMovementReplacementAct(state);
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error("Expected Jump movement replacement act.");
  }
  return act;
}

export function maybeJumpMovementReplacementAct(state: BattleState):
  | (ReturnType<typeof discoverBattleActCandidates>[number] & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "fixedCostMovementReplacement";
        }
      >;
    })
  | undefined {
  return discoverBattleActCandidates(state).find(isJumpMovementReplacementAct);
}

function isJumpMovementReplacementAct(
  candidate: ReturnType<typeof discoverBattleActCandidates>[number],
): candidate is ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "fixedCostMovementReplacement";
    }
  >;
} {
  return (
    candidate.subject.tag === "runtimeCommand" &&
    candidate.subject.command === "fixedCostMovementReplacement"
  );
}

export function requireSpellDamageReductionHole(
  holes: readonly BattleHole[],
): Extract<BattleHole, { readonly kind: "rolledDice" }> & {
  readonly spellDamageReduction: unknown;
} {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<BattleHole, { readonly kind: "rolledDice" }> & {
      readonly spellDamageReduction: unknown;
    } => candidate.kind === "rolledDice" && "spellDamageReduction" in candidate,
  );
  if (hole === undefined) {
    throw new Error("Expected spell damage reduction roll hole.");
  }
  return hole;
}

export function withResistanceEffect(
  state: BattleState,
  targetId: CombatantId,
  damageType: DamageType,
  usedThisTurn: boolean,
): BattleState {
  requireCombatant(state, targetId);
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: targetId,
    effect: {
      kind: "spellDamageReduction",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(resistanceUnitId),
      ),
      sourceCombatantId: spellCasterId,
      damageType,
      amount: { dice: 1, dieSize: 4 },
      usedThisTurn,
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
      },
    },
  });
}

/** The state with this creature concentrating on a spell that has no effect here. */
export function withSyntheticConcentration(
  state: BattleState,
  id: CombatantId,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...requireCombatant(state, id),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-concentration",
        ),
        effectKind: "spellEffect",
      },
    }),
  };
}

// The familiar's question names its fact: copy the request and add the target.
export function spawnedCompanionTouchSpellTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "targetChoice" }>;
  readonly targetId: CombatantId;
}): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const request = input.hole.targetSpatialFactRequest;
  if (request?.kind !== "spawnedCompanionTouchSpellTarget") {
    throw new Error("The target question asks about no familiar's touch.");
  }
  return {
    kind: "targetChoice",
    holeId: input.hole.holeId,
    value: input.targetId,
    spatialFacts: [{ ...request, targetId: input.targetId }],
  };
}

// The Difficult Terrain fact of a movement across one hazard that damages by
// distance, built from what the movement question asks.
export function movementHazardTerrainAsAsked(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  table: { readonly areaId: BattleAreaId; readonly damageDistanceFeet: number },
): BattleAreaDifficultTerrainMovementFact {
  const request = hole.factRequests.find(
    (candidate) => candidate.kind === "areaDifficultTerrain",
  );
  if (request === undefined) {
    throw new Error("The movement question asks about no Difficult Terrain.");
  }
  return {
    ...request,
    sources: request.sources.map((source) => {
      if (
        source.kind !== "areaMovementDistanceDamage" ||
        source.areaId !== table.areaId
      ) {
        throw new Error(
          `The movement question asks about ${source.kind} in ${source.areaId}, not the hazard in ${table.areaId}.`,
        );
      }
      return {
        ...source,
        kind: source.kind,
        damageDistanceFeet: movementFeet(table.damageDistanceFeet),
      };
    }),
  };
}

export function spellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  _spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  const request = hole.spellTargetSpatialFactRequest;
  const distanceFeet =
    request?.requiresExactDistance === true
      ? movementFeet(
          Math.min(TEST_SPELL_TARGET_DISTANCE_FEET, request.rangeFeet),
        )
      : undefined;
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    ...(hole.relationshipFactRequest?.kind === "attackRollTargetIsEnemy"
      ? {
          relationshipFacts: [
            {
              kind: "attackRollTargetIsEnemy" as const,
              attackerId: hole.relationshipFactRequest.attackerId,
              targetId,
              targetIsEnemy: true,
            },
          ],
        }
      : {}),
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId,
        targetId,
        sourceProcedureRef,
        ...(distanceFeet === undefined ? {} : { distanceFeet }),
      },
      ...(hole.spellTargetSpatialFactRequest
        ?.requiresEnemyProximityQualification === true
        ? [
            {
              kind: "rangedAttackEnemyProximity" as const,
              attackerId: casterId,
              procedureRef: sourceProcedureRef,
              enemies: [],
            },
          ]
        : []),
    ],
  };
}

export function damageTypeChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "damageTypeChoice" }>,
  value: Extract<BattleFill, { readonly kind: "damageTypeChoice" }>["value"],
): Extract<BattleFill, { readonly kind: "damageTypeChoice" }> {
  return { kind: "damageTypeChoice", holeId: hole.holeId, value };
}

export function spatialMeleeSpellAttackProxyTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  _spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
  forcePositionId = battleTablePositionId("spiritual-weapon-force"),
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spatialMeleeSpellAttackProxyTargetWithinReach",
        casterId,
        targetId,
        sourceProcedureRef,
        forcePositionId,
        reachFeet: movementFeet(5),
      },
    ],
  };
}

export function spatialMeleeSpellAttackProxyPositionFill(input: {
  readonly hole: Extract<
    BattleHole,
    { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
  >;
  readonly positionId?: string;
  readonly distanceFromCasterFeet?: number;
  readonly moveDistanceFeet?: number;
}): Extract<
  BattleFill,
  { readonly kind: "spatialMeleeSpellAttackProxyPosition" }
> {
  const positionId = battleTablePositionId(
    input.positionId ?? "spiritual-weapon-force",
  );
  return {
    kind: "spatialMeleeSpellAttackProxyPosition",
    holeId: input.hole.holeId,
    value:
      input.hole.mode === "cast"
        ? {
            mode: "cast",
            positionId,
            distanceFromCasterFeet: movementFeet(
              input.distanceFromCasterFeet ?? 60,
            ),
          }
        : {
            mode: "reposition",
            positionId,
            moveDistanceFeet: movementFeet(input.moveDistanceFeet ?? 20),
          },
  };
}

export function knownWillingSpellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  const base = spellTargetFill(hole, spellId, casterId, targetId);
  return {
    ...base,
    spatialFacts: [
      ...(base.spatialFacts ?? []),
      {
        kind: "spellTargetKnownWilling",
        casterId,
        targetId,
        sourceProcedureRef,
      },
    ],
  };
}

export function linkedDefenseResistanceDamageShareSpellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  const base = knownWillingSpellTargetFill(hole, spellId, casterId, targetId);
  return {
    ...base,
    spatialFacts: [
      ...(base.spatialFacts ?? []),
      {
        kind: "linkedEffectPairedWornComponents",
        casterId,
        targetId,
        sourceProcedureRef,
      },
      {
        kind: "linkedEffectCreaturesDistance",
        casterId,
        targetId,
        sourceProcedureRef,
        distanceFeet: movementFeet(60),
      },
    ],
  };
}

export function teleportDestinationFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "teleportDestination" }>;
  readonly destinationId?: string;
  readonly distanceFeet?: number;
  readonly magicSuppressionTransit?: readonly BattleMagicSuppressionTransitWitness[];
}): Extract<BattleFill, { readonly kind: "teleportDestination" }> {
  return {
    kind: "teleportDestination",
    holeId: input.hole.holeId,
    value: {
      kind: input.hole.destinationKind,
      actorId: input.hole.actorId,
      sourceProcedureRef: battleProcedureExecutionRefForSpellHoleForTest(
        input.hole,
      ),
      destinationId: battleTablePositionId(
        input.destinationId ?? "misty-step-destination",
      ),
      distanceFeet: movementFeet(input.distanceFeet ?? 30),
      magicSuppressionTransit: input.magicSuppressionTransit ?? [],
    },
  };
}

type SummonedCreaturePlacementFill = Extract<
  BattleFill,
  { readonly kind: "summonedCreaturePlacement" }
>;

/** The spell's first form, in a space 5 feet away, unless told otherwise. */
export function summonedCreaturePlacementFill(
  hole: Extract<BattleHole, { readonly kind: "summonedCreaturePlacement" }>,
  {
    formOrdinal = 1,
    distanceFeet = movementFeet(5),
    ...value
  }: Partial<Omit<SummonedCreaturePlacementFill["value"], "formOrdinal">> & {
    readonly formOrdinal?: number;
  } = {},
): SummonedCreaturePlacementFill {
  return {
    kind: "summonedCreaturePlacement",
    holeId: hole.holeId,
    value: {
      combatantId: combatantId("summoned-creature"),
      formOrdinal: PositiveInteger(formOrdinal),
      positionId: battleTablePositionId("summoned-creature-space"),
      distanceFeet,
      occupancy: "unoccupied",
      ...(hole.requiresCasterSight === undefined
        ? {}
        : { casterSightFacts: { ...POINT_IN_PLAIN_VIEW, distanceFeet } }),
      ...value,
    },
  };
}

type ReanimatedCreaturesFill = Extract<
  BattleFill,
  { readonly kind: "reanimatedCreatures" }
>;

/**
 * One creature of each given form from remains 5 feet away that only the table
 * knows, with a quiver for each form that needs one, and a 10 on each
 * Initiative roll.
 */
export function reanimatedCreaturesFill(
  hole: Extract<BattleHole, { readonly kind: "reanimatedCreatures" }>,
  creatures: ReadonlyNonEmptyArray<
    Partial<
      Omit<ReanimatedCreaturesFill["value"]["creatures"][number], "formOrdinal">
    > & { readonly formOrdinal: number }
  >,
  value: Partial<ReanimatedCreaturesFill["value"]> = {},
): ReanimatedCreaturesFill {
  const formsMade = hole.forms.filter((form) =>
    creatures.some(({ formOrdinal }) => formOrdinal === form.formOrdinal),
  );
  const [firstForm = hole.forms[0], ...otherForms] = formsMade;
  const rolled = ({ formOrdinal }: (typeof hole.forms)[number]) => ({
    formOrdinal,
    d20: d20Roll(10),
  });
  return {
    kind: "reanimatedCreatures",
    holeId: hole.holeId,
    value: {
      creatures: mapReadonlyNonEmptyArray(
        creatures,
        ({ formOrdinal, ...creature }, index) => ({
          combatantId: combatantId(`reanimated-creature-${index + 1}`),
          formOrdinal: PositiveInteger(formOrdinal),
          remains: { kind: "otherRemains" },
          distanceFeet: movementFeet(5),
          ammunitionStocks: (
            hole.forms.find((form) => form.formOrdinal === formOrdinal)
              ?.ammunitionKinds ?? []
          ).map((ammunition) => battleAmmunitionStock(ammunition, 20)),
          ...creature,
        }),
      ),
      initiativeRolls: [rolled(firstForm), ...otherForms.map(rolled)],
      ...value,
    },
  };
}

/** Orders for each of these creatures, 5 feet from the one who gives them. */
export function summonedCreatureOrdersFill(
  hole: Extract<BattleHole, { readonly kind: "summonedCreatureOrders" }>,
  creatureIds: ReadonlyNonEmptyArray<CombatantId>,
  orders: "nextTurn" | "untilComplete",
  distanceFeet = 5,
): Extract<BattleFill, { readonly kind: "summonedCreatureOrders" }> {
  return {
    kind: "summonedCreatureOrders",
    holeId: hole.holeId,
    value: {
      creatures: mapReadonlyNonEmptyArray(creatureIds, (id) => ({
        combatantId: id,
        distanceFeet: movementFeet(distanceFeet),
      })),
      orders,
    },
  };
}

type AccompaniedTeleportationFill = Extract<
  BattleFill,
  { readonly kind: "accompaniedTeleportation" }
>;

/** A teleport with a clear arrival by the caster alone, unless told otherwise. */
export function accompaniedTeleportationFill(
  hole: Extract<BattleHole, { readonly kind: "accompaniedTeleportation" }>,
  value: Partial<AccompaniedTeleportationFill["value"]> = {},
  spatialFacts: AccompaniedTeleportationFill["spatialFacts"] = [],
): AccompaniedTeleportationFill {
  return {
    kind: "accompaniedTeleportation",
    holeId: hole.holeId,
    value: {
      actorId: hole.actorId,
      sourceProcedureRef: battleProcedureExecutionRefForSpellHoleForTest(hole),
      destinationId: battleTablePositionId("teleport-destination"),
      distanceFeet: movementFeet(30),
      magicSuppressionTransit: [],
      companion: null,
      arrival: "clear",
      ...value,
    },
    spatialFacts,
  };
}

export type ObjectTargetChoiceFill = Extract<
  BattleFill,
  { readonly kind: "objectTargetChoice" }
>;

function spellObjectTargetDistanceFeet(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly distanceFeet?: ReturnType<typeof movementFeet>;
}): ReturnType<typeof movementFeet> {
  if (input.distanceFeet !== undefined) {
    return input.distanceFeet;
  }
  if (
    input.hole.spellObjectTargetSpatialFactRequest?.requiresExactDistance ===
    true
  ) {
    throw new Error(
      "Ranged spell object-target fixtures must provide an explicit table distance.",
    );
  }
  return TEST_SPELL_TARGET_DISTANCE_FEET;
}

export function spellObjectTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly enemies: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "rangedAttackEnemyProximity" }
  >["enemies"];
  readonly casterId: CombatantId;
  readonly rangeFeet?: ReturnType<typeof movementFeet>;
  readonly distanceFeet?: ReturnType<typeof movementFeet>;
  readonly damageDisposition?: BattleObjectDamageDisposition;
  readonly ignitionDisposition?: BattleObjectIgnitionDisposition;
  readonly attackerCanSeeObject?: boolean;
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("produce-flame-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  const distanceFeet = spellObjectTargetDistanceFeet(input);
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: input.casterId,
        procedureRef: sourceProcedureRef,
        enemies: input.enemies,
      },
      {
        kind: "spellObjectTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
        rangeFeet: input.rangeFeet ?? movementFeet(60),
        distanceFeet,
        armorClass: armorClass(13),
        damageDisposition: input.damageDisposition ?? { kind: "tableResolved" },
      },
      ...(input.ignitionDisposition === undefined
        ? []
        : [
            {
              kind: "spellObjectIgnition" as const,
              casterId: input.casterId,
              objectId,
              sourceProcedureRef,
              disposition: input.ignitionDisposition,
            },
          ]),
      ...(input.attackerCanSeeObject === undefined &&
      input.hole.spellObjectTargetSpatialFactRequest?.requiresAttackerSight !==
        true
        ? []
        : [
            {
              kind: "spellObjectTargetSight" as const,
              casterId: input.casterId,
              objectId,
              sourceProcedureRef,
              attackerCanSeeObject: input.attackerCanSeeObject ?? true,
            },
          ]),
    ],
  };
}

export function spellManufacturedMetalObjectTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly casterId: CombatantId;
  readonly rangeFeet?: ReturnType<typeof movementFeet>;
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("heat-metal-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "spellManufacturedMetalObjectTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
        rangeFeet: input.rangeFeet ?? movementFeet(60),
        casterCanSeeObject: true,
      },
    ],
  };
}

export function spellObjectContactTargetsFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectContactTargets" }>;
  readonly targetIds: readonly CombatantId[];
  readonly holdingOrWearing?: ReadonlyMap<CombatantId, "holding" | "wearing">;
}): Extract<BattleFill, { readonly kind: "objectContactTargets" }> {
  return {
    kind: "objectContactTargets",
    holeId: input.hole.holeId,
    value: { targetIds: input.targetIds },
    spatialFacts: [
      ...(input.hole.objectContact.requiresObjectWithinRange
        ? [
            {
              kind: "spellObjectWithinSpellRange" as const,
              sourceCombatantId: input.hole.objectContact.sourceCombatantId,
              sourceProcedureRef: input.hole.objectContact.sourceProcedureRef,
              objectId: input.hole.objectContact.objectId,
              rangeFeet: input.hole.objectContact.rangeFeet,
            },
          ]
        : []),
      ...input.targetIds.map((targetId) => ({
        kind: "spellObjectPhysicalContact" as const,
        sourceCombatantId: input.hole.objectContact.sourceCombatantId,
        sourceProcedureRef: input.hole.objectContact.sourceProcedureRef,
        objectId: input.hole.objectContact.objectId,
        targetId,
      })),
      ...input.targetIds.flatMap((targetId) => {
        const relation = input.holdingOrWearing?.get(targetId);
        return relation === undefined
          ? []
          : [
              {
                kind: "spellObjectHoldingOrWearing" as const,
                sourceCombatantId: input.hole.objectContact.sourceCombatantId,
                sourceProcedureRef: input.hole.objectContact.sourceProcedureRef,
                objectId: input.hole.objectContact.objectId,
                targetId,
                relation,
              },
            ];
      }),
    ],
  };
}

export function objectDropResolutionFill(
  hole: Extract<BattleHole, { readonly kind: "objectDropResolution" }>,
  outcomes: Extract<
    BattleFill,
    { readonly kind: "objectDropResolution" }
  >["value"]["outcomes"],
): Extract<BattleFill, { readonly kind: "objectDropResolution" }> {
  return {
    kind: "objectDropResolution",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

export function spellObjectLightTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly casterId: CombatantId;
  readonly size?: Size;
  readonly wornOrCarried?: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "spellObjectLightTarget" }
  >["wornOrCarried"];
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("light-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "spellObjectLightTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
        size: input.size ?? "medium",
        wornOrCarried: input.wornOrCarried ?? { kind: "nobody" },
      },
    ],
  };
}

export function spellDistantObjectLightTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly casterId: CombatantId;
  readonly rangeFeet: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "spellDistantObjectLightTarget" }
  >["rangeFeet"];
  readonly size?: Size;
  readonly wornOrCarried?: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "spellDistantObjectLightTarget" }
  >["wornOrCarried"];
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("distant-light-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "spellDistantObjectLightTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
        rangeFeet: input.rangeFeet,
        size: input.size ?? "medium",
        wornOrCarried: input.wornOrCarried ?? { kind: "nobody" },
      },
    ],
  };
}

export function spellTouchedObjectTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly casterId: CombatantId;
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("touched-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "spellTouchedObjectTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
      },
    ],
  };
}

export function spellDistantTouchedObjectTargetFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "objectTargetChoice" }>;
  readonly objectId?: ObjectTargetChoiceFill["value"];
  readonly spellId: string;
  readonly casterId: CombatantId;
  readonly rangeFeet: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "spellDistantTouchedObjectTarget" }
  >["rangeFeet"];
}): ObjectTargetChoiceFill {
  const objectId = input.objectId ?? battleObjectId("distant-touched-object");
  const sourceProcedureRef = battleProcedureExecutionRefForSpellHoleForTest(
    input.hole,
  );
  return {
    kind: "objectTargetChoice",
    holeId: input.hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "spellDistantTouchedObjectTarget",
        casterId: input.casterId,
        objectId,
        sourceProcedureRef,
        rangeFeet: input.rangeFeet,
      },
    ],
  };
}

export function spellTargetListFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetList" }>,
  casterId: CombatantId,
  spellId: string,
  targetIds: readonly CombatantId[],
  relationshipFacts?: readonly [
    BattleSpellTargetListRelationshipFact,
    ...BattleSpellTargetListRelationshipFact[],
  ],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  const { targetHearingFactRequest } = hole;
  const relationshipFactRequest = hole.relationshipFactRequest;
  const selectedRelationshipFacts =
    relationshipFacts ??
    (relationshipFactRequest?.kind === "spellTargetIsHostileToCaster" &&
    targetIds[0] !== undefined
      ? [
          {
            kind: "spellTargetIsHostileToCaster" as const,
            casterId: relationshipFactRequest.casterId,
            targetId: targetIds[0],
            sourceProcedureRef: relationshipFactRequest.sourceProcedureRef,
            targetIsHostileToCaster: true,
          },
          ...targetIds.slice(1).map((targetId) => ({
            kind: "spellTargetIsHostileToCaster" as const,
            casterId: relationshipFactRequest.casterId,
            targetId,
            sourceProcedureRef: relationshipFactRequest.sourceProcedureRef,
            targetIsHostileToCaster: true,
          })),
        ]
      : undefined);
  if (hole.spatialTargeting.kind === "pointOriginSphere") {
    return {
      kind: "spellTargetList",
      holeId: hole.holeId,
      value: { targetIds },
      ...(selectedRelationshipFacts === undefined
        ? {}
        : { relationshipFacts: selectedRelationshipFacts }),
      spatialFacts: [
        {
          kind: "spellTargetsInPointOriginSphere",
          casterId,
          sourceProcedureRef,
          areaId: battleAreaId(`test:${spellId}:point-origin-sphere`),
          radiusFeet: hole.spatialTargeting.radiusFeet,
          targetIds,
        },
      ],
    };
  }
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    ...(selectedRelationshipFacts === undefined
      ? {}
      : { relationshipFacts: selectedRelationshipFacts }),
    spatialFacts: [
      ...targetIds.map((targetId) => ({
        kind: "spellTarget" as const,
        casterId,
        targetId,
        sourceProcedureRef,
        ...(hole.spellTargetSpatialFactRequest?.requiresExactDistance === true
          ? { distanceFeet: TEST_SPELL_TARGET_DISTANCE_FEET }
          : {}),
      })),
      ...(targetHearingFactRequest === undefined
        ? []
        : targetIds.map((targetId) => ({
            ...targetHearingFactRequest,
            targetId,
          }))),
    ],
  };
}

export function knownWillingSpellTargetListFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetList" }>,
  casterId: CombatantId,
  _spellId: string,
  targetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(hole);
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    spatialFacts: targetIds.flatMap((targetId) => [
      {
        kind: "spellTarget" as const,
        casterId,
        targetId,
        sourceProcedureRef,
        ...(hole.spellTargetSpatialFactRequest?.requiresExactDistance === true
          ? { distanceFeet: TEST_SPELL_TARGET_DISTANCE_FEET }
          : {}),
      },
      {
        kind: "spellTargetKnownWilling" as const,
        casterId,
        targetId,
        sourceProcedureRef,
      },
    ]),
  };
}

export function jumpSpellTargetListFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetList" }>,
  casterId: CombatantId,
  spellId: string,
  targetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  return knownWillingSpellTargetListFill(hole, casterId, spellId, targetIds);
}

export function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly SavingThrowOutcomeInput[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const projectedOutcomes = outcomes.map(d20TestSavingThrowOutcomeValue);
  const relationshipFactRequest =
    "relationshipFactRequest" in hole
      ? hole.relationshipFactRequest
      : undefined;
  const relationshipFacts =
    relationshipFactRequest?.kind === "savingThrowTargetIsEnemy" &&
    outcomes[0] !== undefined
      ? ([
          {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: relationshipFactRequest.actorId,
            targetId: outcomes[0].targetId,
            targetIsEnemy: true,
          },
          ...outcomes.slice(1).map((outcome) => ({
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: relationshipFactRequest.actorId,
            targetId: outcome.targetId,
            targetIsEnemy: true,
          })),
        ] as const)
      : undefined;
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    ...(relationshipFacts === undefined ? {} : { relationshipFacts }),
    value:
      "outcomeTargeting" in hole && hole.outcomeTargeting === "area"
        ? {
            area: {
              originAnchorId: spellCasterId,
              affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
            },
            outcomes: projectedOutcomes,
          }
        : { outcomes: projectedOutcomes },
  };
}

function d20TestSavingThrowOutcomeValue(
  outcome: SavingThrowOutcomeInput,
): SavingThrowOutcomeValue {
  if (outcome.withoutRoll === true) {
    return {
      targetId: outcome.targetId,
      succeeded: outcome.succeeded,
      withoutRoll: true,
    };
  }
  const d20TestRoll = testD20TestRoll(outcome);
  if (d20TestRoll === undefined) {
    if (outcome.d20TestRerolls !== undefined) {
      throw new Error(
        "A Saving Throw without a D20 Test roll cannot include a reroll decision.",
      );
    }
    return {
      targetId: outcome.targetId,
      succeeded: outcome.succeeded,
      withoutRoll: true,
    };
  }
  return {
    targetId: outcome.targetId,
    succeeded: outcome.succeeded,
    d20TestRoll,
    ...(outcome.d20TestRerolls === undefined
      ? {}
      : { d20TestRerolls: outcome.d20TestRerolls }),
  };
}

export function spellConditionChoiceFill(
  hole: BattleSpellConditionChoiceHole,
  value: BattleSpellConditionChoiceHole["choices"][number],
): Extract<BattleFill, { readonly kind: "conditionChoice" }> {
  return {
    kind: "conditionChoice",
    holeId: hole.holeId,
    value,
  };
}

export function faerieFireObjectOutlineFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  affectedObjectIds: readonly ReturnType<typeof battleObjectId>[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "saveGatedTargetProjectionArea",
        originAnchorId: spellCasterId,
        affectedTargetIds: [],
        affectedObjectIds,
      },
      outcomes: [],
    },
  };
}

export function thunderwaveSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: selfOriginCubePushArea(
        outcomes.map((outcome) => outcome.targetId),
        outcomes.flatMap((outcome) =>
          outcome.succeeded ? [] : [outcome.targetId],
        ),
      ),
      outcomes,
    },
  };
}

export function selfOriginCubePushArea(
  affectedTargetIds: readonly CombatantId[],
  failedTargetIds: readonly CombatantId[],
): Extract<BattleSpellAreaChoice, { readonly kind: "selfOriginCubePushArea" }> {
  return {
    kind: "selfOriginCubePushArea",
    originAnchorId: spellCasterId,
    affectedTargetIds,
    creaturePushes: failedTargetIds.map((targetId) => ({
      targetId,
      disposition: {
        kind: "pushed" as const,
        distanceFeet: movementFeet(10),
        destinationId: battleTablePositionId(`pushed:${targetId}`),
        provokesOpportunityAttacks: false as const,
      },
    })),
    unsecuredObjectPushes: [
      {
        objectId: thunderwaveObjectId,
        disposition: {
          kind: "pushed",
          distanceFeet: movementFeet(10),
          destinationId: battleTablePositionId("pushed:thunderwave-object"),
          provokesOpportunityAttacks: false,
        },
      },
    ],
    audibleBoom: {
      sound: "thunderous boom",
      audibleRadiusFeet: movementFeet(300),
    },
  };
}

export function greaseSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "persistentAreaSaveConditionArea",
        areaId: greaseAreaId,
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

export function directionalPersistentAreaSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
  options: {
    readonly areaId?: BattleAreaId;
    readonly directionId?: BattleLineDirectionId;
    readonly creaturePushes?: Extract<
      BattleSpellAreaChoice,
      { readonly kind: "directionalPersistentAreaArea" }
    >["creaturePushes"];
  } = {},
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const failedTargetIds = outcomes.flatMap((outcome) =>
    outcome.succeeded ? [] : [outcome.targetId],
  );
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "directionalPersistentAreaArea",
        areaId: options.areaId ?? gustOfWindAreaId,
        directionId: options.directionId ?? gustOfWindNorthDirectionId,
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
        creaturePushes:
          options.creaturePushes ??
          failedTargetIds.map((targetId) => ({
            targetId,
            disposition: {
              kind: "pushed" as const,
              distanceFeet: movementFeet(15),
              destinationId: battleTablePositionId(
                `pushed:gust-of-wind:${targetId}`,
              ),
              provokesOpportunityAttacks: false as const,
            },
          })),
      },
      outcomes,
    },
  };
}

export function directionalPersistentAreaDirectionChoiceFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "directionalPersistentAreaDirectionChoice" }
  >,
  directionId: BattleLineDirectionId = gustOfWindEastDirectionId,
): Extract<
  BattleFill,
  { readonly kind: "directionalPersistentAreaDirectionChoice" }
> {
  return {
    kind: "directionalPersistentAreaDirectionChoice",
    holeId: hole.holeId,
    value: { directionId },
  };
}

export function flamingSphereAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = flamingSphereAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "pointOriginSphereDiameterArea", areaId, originAnchor },
  };
}

export function persistentAreaSaveDamageAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = battleAreaId("persistent-area-save-damage-catalog-area"),
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  const value = Match.value(hole.area.kind).pipe(
    Match.when("pointOriginSphereDiameter", () => ({
      kind: "pointOriginSphereDiameterArea" as const,
      areaId,
      originAnchor,
    })),
    Match.when("pointOriginSphere", () => ({
      kind: "anchoredPointOriginSphereArea" as const,
      areaId,
      originAnchor,
    })),
    Match.when("pointOriginCylinder", () => ({
      kind: "anchoredPointOriginCylinderArea" as const,
      areaId,
      originAnchor,
    })),
    Match.whenOr("pointOriginWall", "pointOriginDeflectingWall", () => ({
      kind: "anchoredPointOriginWallArea" as const,
      areaId,
      originAnchor,
    })),
    Match.when("pointOriginGroundSquare", () => ({
      kind: "unanchoredPointOriginGroundSquareArea" as const,
      areaId,
      casterSightFacts: POINT_IN_PLAIN_VIEW,
    })),
    Match.when("unoccupiedSpaceOriginEmanation", () => ({
      kind: "unoccupiedSpaceOriginEmanationArea" as const,
      areaId,
      casterSightFacts: POINT_IN_PLAIN_VIEW,
    })),
    Match.orElse(() => {
      throw new Error(
        `Unsupported persistent-area save-damage targeting: ${hole.area.kind}.`,
      );
    }),
  );
  return { kind: "spellAreaChoice", holeId: hole.holeId, value };
}

export function spikeGrowthAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = spikeGrowthAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "anchoredPointOriginSphereArea", areaId, originAnchor },
  };
}

export function moonbeamAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = moonbeamAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "anchoredPointOriginCylinderArea", areaId, originAnchor },
  };
}

export function sleetStormAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = sleetStormAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "anchoredPointOriginCylinderArea", areaId, originAnchor },
  };
}

export function insectPlagueAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = insectPlagueAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "anchoredPointOriginSphereArea", areaId, originAnchor },
  };
}

export function cloudkillAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = cloudkillAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: { kind: "anchoredPointOriginSphereArea", areaId, originAnchor },
  };
}

export function webAreaFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId = webAreaId,
  originAnchor: BattleSpellAreaOriginAnchor = tableSelectedPointAreaOriginAnchor,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: {
      kind: "pointOriginCubeArea",
      areaId,
      originAnchor,
    },
  };
}

export function flamingSphereRamMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movableZoneRamMovement" }>,
  moveFeet = 30,
): Extract<BattleFill, { readonly kind: "movableZoneRamMovement" }> {
  return {
    kind: "movableZoneRamMovement",
    holeId: hole.holeId,
    value: { moveFeet: movementFeet(moveFeet) },
  };
}

export function flamingSphereRepositionMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movableZoneRepositionMovement" }>,
  moveFeet = 30,
): Extract<BattleFill, { readonly kind: "movableZoneRepositionMovement" }> {
  return {
    kind: "movableZoneRepositionMovement",
    holeId: hole.holeId,
    value: { moveFeet: movementFeet(moveFeet) },
  };
}

export function singleTargetSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  targetId: CombatantId,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes: [{ targetId, succeeded, withoutRoll: true }] },
  };
}

export function executeCompelledApproachMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  value: {
    readonly distanceFeet: number;
    readonly movedWithinFiveFeetOfCaster: boolean;
    readonly provokedOpportunityAttacks: Extract<
      BattleFill,
      { readonly kind: "movement" }
    >["value"]["provokedOpportunityAttacks"];
  },
): Extract<BattleFill, { readonly kind: "movement" }> {
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: "walk",
      path: ordinaryMovementPath(movementFeet(value.distanceFeet)),
      provokedOpportunityAttacks: value.provokedOpportunityAttacks,
      compelledApproach: {
        kind: "compelledApproachShortestDirectRouteTowardSource",
        movedWithinFiveFeetOfSource: value.movedWithinFiveFeetOfCaster,
      },
    },
  };
}

/** The move or the attack that the hole asks for isn't taken. */
export function notTakenFill(
  hole: Extract<BattleHole, { readonly kind: "movement" | "targetChoice" }>,
): Extract<BattleFill, { readonly kind: "notTaken" }> {
  return { kind: "notTaken", holeId: hole.holeId };
}

export function executeCompelledFleeMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  value: {
    readonly distanceFeet: number;
    readonly canGoNoFarther?: true;
    readonly provokedOpportunityAttacks: Extract<
      BattleFill,
      { readonly kind: "movement" }
    >["value"]["provokedOpportunityAttacks"];
  },
): Extract<BattleFill, { readonly kind: "movement" }> {
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: "walk",
      path: ordinaryMovementPath(movementFeet(value.distanceFeet)),
      provokedOpportunityAttacks: value.provokedOpportunityAttacks,
      compelledFlee: {
        kind: "compelledFleeFastestAvailableRouteAwayFromSource",
        ...(value.canGoNoFarther === true ? { canGoNoFarther: true } : {}),
      },
    },
  };
}

export function executeDirectedMoveMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  value: {
    readonly distanceFeet: number;
    readonly directionId: BattleLineDirectionId;
    readonly provokedOpportunityAttacks: Extract<
      BattleFill,
      { readonly kind: "movement" }
    >["value"]["provokedOpportunityAttacks"];
  },
): Extract<BattleFill, { readonly kind: "movement" }> {
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: "walk",
      path: ordinaryMovementPath(movementFeet(value.distanceFeet)),
      provokedOpportunityAttacks: value.provokedOpportunityAttacks,
      directedMove: {
        kind: "directedMoveSafestRouteInDirection",
        directionId: value.directionId,
      },
    },
  };
}

export function directedMoveDirectionChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "directedMoveDirectionChoice" }>,
  directionId: BattleLineDirectionId,
): Extract<BattleFill, { readonly kind: "directedMoveDirectionChoice" }> {
  return {
    kind: "directedMoveDirectionChoice",
    holeId: hole.holeId,
    value: { directionId },
  };
}

export function persistentAreaSaveConditionSaveAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  trigger: "entersArea" | "endsTurnInArea",
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveConditionSave";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "persistentAreaSaveConditionSave";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "persistentAreaSaveConditionSave" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.trigger === trigger &&
      candidate.subject.areaId === greaseAreaId,
  );
  if (act === undefined) {
    throw new Error(`Expected Grease ${trigger} save act.`);
  }
  return act;
}

export function persistentAreaSaveConditionEndTurnAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): ReturnType<typeof persistentAreaSaveConditionSaveAct> {
  return persistentAreaSaveConditionSaveAct(session, actorId, "endsTurnInArea");
}

export function persistentAreaSaveConditionEscapeSaveAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  trigger: "entersArea" | "startsTurnInArea",
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveConditionEscapeSave";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "persistentAreaSaveConditionEscapeSave";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "persistentAreaSaveConditionEscapeSave" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.trigger === trigger &&
      candidate.subject.areaId === webAreaId,
  );
  if (act === undefined) {
    throw new Error(`Expected Web ${trigger} save act.`);
  }
  return act;
}

export function persistentAreaSaveCompositeSaveAct(
  state: BattleState,
  actorId: CombatantId,
  trigger: BattlePersistentAreaSaveCompositeTrigger,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveCompositeSave";
    }
  >;
} {
  const effect = activeSleetStormAreaHazardEffect(state);
  if (effect === undefined) {
    throw new Error("Expected active Sleet Storm area hazard.");
  }
  const subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveCompositeSave";
    }
  > = {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveCompositeSave",
    areaMembershipTrigger: {
      kind: trigger === "entersArea" ? "firstEntryOnTurn" : "turnStartInArea",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
  };
  return {
    presentation: { kind: "intrinsic" },
    subject,
    label:
      trigger === "entersArea"
        ? "Enter Sleet Storm"
        : "Start Turn in Sleet Storm",
    summary:
      trigger === "entersArea"
        ? "Resolve the caller-supplied first-entry Sleet Storm Dexterity Saving Throw."
        : "Resolve the caller-supplied start-turn Sleet Storm Dexterity Saving Throw.",
    initialHoles: [
      persistentAreaSaveCompositeSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        trigger,
      ),
    ],
  };
}

export function insectPlagueAreaHazardSaveAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  trigger: BattleStationaryPersistentAreaSaveDamageTrigger,
): AvailableBattleAct & {
  readonly subject: StationaryPersistentAreaSaveDamageSubject;
} {
  const effect = activeInsectPlagueAreaHazardEffect(session.state);
  if (effect === undefined) {
    throw new Error("Expected active Insect Plague area hazard.");
  }
  const subject: StationaryPersistentAreaSaveDamageSubject = {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: Match.value(trigger).pipe(
      Match.when("appearsInArea", () => ({
        kind: "appearsInArea" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.when("entersArea", () => ({
        kind: "firstEntryOnTurn" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.when("endsTurnInArea", () => ({
        kind: "turnEndInArea" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.exhaustive,
    ),
  };
  return {
    presentation: { kind: "intrinsic" },
    subject,
    label:
      trigger === "appearsInArea"
        ? "Insect Plague Appears"
        : trigger === "entersArea"
          ? "Enter Insect Plague"
          : "End Turn in Insect Plague",
    summary:
      "Resolve the caller-supplied Insect Plague Constitution Saving Throw and Piercing damage.",
    initialHoles: [
      stationaryPersistentAreaSaveDamageSavingThrowOutcomeHole(
        session.state,
        actorId,
        effect,
        trigger,
      ),
    ],
  };
}

export function cloudkillAreaHazardSaveAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
): AvailableBattleAct & {
  readonly subject: TranslatingPersistentAreaSaveDamageSubject;
} {
  const effect = activeCloudkillAreaHazardEffect(session.state);
  if (effect === undefined) {
    throw new Error("Expected active Cloudkill area hazard.");
  }
  const subject: TranslatingPersistentAreaSaveDamageSubject = {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: Match.value(trigger).pipe(
      Match.when("appearsInArea", () => ({
        kind: "appearsInArea" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.when("movesIntoSpace", () => ({
        kind: "areaMovesIntoSpace" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.when("entersArea", () => ({
        kind: "firstEntryOnTurn" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.when("endsTurnInArea", () => ({
        kind: "turnEndInArea" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      })),
      Match.exhaustive,
    ),
  };
  return {
    presentation: { kind: "intrinsic" },
    subject,
    label:
      trigger === "appearsInArea"
        ? "Cloudkill Appears"
        : trigger === "movesIntoSpace"
          ? "Cloudkill Moves Into Space"
          : trigger === "entersArea"
            ? "Enter Cloudkill"
            : "End Turn in Cloudkill",
    summary:
      "Resolve the caller-supplied Cloudkill Constitution Saving Throw and Poison damage.",
    initialHoles: [
      translatingPersistentAreaSaveDamageSavingThrowOutcomeHole(
        session.state,
        actorId,
        effect,
        trigger,
      ),
    ],
  };
}

function activeInsectPlagueAreaHazardEffect(
  state: BattleState,
): InsectPlagueAreaHazardEffect | undefined {
  const effect = [...state.combatants.values()]
    .flatMap((combatant) => combatant.activeEffects)
    .find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        {
          readonly kind: "persistentAreaSaveDamage";
          readonly lifecycle: "stationary";
        }
      > =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.lifecycle === "stationary" &&
        effect.sourceCombatantId === spellCasterId &&
        effect.areaId === insectPlagueAreaId,
    );
  const owner =
    effect === undefined
      ? undefined
      : state.combatants.get(effect.sourceCombatantId);
  const binding =
    effect === undefined || owner === undefined
      ? undefined
      : boundPersistentAreaSaveDamageEffect(owner, effect);
  return binding?.kind === "stationary"
    ? {
        ...binding.effect,
        save: { ability: binding.facts.ability, dc: binding.facts.dc },
        damage: binding.facts.damage,
        hazard: binding.facts.hazard,
      }
    : undefined;
}

function activeCloudkillAreaHazardEffect(
  state: BattleState,
): CloudkillAreaHazardEffect | undefined {
  const effect = [...state.combatants.values()]
    .flatMap((combatant) => combatant.activeEffects)
    .find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        {
          readonly kind: "persistentAreaSaveDamage";
          readonly lifecycle: "sourceTurnTranslation";
        }
      > =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.lifecycle === "sourceTurnTranslation" &&
        effect.sourceCombatantId === spellCasterId &&
        effect.areaId === cloudkillAreaId,
    );
  const owner =
    effect === undefined
      ? undefined
      : state.combatants.get(effect.sourceCombatantId);
  const binding =
    effect === undefined || owner === undefined
      ? undefined
      : boundPersistentAreaSaveDamageEffect(owner, effect);
  return binding?.kind === "sourceTurnTranslation"
    ? {
        ...binding.effect,
        save: { ability: binding.facts.ability, dc: binding.facts.dc },
        damage: binding.facts.damage,
      }
    : undefined;
}

function activeSleetStormAreaHazardEffect(
  state: BattleState,
): SleetStormAreaHazardEffect | undefined {
  const effect = [...state.combatants.values()]
    .flatMap((combatant) => combatant.activeEffects)
    .find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        { readonly kind: "persistentAreaSaveComposite" }
      > =>
        effect.kind === "persistentAreaSaveComposite" &&
        effect.sourceCombatantId === spellCasterId &&
        effect.areaId === sleetStormAreaId,
    );
  return effect === undefined
    ? undefined
    : boundPersistentAreaSaveCompositeEffect(state, effect);
}

export function webRestrainedNoLongerInAreaAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "endPersistentAreaSaveConditionEscapeForDeparture";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "endPersistentAreaSaveConditionEscapeForDeparture";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command ===
        "endPersistentAreaSaveConditionEscapeForDeparture" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === webAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Web no-longer-in-area cleanup act.");
  }
  return act;
}

export function persistentAreaSaveConditionEscapeAreaRemovedAct(
  session: BattleRuntimeSession,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "endPersistentAreaSaveConditionEscapeForAreaRemoval";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "endPersistentAreaSaveConditionEscapeForAreaRemoval";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command ===
        "endPersistentAreaSaveConditionEscapeForAreaRemoval" &&
      candidate.subject.areaId === webAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Web area removal act.");
  }
  return act;
}

export function directionalPersistentAreaEndTurnSaveAct(
  state: BattleState,
  actorId: CombatantId = spellTargetId,
  areaId: BattleAreaId = gustOfWindAreaId,
  directionId: BattleLineDirectionId = gustOfWindNorthDirectionId,
): ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "directionalPersistentAreaSave";
    }
  >;
} {
  const act = discoverBattleActCandidates(state).find(
    (
      candidate,
    ): candidate is ReturnType<typeof discoverBattleActCandidates>[number] & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "directionalPersistentAreaSave";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "directionalPersistentAreaSave" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === areaId &&
      candidate.subject.directionId === directionId,
  );
  if (act === undefined) {
    throw new Error("Expected Gust of Wind Line end-turn save act.");
  }
  return act;
}

export function directionalPersistentAreaDirectionChangeAct(
  state: BattleState,
  actorId: CombatantId = spellCasterId,
  areaId: BattleAreaId = gustOfWindAreaId,
  directionId: BattleLineDirectionId = gustOfWindNorthDirectionId,
): ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "directionalPersistentAreaDirectionChange";
    }
  >;
} {
  const act = discoverBattleActCandidates(state).find(
    (
      candidate,
    ): candidate is ReturnType<typeof discoverBattleActCandidates>[number] & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "directionalPersistentAreaDirectionChange";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command ===
        "directionalPersistentAreaDirectionChange" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === areaId &&
      candidate.subject.directionId === directionId,
  );
  if (act === undefined) {
    throw new Error("Expected Gust of Wind Line direction-change act.");
  }
  return act;
}

export function flamingSphereEndTurnAct(
  session: BattleRuntimeSession,
  actorId: CombatantId = spellTargetId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneSave";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "movableZoneSave";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneSave" &&
      candidate.subject.trigger === "endsTurnWithinFiveFeetOfSphere" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === flamingSphereAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Flaming Sphere end-turn save act.");
  }
  return act;
}

export function flamingSphereRepositionAct(
  session: BattleRuntimeSession,
  actorId: CombatantId = spellCasterId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneReposition";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "movableZoneReposition";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneReposition" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === flamingSphereAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Flaming Sphere reposition act.");
  }
  return act;
}

export function flamingSphereRamAct(
  session: BattleRuntimeSession,
  actorId: CombatantId = spellCasterId,
  targetId: CombatantId = spellTargetId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneRam";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "movableZoneRam";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneRam" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.targetId === targetId &&
      candidate.subject.areaId === flamingSphereAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Flaming Sphere ram act.");
  }
  return act;
}

export function moonbeamRepositionMovementFill(
  hole: Extract<BattleHole, { readonly kind: "movableZoneRepositionMovement" }>,
  moveFeet = 60,
): Extract<BattleFill, { readonly kind: "movableZoneRepositionMovement" }> {
  return {
    kind: "movableZoneRepositionMovement",
    holeId: hole.holeId,
    value: { moveFeet: movementFeet(moveFeet) },
  };
}

export function moonbeamEndTurnSaveAct(
  session: BattleRuntimeSession,
  actorId: CombatantId = spellTargetId,
  areaId: BattleAreaId = moonbeamAreaId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneSave";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "movableZoneSave";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneSave" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.trigger === "endsTurnInArea" &&
      candidate.subject.areaId === areaId,
  );
  if (act === undefined) {
    throw new Error("Expected Moonbeam end-turn save act.");
  }
  return act;
}

export function moonbeamRepositionAct(
  session: BattleRuntimeSession,
  actorId: CombatantId = spellCasterId,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "movableZoneReposition";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "movableZoneReposition";
        }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneReposition" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.areaId === moonbeamAreaId,
  );
  if (act === undefined) {
    throw new Error("Expected Moonbeam reposition act.");
  }
  return act;
}

export function skillChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "skillChoice" }>,
  value: Extract<BattleFill, { readonly kind: "skillChoice" }>["value"],
): Extract<BattleFill, { readonly kind: "skillChoice" }> {
  return { kind: "skillChoice", holeId: hole.holeId, value };
}

export function abilityChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "abilityChoice" }>,
  value: Ability,
): Extract<BattleFill, { readonly kind: "abilityChoice" }> {
  return { kind: "abilityChoice", holeId: hole.holeId, value };
}

export function targetAbilityChoicesFill(
  hole: Extract<BattleHole, { readonly kind: "targetAbilityChoices" }>,
  choices: readonly {
    readonly targetId: CombatantId;
    readonly ability: Ability;
  }[],
): Extract<BattleFill, { readonly kind: "targetAbilityChoices" }> {
  return {
    kind: "targetAbilityChoices",
    holeId: hole.holeId,
    value: { choices },
  };
}

export function isSelectedSorcerousBurstDamageInvocation(
  invocation: SpellProcedureExecution,
): invocation is Extract<
  SpellProcedureExecution,
  { readonly procedure: "spellAttackDamage" }
> & {
  readonly damage: Extract<
    Extract<
      SpellProcedureExecution,
      { readonly procedure: "spellAttackDamage" }
    >["damage"],
    { readonly kind: "selectedSpellAttackDamage" }
  >;
} {
  return (
    invocation.procedure === "spellAttackDamage" &&
    invocation.damage.kind === "selectedSpellAttackDamage"
  );
}

export function spellActInvocation(
  session: BattleRuntimeSession,
  act: ActionSpellAct,
): BattleSelectedSpellInvocation {
  return requireSpellProcedureForTest(session, act.subject.procedureRef);
}

export function spellHoleInvocation(
  session: BattleRuntimeSession,
  holes: readonly BattleHole[],
): BattleSelectedSpellInvocation {
  return requireSpellProcedureForTest(
    session,
    battleProcedureExecutionRefForSpellHoleForTest(
      holes[0] ??
        (() => {
          throw new Error("Expected a Spell hole.");
        })(),
    ),
  );
}

function requireSpellProcedureForTest(
  session: BattleRuntimeSession,
  procedureRef: BattleProcedureExecutionRef,
): BattleSelectedSpellInvocation {
  for (const combatant of session.state.combatants.values()) {
    if (combatant.origin.kind !== "character") continue;
    const execution = characterSpellProcedureExecution(
      combatant.origin.execution,
      procedureRef,
    );
    if (execution !== undefined && "spellRuleFacts" in execution) {
      return bindSelectedSpellInvocation(execution, procedureRef);
    }
  }
  const availableRefs = [...session.state.combatants.values()].flatMap(
    (combatant) =>
      combatant.origin.kind === "character"
        ? combatant.origin.execution.procedureBindings.flatMap((binding) =>
            binding.procedure.kind === "spellInvocation"
              ? [binding.procedureRef]
              : [],
          )
        : [],
  );
  throw new Error(
    `Expected bound Spell procedure ${procedureRef}; available refs: ${availableRefs.join(", ")}.`,
  );
}
