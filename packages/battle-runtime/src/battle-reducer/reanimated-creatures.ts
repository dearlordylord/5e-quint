// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-reanimation
//
// What a spell asks before it makes creatures out of remains, and why an answer
// can't be right.
// RAW: .references/srd-5.2.1/spells.md, "Animate Dead" ("Choose a pile of bones
// or a corpse of a Medium or Small Humanoid within range. ... Each of the
// creatures must come from a different corpse or pile of bones.");
// playing-the-game.md, "Initiative" (one roll for a group of identical
// creatures). ASSUMPTIONS.md A216.

import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

import { carriedAmmunitionStockIssues } from "../ammunition-stock.ts";
import { requiredAmmunitionKinds } from "../battle-ammunition.ts";
import type {
  BattleCreatureState,
  BattleReanimatedCreatures,
  BattleReanimatedCreaturesHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellCreatureReanimation } from "../procedure-execution/spell-execution-vocabulary.ts";
import type { StatBlockCombatantTemplate } from "../stat-block-combatant-template.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import {
  combatantIdIsTaken,
  summonableCreatureTemplates,
} from "./summoned-creatures.ts";

type ReanimatedCreature = BattleReanimatedCreatures["creatures"][number];
type ReanimatedForm = BattleReanimatedCreaturesHole["forms"][number];

/** The Stat Block the battle prepared for the form of a caster's spell. */
export function reanimatedCreatureTemplate(
  state: Pick<BattleState, "combatants">,
  {
    summonerId,
    sourceProcedureRef,
    formOrdinal,
  }: {
    readonly summonerId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly formOrdinal: number;
  },
): StatBlockCombatantTemplate {
  const summoner = state.combatants.get(summonerId);
  const template =
    summoner === undefined
      ? undefined
      : summonableCreatureTemplates(summoner, sourceProcedureRef)[
          formOrdinal - 1
        ];
  /* v8 ignore start -- @preserve -- Internal invariant: the caster is in the battle, which prepared one Stat Block for each form of the spell. */
  if (template === undefined)
    throw new Error("A reanimating spell has a Stat Block for each form.");
  /* v8 ignore stop -- @preserve */
  return template;
}

export function reanimatedCreaturesHole(
  state: BattleState,
  {
    summonerId,
    sourceProcedureRef,
    reanimation: { rangeFeet, maxCreatures, forms },
  }: {
    readonly summonerId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly reanimation: SpellCreatureReanimation;
  },
): BattleReanimatedCreaturesHole {
  const key = `battle:spell:creature-reanimation:${JSON.stringify([
    summonerId,
    sourceProcedureRef,
  ])}`;
  const askedForm = (form: SpellCreatureReanimation["forms"][number]) => {
    const { mechanics, occurrences } = reanimatedCreatureTemplate(state, {
      summonerId,
      sourceProcedureRef,
      formOrdinal: form.formOrdinal,
    });
    return {
      ...form,
      initiativeModifier: mechanics.initiativeModifier,
      ammunitionKinds: requiredAmmunitionKinds(
        occurrences.attacks.map(({ attack }) => attack),
      ),
    };
  };
  const [firstForm, ...otherForms] = forms;
  return {
    kind: "reanimatedCreatures",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "The creatures made, the remains of each, and their Initiative",
    sourceProcedureRef,
    summonerId,
    rangeFeet,
    maxCreatures,
    forms: [askedForm(firstForm), ...otherForms.map(askedForm)],
    bodyChoices: combatantsOnBattlefield(state)
      .filter(bodyCanBeReanimated)
      .map(({ combatantId }) => combatantId),
    requiresTableSpatialFact: true,
  };
}

/** The corpse of a Medium or Small Humanoid. */
function bodyCanBeReanimated(combatant: BattleCreatureState): boolean {
  return (
    zeroHpLifecycleIsTerminal(combatant) &&
    battleCreatureType(combatant) === "humanoid" &&
    (combatant.size === "small" || combatant.size === "medium")
  );
}

/** Why the table's answer isn't what the spell can make, or null. */
export function reanimatedCreaturesIssue(
  state: BattleState,
  hole: BattleReanimatedCreaturesHole,
  { creatures, initiativeRolls }: BattleReanimatedCreatures,
): string | null {
  if (creatures.length > hole.maxCreatures)
    return `The spell makes at most ${hole.maxCreatures} creatures.`;
  return (
    creatures
      .map((creature) => reanimatedCreatureIssue(state, hole, creature))
      .find((found) => found !== null) ??
    repeatedCreatureIssue(creatures) ??
    initiativeRollsIssue(creatures, initiativeRolls)
  );
}

function reanimatedCreatureIssue(
  state: BattleState,
  hole: BattleReanimatedCreaturesHole,
  creature: ReanimatedCreature,
): string | null {
  const form = hole.forms.find(
    ({ formOrdinal }) => formOrdinal === creature.formOrdinal,
  );
  if (form === undefined)
    return "Each creature must be one of the spell's forms.";
  if (creature.distanceFeet > hole.rangeFeet)
    return `The remains must be within ${hole.rangeFeet} feet of the caster.`;
  if (combatantIdIsTaken(state, creature.combatantId))
    return "Another creature in the battle has the new creature's id.";
  return (
    remainsIssue(hole, form, creature.remains) ??
    ammunitionIssue(form, creature.ammunitionStocks)
  );
}

function remainsIssue(
  { bodyChoices }: BattleReanimatedCreaturesHole,
  { remains }: ReanimatedForm,
  chosen: ReanimatedCreature["remains"],
): string | null {
  if (chosen.kind === "otherRemains") return null;
  if (remains === "bones")
    return "The body of a creature that died in the battle is a corpse, not a pile of bones.";
  return bodyChoices.includes(chosen.combatantId)
    ? null
    : "The corpse must be one of the hole's bodies.";
}

function ammunitionIssue(
  { ammunitionKinds }: ReanimatedForm,
  stocks: ReanimatedCreature["ammunitionStocks"],
): string | null {
  const [carried] = carriedAmmunitionStockIssues("statBlock", stocks);
  if (carried !== undefined) return carried.message;
  const missing = ammunitionKinds.find(
    (kind) => !stocks.some(({ ammunition }) => ammunition === kind),
  );
  return missing === undefined
    ? null
    : `The creature needs an explicit ${missing} ammunition stock.`;
}

function repeatedCreatureIssue(
  creatures: ReadonlyNonEmptyArray<ReanimatedCreature>,
): string | null {
  const bodyIds = creatures.flatMap(({ remains }) =>
    remains.kind === "combatantBody" ? [remains.combatantId] : [],
  );
  if (hasRepeats(bodyIds)) return "Each creature must have its own remains.";
  return hasRepeats(creatures.map(({ combatantId }) => combatantId))
    ? "Each new creature must have its own id."
    : null;
}

function initiativeRollsIssue(
  creatures: ReadonlyNonEmptyArray<ReanimatedCreature>,
  rolls: BattleReanimatedCreatures["initiativeRolls"],
): string | null {
  const rolled = rolls.map(({ formOrdinal }) => formOrdinal);
  const made = new Set(creatures.map(({ formOrdinal }) => formOrdinal));
  return !hasRepeats(rolled) &&
    rolled.length === made.size &&
    rolled.every((formOrdinal) => made.has(formOrdinal))
    ? null
    : "Roll Initiative once for each form among the new creatures.";
}

function hasRepeats(values: readonly unknown[]): boolean {
  return new Set(values).size !== values.length;
}
