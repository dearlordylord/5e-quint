// A readied spell is released at a target that the table places when the
// trigger occurs. A target out of the spell's range or behind Total Cover, or
// nobody to share Magic Missile's darts, ends the release (SRD 5.2.1 "Ready
// [Action]": "ignore the trigger"), as it ends a chosen Reaction attack.
import { directTargetCover } from "@dnd/shared-algebras/cover-algebra";
import type { CoverType, MovementFeet } from "@dnd/shared/types";
import type {
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleOrdinaryHole,
  BattleObjectTargetChoiceHole,
  BattleSpellTargetAllocationHole,
  BattleState,
  BattleTargetChoiceHole,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { ReadiedSpellRuntimeLaneInvocation } from "./spell-execution-facts.ts";
import {
  chainedSpellTargetHole,
  spellObjectTargetHole,
  spellTargetAllocationHole,
  spellTargetHole,
} from "./spells-holes-fills.ts";

type SingleTargetQuestion =
  | BattleTargetChoiceHole
  | BattleObjectTargetChoiceHole;
type ReadiedSpellTargetQuestion =
  | SingleTargetQuestion
  | BattleSpellTargetAllocationHole;

/**
 * The questions for the one creature or object that the released spell
 * targets, or for the creatures that share its repeated effects. An area spell
 * has none: its area can be empty.
 */
export function readiedSpellTargetQuestions(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<ReadiedSpellRuntimeLaneInvocation>,
): readonly ReadiedSpellTargetQuestion[] {
  if (invocation.procedure === "chainedSpellAttackDamage")
    return [
      chainedSpellTargetHole({
        state,
        actorId: casterId,
        invocation,
        stepIndex: 0,
        targeted: [],
      }),
    ];
  if (invocation.procedure === "spellAttackDamage")
    return [
      spellTargetHole(state, casterId, invocation),
      ...(invocation.targeting.kind === "singleCreatureOrObject"
        ? [spellObjectTargetHole(casterId, invocation)]
        : []),
    ];
  if (invocation.procedure === "repeatedDamageAllocation")
    return [spellTargetAllocationHole(state, casterId, invocation)];
  return invocation.procedure === "saveGatedDamage" &&
    invocation.targeting.kind === "singleCombatant"
    ? [spellTargetHole(state, casterId, invocation)]
    : [];
}

/** Says on a release's target question that an impossible target ends it. */
export function announcingReleaseEnd(
  hole: BattleOrdinaryHole,
  questions: readonly ReadiedSpellTargetQuestion[],
): BattleOrdinaryHole {
  if (!questions.some(({ holeId }) => holeId === hole.holeId)) return hole;
  if (hole.kind === "spellTargetAllocation")
    return {
      ...hole,
      spellTargetSpatialFactRequest: {
        ...hole.spellTargetSpatialFactRequest,
        endsReactionIfImpossible: true,
      },
    };
  if (
    hole.kind === "targetChoice" &&
    hole.spellTargetSpatialFactRequest !== undefined
  )
    return {
      ...hole,
      spellTargetSpatialFactRequest: {
        ...hole.spellTargetSpatialFactRequest,
        endsReactionIfImpossible: true,
      },
    };
  return hole.kind === "objectTargetChoice" &&
    hole.spellObjectTargetSpatialFactRequest !== undefined
    ? {
        ...hole,
        spellObjectTargetSpatialFactRequest: {
          ...hole.spellObjectTargetSpatialFactRequest,
          endsReactionIfImpossible: true,
        },
      }
    : hole;
}

/**
 * Whether the answer to the release's target question places the chosen target
 * where the spell can't reach it, or allocates the spell's effects to nobody.
 * An answer that names a creature that can't be chosen, or has no fact about
 * the target, is only wrong.
 */
export function releaseTargetIsOutOfReach(
  questions: readonly ReadiedSpellTargetQuestion[],
  answer: BattleFill | undefined,
): boolean {
  return questions.some((question) =>
    question.kind === "spellTargetAllocation"
      ? allocatesToNobody(question, answer)
      : choosesUnreachableTarget(question, answer),
  );
}

function allocatesToNobody(
  { holeId }: BattleSpellTargetAllocationHole,
  answer: BattleFill | undefined,
): boolean {
  return (
    answer?.kind === "spellTargetAllocation" &&
    answer.holeId === holeId &&
    answer.value.allocations.length === 0
  );
}

function choosesUnreachableTarget(
  question: SingleTargetQuestion,
  answer: BattleFill | undefined,
): boolean {
  const placement = chosenTargetPlacement(question, answer);
  return (
    placement !== undefined &&
    placement.facts.length > 0 &&
    placement.facts.every(
      ({ distanceFeet = 0, cover }) =>
        distanceFeet > placement.rangeFeet || directTargetCover(cover) === null,
    )
  );
}

type ChosenTargetPlacement = {
  readonly rangeFeet: MovementFeet;
  readonly facts: readonly {
    readonly distanceFeet?: MovementFeet;
    readonly cover?: CoverType;
  }[];
};

/** What the answer reports of the target it chooses, for this question's spell. */
function chosenTargetPlacement(
  question: SingleTargetQuestion,
  answer: BattleFill | undefined,
): ChosenTargetPlacement | undefined {
  if (answer === undefined || answer.holeId !== question.holeId)
    return undefined;
  if (question.kind === "targetChoice")
    return answer.kind === "targetChoice"
      ? chosenCreaturePlacement(question, answer)
      : undefined;
  return answer.kind === "objectTargetChoice"
    ? chosenObjectPlacement(question, answer)
    : undefined;
}

function chosenCreaturePlacement(
  { choices, spellTargetSpatialFactRequest: request }: BattleTargetChoiceHole,
  {
    value: targetId,
    spatialFacts = [],
  }: Extract<BattleFill, { readonly kind: "targetChoice" }>,
): ChosenTargetPlacement | undefined {
  if (request === undefined || !choices.includes(targetId)) return undefined;
  return {
    rangeFeet: request.rangeFeet,
    facts: spatialFacts
      .filter((fact) => fact.kind === "spellTarget")
      .filter(
        (fact) =>
          fact.casterId === request.casterId &&
          fact.targetId === targetId &&
          fact.sourceProcedureRef === request.sourceProcedureRef,
      ),
  };
}

function chosenObjectPlacement(
  {
    spellObjectTargetSpatialFactRequest: request,
  }: BattleObjectTargetChoiceHole,
  {
    value: objectId,
    spatialFacts,
  }: Extract<BattleFill, { readonly kind: "objectTargetChoice" }>,
): ChosenTargetPlacement | undefined {
  if (request === undefined) return undefined;
  return {
    rangeFeet: request.rangeFeet,
    facts: spatialFacts
      .filter((fact) => fact.kind === "spellObjectTarget")
      .filter(
        (fact) =>
          fact.casterId === request.casterId &&
          fact.objectId === objectId &&
          fact.sourceProcedureRef === request.sourceProcedureRef &&
          fact.rangeFeet === request.rangeFeet,
      ),
  };
}
