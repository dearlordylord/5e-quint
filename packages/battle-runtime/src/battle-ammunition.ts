import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { subjectContinuationPhaseFor } from "./battle-reducer/subject-continuation-phase.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK
import { resourceCount } from "@dnd/shared/types";
import { Match } from "effect";

import {
  attackExecutionSelectionForOption,
  boundAttackExecutionSelectionMatchesOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "./battle-action-options.ts";
import {
  combatantHandUses,
  weaponIsHeldWithTwoHands,
} from "./battle-reducer/creature-state-leaves.ts";
import type { BattleEquipmentQuery } from "./battle-reducer/object-custody-queries.ts";
import { statBlockExecutionForActor } from "./battle-reducer/stat-block-execution-for-actor.ts";
import { spendStatBlockThrownWeaponForActor } from "./battle-reducer/statblock.ts";
import { statBlockThrownWeaponIsReady } from "./stat-block-execution-state.ts";
import { characterEffectiveLoadoutFromOrigin } from "./battle-reducer/character-effective-loadout.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type {
  BattleAmmunitionKind,
  BattleAmmunitionStock,
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";

export function battleAmmunitionStock(
  ammunition: BattleAmmunitionKind,
  remaining: number,
): BattleAmmunitionStock {
  return { ammunition, remaining: resourceCount(remaining) };
}

export function ammunitionRequirementForAttack(
  attack: SupportedAttackActionOption,
): BattleAmmunitionKind | null {
  if (attack.kind === "unarmedStrike") return null;
  if (attack.kind === "statBlockAttack") {
    return attack.attack.ammunition ?? null;
  }
  return (
    attack.weapon.properties.find((property) => property.kind === "ammunition")
      ?.ammunition ?? null
  );
}

export function ammunitionStockIsAvailable(
  combatant: BattleCreatureState | undefined,
  ammunition: BattleAmmunitionKind,
): boolean {
  return (
    combatant?.ammunitionStocks.some(
      (stock) => stock.ammunition === ammunition && Number(stock.remaining) > 0,
    ) ?? false
  );
}

/**
 * Whether the attacker has what the attack expends. For ammunition, it carries
 * matching stock, and it can draw a piece: drawing is part of the attack, and a
 * one-handed weapon needs a free hand to load (SRD "Ammunition"). A stat block
 * attack that throws a weapon from its Gear needs one left, in melee too.
 */
export function ammunitionForAttackIsReady(
  state: BattleEquipmentQuery,
  combatant: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): boolean {
  if (!statBlockWeaponForAttackIsReady(state, combatant, attack)) return false;
  const ammunition = ammunitionRequirementForAttack(attack);
  return (
    ammunition === null ||
    (combatant !== undefined &&
      ammunitionStockIsAvailable(combatant, ammunition) &&
      ammunitionCanBeDrawn(state, combatant, attack))
  );
}

function statBlockWeaponForAttackIsReady(
  state: BattleEquipmentQuery,
  combatant: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): boolean {
  if (attack.kind !== "statBlockAttack") return true;
  const execution = statBlockExecutionForActor(state, combatant);
  return (
    execution === undefined ||
    statBlockThrownWeaponIsReady(execution, attack.procedureRef)
  );
}

/**
 * A one-handed weapon needs a free loading hand; a Two-Handed weapon uses
 * the hands operating that same weapon. Stat Block hand occupancy is not
 * represented (ASSUMPTIONS.md A64).
 */
function ammunitionCanBeDrawn(
  state: BattleEquipmentQuery,
  combatant: BattleCreatureState,
  attack: SupportedAttackActionOption,
): boolean {
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (weaponAttack) =>
      ammunitionWeaponHandsAreAvailable(state, combatant, weaponAttack),
    ),
    Match.whenOr(
      { kind: "unarmedStrike" },
      { kind: "statBlockAttack" },
      () => true,
    ),
    Match.exhaustive,
  );
}

function ammunitionWeaponHandsAreAvailable(
  state: BattleEquipmentQuery,
  combatant: BattleCreatureState,
  attack: Extract<SupportedAttackActionOption, { readonly kind: "weapon" }>,
): boolean {
  if (!isCharacterBattleCreatureState(combatant)) return false;
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    combatant.combatantId,
    combatant.origin,
  );
  const hands = combatantHandUses(state, combatant, state.grapples);
  const handUses = [hands.left, hands.right];
  if (
    attack.weapon.properties.some((property) => property.kind === "two_handed")
  ) {
    return weaponIsHeldWithTwoHands(state, combatant, attack.weaponObjectId);
  }
  if (!handUses.includes("free")) return false;
  if (loadout.weapon?.itemId === attack.weaponObjectId) {
    return handUses.includes("mainWeapon");
  }
  return (
    loadout.offHandWeapon?.itemId === attack.weaponObjectId &&
    handUses.includes("offWeapon")
  );
}

export function ammunitionStockIssues(
  stocks: readonly BattleAmmunitionStock[],
): string[] {
  const seen = new Set<BattleAmmunitionKind>();
  const issues: string[] = [];
  for (const stock of stocks) {
    if (seen.has(stock.ammunition)) {
      issues.push(
        `Duplicate ammunition stock for ammunition kind: ${stock.ammunition}`,
      );
    }
    seen.add(stock.ammunition);
  }
  return issues;
}

export function requiredAmmunitionKinds(
  attacks: readonly (
    | { readonly attackType: "melee" | "melee_or_ranged" }
    | {
        readonly attackType: "ranged";
        readonly ammunition?: BattleAmmunitionKind;
      }
  )[],
): readonly BattleAmmunitionKind[] {
  return [
    ...new Set(
      attacks.flatMap((attack) =>
        attack.attackType === "ranged" && attack.ammunition !== undefined
          ? [attack.ammunition]
          : [],
      ),
    ),
  ];
}

export function missingRequiredAmmunitionKinds(
  attacks: readonly (
    | { readonly attackType: "melee" | "melee_or_ranged" }
    | {
        readonly attackType: "ranged";
        readonly ammunition?: BattleAmmunitionKind;
      }
  )[],
  stocks: readonly BattleAmmunitionStock[],
): readonly BattleAmmunitionKind[] {
  return requiredAmmunitionKinds(attacks).filter(
    (ammunition) => !stocks.some((stock) => stock.ammunition === ammunition),
  );
}

/** Whether a "Melee or Ranged" stat block attack is made at range. */
function statBlockAttackIsChosenRanged(
  attack: BoundSupportedAttackActionOption,
): attack is Extract<
  BoundSupportedAttackActionOption,
  { readonly kind: "statBlockAttack" }
> {
  return (
    attack.kind === "statBlockAttack" &&
    attack.meleeOrRanged === true &&
    attack.attack.attackType === "ranged"
  );
}

export function acceptedAttackAmmunitionWasSpent(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): boolean {
  const phase = state.subjectResolutionPhase;
  const spent =
    phase.kind === "subjectContinuation"
      ? phase.acceptedAttackAmmunitionSpend
      : undefined;
  return (
    spent?.actorId === actorId &&
    boundAttackExecutionSelectionMatchesOption(spent.attackSelection, attack)
  );
}

/**
 * Expends what an accepted attack uses up, once per attack: its ammunition, or
 * the Gear weapon a stat block throws.
 */
export function spendAmmunitionForAcceptedAttack(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
}): BattleState {
  const phase = input.state.subjectResolutionPhase;
  if (
    phase.kind === "subjectContinuation" &&
    acceptedAttackAmmunitionWasSpent(input.state, input.actorId, input.attack)
  ) {
    const { acceptedAttackAmmunitionSpend: _consumed, ...remainingPhase } =
      phase;
    return { ...input.state, subjectResolutionPhase: remainingPhase };
  }
  if (statBlockAttackIsChosenRanged(input.attack)) {
    return spendStatBlockThrownWeaponForActor(
      input.state,
      input.actorId,
      input.attack.procedureRef,
    );
  }
  const ammunition = ammunitionRequirementForAttack(input.attack);
  if (ammunition === null) return input.state;
  const actor = input.state.combatants.get(input.actorId);
  if (!ammunitionStockIsAvailable(actor, ammunition) || actor === undefined) {
    return input.state;
  }
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...actor,
      ammunitionStocks: actor.ammunitionStocks.map((stock) =>
        stock.ammunition === ammunition
          ? {
              ...stock,
              remaining: resourceCount(Number(stock.remaining) - 1),
            }
          : stock,
      ),
    }),
  };
}

export function spendAmmunitionForAcceptedAttackPendingContinuation(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly subject: BattleSubject;
}): BattleState {
  if (
    ammunitionRequirementForAttack(input.attack) === null &&
    !statBlockAttackIsChosenRanged(input.attack)
  ) {
    return input.state;
  }
  const spent = spendAmmunitionForAcceptedAttack(input);
  if (spent === input.state) return input.state;
  return {
    ...spent,
    subjectResolutionPhase: {
      ...subjectContinuationPhaseFor(spent, input.subject),
      acceptedAttackAmmunitionSpend: {
        actorId: input.actorId,
        attackSelection: attackExecutionSelectionForOption(input.attack),
      },
    },
  };
}
