// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
//
// The damage rolls a lasting spell makes after its casting: an area's damage
// to a creature inside it, damage at the start or end of a creature's turn.
// The spell's own dice take the modifiers its caster can add, and the caster's
// curses on the creatures it damages add their own dice after them.
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { DamageType } from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";

import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleRolledDiceFill,
  BattleSourceDamageRollPenaltyRollHole,
  BattleSpellDamageReductionRollHole,
  BattleState,
  SpellDamageReductionRoll,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageRollAdjustmentRefusal,
  addDamageAmountForType,
  applySourceDamageRollPenaltyFromRolls,
  applySpellDamageReductionFromRolls,
  availableSpellDamageReduction,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  type DamageTaken,
  isLoweringDieRollFill,
  LOWERING_DIE_MISMATCH,
  type SpellDamageReductionConsumption,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  spellDamageReductionRollHole,
} from "./damage-helpers.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type SpellCurseDamage,
  spellCurseDamageFromGroups,
  spellCurseDamageGroupsIssue,
  spellCurseDamageRiders,
  spellCurseDamageRidersForTargets,
  splitSpellDamageRoll,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { withSpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
import {
  laterSpellDamageRollAbilityModifierAmount,
  laterSpellDamageRollAbilityModifierOptions,
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
  validateLaterSpellDamageRollFill,
} from "./spell-damage-roll-ability-modifier-uses.ts";

/**
 * A lasting spell's later damage roll, and the creatures it damages. A roll
 * with no source belongs to no spell (a monster attack's damage), so it takes
 * no modifiers and no curse dice.
 */
export type LaterSpellDamageRoll = {
  readonly source: LaterSpellDamageRollSource | null;
  readonly damage: { readonly expr: DiceExpr; readonly damageType: DamageType };
  readonly targetIds: readonly CombatantId[];
};

function laterSpellCurseDamageRiders(
  state: BattleState,
  { source, targetIds }: LaterSpellDamageRoll,
): readonly SpellCurseDamageRider[] {
  return source === null
    ? []
    : spellCurseDamageRidersForTargets(
        state,
        source.sourceCombatantId,
        targetIds,
      );
}

/**
 * The roll's own groups, and its curses' groups after them. One turn's rolls
 * apply one after another, so an earlier one can end a curse a later one was
 * rolled with. So this counts the spell's own dice rather than the curses, and
 * the curse that ended takes no damage off the spell's own.
 */
function splitLaterSpellDamageRoll(
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): ReturnType<typeof splitSpellDamageRoll> {
  let ownDice = 0;
  let ownGroups = 0;
  for (const group of fill.value) {
    if (ownDice >= damageRoll.damage.expr.dice) break;
    ownDice += group.results.length;
    ownGroups += 1;
  }
  return splitSpellDamageRoll(fill, ownGroups);
}

/** The damage roll's hole, with the modifiers and curse dice it takes. */
export function laterSpellDamageRollHole<
  Hole extends Parameters<typeof withSpellDamageRollAbilityModifierOptions>[0] &
    Parameters<typeof withSpellCurseDamageRiders>[0],
>(state: BattleState, damageRoll: LaterSpellDamageRoll, hole: Hole): Hole {
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(
      hole,
      laterSpellDamageRollAbilityModifierOptions(
        state,
        damageRoll.source,
        damageRoll.damage.damageType,
      ),
    ),
    laterSpellCurseDamageRiders(state, damageRoll),
  );
}

/**
 * Damage a lasting spell deals later in an amount it fixes (Guardian of
 * Faith's 20). No damage roll means no modifier to a roll, so the caster's
 * curses on the creature are the only dice.
 */
export type LaterFixedSpellDamage = {
  readonly sourceCombatantId: CombatantId;
  readonly targetId: CombatantId;
  readonly damage: { readonly amount: number; readonly damageType: DamageType };
};

/** Why a fill doesn't match the curse dice a lasting spell's fixed damage takes. */
export function laterFixedSpellDamageIssue(
  state: BattleState,
  { sourceCombatantId, targetId }: LaterFixedSpellDamage,
  fill: BattleRolledDiceFill,
): string | null {
  return spellCurseDamageGroupsIssue(
    fill.value,
    spellCurseDamageRiders(state, sourceCombatantId, targetId),
  );
}

type LaterFixedSpellDamageInput = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly fixedDamage: LaterFixedSpellDamage;
  readonly curseFill: BattleRolledDiceFill | null;
  readonly afterSave: (damage: number) => number;
};

/** What the spell deals after the save, and its curses' damage, by type. */
function laterFixedSpellDamageByType(input: LaterFixedSpellDamageInput) {
  const { state, fixedDamage, curseFill } = input;
  const dealt = input.afterSave(fixedDamage.damage.amount);
  const curseDamage =
    curseFill === null
      ? []
      : spellCurseDamageFromGroups(
          curseFill.value,
          spellCurseDamageRiders(
            state,
            fixedDamage.sourceCombatantId,
            fixedDamage.targetId,
          ),
        );
  return {
    dealt,
    damageByType: damageByTypeWithCurseDamage(
      state,
      addDamageAmountForType(new Map(), fixedDamage.damage.damageType, dealt),
      curseDamage,
    ),
  };
}

/**
 * What a lasting spell's fixed damage comes to after the creature's save: what
 * the spell deals, and what the creature takes of that and of the curses'
 * damage, less the die of its Resistance spell when one of the rolls is that
 * die. Its defences change only what it takes (ASSUMPTIONS.md A146).
 */
export function laterFixedSpellDamageAmounts(
  input: LaterFixedSpellDamageInput & {
    readonly reductionRolls: readonly BattleRolledDiceFill[];
  },
): { readonly dealt: number; readonly taken: LoweredDamageTaken } {
  const { dealt, damageByType } = laterFixedSpellDamageByType(input);
  return {
    dealt,
    taken: loweredDamageTaken(
      { state: input.state, target: input.target, damageByType },
      input.reductionRolls,
    ),
  };
}

/** The die of the creature's Resistance spell against a lasting fixed damage. */
export function laterFixedSpellDamageReductionStep(
  input: LaterFixedSpellDamageInput & { readonly fills: readonly BattleFill[] },
): LaterSpellDamageReductionStep {
  return spellDamageReductionStep(
    {
      state: input.state,
      target: input.target,
      damageByType: laterFixedSpellDamageByType(input).damageByType,
    },
    input.fills,
  );
}

/** Why a later damage roll's fill doesn't match its hole. */
export function laterSpellDamageRollIssue(
  state: BattleState,
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): string | null {
  const { ownRoll, curseGroups } = splitLaterSpellDamageRoll(damageRoll, fill);
  return (
    validateLaterSpellDamageRollFill(
      state,
      damageRoll.source,
      damageRoll.damage,
      ownRoll,
    ) ??
    spellCurseDamageGroupsIssue(
      curseGroups,
      laterSpellCurseDamageRiders(state, damageRoll),
    )
  );
}

/**
 * Why one of a turn's later damage rolls doesn't match its hole, checked in
 * order with each earlier roll's modifiers recorded for its casting, so two
 * rolls of one casting can't both take a feature's modifier.
 */
export function laterSpellDamageRollsIssue(
  state: BattleState,
  rolls: readonly {
    readonly damageRoll: LaterSpellDamageRoll;
    readonly fill: BattleRolledDiceFill;
  }[],
): string | null {
  let checked = state;
  for (const { damageRoll, fill } of rolls) {
    const issue = laterSpellDamageRollIssue(checked, damageRoll, fill);
    if (issue !== null) return issue;
    checked = stateWithLaterSpellDamageRollAbilityModifierUses(
      checked,
      damageRoll.source,
      fill,
    );
  }
  return null;
}

/**
 * What a later damage roll comes to before any save: the spell's own damage,
 * and each curse's extra damage to its creature.
 */
export function laterSpellRolledDamage(
  state: BattleState,
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): {
  readonly rolledDamage: number;
  readonly curseDamage: readonly SpellCurseDamage[];
} {
  const { source, damage } = damageRoll;
  const { ownRoll, curseGroups } = splitLaterSpellDamageRoll(damageRoll, fill);
  return {
    rolledDamage:
      rolledDiceTotal(ownRoll.value) +
      (damage.expr.flat ?? 0) +
      laterSpellDamageRollAbilityModifierAmount(
        state,
        source,
        damage.damageType,
        fill,
      ),
    curseDamage: spellCurseDamageFromGroups(
      curseGroups,
      laterSpellCurseDamageRiders(state, damageRoll),
    ),
  };
}

type LaterSpellDamageInput = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageRoll: LaterSpellDamageRoll;
  readonly fill: BattleRolledDiceFill;
  readonly afterSave?: (rolledDamage: number) => number;
};

/**
 * The 1d8 that a caster under Ray of Enfeeblement subtracts from its spell's
 * damage roll (spells.md:4499): its question, and the roll less the die when
 * the die is among the rolls.
 */
function sourceDamageRollPenalty(
  input: LaterSpellDamageInput,
  rolls: readonly BattleRolledDiceFill[],
) {
  const { state, damageRoll, fill } = input;
  const source =
    damageRoll.source === null
      ? undefined
      : state.combatants.get(damageRoll.source.sourceCombatantId);
  const { damageType } = damageRoll.damage;
  const own = addDamageAmountForType(
    new Map(),
    damageType,
    laterSpellRolledDamage(state, damageRoll, fill).rolledDamage,
  );
  const { roll, result } = applySourceDamageRollPenaltyFromRolls(
    source,
    own,
    fill.holeId,
    rolls,
  );
  return {
    hole: sourceDamageRollPenaltyRollHoleForDamageRoll(
      source,
      own,
      fill.holeId,
    ),
    roll,
    result,
    rolledDamage: (result.tag === "ok" ? result.damageByType : own).get(
      damageType,
    ),
  };
}

/** Damage the creature takes, and the Resistance spell it used on it. */
export type LoweredDamageTaken = DamageTaken & {
  readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
};

/**
 * The damage a later damage roll deals to the one creature it damages, before
 * the creature's own defences. Its save changes the spell's own damage and
 * leaves the curses' alone.
 */
function laterSpellDamageByType(
  input: LaterSpellDamageInput,
  rolls: readonly BattleRolledDiceFill[],
) {
  const { state, damageRoll, afterSave } = input;
  const { curseDamage } = laterSpellRolledDamage(state, damageRoll, input.fill);
  const rolledDamage = sourceDamageRollPenalty(input, rolls).rolledDamage ?? 0;
  return damageByTypeWithCurseDamage(
    state,
    addDamageAmountForType(
      new Map(),
      damageRoll.damage.damageType,
      afterSave === undefined ? rolledDamage : afterSave(rolledDamage),
    ),
    curseDamage,
  );
}

/** Damage of each type that comes to one creature, before its defences. */
type IncomingDamage = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageByType: ReadonlyMap<DamageType, number>;
};

const incomingLaterSpellDamage = (
  input: LaterSpellDamageInput,
  rolls: readonly BattleRolledDiceFill[],
): IncomingDamage => ({
  state: input.state,
  target: input.target,
  damageByType: laterSpellDamageByType(input, rolls),
});

/**
 * The question for the die, for this turn only. The spell helps once per turn
 * (spells.md:4632), and one End Turn can settle the end of one turn and the
 * start of the next: each turn asks its own die.
 */
const turnSpellDamageReductionRollHole =
  (state: BattleState) =>
  (reduction: SpellDamageReductionRoll): BattleSpellDamageReductionRollHole => {
    const hole = spellDamageReductionRollHole(reduction);
    const key = `${hole.holeId}:turn:${state.initiative.round}:${currentActorId(state)}`;
    return {
      ...hole,
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
    };
  };

function spellDamageReductionHoleFor(
  input: IncomingDamage,
): BattleSpellDamageReductionRollHole | null {
  const reduction = availableSpellDamageReduction(
    input.target,
    input.damageByType,
  );
  return reduction === null
    ? null
    : turnSpellDamageReductionRollHole(input.state)(reduction);
}

/**
 * The dice that lower a later damage among a turn's or a move's answers: the
 * Ray of Enfeeblement 1d8 of the damage's source and the Resistance die of the
 * creature it damages.
 */
export function spellDamageReductionRolls(
  fills: readonly BattleFill[],
): readonly BattleRolledDiceFill[] {
  return fills.filter(isLoweringDieRollFill);
}

/** The die for this damage among the rolls, applied, else asked for. */
const appliedSpellDamageReduction = (
  input: IncomingDamage,
  reductionRolls: readonly BattleRolledDiceFill[],
) =>
  applySpellDamageReductionFromRolls(
    input.target,
    input.damageByType,
    reductionRolls,
    turnSpellDamageReductionRollHole(input.state),
  );

/** What the creature takes: less the die, when it is among the rolls. */
function loweredDamageTaken(
  input: IncomingDamage,
  reductionRolls: readonly BattleRolledDiceFill[],
): LoweredDamageTaken {
  const { result: reduced } = appliedSpellDamageReduction(
    input,
    reductionRolls,
  );
  return reduced.tag === "ok"
    ? {
        ...damageTakenByTarget(
          input.state,
          reduced.target,
          reduced.damageByType,
        ),
        spellDamageReductionConsumption: reduced.consumption,
      }
    : {
        ...damageTakenByTarget(input.state, input.target, input.damageByType),
        spellDamageReductionConsumption: { kind: "none" },
      };
}

/**
 * Where a later damage stands with the dice that lower it, an enfeebled
 * source's 1d8 and then the creature's Resistance spell: nothing to ask, a die
 * still to ask, a wrong die, or the dice answered.
 */
export type LaterSpellDamageReductionStep =
  | { readonly tag: "none"; readonly holes: readonly [] }
  | { readonly tag: "needsHole"; readonly hole: LoweringDieHole }
  | {
      readonly tag: "invalid";
      readonly hole: LoweringDieHole;
      readonly issue: string;
    }
  | {
      readonly tag: "answered";
      readonly holes: readonly [LoweringDieHole, ...LoweringDieHole[]];
    };

/** A die that lowers a later damage: the source's 1d8 or the creature's d4. */
export type LoweringDieHole =
  | BattleSourceDamageRollPenaltyRollHole
  | BattleSpellDamageReductionRollHole;

/**
 * The die that the creature's Resistance spell rolls against this damage, if
 * the spell protects it from the damage's type and it hasn't used the spell
 * this turn (spells.md:4632).
 */
function spellDamageReductionStep(
  input: IncomingDamage,
  fills: readonly BattleFill[],
): LaterSpellDamageReductionStep {
  const hole = spellDamageReductionHoleFor(input);
  if (hole === null) return { tag: "none", holes: [] };
  const reductionRolls = spellDamageReductionRolls(fills);
  const { roll, result } = appliedSpellDamageReduction(input, reductionRolls);
  if (roll === undefined) return { tag: "needsHole", hole };
  if (reductionRolls.filter((die) => die.holeId === hole.holeId).length > 1)
    return {
      tag: "invalid",
      hole,
      issue: "Spell damage reduction roll was filled twice.",
    };
  return result.tag === "ok"
    ? { tag: "answered", holes: [hole] }
    : {
        tag: "invalid",
        hole,
        issue: damageRollAdjustmentRefusal(result, LOWERING_DIE_MISMATCH),
      };
}

/**
 * The dice that lower a later damage roll, in turn: the source's Ray of
 * Enfeeblement 1d8 on the roll, then the creature's Resistance die on what is
 * left of it.
 */
export function laterSpellDamageReductionStep(
  input: LaterSpellDamageInput & { readonly fills: readonly BattleFill[] },
): LaterSpellDamageReductionStep {
  const rolls = spellDamageReductionRolls(input.fills);
  const penalty = sourceDamageRollPenaltyStep(input, rolls);
  if (penalty.tag === "needsHole" || penalty.tag === "invalid") return penalty;
  const reduction = spellDamageReductionStep(
    incomingLaterSpellDamage(input, rolls),
    input.fills,
  );
  if (penalty.tag === "none" || reduction.tag !== "answered")
    return reduction.tag === "none" ? penalty : reduction;
  return { tag: "answered", holes: [penalty.holes[0], reduction.holes[0]] };
}

/**
 * The source's 1d8 alone, for a damage whose creature's Resistance die another
 * damage of the same turn takes.
 */
export function laterSpellDamagePenaltyStep(
  input: LaterSpellDamageInput & { readonly fills: readonly BattleFill[] },
): LaterSpellDamageReductionStep {
  return sourceDamageRollPenaltyStep(
    input,
    spellDamageReductionRolls(input.fills),
  );
}

/** The question for the creature's Resistance die in this step, if any. */
export function spellDamageReductionHoleOf(
  step: LaterSpellDamageReductionStep,
): BattleSpellDamageReductionRollHole | undefined {
  const holes: readonly LoweringDieHole[] =
    step.tag === "answered" || step.tag === "none" ? step.holes : [step.hole];
  return holes.find(
    (hole): hole is BattleSpellDamageReductionRollHole =>
      "spellDamageReduction" in hole,
  );
}

/** The first roll for each answered die of this step. */
export function answeredLoweringDice(
  step: LaterSpellDamageReductionStep,
  rolls: readonly BattleRolledDiceFill[],
): readonly BattleRolledDiceFill[] {
  if (step.tag !== "answered") return [];
  return step.holes.flatMap((hole) => {
    const roll = rolls.find((candidate) => candidate.holeId === hole.holeId);
    return roll === undefined ? [] : [roll];
  });
}

function sourceDamageRollPenaltyStep(
  input: LaterSpellDamageInput,
  rolls: readonly BattleRolledDiceFill[],
): LaterSpellDamageReductionStep {
  const { hole, roll, result } = sourceDamageRollPenalty(input, rolls);
  if (hole === null) return { tag: "none", holes: [] };
  if (roll === undefined) return { tag: "needsHole", hole };
  if (rolls.filter((die) => die.holeId === hole.holeId).length > 1)
    return {
      tag: "invalid",
      hole,
      issue: "Source damage roll penalty roll was filled twice.",
    };
  return result.tag === "ok"
    ? { tag: "answered", holes: [hole] }
    : {
        tag: "invalid",
        hole,
        issue: damageRollAdjustmentRefusal(result, LOWERING_DIE_MISMATCH),
      };
}

/**
 * The damage a later damage roll deals to the one creature it damages: less
 * the die of its Resistance spell, when one of the rolls is that die, then
 * its own Resistance and Vulnerability.
 */
export function laterSpellDamage(
  input: LaterSpellDamageInput & {
    readonly reductionRolls: readonly BattleRolledDiceFill[];
  },
): LoweredDamageTaken {
  return loweredDamageTaken(
    incomingLaterSpellDamage(input, input.reductionRolls),
    input.reductionRolls,
  );
}
