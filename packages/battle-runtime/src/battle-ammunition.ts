// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE BATTLE.ITEM.WEAPON_BONUS_TEMPLATE BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.ammunition-bonus-template
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { subjectContinuationPhaseFor } from "./battle-reducer/subject-continuation-phase.ts";
import { resourceCount } from "@dnd/shared/types";
import { Match } from "effect";

import {
  attackExecutionAmmunitionMagicBonus,
  attackExecutionSelectionForOption,
  boundAttackExecutionSelectionMatchesOption,
  type BoundCharacterWeaponAttackActionOption,
  type BoundSupportedAttackActionOption,
  type CharacterWeaponAttackActionOption,
  type SupportedAttackActionOption,
} from "./battle-action-options.ts";
import type {
  WeaponBonusTemplateMagic,
  WeaponMagicBonus,
} from "./character-weapon-execution-schema.ts";
import { optionalProperty } from "./optional-property.ts";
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

/** A stock of one kind of ammunition; omitting `magic` makes it nonmagical. */
export function battleAmmunitionStock(
  ammunition: BattleAmmunitionKind,
  remaining: number,
  magic?: WeaponBonusTemplateMagic,
): BattleAmmunitionStock {
  return {
    ammunition,
    ...optionalProperty("magic", magic),
    remaining: resourceCount(remaining),
  };
}

/**
 * The attacks an Ammunition weapon can make, one per stock it could fire from:
 * nonmagical ammunition, then each stock of magic ammunition of its kind. An
 * emptied stock keeps its attack here; `ammunitionForAttackIsReady` holds it
 * back. An attack that fires nothing is returned alone.
 */
export function weaponAttackAmmunitionOptions(
  attack: BoundCharacterWeaponAttackActionOption,
  stocks: readonly BattleAmmunitionStock[],
): readonly BoundCharacterWeaponAttackActionOption[] {
  const ammunition = ammunitionRequirementForAttack(attack);
  return [
    attack,
    ...stocks.flatMap((stock) =>
      stock.magic !== undefined && stock.ammunition === ammunition
        ? [{ ...attack, ammunitionMagic: stock.magic }]
        : [],
    ),
  ];
}

/**
 * The bonus the fired piece adds to its attack and damage rolls now. SRD 5.2.1
 * magic-items.md "Ammunition, +1, +2, or +3": "You have a bonus to attack rolls
 * and damage rolls made with this piece of magic ammunition." It adds to the
 * weapon's own magic (ASSUMPTIONS A111). Nothing suppresses it yet; Antimagic
 * Field's suppression of magic items would.
 */
export function ammunitionMagicBonusInEffect(
  attack: CharacterWeaponAttackActionOption,
): WeaponMagicBonus | null {
  return attack.ammunitionMagic?.bonus ?? null;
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

/**
 * Whether the attack fires from this stock: the same kind of ammunition with
 * the same magic bonus, so magic pieces are only spent by an attack that asks
 * for them.
 */
function attackFiresFromStock(
  attack: SupportedAttackActionOption,
  stock: BattleAmmunitionStock,
): boolean {
  return (
    stock.ammunition === ammunitionRequirementForAttack(attack) &&
    stock.magic?.bonus === attackExecutionAmmunitionMagicBonus(attack)
  );
}

function ammunitionStockIsAvailable(
  combatant: BattleCreatureState,
  attack: SupportedAttackActionOption,
): boolean {
  return combatant.ammunitionStocks.some(
    (stock) =>
      attackFiresFromStock(attack, stock) && Number(stock.remaining) > 0,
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
      ammunitionStockIsAvailable(combatant, attack) &&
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
  const actor = input.state.combatants.get(input.actorId);
  if (actor === undefined || !ammunitionStockIsAvailable(actor, input.attack)) {
    return input.state;
  }
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...actor,
      ammunitionStocks: actor.ammunitionStocks.map((stock) =>
        attackFiresFromStock(input.attack, stock)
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
