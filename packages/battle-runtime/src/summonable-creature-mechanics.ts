// What the creatures that a spell prints are, once a casting has settled their
// numbers. Spell admission reads it, so it knows nothing of how the creature
// joins the battle or is shown.

import {
  attackBonus,
  difficultyClass,
  movementFeet,
  PositiveInteger,
  proficiencyBonus,
  roundDown,
  spellSlotLevel,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { multiattackDispatchActionNames } from "@dnd/surface/surface/schema";
import type {
  CreatureNamedAttackRoll,
  CreatureNamedMultiattack,
  CreatureNamedSaveGate,
  CreatureNamedSupport,
  CreatureStatBlock,
  CreatureStatBlockOverrides,
  DiceAmount,
  DiceExpr,
  SpawnedCreatureMechanics,
  StatBlockLiteralValue,
  StatBlockValue,
} from "@dnd/surface/surface/types";

import { optionalProperty } from "./optional-property.ts";
import type { SummoningCast } from "./procedure-execution/spell-execution-vocabulary.ts";
import {
  STAT_BLOCK_BONUS_ACTION_CONDITIONS,
  type BattleStatBlockRuntimeProcedure,
  type BattleStatBlockRuntimeSpeed,
  type StatBlockBonusActionEffect,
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
  "abilityScores" | "displayName" | "senses" | "traits"
> & {
  /** What the caster chooses to get this creature, where the spell gives a choice. */
  readonly optionId?: string;
  readonly languages?: "caster_languages";
  readonly size: Extract<CreatureStatBlock["size"], string>;
  readonly creatureType: Extract<CreatureStatBlock["creatureType"], string>;
  readonly ac: StatBlockLiteralValue;
  readonly hp: StatBlockLiteralValue;
  readonly speeds: ReadonlyNonEmptyArray<BattleStatBlockRuntimeSpeed>;
  readonly multiattacks: readonly SettledMultiattack[];
  readonly attacks: readonly SettledAttack[];
  readonly bonusActions: readonly SettledBonusAction[];
};

/**
 * The creatures the spell prints, or null when battle can't run one of them.
 * No casting changes what kind of creature they are, or their size.
 */
export function printedSummonableCreatures(
  mechanics: InlineCreatureMechanics,
): ReadonlyNonEmptyArray<
  Pick<SettledCreature, "creatureType" | "optionId" | "size">
> | null {
  return settledSummonableCreatures(mechanics, {
    spellLevel: spellSlotLevel(mechanics.level),
    spellAttackBonus: attackBonus(0),
    spellSaveDc: difficultyClass(8),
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
  const [first, ...rest] =
    mechanics.mode === undefined
      ? [settledCreature(mechanics, cast, {})]
      : mechanics.mode.options.map(({ id, overrides }) => {
          const creature = settledCreature(mechanics, cast, overrides);
          return creature === null ? null : { ...creature, optionId: id };
        });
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
  const statBlock: CreatureStatBlock = {
    ...mechanics.creature.statBlock,
    ...overrides,
  };
  const {
    displayName,
    size: _size,
    creatureType: _creatureType,
    languages: _languages,
    ac,
    hp,
    speeds: printedSpeeds,
    abilityScores,
    traits,
    senses,
    actions,
    bonusActions: printedBonusActions,
    ...unsupportedFacts
  } = statBlock;
  const kind = settledKind(statBlock);
  const armorClass = settledValue(ac, cast);
  const hitPoints = settledValue(hp, cast);
  const speeds = settledSpeeds(printedSpeeds, cast);
  const acts = settledActs(actions, printedBonusActions, cast);
  return Object.keys(unsupportedFacts).length > 0 ||
    kind === null ||
    armorClass === null ||
    hitPoints === null ||
    speeds === null ||
    acts === null
    ? null
    : {
        displayName,
        ...kind,
        ac: armorClass,
        hp: hitPoints,
        speeds,
        abilityScores,
        ...optionalProperty("traits", traits),
        ...optionalProperty("senses", senses),
        ...acts,
      };
}

/** One size, one creature type, and no languages but those its caster knows. */
function settledKind({
  size,
  creatureType,
  languages,
}: Pick<CreatureStatBlock, "size" | "creatureType" | "languages">) {
  return typeof size !== "string" ||
    typeof creatureType !== "string" ||
    !(languages === undefined || languages === "caster_languages")
    ? null
    : { size, creatureType, ...optionalProperty("languages", languages) };
}

function settledActs(
  printedActions: CreatureStatBlock["actions"],
  printedBonusActions: CreatureStatBlock["bonusActions"],
  cast: SummoningCast,
): Pick<SettledCreature, "attacks" | "bonusActions" | "multiattacks"> | null {
  const actions = settledActions(printedActions, cast);
  const bonusActions = settledBonusActions(printedBonusActions, cast);
  return actions === null || bonusActions === null
    ? null
    : { ...actions, bonusActions };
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

/** A number of attacks, each of which can be any of some. */
type SettledMultiattack = {
  readonly name: string;
  readonly dispatches: ReadonlyNonEmptyArray<{
    /** Places in the creature's list of attacks. */
    readonly attackIndices: ReadonlyNonEmptyArray<number>;
    readonly count: PositiveInteger;
  }>;
};

/** The creature's attacks, or null when it can do anything else. */
function settledActions(
  actions: CreatureStatBlock["actions"],
  cast: SummoningCast,
): Pick<SettledCreature, "attacks" | "multiattacks"> | null {
  const { attacks = [], multiattacks = [], ...otherActions } = actions ?? {};
  if (Object.keys(otherActions).length > 0) return null;
  const settledAttacks = attacks.map((attack) => settledAttack(attack, cast));
  const settledMultiattacks = multiattacks.map((multiattack) =>
    settledMultiattack(
      multiattack,
      attacks.map(({ name }) => name),
      cast,
    ),
  );
  return settledAttacks.every(isSettled) && settledMultiattacks.every(isSettled)
    ? { attacks: settledAttacks, multiattacks: settledMultiattacks }
    : null;
}

function settledMultiattack(
  { name, dispatches }: CreatureNamedMultiattack,
  attackNames: readonly string[],
  cast: SummoningCast,
): SettledMultiattack | null {
  const [first, ...rest] = dispatches.map((dispatch) =>
    settledDispatch(dispatch, attackNames, cast),
  );
  return first === undefined || first === null || !rest.every(isSettled)
    ? null
    : { name, dispatches: [first, ...rest] };
}

type MultiattackDispatch = CreatureNamedMultiattack["dispatches"][number];

function settledDispatch(
  dispatch: MultiattackDispatch,
  attackNames: readonly string[],
  cast: SummoningCast,
): SettledMultiattack["dispatches"][number] | null {
  const count = settledAttackCount(dispatch.count, cast);
  const [first, ...rest] = multiattackDispatchActionNames(dispatch).map(
    (name) => attackNames.indexOf(name),
  );
  return first === undefined || [first, ...rest].includes(-1) || count < 1
    ? null
    : { attackIndices: [first, ...rest], count: PositiveInteger(count) };
}

/** No attack at all when battle can't tell how many. */
function settledAttackCount(
  count: MultiattackDispatch["count"],
  cast: SummoningCast,
): number {
  return count.kind === "half_spell_level"
    ? roundDown(Number(cast.spellLevel) / 2)
    : (settledValue(count, cast)?.value ?? 0);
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

type SettledBonusAction = {
  readonly name: string;
  /** Taken once, until a Long Rest, or once on each turn. */
  readonly uses: "oncePerLongRest" | "atWill";
  readonly effect: StatBlockBonusActionEffect;
};

/** The creature's Bonus Actions, or null when battle can't run one of them. */
function settledBonusActions(
  printed: CreatureStatBlock["bonusActions"],
  cast: SummoningCast,
): readonly SettledBonusAction[] | null {
  const { saves = [], supports = [], ...others } = printed ?? {};
  if (Object.keys(others).length > 0) return null;
  const settled = [
    ...saves.map((save) => settledBonusAction(save, saveEffect(save, cast))),
    ...supports.map((support) =>
      settledBonusAction(support, supportEffect(support, cast)),
    ),
  ];
  return settled.every(isSettled) ? settled : null;
}

function settledBonusAction(
  {
    name,
    limitedUse,
    multiattackCount,
  }: CreatureNamedSaveGate | CreatureNamedSupport,
  effect: StatBlockBonusActionEffect | null,
): SettledBonusAction | null {
  const uses = settledUses(limitedUse);
  return effect === null || uses === null || multiattackCount !== undefined
    ? null
    : { name, uses, effect };
}

function settledUses(
  limitedUse: CreatureNamedSaveGate["limitedUse"],
): SettledBonusAction["uses"] | null {
  if (limitedUse === undefined) return "atWill";
  return limitedUse.kind === "recharge_after_long_rest"
    ? "oncePerLongRest"
    : null;
}

/** A save or have a condition for a while. */
function saveEffect(
  save: CreatureNamedSaveGate,
  cast: SummoningCast,
): StatBlockBonusActionEffect | null {
  if (!("target" in save)) return null;
  const { ability, dc, target, onFail, onSuccess } = save;
  const failure = failedSaveCondition(onFail);
  return failure !== null &&
    dc.kind === "caster_spell_save_dc" &&
    target.kind === "one_creature_in_range" &&
    target.visibility === "creature_can_see" &&
    onSuccess.kind === "none"
    ? {
        kind: "savingThrowCondition",
        ability,
        dc: cast.spellSaveDc,
        ...failure,
        rangeFeet: movementFeet(target.rangeFeet),
      }
    : null;
}

type SavingThrowCondition = Extract<
  StatBlockBonusActionEffect,
  { readonly kind: "savingThrowCondition" }
>;

function failedSaveCondition(
  effect: CreatureNamedSaveGate["onFail"],
): Pick<SavingThrowCondition, "condition" | "until"> | null {
  if (effect.kind !== "apply_condition") return null;
  const condition = STAT_BLOCK_BONUS_ACTION_CONDITIONS.find(
    (supported) => supported === effect.condition,
  );
  const until = conditionEnd(effect.duration);
  return condition === undefined || until === null
    ? null
    : { condition, until };
}

function conditionEnd(
  duration: Extract<
    CreatureNamedSaveGate["onFail"],
    { readonly kind: "apply_condition" }
  >["duration"],
): SavingThrowCondition["until"] | null {
  // A spell's creature calls its caster "you".
  if (duration === "end_of_caster_next_turn") return "summonerNextTurnEnd";
  return duration === "start_of_source_next_turn" ? "ownNextTurnStart" : null;
}

function supportEffect(
  support: CreatureNamedSupport,
  cast: SummoningCast,
): StatBlockBonusActionEffect | null {
  return relocationEffect(support) ?? healingEffect(support, cast);
}

function relocationEffect({
  target,
  effect,
}: CreatureNamedSupport): StatBlockBonusActionEffect | null {
  return effect.kind === "teleport" &&
    effect.destination === "unoccupied_space" &&
    target === "self"
    ? {
        kind: "relocationWithRider",
        maxDistanceFeet: movementFeet(effect.maxFeet),
      }
    : null;
}

function healingEffect(
  { target, rangeFeet, effect }: CreatureNamedSupport,
  cast: SummoningCast,
): StatBlockBonusActionEffect | null {
  if (
    effect.kind !== "heal_hp" ||
    effect.target !== "target_creature" ||
    target !== "creature_in_range" ||
    rangeFeet === undefined
  )
    return null;
  const amount = settledHealing(effect.amount, cast);
  return amount === null
    ? null
    : { kind: "healing", rangeFeet: movementFeet(rangeFeet), amount };
}

function settledHealing(
  amount: DiceAmount,
  cast: SummoningCast,
):
  | Extract<StatBlockBonusActionEffect, { readonly kind: "healing" }>["amount"]
  | null {
  const settled = settledDamage(amount, cast);
  return settled === null
    ? null
    : { ...settled.expr, flat: settled.expr.flat ?? 0 };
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
): { readonly kind: "fixed"; readonly expr: DiceExpr } | null {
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
