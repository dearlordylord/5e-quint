// An action played question by question through the host's transactions, with
// the Reactions to it taken or declined. It knows nothing of how the runtime
// goes on after a Reaction.
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";

import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterId,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  requireAttackDamageDice,
  simultaneousEffectOrderFill,
  skeletonId,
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
import { discoverBattleActs } from "./battle-act-composition.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import type {
  BattleFill,
  BattleHole,
  BattleInterruptDecision,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import type { TargetFact } from "./stat-block-attack-rider.test-support.ts";
import {
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellTargetFill as spellTargetFillForTest,
} from "./unit-profile-admission-spell-fill.test-support.ts";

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
  /** The total of the action's first attack roll, when it is another. */
  readonly firstTotal?: number | undefined;
  /** Whom the first attack is at, when it isn't the one that reacts. */
  readonly firstTarget?: CombatantId;
  /** The facts that come with the attack's target. */
  readonly facts?: readonly TargetFact[];
  /**
   * What damage dice show, by their kind and number ("3d8"). Else the first of
   * a roll shows 3, and each next one 1 more.
   */
  readonly dice?: Readonly<Record<string, readonly number[]>>;
  /** Who fails the saving throw against a Reaction spell. */
  readonly spellSaver?: CombatantId;
  /** Whether that saving throw succeeds instead. */
  readonly spellWithstood?: boolean;
  /** What the table decides on a feature, by its question; else it uses it. */
  readonly decisions?: Readonly<Record<string, string>>;
  /** What the test answers itself, before any of the answers here. */
  readonly own?: (question: BattleHole) => BattleFill | undefined;
};

type AttackRollHole = Extract<BattleHole, { readonly kind: "attackRoll" }>;
type AttackRollFill = Extract<BattleFill, { readonly kind: "attackRoll" }>;

export type Act = (session: BattleRuntimeSession) => BattleSubject;

export type Play = {
  readonly session: BattleRuntimeSession;
  /** What the action consists of, each played to its end before the next. */
  readonly acts: readonly Act[];
  readonly answers: Answers;
  /** Whether the battle is saved and loaded at every question. */
  readonly savedAtQuestions: boolean;
  readonly reactions: "taken" | "declined";
  /** Who declines when the others take their Reactions. */
  readonly declines?: CombatantId | undefined;
  /** The answers that come with the act, before anything is asked. */
  readonly ahead?: readonly BattleFill[];
};

export type Question = {
  readonly question: string;
  /** The mode asked of an attack roll, "normal" when the question names none. */
  readonly rollMode?: string;
  readonly bardicInspirationOffered?: true;
};

export type Played = {
  readonly end: BattleState;
  /** The questions of the action and its Reactions, less who reacts. */
  readonly asked: readonly Question[];
  /** Who was offered a Reaction, in order, less the action's own. */
  readonly offered: readonly CombatantId[];
  /** To what each of them could react, and with what. */
  readonly choices: readonly string[];
  /** The answers to the questions, in order. */
  readonly given: readonly BattleFill[];
};

export function played(play: Play): Played {
  const asked: Question[] = [];
  const offered: CombatantId[] = [];
  const choices: string[] = [];
  const given: BattleFill[] = [];
  let rollsMade = 0;
  const end = play.acts.reduce((session, act) => {
    const subject = act(session);
    const at: Asking = { play, session, subject };
    const rolls = new Map<string, AttackRollFill>();
    const answerOf = (hole: BattleHole): BattleFill => {
      asked.push({
        question: `${hole.kind}: ${hole.label}`,
        ...(hole.kind === "attackRoll"
          ? { rollMode: hole.rollMode ?? "normal" }
          : {}),
        ...(hole.kind === "attackRoll" &&
        hole.bardicInspirationDice !== undefined
          ? { bardicInspirationOffered: true as const }
          : {}),
      });
      if (hole.kind !== "attackRoll") return answerTo(hole, at);
      // A roll is asked for again for the die that its miss lets the attacker add.
      const made =
        hole.bardicInspirationDice === undefined
          ? undefined
          : rolls.get(hole.holeId);
      const { total, firstTotal = total } = play.answers;
      const roll =
        made === undefined
          ? attackRoll(hole, rollsMade === 0 ? firstTotal : total)
          : withAddedDie(made);
      rollsMade += 1;
      rolls.set(hole.holeId, roll);
      return roll;
    };
    const answer = (hole: BattleHole): BattleFill => {
      const fill = answerOf(hole);
      given.push(fill);
      return fill;
    };
    const { outcome, state } = castThroughReactions({
      session,
      subject,
      firstFills: [...castingFacts(at), ...(play.ahead ?? [])],
      answer,
      decide: (responderId, pending) => {
        const choice = reactionOf(responderId, pending);
        const resolve = (
          selection: BattleInterruptProcedureSelection,
        ): BattleInterruptDecision => ({
          kind: "resolve",
          responderId,
          choice: selection,
        });
        if (
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "opportunityAttack"
        )
          return resolve(
            opportunityAttackProcedureSelectionForTest(
              choice,
              choice.initialHoles.map((hole) => answerTo(hole, at)),
            ),
          );
        offered.push(responderId);
        choices.push(choicesOf(responderId, pending));
        return play.reactions === "declined" || responderId === play.declines
          ? { kind: "decline", responderId }
          : resolve(taken(pending, choice, at));
      },
      ...(play.savedAtQuestions ? { reopen: reopenedCast } : {}),
    });
    if (outcome !== "settled") throw new Error(`The action is ${outcome}.`);
    return battleRuntimeSessionWithState(session, state);
  }, play.session);
  return { end: end.state, asked, offered, choices, given };
}

/** What a question comes from. */
type Asking = {
  readonly play: Play;
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
};

const choicesOf = (responderId: CombatantId, state: BattleState): string => {
  const decision = battleFrontierInterruptDecisionForState(state);
  const names = (decision?.choices ?? [])
    .filter((choice) => interruptChoiceResponderId(choice) === responderId)
    .map((choice) =>
      choice.kind === "reactionModifier"
        ? choice.modifier.kind
        : choice.subject.command,
    );
  return `${decision?.trigger}: ${names.sort().join(", ")}`;
};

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
  at: Asking,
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
        hole.kind === "targetSpatialFacts" ? [answerTo(hole, at)] : [],
      ),
    };
  if (subject.command === "releaseReadiedSpell")
    return {
      kind: "releaseReadiedSpell",
      procedureRef: subject.procedureRef,
      fills: [],
    };
  if (subject.command === "releaseReadiedAttack") {
    // The window offers a release at each creature in reach.
    const { firstTarget = targetId } = at.play.answers;
    const readied = attackActionOptionsForActor(
      at.session.state,
      subject.reactorId,
    ).find(({ procedureRef }) => procedureRef === subject.procedureRef);
    if (readied === undefined) throw new Error("Expected the readied attack.");
    return {
      kind: "releaseReadiedAttack",
      targetId: firstTarget,
      procedureRef: subject.procedureRef,
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              subject.reactorId,
              firstTarget,
              attackExecutionSelectionForOption(readied),
              movementFeet(5),
            ),
          ],
        },
      ],
    };
  }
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

const answerTo = (question: BattleHole, at: Asking): BattleFill => {
  const {
    firstTarget = targetId,
    facts = [],
    spellSaver = targetId,
    spellWithstood = false,
    dice = {},
    decisions,
    own,
  } = at.play.answers;
  const given = own?.(question);
  if (given !== undefined) return given;
  const otherTarget = firstTarget === targetId ? secondTargetId : targetId;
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
        const { attack, targetSpatialFactRequest: near } = hole;
        if (near?.kind === "cleaveSecondTargetWithin5FeetOfFirstTarget")
          return targetFill(hole, otherTarget, [
            attackTargetDistanceSpatialFact(
              attackerId,
              otherTarget,
              attackSelection(at.subject),
              movementFeet(5),
            ),
            { ...near, secondTargetId: otherTarget },
            ...damageSourceFacts(hole),
          ]);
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
        if (hole.spellTargetSpatialFactRequest !== undefined)
          return hole.spellTargetSpatialFactRequest.casterId === allyId
            ? spellTargetFillForTest(hole, "", allyId, attackerId)
            : spellTargetFill(hole, firstTarget, otherTarget);
        const weapon = spatialMeleeSpellAttackProxyTargetFill(
          hole,
          "",
          attackerId,
          firstTarget,
        );
        return {
          ...weapon,
          spatialFacts: [
            ...(weapon.spatialFacts ?? []),
            ...damageSourceFacts(hole),
          ],
        };
      },
      concentrationSavingThrow: (hole): BattleFill =>
        concentrationSavingThrowFill(hole, true),
      spellTargetList: (hole): BattleFill =>
        spellTargetListFillForTest(hole, attackerId, firstTarget),
      spatialMeleeSpellAttackProxyPosition: (hole): BattleFill =>
        spatialMeleeSpellAttackProxyPositionFill({ hole }),
      movement: (hole): BattleFill =>
        movementFill(hole, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: attackerId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  at.session.state,
                  attackerId,
                  "Longsword",
                ),
              ),
            },
          ],
        }),
      damageTypeChoice: (hole): BattleFill =>
        damageTypeChoiceFill(hole, decided(hole)),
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
          "spellCastReactionRequests" in hole ? counterspellFacts(hole) : [],
      }),
      savingThrowOutcome: (hole): BattleFill => {
        const fails = (saverId: CombatantId) =>
          savingThrowOutcomeFill(hole, [
            { targetId: saverId, succeeded: false, withoutRoll: true },
          ]);
        if (!("outcomeTargeting" in hole)) return fails(targetId);
        if (hole.outcomeTargeting === "singleTarget")
          return spellWithstood
            ? savingThrowOutcomeFill(hole, [
                { targetId: spellSaver, succeeded: true, naturalD20: 18 },
              ])
            : fails(spellSaver);
        const { value, ...burst } = fails(targetId);
        return {
          ...burst,
          value: {
            ...value,
            area: { originAnchorId: targetId, affectedTargetIds: [targetId] },
          },
        };
      },
      attackDamageDisposition: (hole): BattleFill =>
        attackDamageDispositionFill(hole, { kind: "ordinaryDamage" }),
      rolledDice: (hole): BattleFill =>
        damageRollFillWithGroups(
          hole,
          diceOf(hole).map(
            ({ count, size }) =>
              dice[`${count}d${size}`] ??
              Array.from({ length: count }, (_, die) => DAMAGE_DIE + die),
          ),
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

const attackRoll = (hole: AttackRollHole, total: number) => {
  const activation =
    "ongoingFeatureActivations" in hole
      ? hole.ongoingFeatureActivations?.[0]
      : undefined;
  const rollMode =
    "forfeitsAdvantage" in hole && hole.forfeitsAdvantage
      ? "normal"
      : (activation?.rollMode ?? hole.rollMode);
  return attackRollFill(hole, {
    total,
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

/** What the first die of a damage roll shows, and each next one 1 more. */
export const DAMAGE_DIE = 3;

const diceOf = (hole: Extract<BattleHole, { readonly kind: "rolledDice" }>) =>
  "damageDice" in hole
    ? requireAttackDamageDice(hole).map(({ dice, dieSize }) => ({
        count: Number(dice),
        size: Number(dieSize),
      }))
    : [...hole.label.matchAll(/(\d+)d(\d+)/g)].map(([, dice, size]) => ({
        count: Number(dice),
        size: Number(size),
      }));

const spellTargetFill = (
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  first: CombatantId,
  next: CombatantId,
): BattleFill => {
  const leap = hole.spellLeapTargetSpatialFactRequest;
  const fill = spellTargetFillForTest(
    hole,
    "",
    attackerId,
    leap === undefined ? first : next,
  );
  return {
    ...fill,
    spatialFacts: [
      ...(fill.spatialFacts ?? []),
      ...(leap === undefined
        ? []
        : [
            {
              kind: "spellLeapTargetWithinRange" as const,
              previousTargetId: leap.previousTargetId,
              targetId: next,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(hole),
              rangeFeet: leap.rangeFeet,
            },
          ]),
      ...damageSourceFacts(hole),
    ],
  };
};

const damageSourceFacts = (
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
): readonly TargetFact[] =>
  (hole.damageTakenReactionRequests ?? []).map(
    ({ requiresVisibleSource: _sight, ...fact }) => ({
      ...fact,
      reactorCanSeeSource: true,
    }),
  );

/** The answer about the Reactions to a casting, if its act asks for it. */
const castingFacts = ({ session, subject }: Asking): readonly BattleFill[] =>
  discoverBattleActs(session)
    .filter((act) => sameBattleSubject(act.subject, subject))
    .flatMap(({ initialHoles }) => initialHoles)
    .flatMap((hole) =>
      "spellCastReactionRequests" in hole
        ? [
            {
              kind: "targetSpatialFacts",
              holeId: hole.holeId,
              spatialFacts: counterspellFacts(hole),
            },
          ]
        : [],
    );

/** Everybody who could react to the casting is near and sees the caster. */
const counterspellFacts = ({
  spellCastReactionRequests,
}: Extract<
  BattleHole,
  { readonly spellCastReactionRequests: unknown }
>): readonly TargetFact[] =>
  spellCastReactionRequests.map(
    ({ requiresVisibleCaster: _asked, ...fact }) => ({
      ...fact,
      reactorCanSeeCaster: true,
    }),
  );
