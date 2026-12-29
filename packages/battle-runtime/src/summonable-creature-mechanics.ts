// What the creatures that a spell prints are, once a casting has settled their
// numbers. Spell admission reads it, so it knows nothing of how the creature
// joins the battle or is shown.

import {
  attackBonus,
  proficiencyBonus,
  spellSlotLevel,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  CreatureNamedAttackRoll,
  CreatureStatBlock,
  CreatureStatBlockOverrides,
  DiceAmount,
  SpawnedCreatureMechanics,
  StatBlockLiteralValue,
  StatBlockValue,
} from "@dnd/surface/surface/types";

import { optionalProperty } from "./optional-property.ts";
import type { SummoningCast } from "./procedure-execution/spell-execution-vocabulary.ts";
import type {
  BattleStatBlockRuntimeProcedure,
  BattleStatBlockRuntimeSpeed,
} from "./stat-block-execution-state.ts";
import { creatureAttackRollMechanicsAreSupported } from "./statblock-attack-execution-mechanics.ts";

export type InlineCreatureMechanics = SpawnedCreatureMechanics & {
  readonly creature: Extract<
    SpawnedCreatureMechanics["creature"],
    { readonly kind: "inline" }
  >;
};

export function spellPrintsItsCreature(
  mechanics: SpawnedCreatureMechanics,
): mechanics is InlineCreatureMechanics {
  return mechanics.creature.kind === "inline";
}

export type CatalogCreatureMechanics = SpawnedCreatureMechanics & {
  readonly creature: Extract<
    SpawnedCreatureMechanics["creature"],
    { readonly kind: "catalog_ref" }
  >;
};

/**
 * Whether the spell names a Stat Block that is printed elsewhere, and changes
 * no more of it than its Speeds.
 */
export function spellNamesItsCreature(
  mechanics: SpawnedCreatureMechanics,
): mechanics is CatalogCreatureMechanics {
  return (
    mechanics.creature.kind === "catalog_ref" &&
    mechanics.mode === undefined &&
    Object.keys(mechanics.creature.overrides ?? {}).every(
      (changed) => changed === "speeds",
    )
  );
}

/** One creature a casting can bring in, with every number of its Stat Block settled. */
export type SettledCreature = Pick<
  CreatureStatBlock,
  "abilityScores" | "displayName" | "traits"
> & {
  readonly size: Extract<CreatureStatBlock["size"], string>;
  readonly creatureType: Extract<CreatureStatBlock["creatureType"], string>;
  readonly ac: StatBlockLiteralValue;
  readonly hp: StatBlockLiteralValue;
  readonly speeds: ReadonlyNonEmptyArray<BattleStatBlockRuntimeSpeed>;
  readonly attacks: readonly SettledAttack[];
};

/**
 * The creatures the spell prints, or null when battle can't run one of them.
 * No casting changes what kind of creature they are, or their size.
 */
export function printedSummonableCreatures(
  mechanics: InlineCreatureMechanics,
): ReadonlyNonEmptyArray<
  Pick<SettledCreature, "creatureType" | "size">
> | null {
  return settledSummonableCreatures(mechanics, {
    spellLevel: spellSlotLevel(mechanics.level),
    spellAttackBonus: attackBonus(0),
    proficiencyBonus: proficiencyBonus(2),
  });
}

/**
 * The creatures the caster chooses from when casting the spell, in the order
 * the spell lists them, or null when battle can't run one of them.
 */
export function settledSummonableCreatures(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
): ReadonlyNonEmptyArray<SettledCreature> | null {
  const [first, ...rest] = (
    mechanics.mode?.options.map(({ overrides }) => overrides) ?? [{}]
  ).map((overrides) => settledCreature(mechanics, cast, overrides));
  return first === undefined || first === null || !rest.every(isSettled)
    ? null
    : [first, ...rest];
}

function isSettled<T>(settled: T | null): settled is T {
  return settled !== null;
}

function settledCreature(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
  overrides: CreatureStatBlockOverrides,
): SettledCreature | null {
  const {
    displayName,
    size,
    creatureType,
    ac,
    hp,
    speeds: printedSpeeds,
    abilityScores,
    traits,
    actions,
    ...unsupportedFacts
  }: CreatureStatBlock = { ...mechanics.creature.statBlock, ...overrides };
  const armorClass = settledValue(ac, cast);
  const hitPoints = settledValue(hp, cast);
  const speeds = settledSpeeds(printedSpeeds, cast);
  const attacks = settledAttacks(actions, cast);
  return Object.keys(unsupportedFacts).length > 0 ||
    typeof size !== "string" ||
    typeof creatureType !== "string" ||
    armorClass === null ||
    hitPoints === null ||
    speeds === null ||
    attacks === null
    ? null
    : {
        displayName,
        size,
        creatureType,
        ac: armorClass,
        hp: hitPoints,
        speeds,
        abilityScores,
        ...optionalProperty("traits", traits),
        attacks,
      };
}

export function settledSpeeds(
  speeds: CreatureStatBlock["speeds"],
  cast: SummoningCast,
): ReadonlyNonEmptyArray<BattleStatBlockRuntimeSpeed> | null {
  const [first, ...rest] = speeds
    .filter(
      ({ requiresSlotLevel }) =>
        requiresSlotLevel === undefined || cast.spellLevel >= requiresSlotLevel,
    )
    .map(({ kind, feet }) => {
      const settled = settledValue(feet, cast);
      return settled === null ? null : { kind, feet: settled };
    });
  return first === undefined || first === null || !rest.every(isSettled)
    ? null
    : [first, ...rest];
}

type SettledAttack = {
  readonly name: string;
  readonly attack: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["attack"];
};

/** The creature's attacks, or null when it can do anything else. */
function settledAttacks(
  actions: CreatureStatBlock["actions"],
  cast: SummoningCast,
): readonly SettledAttack[] | null {
  const { attacks = [], ...otherActions } = actions ?? {};
  if (Object.keys(otherActions).length > 0) return null;
  const settled = attacks.map((attack) => settledAttack(attack, cast));
  return settled.every(isSettled) ? settled : null;
}

function settledAttack(
  {
    name,
    description: _description,
    limitedUse,
    ...printed
  }: CreatureNamedAttackRoll,
  cast: SummoningCast,
): SettledAttack | null {
  const attackBonus = settledValue(printed.attackBonus, cast);
  const [firstEffect, ...otherEffects] = printed.onHit.map((effect) =>
    settledHitEffect(effect, cast),
  );
  if (
    limitedUse !== undefined ||
    attackBonus === null ||
    firstEffect === undefined ||
    firstEffect === null ||
    !otherEffects.every(isSettled)
  ) {
    return null;
  }
  const onHit = [firstEffect, ...otherEffects] as const;
  const attack = { ...printed, attackBonus, onHit };
  return creatureAttackRollMechanicsAreSupported(attack)
    ? { name, attack }
    : null;
}

type HitEffect = CreatureNamedAttackRoll["onHit"][number];

function settledHitEffect(
  effect: HitEffect,
  cast: SummoningCast,
): HitEffect | null {
  if (effect.kind !== "damage" || effect.amount.kind === "fixed") return effect;
  const amount = settledDamage(effect.amount, cast);
  return amount === null ? null : { ...effect, amount };
}

function levelsAbove(startingAtLevel: number, cast: SummoningCast): number {
  return Math.max(0, cast.spellLevel - startingAtLevel);
}

function settledDamage(
  amount: DiceAmount,
  cast: SummoningCast,
): DiceAmount | null {
  if (amount.kind !== "linear_per_level" || amount.axis !== "slot") return null;
  const levels = levelsAbove(amount.startingAtLevel, cast);
  const { dice, dieSize, flat = 0 } = amount.base;
  return {
    kind: "fixed",
    expr: {
      dice: dice + (amount.perLevel.dice ?? 0) * levels,
      dieSize,
      flat: flat + (amount.perLevel.flat ?? 0) * levels,
    },
  };
}

function settledValue(
  value: StatBlockValue,
  cast: SummoningCast,
): StatBlockLiteralValue | null {
  switch (value.kind) {
    case "literal":
      return value;
    case "linear_per_level":
      return value.axis === "slot"
        ? {
            kind: "literal",
            value:
              value.base +
              value.perLevel * levelsAbove(value.startingAtLevel, cast),
          }
        : null;
    case "caster_derived":
      return value.source === "spell_attack_mod"
        ? { kind: "literal", value: Number(cast.spellAttackBonus) }
        : null;
  }
}
