// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
//
// Another spell's extra damage riding on a spell attack's hit (Hex, Hunter's
// Mark, Conjure Minor Elementals) is a damage roll of that other spell: a
// modifier on "one damage roll of that spell" (SRD 5.2.1 classes.md:
// Elemental Affinity; Empowered Evocation) can go on it, as that casting's one
// use (ASSUMPTIONS.md A95), whatever the attacking spell's own roll takes. The
// rider rolls are the spell damage hole's groups after the attacking spell's
// own; each option and choice names the rider's casting, so the attacking
// spell's casting never records it.
import { Index, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type { SpellTargetDamageRider } from "../active-effect/types.ts";
import type {
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import {
  laterSpellDamageRollAbilityModifierOptions,
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollFeatureUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  additionAmountForGroup,
  type BattleSpellDamageRollAbilityModifierOption,
  isRiderSpellDamageRollAbilityModifier,
  type SpellDamageRollAbilityModifierAddition,
} from "./spell-damage-roll-ability-modifier.ts";
import { spellDamageComponents } from "./spell-effects.ts";

/** One rider's roll group in a spell damage hole, and the casting it is of. */
type SpellAttackRiderDamageRoll = {
  readonly groupIndex: Index;
  readonly source: LaterSpellDamageRollSource;
  readonly rider: CastingDamageRider;
};

/**
 * A rider whose roll a modifier can go on. A curse's extra damage isn't one:
 * it is no damage the curse's casting rolls for, and neither feature's filter
 * admits Bestow Curse, a Necromancy spell that deals Necrotic damage.
 */
type CastingDamageRider = Exclude<
  SpellTargetDamageRider,
  { readonly kind: "spellCurseDamageRider" }
>;

function riderDamageRollSource(
  rider: CastingDamageRider,
): LaterSpellDamageRollSource {
  return {
    sourceCombatantId: rider.sourceCombatantId,
    sourceProcedureRef: rider.sourceProcedureRef,
    castOn: rider.castOn,
  };
}

/**
 * How many roll groups the attacking spell's own damage takes in its damage
 * hole: the riders' groups follow them.
 */
export function spellOwnDamageGroupCount(
  invocation: Parameters<typeof spellDamageComponents>[0],
): number {
  return spellDamageComponents(invocation).length;
}

/** The riders' roll groups, after the attacking spell's own groups. */
function spellAttackRiderDamageRolls(
  ownGroupCount: number,
  riders: readonly SpellTargetDamageRider[],
): readonly SpellAttackRiderDamageRoll[] {
  return riders.flatMap((rider, index) =>
    rider.kind === "spellCurseDamageRider"
      ? []
      : [
          {
            groupIndex: Index(ownGroupCount + index),
            source: riderDamageRollSource(rider),
            rider,
          },
        ],
  );
}

/**
 * The modifiers the riders' rolls offer, read from `state` before the hit's
 * damage: for each rider, the features its casting hasn't used yet.
 */
export function spellAttackRiderDamageRollAbilityModifierOptions(
  state: BattleState,
  ownGroupCount: number,
  riders: readonly SpellTargetDamageRider[],
): readonly BattleSpellDamageRollAbilityModifierOption[] {
  return spellAttackRiderDamageRolls(ownGroupCount, riders).flatMap((roll) =>
    (
      laterSpellDamageRollAbilityModifierOptions(
        state,
        roll.source,
        roll.rider.damage.damageType,
      ) ?? []
    ).map((option) => ({
      ...option,
      groupIndex: roll.groupIndex,
      riderSourceProcedureRef: roll.source.sourceProcedureRef,
    })),
  );
}

/**
 * The options a spell attack's damage roll hole offers: the attacking
 * spell's own, then its riders'; none is no options.
 */
export function withSpellAttackRiderDamageRollAbilityModifierOptions(
  own: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
  riderOptions: readonly BattleSpellDamageRollAbilityModifierOption[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  const options = [...(own ?? []), ...riderOptions];
  return isReadonlyArrayNonEmpty(options) ? options : null;
}

/**
 * The riders with the amounts the chosen modifiers add to their rolls in
 * their flat bonus; the additions come from validating the choice against
 * the attacking spell's and the riders' options together.
 */
export function spellTargetDamageRidersWithAbilityModifiers(
  ownGroupCount: number,
  riders: readonly SpellTargetDamageRider[],
  additions: readonly SpellDamageRollAbilityModifierAddition[],
): readonly SpellTargetDamageRider[] {
  return riders.map((rider, index) => {
    const bonus = additionAmountForGroup(
      additions,
      Index(ownGroupCount + index),
    );
    return bonus === 0
      ? rider
      : {
          ...rider,
          damage: {
            ...rider.damage,
            expr: {
              ...rider.damage.expr,
              flat: (rider.damage.expr.flat ?? 0) + bonus,
            },
          },
        };
  });
}

/**
 * The state with each rider modifier the damage roll took recorded as its
 * rider casting's use, so that casting's later rolls don't offer it again.
 */
export function stateWithSpellAttackRiderDamageRollAbilityModifierUses(
  state: BattleState,
  ownGroupCount: number,
  riders: readonly SpellTargetDamageRider[],
  damageRoll:
    | Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">
    | undefined,
): BattleState {
  const riderModifiers = (
    damageRoll?.spellDamageRollAbilityModifiers ?? []
  ).filter(isRiderSpellDamageRollAbilityModifier);
  if (riderModifiers.length === 0) return state;
  return spellAttackRiderDamageRolls(ownGroupCount, riders).reduce(
    (recorded, roll) =>
      stateWithLaterSpellDamageRollFeatureUses(
        recorded,
        roll.source,
        riderModifiers
          .filter((modifier) => modifier.groupIndex === roll.groupIndex)
          .map(({ procedureRef }) => procedureRef),
      ),
    state,
  );
}
