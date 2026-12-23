import type { Condition } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { optionalProperty } from "../optional-property.ts";
import type {
  BattleFill,
  BattleState,
  BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import {
  savingThrowTargetModifiers,
  type SavingThrowAgainst,
} from "./saving-throw-modifier-collector.ts";
import type { CombatantId } from "../identity.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import { extendSavingThrowOngoingFeatures } from "./attack-roll.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";

type UnitFeatureSavingThrowProjection = Pick<
  BattleUnitFeatureSavingThrowOutcomeHole,
  | "relationshipFactRequest"
  | "ability"
  | "dc"
  | "targetIds"
  | "targetRollModes"
  | "targetBonuses"
  | "targetAutomaticFailures"
>;

export function unitFeatureSingleTargetSavingThrowProjection(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly ability: BattleUnitFeatureSavingThrowOutcomeHole["ability"];
  readonly dc: BattleUnitFeatureSavingThrowOutcomeHole["dc"];
  readonly against: SavingThrowAgainst;
  /** The conditions this save avoids, when they change how it is rolled. */
  readonly avoidsConditions?: ReadonlyNonEmptyArray<Condition>;
}): UnitFeatureSavingThrowProjection {
  const { targetId, ...save } = input;
  return unitFeatureSavingThrowProjection({ ...save, targetIds: [targetId] });
}

/** The save of each creature the actor can force to make it. */
export function unitFeatureSavingThrowProjection(
  input: Omit<
    Parameters<typeof unitFeatureSingleTargetSavingThrowProjection>[0],
    "targetId"
  > & { readonly targetIds: readonly CombatantId[] },
): UnitFeatureSavingThrowProjection {
  return {
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: input.actorId,
          },
        }
      : {}),
    ability: input.ability,
    dc: input.dc,
    targetIds: input.targetIds,
    ...savingThrowTargetModifiers(
      input.state,
      {
        ability: input.ability,
        against: input.against,
        ...optionalProperty("avoidsConditions", input.avoidsConditions),
      },
      input.targetIds,
    ),
  };
}

export function stateWithUnitFeatureSavingThrowRelationships(input: {
  readonly relationshipRequestState: BattleState;
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly savingThrow: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >;
}): BattleState | null {
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    input.savingThrow.relationshipFacts ?? [],
    input.actorId,
    [input.targetId],
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.relationshipRequestState,
      input.actorId,
      "enemySavingThrow",
    ),
  );
  return relationshipFacts === null
    ? null
    : extendSavingThrowOngoingFeatures(
        input.state,
        input.actorId,
        [input.targetId],
        relationshipFacts,
      );
}
