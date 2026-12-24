// An action played question by question through the host's transactions, the
// battle saved and loaded at each of them, with the Reactions to it taken or
// declined. It knows nothing of how the runtime goes on after a Reaction.
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";

import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  fighterId,
  requireAttackDamageDice,
  requireCharacterSpellProcedureRefForTest,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  skeletonId,
  spellSlotInvocationRef,
  targetFill,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  interruptChoiceResponderId,
  type BattleInterruptProcedureChoice,
  type BattleInterruptProcedureSelection,
} from "./battle-state-execution.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import type { TargetFact } from "./stat-block-attack-rider.test-support.ts";

type CharacterSeed = Parameters<typeof characterSeed>[0];
export type Seed = Omit<CharacterSeed, "initiative" | "combatantId">;

export const attackerId = fighterId;
export const targetId = wizardId;
export const secondTargetId = skeletonId;
export const allyId = combatantId("ally");

/** What the table answers. The same answers go to every play of an action. */
export type Answers = {
  /** The total of every attack roll, before a die is added to it. */
  readonly total: number;
  /** The first target of the attack, when it isn't the one that reacts. */
  readonly firstTarget?: CombatantId;
  /** The facts that come with the attack's target. */
  readonly facts?: readonly TargetFact[];
  /** Who fails the saving throw against a Reaction spell. */
  readonly spellSaver?: CombatantId;
  /** What the table decides on a feature, by its question; else it uses it. */
  readonly decisions?: Readonly<Record<string, string>>;
  /** The table's own answer to a question, before the others. */
  readonly own?: (hole: BattleHole) => BattleFill | undefined;
};

type AttackRollHole = Extract<BattleHole, { readonly kind: "attackRoll" }>;
type AttackRollFill = Extract<BattleFill, { readonly kind: "attackRoll" }>;

export type Play = {
  readonly session: BattleRuntimeSession;
  readonly subject: (state: BattleState) => BattleSubject;
  readonly answers: Answers;
  readonly reactions: "taken" | "declined";
  /** Who declines when the others take their Reactions. */
  readonly declines?: CombatantId | undefined;
  /** Told of each Reaction offered, for a play that ends in a refusal. */
  readonly onOffered?: (responderId: CombatantId) => void;
};

export type Question = {
  readonly question: string;
  /** The mode asked of an attack roll, "normal" when the question names none. */
  readonly rollMode?: string;
};

export type Played = {
  readonly end: BattleState;
  /** The questions of the action and its Reactions, less who reacts. */
  readonly asked: readonly Question[];
  /** Who was offered a Reaction, in order. */
  readonly offered: readonly CombatantId[];
};

export function played(play: Play): Played {
  const asked: Question[] = [];
  const rolls = new Map<string, AttackRollFill>();
  const answer = (hole: BattleHole): BattleFill => {
    asked.push({
      question: `${hole.kind}: ${hole.label}`,
      ...(hole.kind === "attackRoll"
        ? { rollMode: hole.rollMode ?? "normal" }
        : {}),
    });
    const own = play.answers.own?.(hole);
    if (own !== undefined) return own;
    if (hole.kind !== "attackRoll") return answerTo(hole, play);
    // A roll is asked for again for the die that its miss lets the attacker add.
    const made =
      hole.bardicInspirationDice === undefined
        ? undefined
        : rolls.get(hole.holeId);
    const roll =
      made === undefined ? attackRoll(hole, play) : withAddedDie(made);
    rolls.set(hole.holeId, roll);
    return roll;
  };
  const { outcome, windows, state } = castThroughReactions({
    session: play.session,
    subject: play.subject(play.session.state),
    answer,
    ...(play.reactions === "declined"
      ? {}
      : {
          decide: (responderId, pending) => {
            play.onOffered?.(responderId);
            return responderId === play.declines
              ? { kind: "decline", responderId }
              : {
                  kind: "resolve",
                  responderId,
                  choice: taken(
                    pending,
                    reactionOf(responderId, pending),
                    play,
                  ),
                };
          },
        }),
    reopen: reopenedCast,
  });
  if (outcome !== "settled") throw new Error(`The action is ${outcome}.`);
  return { end: state, asked, offered: windows };
}

const reactionOf = (
  responderId: CombatantId,
  state: BattleState,
): BattleInterruptProcedureChoice => {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (offered) => interruptChoiceResponderId(offered) === responderId,
  );
  if (choice === undefined) throw new Error("Expected a Reaction.");
  return choice;
};

const taken = (
  state: BattleState,
  choice: BattleInterruptProcedureChoice,
  play: Play,
): BattleInterruptProcedureSelection => {
  if (choice.kind === "reactionModifier")
    return {
      kind: "reactionRollOrDamageReduction",
      procedureRef: choice.modifier.procedureRef,
      modifierKind: choice.modifier.kind,
      fills: choice.initialHoles.map((hole) =>
        damageRollFillWithGroups(hole, [[1]]),
      ),
    };
  const { subject } = choice;
  if (subject.command === "castTriggeredReactionSpell")
    return {
      kind: "castTriggeredReactionSpell",
      procedureRef: subject.procedureRef,
      fills: choice.initialHoles.flatMap((hole) =>
        hole.kind === "targetSpatialFacts" ? [answerTo(hole, play)] : [],
      ),
    };
  if (subject.command !== "retaliationAttack")
    throw new Error(`Unexpected Reaction ${subject.command}.`);
  const selection = attackExecutionSelectionForSubjectForTest(
    characterAttackSubjectForTest(state, targetId, "Longsword"),
  );
  return {
    kind: "retaliationAttack",
    selection,
    fills: [
      {
        kind: "targetSpatialFacts",
        holeId: ATTACK_TARGET_HOLE_ID,
        spatialFacts: [
          attackTargetDistanceSpatialFact(
            targetId,
            attackerId,
            selection,
            movementFeet(5),
          ),
        ],
      },
    ],
  };
};

const answerTo = (question: BattleHole, play: Play): BattleFill => {
  const { total, firstTarget = targetId, facts = [], decisions } = play.answers;
  const decided = <Choice extends string>(hole: {
    readonly label: string;
    readonly choices: readonly Choice[];
  }): Choice => {
    const wanted = decisions?.[hole.label];
    const choice = hole.choices.find((offered) =>
      wanted === undefined ? offered !== "decline" : offered === wanted,
    );
    if (choice === undefined) throw new Error(`No choice for ${hole.label}.`);
    return choice;
  };
  return Match.value(question).pipe(
    Match.discriminators("kind")({
      targetChoice: (hole): BattleFill => {
        const { attack } = hole;
        if (attack !== undefined)
          return attackTargetFill(
            hole,
            attackerId,
            firstTarget,
            undefined,
            [...facts, ...damageSourceFacts(hole)],
            attack.targetConstraint.kind === "rangedRange"
              ? movementFeet(10)
              : movementFeet(5),
          );
        // Cleave's second target.
        const second = firstTarget === targetId ? secondTargetId : targetId;
        return targetFill(hole, second, [
          attackTargetDistanceSpatialFact(
            attackerId,
            second,
            attackSelection(play.subject(play.session.state)),
            movementFeet(5),
          ),
          {
            kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
            attackerId,
            firstTargetId: firstTarget,
            secondTargetId: second,
          },
          ...damageSourceFacts(hole),
        ]);
      },
      unitFeatureDecision: (hole): BattleFill =>
        unitFeatureDecisionFill(hole, decided(hole)),
      triggeredUseDecision: (hole): BattleFill =>
        triggeredUseDecisionFill(hole, decided(hole)),
      simultaneousEffectOrder: (hole): BattleFill =>
        simultaneousEffectOrderFill(hole),
      targetSpatialFacts: (hole): BattleFill => ({
        kind: "targetSpatialFacts",
        holeId: hole.holeId,
        spatialFacts:
          "spellBeingCast" in hole
            ? counterspellFacts(play.session, hole.spellBeingCast.casterId)
            : [],
      }),
      savingThrowOutcome: (hole): BattleFill =>
        savingThrowOutcomeFill(hole, [
          {
            targetId:
              "outcomeTargeting" in hole
                ? (play.answers.spellSaver ?? targetId)
                : targetId,
            succeeded: false,
            withoutRoll: true,
          },
        ]),
      attackDamageDisposition: (hole): BattleFill =>
        attackDamageDispositionFill(hole, { kind: "ordinaryDamage" }),
      rolledDice: (hole): BattleFill =>
        damageRollFillWithGroups(
          hole,
          "damageDice" in hole
            ? requireAttackDamageDice(hole).map(({ dice }) => threes(dice))
            : [threes(2)],
        ),
    }),
    Match.orElse(({ kind, label }) => {
      throw new Error(`Unexpected question ${kind} ${label}.`);
    }),
  );
};

const attackSelection = (subject: BattleSubject) => {
  if (subject.tag !== "action" || subject.action !== "attack")
    throw new Error("Expected an attack.");
  return attackExecutionSelectionForSubjectForTest(subject);
};

const attackRoll = (hole: AttackRollHole, { answers }: Play) => {
  const activation =
    "ongoingFeatureActivations" in hole
      ? hole.ongoingFeatureActivations?.[0]
      : undefined;
  const rollMode =
    "forfeitsAdvantage" in hole && hole.forfeitsAdvantage
      ? "normal"
      : (activation?.rollMode ?? hole.rollMode);
  return attackRollFill(hole, {
    total: answers.total,
    naturalD20: 9,
    ...(rollMode === undefined ? {} : { rollMode }),
    ...(activation === undefined
      ? {}
      : { activatedOngoingFeatureProcedureRef: activation.procedureRef }),
  });
};

const withAddedDie = (roll: AttackRollFill): AttackRollFill => ({
  ...roll,
  value: {
    ...roll.value,
    d20TestAddedDice: [
      {
        kind: "addDie",
        effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
        dieRoll: DieRollResult(4),
      },
    ],
  },
});

/** Every damage die shows 3, so that half of its damage differs from it. */
export const DAMAGE_DIE = 3;
const threes = (count: number): readonly number[] =>
  Array.from({ length: Number(count) }, () => DAMAGE_DIE);

const damageSourceFacts = (
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
): readonly TargetFact[] =>
  (hole.damageTakenReactionRequests ?? []).map(
    ({ requiresVisibleSource: _sight, ...fact }) => ({
      ...fact,
      reactorCanSeeSource: true,
    }),
  );

const counterspellFacts = (
  session: BattleRuntimeSession,
  casterId: CombatantId,
): readonly TargetFact[] =>
  session.state.combatants.has(allyId)
    ? [
        {
          kind: "spellCasterWithinReactionRange",
          reactorId: allyId,
          casterId,
          sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            allyId,
            spellSlotInvocationRef(
              "counterspell",
              3,
              "spellCastInterruptionReaction",
            ),
          ),
          rangeFeet: movementFeet(60),
          reactorCanSeeCaster: true,
        },
      ]
    : [];
