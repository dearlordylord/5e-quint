// A Fighter hits a first creature with a Greataxe, then turns Cleave or Horde
// Breaker on others beside it, one host message at a time. Every creature can be
// under Resistance against Slashing, whose d4 its question asks for
// (spells.md:4632), and the Fighter under Ray of Enfeeblement, whose d8 comes
// before it (spells.md:4499).
import { movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  simultaneousEffectOrderFill,
  skeletonId,
  startBattleSessionRight,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleInterruptDecision,
  BattleRuntimeSession,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import { reopenedCast } from "./spell-cast-reactions.test-support.ts";
import {
  withResistanceEffect,
  withSyntheticConcentration,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const FIRST = goblinId;
export const SECOND = skeletonId;
export const THIRD = wizardId;
export const HIT_POINTS = 30;
/** What the weapon's die, the Ray's d8 and each creature's d4 show. */
export const WEAPON_DIE = 8;
export const RAY_DIE = 3;
export const RESISTANCE_DIE = 2;
export const HIT = { total: 15, naturalD20: 10 } as const;
export const MISS = { total: 3, naturalD20: 2 } as const;

export type FollowUpUse = "Cleave" | "Horde Breaker";
type Rolled = typeof HIT | typeof MISS;

type FollowUpBattle = {
  readonly uses: readonly FollowUpUse[];
  readonly wards?: readonly CombatantId[];
  readonly ray?: true;
  readonly concentrating?: CombatantId;
  /** The creature that has this Reaction spell. */
  readonly reactor?: {
    readonly id: CombatantId;
    readonly spell: "shield" | "hellish_rebuke";
  };
  readonly secondHitPoints?: number;
  /** A flat weapon's damage, like the Blowgun's, takes no damage roll. */
  readonly flatDamage?: number;
  /** The first creature has the turn, and its move provokes the Fighter. */
  readonly provokes?: true;
};

function greataxe(flatDamage: number | undefined) {
  const attack = testGreataxeAttack();
  return flatDamage === undefined
    ? attack
    : {
        ...attack,
        weapon: {
          ...attack.weapon,
          damage: {
            kind: "flat" as const,
            amount: flatDamage,
            damageType: attack.weapon.damage.damageType,
          },
        },
      };
}

export function followUpBattle(input: FollowUpBattle): BattleRuntimeSession {
  const { uses, wards = [], reactor } = input;
  const beside = (id: CombatantId, initiative: number, hp = HIT_POINTS) =>
    characterSeed({
      combatantId: id,
      displayName: String(id),
      initiative,
      currentHp: hp,
      maxHp: HIT_POINTS,
      attack: null,
      ...(reactor?.id === id
        ? {
            classLevels: [{ className: "wizard" as const, level: 3 }],
            spellcasting: wizardSpellcasting({
              preparedSpells: [spellRecord(reactor.spell)],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            }),
          }
        : {}),
    });
  const session = startBattleSessionRight({
    battleId: battleId("follow-up-attack-table"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [
          ...(uses.includes("Cleave") ? masteryCleaveUnitRefs() : []),
          ...(uses.includes("Horde Breaker")
            ? [huntersPreyUnitRef("hordeBreaker")]
            : []),
        ],
        ...(uses.includes("Cleave")
          ? { weaponMasteries: greataxeWeaponMasterySelections() }
          : {}),
        attack: greataxe(input.flatDamage),
        currentHp: HIT_POINTS,
        maxHp: HIT_POINTS,
      }),
      beside(FIRST, input.provokes === true ? 25 : 10),
      beside(SECOND, 9, input.secondHitPoints),
      beside(THIRD, 8),
    ],
  });
  const warded = wards.reduce(
    (state, id) => withResistanceEffect(state, id, "slashing", false),
    session.state,
  );
  const concentrating =
    input.concentrating === undefined
      ? warded
      : withSyntheticConcentration(warded, input.concentrating);
  return battleRuntimeSessionForTest({
    ...session,
    state:
      input.ray === true
        ? battleStateWithAllocatedEffectForTest({
            state: concentrating,
            ownerId: fighterId,
            effect: {
              kind: "sourceDamageRollPenalty",
              sourceProcedureRef: battleProcedureExecutionRefForTest("ray"),
              sourceCombatantId: THIRD,
              amount: { dice: 1, dieSize: 8 },
              expiresAt: { kind: "concentration", combatantId: THIRD },
            },
          })
        : concentrating,
  });
}

type Script = {
  /** The attack rolls in order; all others hit. */
  readonly rolls?: readonly Rolled[];
  /** Whom Cleave and Horde Breaker turn to, in order. */
  readonly targets?: readonly CombatantId[];
  /** The uses that the Fighter declines. */
  readonly declines?: readonly FollowUpUse[];
  /** The order of the things that happen at the hit. */
  readonly order?: readonly string[];
};

const usePhrase = (use: FollowUpUse) => `Use ${use}`;

const questionName = (hole: BattleHole) =>
  "spellDamageReduction" in hole && hole.spellDamageReduction !== undefined
    ? `Resistance die of ${hole.spellDamageReduction.targetId}`
    : hole.label;

/** The table's true answers, each made for the question that asks it. */
function answersOf(session: BattleRuntimeSession, script: Script) {
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(session.state, "Greataxe"),
  );
  const rolls = [...(script.rolls ?? [])];
  const targets = [...(script.targets ?? [SECOND, THIRD])];
  const nearSources = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
    targetId: CombatantId,
  ) =>
    hole.damageTakenReactionRequests === undefined
      ? []
      : damageSourceFactsAsAsked(hole, {
          nearSourceId: fighterId,
          reactorIds: [FIRST, SECOND, THIRD],
          reactorSeesSource: true,
        }).filter(({ reactorId }) => reactorId === targetId);
  return (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        targetChoice: (hole): BattleFill => {
          const request = hole.targetSpatialFactRequest;
          if (request === undefined)
            return attackTargetFill(
              hole,
              fighterId,
              FIRST,
              selection,
              nearSources(hole, FIRST),
            );
          const targetId = targets.shift();
          if (targetId === undefined) throw new Error("No target is left.");
          return targetFill(hole, targetId, [
            attackTargetSpatialFact(fighterId, targetId, selection),
            secondTargetFact(request, targetId),
            ...nearSources(hole, targetId),
          ]);
        },
        attackRoll: (hole): BattleFill =>
          attackRollFill(hole, rolls.shift() ?? HIT),
        rolledDice: (hole): BattleFill =>
          damageRollFillWithGroups(hole, [
            [
              "spellDamageReduction" in hole
                ? RESISTANCE_DIE
                : "sourceDamageRollPenalty" in hole
                  ? RAY_DIE
                  : WEAPON_DIE,
            ],
          ]),
        unitFeatureDecision: (hole): BattleFill =>
          unitFeatureDecisionFill(
            hole,
            script.declines?.map(usePhrase).includes(hole.label) === true
              ? "decline"
              : "use",
          ),
        simultaneousEffectOrder: (hole): BattleFill =>
          simultaneousEffectOrderFill(hole, script.order),
        concentrationSavingThrow: (hole): BattleFill =>
          concentrationSavingThrowFill(hole, true),
        movement: (hole): BattleFill =>
          movementFill(hole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: fighterId,
                distanceFeet: movementFeet(5),
                ...selection,
              },
            ],
          }),
      }),
      Match.orElse(({ kind, label }) => {
        throw new Error(`Unexpected question ${kind} ${label}.`);
      }),
    );
}

/** What a message to the battle came to. */
type Sent =
  | { readonly tag: "taken" }
  | { readonly tag: "settled" }
  | { readonly tag: "refused"; readonly message: string };

/** The host's side of one act of the Fighter, or of the move that provokes it. */
export function followUpTable(
  initial: BattleRuntimeSession,
  script: Script & {
    /** Saves the battle and opens it again after each message. */
    readonly reopens?: boolean;
    readonly subject?: BattleSubject;
  } = {},
) {
  type Transaction = Parameters<typeof submitToBattle>[1];
  type Operation = Parameters<typeof submitToBattle>[2];
  type Result = ReturnType<typeof submitToBattle>;
  type Frontier = Extract<
    Result,
    { readonly tag: "needsHoles" }
  >["resolution"]["envelope"]["frontier"];
  let session = initial;
  let transaction: Transaction = null;
  let frontier: Frontier | null = null;
  let subject =
    script.subject ?? fighterAttackSubject(initial.state, "Greataxe");
  const answerTo = answersOf(initial, script);
  const submit = (operation: Operation): Sent => {
    const result = submitToBattle(session, transaction, operation);
    if (result.tag === "invalid")
      return { tag: "refused", message: result.resolution.message };
    if (result.tag === "defect") throw new Error("Expected no defect.");
    if (result.tag === "settled") {
      ({ session } = result);
      transaction = null;
      frontier = null;
      return { tag: "settled" };
    }
    ({ frontier } = result.resolution.envelope);
    const pending = {
      session: result.resolution.session,
      transaction: result.transaction,
    };
    ({ session, transaction } =
      script.reopens === true ? reopenedCast(pending) : pending);
    if (frontier.kind === "holes") subject = frontier.replaySubject;
    return { tag: "taken" };
  };
  const send = (...fills: readonly BattleFill[]): Sent =>
    submit({ kind: "ordinarySubject", subject, fills });
  const question = (): BattleHole => {
    if (frontier?.kind !== "holes")
      throw new Error(`Expected a question, got ${frontier?.kind}.`);
    return frontier.holes[0];
  };
  const decide = (
    choose: (
      choices: Extract<
        Frontier,
        { readonly kind: "interruptDecision" }
      >["choices"],
      responderId: CombatantId,
    ) => BattleInterruptDecision,
  ): Sent => {
    if (frontier?.kind !== "interruptDecision")
      throw new Error(`Expected a Reaction window, got ${frontier?.kind}.`);
    const { choices, decisionHole } = frontier;
    const [responderId] = decisionHole.eligibleResponders;
    if (responderId === undefined) throw new Error("Expected a responder.");
    return submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(decisionHole, choose(choices, responderId)),
    });
  };
  send();
  return {
    send,
    /** The question that is open, by its name. */
    asks: () => questionName(question()),
    isAtWindow: () => frontier?.kind === "interruptDecision",
    /** The right answer to the open question, which is not sent yet. */
    answer: () => answerTo(question()),
    /** Answers up to this question, or to a Reaction window or the end. */
    playTo: (name?: string) => {
      const asked: string[] = [];
      const answers: BattleFill[] = [];
      while (
        frontier?.kind === "holes" &&
        (name === undefined || questionName(question()) !== name)
      ) {
        const answer = answerTo(question());
        asked.push(questionName(question()));
        answers.push(answer);
        const sent = send(answer);
        if (sent.tag === "refused") throw new Error(sent.message);
        if (asked.length > 24) throw new Error(`Asked again: ${asked.at(-1)}.`);
      }
      return { asked, answers };
    },
    /** Nobody takes the Reaction. */
    declines: () =>
      decide((_, responderId) => ({ kind: "decline", responderId })),
    /** The Fighter takes the Opportunity Attack. */
    takesOpportunityAttack: () =>
      decide((choices, responderId) => {
        const [choice] = choices;
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "opportunityAttack"
        )
          throw new Error("Expected an Opportunity Attack.");
        return {
          kind: "resolve",
          responderId,
          choice: opportunityAttackProcedureSelectionForTest(choice, []),
        };
      }),
    lost: (id: CombatantId) =>
      Number(initial.state.combatants.get(id)?.hp) -
      Number(session.state.combatants.get(id)?.hp),
    wardIsUsed: (id: CombatantId) =>
      session.state.combatants
        .get(id)
        ?.activeEffects.some(
          (effect) =>
            effect.kind === "spellDamageReduction" && effect.usedThisTurn,
        ),
  };
}
