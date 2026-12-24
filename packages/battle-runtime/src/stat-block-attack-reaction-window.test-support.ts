// A monster's attack on a wizard whose Shield could answer the hit, played
// through the host transactions one question at a time.
import { movementFeet } from "@dnd/shared/types";
import { Match, Result } from "effect";

import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  requireAttackDamageDice,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  transactionNextAnswerForTest,
  unitFeatureDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  discoverBattleActCandidates,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import {
  monster,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** How the wizard meets the hit: with no Shield, or with one it has ready. */
export type ShieldAnswer = "none" | "declined" | "cast";
export type AttackRoute = "own turn" | "Multiattack" | "Opportunity Attack";

export type PlayedAttack = {
  readonly slug: string;
  readonly attackName: string;
  readonly route: AttackRoute;
  readonly shield: ShieldAnswer;
  /** Whether a hit that can smother the wizard does. */
  readonly smothers?: boolean;
  /** For a monster whose other sections a battle can't start with yet. */
  readonly onlyItsActions?: boolean;
  /** What the table adds to the attack's target. */
  readonly facts?: readonly TargetFact[];
};

type Settle = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Operation = Settle["operation"];
type Answer = ReturnType<typeof settleBattleRuntimeTransaction>;

/** A hit that beats the wizard's Armor Class with Shield up. */
const HIT_THROUGH_SHIELD = { total: 30, naturalD20: 15 } as const;

/** Plays the attack to its end, the battle saved and loaded at each question. */
export function playedAttack(played: PlayedAttack): {
  readonly before: BattleState;
  readonly after: BattleState;
  /** Whether the wizard was offered Shield. */
  readonly offered: boolean;
} {
  const { slug, attackName, route, shield } = played;
  const session = startBattleSessionRight({
    battleId: battleId("attack-against-shield"),
    combatants: [
      monster(
        slug,
        goblinId,
        route === "Opportunity Attack" ? 5 : 20,
        played.onlyItsActions,
      ),
      characterSeed({
        initiative: 10,
        currentHp: 500,
        maxHp: 500,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: shield === "none" ? [] : [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
    ],
  });
  let at: Pick<Settle, "session" | "transaction"> = {
    session,
    transaction: null,
  };
  let offered = false;
  const settle = (operation: Operation): Answer => {
    const result = settleBattleRuntimeTransaction({ ...at, operation });
    if (result.tag === "settled") {
      at = { session: result.session, transaction: null };
    } else if (result.tag === "needsHoles") {
      at = restored(transactionNextAnswerForTest(result));
    } else {
      throw new Error(
        "message" in result.resolution ? result.resolution.message : result.tag,
      );
    }
    return result;
  };
  const started = (subject: BattleSubject) =>
    settle({ kind: "ordinarySubject", subject, fills: [] });

  if (route === "Multiattack") started(multiattackSubject(session.state));
  const attack = statBlockAttackSubjectForTest(
    at.session.state,
    goblinId,
    attackName,
    "actions",
  );
  let asked = started(
    route === "Opportunity Attack"
      ? { tag: "runtimeCommand", actorId: fighterId, command: "move" }
      : attack,
  );
  while (asked.tag === "needsHoles") {
    const { frontier } = asked.resolution.envelope;
    if (frontier.kind === "holes") {
      const [hole] = frontier.holes;
      asked = settle({
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [
          hole.kind === "movement"
            ? movementFill(hole, {
                distanceFeet: 5,
                provokedOpportunityAttacks: [
                  {
                    reactorId: goblinId,
                    distanceFeet: movementFeet(5),
                    ...attackExecutionSelectionForSubjectForTest(attack),
                  },
                ],
              })
            : attackAnswer(hole, played),
        ],
      });
      continue;
    }
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected a question.");
    const [choice] = frontier.choices;
    if (choice?.kind !== "nestedProcedure")
      throw new Error("Expected a Reaction.");
    const reaction = Match.value(choice.subject).pipe(
      Match.when({ command: "opportunityAttack" }, () =>
        interruptDecisionFill(frontier.decisionHole, {
          kind: "resolve",
          responderId: goblinId,
          choice: opportunityAttackProcedureSelectionForTest(choice, []),
        }),
      ),
      Match.when({ command: "castTriggeredReactionSpell" }, (cast) => {
        offered = true;
        return interruptDecisionFill(
          frontier.decisionHole,
          shield === "cast"
            ? {
                kind: "resolve",
                responderId: fighterId,
                choice: {
                  kind: "castTriggeredReactionSpell",
                  procedureRef: cast.procedureRef,
                  fills: [],
                },
              }
            : { kind: "decline", responderId: fighterId },
        );
      }),
      Match.orElse(({ command }) => {
        throw new Error(`Unexpected Reaction ${command}.`);
      }),
    );
    asked = settle({ kind: "interruptDecision", fill: reaction });
  }
  return { before: session.state, after: at.session.state, offered };
}

/** The battle saved and loaded while it waits on a question. */
function restored(
  waiting: Pick<Settle, "session" | "transaction">,
): Pick<Settle, "session" | "transaction"> {
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(waiting.session, waiting.transaction),
  );
  return Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(saved)),
  );
}

function multiattackSubject(state: BattleState): BattleSubject {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  );
  if (act === undefined) throw new Error("Expected Multiattack.");
  return act.subject;
}

/** The answer to what a hit asks, with the lowest damage and a failed save. */
function attackAnswer(
  question: BattleHole,
  { facts = [], smothers = false }: PlayedAttack,
): BattleFill {
  return Match.value(question).pipe(
    Match.discriminators("kind")({
      targetChoice: (hole): BattleFill =>
        attackTargetFill(hole, goblinId, fighterId, undefined, facts),
      attackRoll: (hole): BattleFill =>
        attackRollFill(hole, {
          ...HIT_THROUGH_SHIELD,
          ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
        }),
      unitFeatureDecision: (hole): BattleFill =>
        unitFeatureDecisionFill(hole, smothers ? "use" : "decline"),
      savingThrowOutcome: (hole): BattleFill =>
        savingThrowOutcomeFill(hole, [
          { targetId: fighterId, succeeded: false, withoutRoll: true },
        ]),
      attackDamageDisposition: (hole): BattleFill =>
        attackDamageDispositionFill(hole, { kind: "ordinaryDamage" }),
    }),
    Match.orElse(
      (hole): BattleFill =>
        damageRollFillWithGroups(
          hole,
          requireAttackDamageDice(hole).map(({ dice }) =>
            Array.from({ length: Number(dice) }, () => 1),
          ),
        ),
    ),
  );
}
