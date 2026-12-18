import {
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "./battle-action-options.ts";
import type { BattleEquipmentQuery } from "./battle-reducer/object-custody-queries.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type {
  BattleAmmunitionKind,
  BattleAmmunitionStock,
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
export declare function battleAmmunitionStock(
  ammunition: BattleAmmunitionKind,
  remaining: number,
): BattleAmmunitionStock;
export declare function ammunitionRequirementForAttack(
  attack: SupportedAttackActionOption,
): BattleAmmunitionKind | null;
export declare function ammunitionStockIsAvailable(
  combatant: BattleCreatureState | undefined,
  ammunition: BattleAmmunitionKind,
): boolean;
/**
 * Whether the attacker can fire the attack's ammunition: it carries matching
 * stock, and it can draw a piece. Drawing is part of the attack, and a
 * one-handed weapon needs a free hand to load (SRD "Ammunition").
 */
export declare function ammunitionForAttackIsReady(
  state: BattleEquipmentQuery,
  combatant: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): boolean;
export declare function ammunitionStockIssues(
  stocks: readonly BattleAmmunitionStock[],
): string[];
export declare function requiredAmmunitionKinds(
  attacks: readonly (
    | {
        readonly attackType: "melee";
      }
    | {
        readonly attackType: "ranged";
        readonly ammunition?: BattleAmmunitionKind;
      }
  )[],
): readonly BattleAmmunitionKind[];
export declare function missingRequiredAmmunitionKinds(
  attacks: readonly (
    | {
        readonly attackType: "melee";
      }
    | {
        readonly attackType: "ranged";
        readonly ammunition?: BattleAmmunitionKind;
      }
  )[],
  stocks: readonly BattleAmmunitionStock[],
): readonly BattleAmmunitionKind[];
export declare function acceptedAttackAmmunitionWasSpent(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): boolean;
export declare function spendAmmunitionForAcceptedAttack(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
}): BattleState;
export declare function spendAmmunitionForAcceptedAttackPendingContinuation(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly subject: BattleSubject;
}): BattleState;
