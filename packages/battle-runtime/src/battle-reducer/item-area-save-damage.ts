// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION BATTLE.ITEM.THROWN_WEAPON_BOLT
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation magic-item.thrown-weapon-bolt
// A magic item's area: the creatures in it save, one damage roll is dealt to
// all of them, and a successful save halves it. The item that makes the area
// says which creatures its hole lists and what the effect costs.
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { HoleInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Ability, DamageDieSize, DamageType } from "@dnd/shared/types";
import { Result } from "effect";

import {
  validateRolledDiceFillForDiceExpr,
  type BattleFill,
  type BattleHoleId,
  type BattleInterruptConsumerOptions,
  type BattleObjectIgnitionOutcome,
  type BattleResolutionInputForSubject,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";
import { invalidResult } from "./result-helpers.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import {
  settleSavedAreaDamage,
  type SavedAreaDamageHit,
} from "./saved-area-damage.ts";

type SaveFill = Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;

type ItemAreaSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "throwWornItemCharges" | "throwWeaponAsBolt";
  }
>;

/** Whether an item's magic can reach the creature: none enters an Antimagic Field. */
export function itemMagicReaches(
  state: BattleState,
  targetId: CombatantId,
): boolean {
  return (
    magicalEffectTargetsInterdictionMessage({
      state,
      source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
      targetIds: [targetId],
    }) === null
  );
}

export type ItemAreaSaves = {
  readonly ability: Ability;
  readonly outcomes: ReturnType<
    typeof savingThrowOutcomesThatStand
  >["outcomes"];
  readonly relationshipFacts: NonNullable<
    ReturnType<typeof parseSavingThrowRelationshipFacts>
  >;
  readonly spatialFacts: NonNullable<SaveFill["spatialFacts"]>;
};

/** How each creature in the area saved, or why the fill can't say. */
export function itemAreaSaves(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly hole: BattleUnitFeatureSavingThrowOutcomeHole;
  readonly fill: SaveFill;
  readonly affectedTargetIds: readonly CombatantId[];
}): Result.Result<ItemAreaSaves, string> {
  const { state, actorId, hole, fill, affectedTargetIds } = input;
  const reactionFactsIssue = reactionSpatialFactsFillIssue(fill);
  if (reactionFactsIssue !== null) return Result.fail(reactionFactsIssue);
  const { outcomes } = savingThrowOutcomesThatStand(fill.value);
  const savingIds = outcomes.map(({ targetId }) => targetId);
  const issue = affectedTargetsIssue(
    hole.targetIds,
    affectedTargetIds,
    savingIds,
  );
  if (issue !== null) return Result.fail(issue);
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fill.relationshipFacts ?? [],
    actorId,
    savingIds,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    ),
  );
  return relationshipFacts === null
    ? Result.fail("Relationship facts must answer the saving throw's request.")
    : Result.succeed({
        ability: hole.ability,
        outcomes,
        relationshipFacts,
        spatialFacts: fill.spatialFacts ?? [],
      });
}

/** Each creature in the area is one the hole lists, and makes one save. */
function affectedTargetsIssue(
  listedIds: readonly CombatantId[],
  affectedIds: readonly CombatantId[],
  savingIds: readonly CombatantId[],
): string | null {
  const affected = new Set(affectedIds);
  if (
    affected.size !== affectedIds.length ||
    affectedIds.some((targetId) => !listedIds.includes(targetId))
  )
    return "Name each creature in the area once, from the creatures the hole lists.";
  return savingIds.length === affected.size &&
    new Set(savingIds).size === affected.size &&
    savingIds.every((targetId) => affected.has(targetId))
    ? null
    : "Every creature in the area makes one saving throw.";
}

/** The one damage roll for everything in the area. */
type ItemAreaDamageRoll = {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly label: string;
  readonly expr: { readonly dice: number; readonly dieSize: DamageDieSize };
  readonly damageType: DamageType;
};

/** Rolls the area's damage, deals it, and opens the Reactions to it. */
export function resolveItemAreaDamage(input: {
  readonly resolution: BattleResolutionInputForSubject<ItemAreaSubject> &
    BattleInterruptConsumerOptions;
  /** The state once the effect is paid for. */
  readonly paid: BattleState;
  readonly saves: ItemAreaSaves;
  readonly roll: ItemAreaDamageRoll;
  /** What was answered after the saves. */
  readonly fills: readonly BattleFill[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
}): BattleResolutionResult {
  const { saves } = input;
  const { state, subject, battleObserverSenses, handledInterruptTrigger } =
    input.resolution;
  const { actorId } = subject;
  const damage = rolledAreaDamage(input.roll, saves.outcomes, input.fills);
  if (damage.tag === "needsHoles")
    return needsHolesResult(state, subject, [damage.hole]);
  if (damage.tag === "invalid")
    return invalidResult(state, "invalidFill", damage.message);
  const settled = settleSavedAreaDamage({
    state: extendSavingThrowOngoingFeatures(
      input.paid,
      actorId,
      saves.outcomes.map(({ targetId }) => targetId),
      saves.relationshipFacts,
    ),
    damageSourceId: actorId,
    damageRollId: input.roll.holeId,
    ability: saves.ability,
    rolled: damage.rolled,
    hits: damage.hits,
    fills: damage.lifecycleFills,
    spatialFacts: saves.spatialFacts,
    battleObserverSenses,
  });
  if (settled.tag === "needsHoles")
    return needsHolesResult(state, subject, settled.holes);
  if (settled.tag === "invalid")
    return invalidResult(state, "invalidFill", settled.message);
  return openAfterDamageSequenceInterruptWindow({
    state: settled.state,
    subject,
    events: settled.events,
    objectDamages: [],
    objectIgnitions: input.objectIgnitions,
    droppedObjects: [],
    handledInterruptTrigger,
  });
}

type RolledAreaDamage =
  | {
      readonly tag: "ok";
      readonly rolled: ReadonlyMap<DamageType, number>;
      readonly hits: readonly SavedAreaDamageHit[];
      readonly lifecycleFills: readonly BattleFill[];
    }
  | { readonly tag: "needsHoles"; readonly hole: BattleUnitFeatureRollHole }
  | { readonly tag: "invalid"; readonly message: string };

/** An area without creatures rolls no damage. */
function rolledAreaDamage(
  { holeId, holeInstanceKey, label, expr, damageType }: ItemAreaDamageRoll,
  outcomes: ItemAreaSaves["outcomes"],
  fills: readonly BattleFill[],
): RolledAreaDamage {
  const damaged = (total: number, lifecycleFills: readonly BattleFill[]) => ({
    tag: "ok" as const,
    rolled: new Map([[damageType, total]]),
    hits: outcomes.map(({ targetId, succeeded }) => ({ targetId, succeeded })),
    lifecycleFills,
  });
  if (outcomes.length === 0) return damaged(0, fills);
  const [roll, ...lifecycleFills] = fills;
  if (roll === undefined)
    return {
      tag: "needsHoles",
      hole: { kind: "rolledDice", holeId, holeInstanceKey, label },
    };
  if (
    roll.kind !== "rolledDice" ||
    roll.holeId !== holeId ||
    roll.weaponDamageDiceRollChoice !== undefined
  )
    return {
      tag: "invalid",
      message: "Roll only the damage of the item's area.",
    };
  const issue = validateRolledDiceFillForDiceExpr(roll, expr);
  return issue === null
    ? damaged(rolledDiceTotal(roll.value), lifecycleFills)
    : { tag: "invalid", message: issue };
}
