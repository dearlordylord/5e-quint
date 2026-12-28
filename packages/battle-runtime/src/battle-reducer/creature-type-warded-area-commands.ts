// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
//
// What the table asks of a ward against creature types: it reports the
// creatures inside, and resolves the save of a creature that would cross the
// boundary by magic.
// RAW: .references/srd-5.2.1/spells.md, "Magic Circle" ("The creature can't
// willingly enter the Cylinder by nonmagical means. If the creature tries to
// use teleportation or interplanar travel to do so, it must first succeed on a
// Charisma saving throw.").
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole,
  BattleFill,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleSavingThrowOutcome,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  reportedCreaturesIssue,
  type ReportedCreaturesIssue,
} from "./away-from-battlefield.ts";
import {
  creatureTypeWardedAreas,
  creatureTypeWardedAreasBarring,
  stateWithCreaturesInsideWard,
  stateWithReportedCreaturesInsideWard,
  type CreatureTypeWardedAreaEffect,
} from "./creature-type-warded-area.ts";
import { combatantCanTakeActions } from "./creature-state-leaves.ts";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import { spellProcedureBoundToActiveEffect } from "./spell-active-effect-binding.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";

type RuntimeCommandSubject<Command extends string> = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: Command }
>;

/** A creature can teleport on another's turn, as with a Reaction. */
export function isCreatureTypeWardedAreaCrossingSaveSubject(
  subject: BattleSubject,
): subject is RuntimeCommandSubject<"creatureTypeWardedAreaCrossingSave"> {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "creatureTypeWardedAreaCrossingSave"
  );
}

/** Why these can't be the creatures inside a ward, or undefined if they can. */
export function wardedAreaInsideIdsIssue(
  state: BattleState,
  insideIds: readonly CombatantId[],
): ReportedCreaturesIssue | undefined {
  return reportedCreaturesIssue(state, insideIds, {
    repeated: "Report each creature inside a warded area once.",
    notInBattle: "The creatures inside a warded area must be in the battle.",
    away: "The creatures inside a warded area must be on the battlefield.",
  });
}

/**
 * Record the creatures the table reports inside a ward. A creature the ward
 * bars may be among those that crossed, since something can push it across:
 * only the table knows how it came there.
 */
export function resolveCreatureTypeWardedAreaOccupantsReport(
  input: BattleResolutionInputForSubject<
    RuntimeCommandSubject<"reportCreatureTypeWardedAreaOccupants">
  >,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Reporting the creatures inside a warded area accepts no fills.",
    );
  }
  const { effectOwnerId, effectRef, insideIds } = input.subject;
  const ward = creatureTypeWardedAreas(input.state).find(
    (candidate) =>
      candidate.effectRef === effectRef &&
      candidate.sourceCombatantId === effectOwnerId,
  );
  if (ward === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The reported warded area is no longer in the battle.",
    );
  }
  const issue = wardedAreaInsideIdsIssue(input.state, insideIds);
  return issue === undefined
    ? resolvedResult(
        stateWithReportedCreaturesInsideWard(input.state, ward, insideIds),
      )
    : invalidResult(input.state, issue.reason, issue.message);
}

function crossingSave(state: BattleState, ward: CreatureTypeWardedAreaEffect) {
  const procedure = spellProcedureBoundToActiveEffect(state, ward);
  return procedure.procedure === "creatureTypeWardedArea"
    ? procedure.magicalCrossingSave
    : undefined;
}

/**
 * The wards a creature can try to cross by magic now. One that can't act tries
 * nothing: the table reports where it is once something else has moved it.
 */
function wardsCreatureCanTryToCross(
  state: BattleState,
  creatureId: CombatantId,
): readonly CreatureTypeWardedAreaEffect[] {
  return combatantCanTakeActions(state, state.combatants.get(creatureId))
    ? creatureTypeWardedAreasBarring(state, creatureId)
    : [];
}

function crossingSaveHole(
  state: BattleState,
  creatureId: CombatantId,
  ward: CreatureTypeWardedAreaEffect,
): BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole | undefined {
  const save = crossingSave(state, ward);
  /* v8 ignore start -- @preserve -- Defensive internal guard: a ward is only ever made by casting this procedure. */
  if (save === undefined) return undefined;
  /* v8 ignore stop -- @preserve */
  const key = `battle:creature-type-warded-area-crossing:${creatureId}:${ward.effectRef}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Magical crossing save",
    creatureTypeWardedAreaCrossing: {
      targetId: creatureId,
      effectRef: ward.effectRef,
      sourceProcedureRef: ward.sourceProcedureRef,
      sourceCombatantId: ward.sourceCombatantId,
      areaId: ward.areaId,
    },
    ability: save.ability,
    dc: save.dc,
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      { ability: save.ability, against: SPELL_MAGICAL_EFFECT_SOURCE },
      [creatureId],
    ),
  };
}

/** The crossing saves a creature can make now, one for each ward barring it. */
export function creatureTypeWardedAreaCrossingSaveHoles(
  state: BattleState,
  creatureId: CombatantId,
): readonly BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole[] {
  return wardsCreatureCanTryToCross(state, creatureId).flatMap(
    (ward) => crossingSaveHole(state, creatureId, ward) ?? [],
  );
}

/** Whether the creature's one save succeeded, or undefined for another fill. */
function crossingSaveSucceeded(
  fills: readonly BattleFill[],
  hole: BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole,
): boolean | undefined {
  const fill = fills.length === 1 ? fills[0] : undefined;
  if (fill?.kind !== "savingThrowOutcome" || fill.holeId !== hole.holeId) {
    return undefined;
  }
  // The save asks for no facts about the area or who is related to whom.
  if (fill.relationshipFacts !== undefined || "area" in fill.value) {
    return undefined;
  }
  return outcomeOfOnly(
    hole.creatureTypeWardedAreaCrossing.targetId,
    savingThrowOutcomesThatStand(fill.value).outcomes,
  );
}

function outcomeOfOnly(
  creatureId: CombatantId,
  outcomes: readonly BattleSavingThrowOutcome[],
): boolean | undefined {
  return outcomes.length === 1
    ? outcomes.find(({ targetId }) => targetId === creatureId)?.succeeded
    : undefined;
}

function insideIdsAfterCrossing(
  { insideIds }: CreatureTypeWardedAreaEffect,
  creatureId: CombatantId,
): readonly CombatantId[] {
  return insideIds.includes(creatureId)
    ? insideIds.filter((id) => id !== creatureId)
    : [...insideIds, creatureId];
}

/**
 * The Charisma save a barred creature makes before it teleports or travels
 * between planes across the boundary. On a success it is on the other side; on
 * a failure it stays where it is, and what it spent to try stays spent.
 */
export function resolveCreatureTypeWardedAreaCrossingSave(
  input: BattleResolutionInputForSubject<
    RuntimeCommandSubject<"creatureTypeWardedAreaCrossingSave">
  >,
): BattleResolutionResult {
  const { actorId, effectRef } = input.subject;
  const ward = wardsCreatureCanTryToCross(input.state, actorId).find(
    (candidate) => candidate.effectRef === effectRef,
  );
  const hole = ward && crossingSaveHole(input.state, actorId, ward);
  if (ward === undefined || hole === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Only a creature that can act and that a warded area bars makes its crossing save.",
    );
  }
  if (input.fills.length === 0) {
    return needsHolesResult(input.state, input.subject, [hole]);
  }
  const succeeded = crossingSaveSucceeded(input.fills, hole);
  if (succeeded === undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "A crossing save takes one saving throw outcome, of the crossing creature.",
    );
  }
  return resolvedResult(
    succeeded
      ? stateWithCreaturesInsideWard(
          input.state,
          ward,
          insideIdsAfterCrossing(ward, actorId),
        )
      : input.state,
  );
}
