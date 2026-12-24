import { classLevel } from "@dnd/shared/types";
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  ANSWER_AHEAD_OF_ROLL_MESSAGE,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  attackRollFill,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  damageRollFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleFill,
  type BattleHole,
} from "./battle-state-execution.ts";
import type { BattleRuntimeSession, BattleSubject } from "./index.ts";

const inspiredId = combatantId("inspired-ally");

function pending(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${result.tag}.`);
  return result;
}
type Pending = ReturnType<typeof pending>;

function holesOf({
  resolution,
}: Pick<Pending, "resolution">): readonly BattleHole[] {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "holes") throw new Error("Expected a question.");
  return frontier.holes;
}

function questionOf<Kind extends BattleHole["kind"]>(
  open: Pick<Pending, "resolution">,
  kind: Kind,
) {
  const hole = holesOf(open).find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected a ${kind} question.`);
  return hole;
}

const select = (session: BattleRuntimeSession, subject: BattleSubject) =>
  pending(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
  );

const sender =
  (subject: BattleSubject) =>
  (
    open: Pick<Pending, "resolution" | "transaction">,
    ...fills: readonly BattleFill[]
  ) =>
    settleBattleRuntimeTransaction({
      session: open.resolution.session,
      transaction: open.transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });

const AHEAD_OF_ROLL = {
  tag: "invalid",
  resolution: { message: ANSWER_AHEAD_OF_ROLL_MESSAGE },
};

/**
 * A Monk deflects a Goblin's hit and redirects it at an ally with Heroic
 * Inspiration, whose save is asked now.
 */
function redirectedAtInspiredAlly() {
  const deflectAttacks = unitLibrary.requireUnit("monk_deflect_attacks");
  const session = startBattleSessionRight({
    battleId: battleId("answer-ahead-of-roll"),
    combatants: [
      statBlockCreatureInit({ initiative: 20 }),
      characterSeed({
        combatantId: inspiredId,
        displayName: "Inspired Ally",
        initiative: 15,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: 3 }],
        attack: null,
        resources: [monkDeflectAttacksFocusResource()],
        unitFeatures: [
          characterBattleFeatureInitForTest(deflectAttacks, [
            { className: "monk", level: classLevel(3) },
          ]),
        ],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            deflectAttacks.id,
            ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
          ),
        ],
      }),
    ],
  });
  const subject = goblinAttackSubject(session.state, "Scimitar");
  const send = sender(subject);
  const selected = select(session, subject);
  const aimed = pending(
    send(selected, targetFill(questionOf(selected, "targetChoice"), fighterId)),
  );
  const hit = pending(
    send(
      aimed,
      attackRollFill(questionOf(aimed, "attackRoll"), {
        total: 20,
        naturalD20: 15,
      }),
    ),
  );
  const { frontier } = hit.resolution.envelope;
  if (frontier.kind !== "interruptDecision")
    throw new Error("Expected the Monk's Reaction.");
  const choice = reactionModifierChoice(
    frontier.choices,
    deflectAttacks.id,
    "attackDamageReduction",
  );
  const deflected = pending(
    settleBattleRuntimeTransaction({
      session: hit.resolution.session,
      transaction: hit.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(frontier.decisionHole, {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        }),
      },
    }),
  );
  const reduced = pending(
    send(deflected, damageRollFill(questionOf(deflected, "rolledDice"), 6)),
  );
  const redirecting = pending(
    send(
      reduced,
      unitFeatureDecisionFill(
        questionOf(reduced, "unitFeatureDecision"),
        "use",
      ),
    ),
  );
  const target = questionOf(redirecting, "targetChoice");
  const saving = pending(
    send(
      redirecting,
      targetFill(target, inspiredId, [
        {
          kind: "meleeRedirectTargetWithin5Feet",
          sourceId: fighterId,
          targetId: inspiredId,
        },
      ]),
    ),
  );
  return { send, target, saving };
}

const KEEPS_ROLL = {
  kind: "decline",
  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
} as const;

describe("an answer after a roll that is asked again", () => {
  // .references/srd-5.2.1/rules-glossary.md, "Heroic Inspiration": "you can
  // expend it to reroll any die immediately after rolling it".
  test("can't decline the redirect that the save is made against, and the battle goes on", () => {
    const { send, target, saving } = redirectedAtInspiredAlly();
    const save = questionOf(saving, "savingThrowOutcome");
    const failed = { targetId: inspiredId, succeeded: false, naturalD20: 2 };
    const askedAgain = pending(
      send(saving, savingThrowOutcomeFill(save, [failed])),
    );
    expect(holesOf(askedAgain).map(({ kind }) => kind)).toEqual([
      "savingThrowOutcome",
    ]);

    const declined = send(askedAgain, {
      kind: "unitFeatureDecision",
      holeId: target.holeId,
      value: "decline",
    });
    expect(declined).toMatchObject(AHEAD_OF_ROLL);

    const kept = pending(
      send(
        askedAgain,
        savingThrowOutcomeFill(save, [
          { ...failed, d20TestRerolls: [KEEPS_ROLL] },
        ]),
      ),
    );
    const done = send(
      kept,
      damageRollFillWithGroups(questionOf(kept, "rolledDice"), [[5, 5]]),
    );
    expect(done.tag).toBe("settled");
  });

  test("can't give the damage of a miss, together with the roll or after it", () => {
    const session = startBattleSessionRight({
      battleId: battleId("damage-ahead-of-roll"),
      combatants: [
        characterSeed({
          initiative: 20,
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(session.state);
    const send = sender(subject);
    const selected = select(session, subject);
    const aimed = pending(
      send(
        selected,
        targetFill(questionOf(selected, "targetChoice"), goblinId),
      ),
    );
    const roll = questionOf(aimed, "attackRoll");
    const kept = (
      rolled: Extract<BattleFill, { kind: "attackRoll" }>,
    ): BattleFill => ({
      ...rolled,
      value: { ...rolled.value, d20TestRerolls: [KEEPS_ROLL] },
    });
    const hit = pending(
      send(aimed, kept(attackRollFill(roll, { total: 25, naturalD20: 15 }))),
    );
    const damage = damageRollFill(questionOf(hit, "rolledDice"), 3);
    const miss = attackRollFill(roll, { total: 3, naturalD20: 2 });

    const together = send(aimed, miss, damage);
    expect(together).toMatchObject(AHEAD_OF_ROLL);
    const askedAgain = pending(send(aimed, miss));
    expect(questionOf(askedAgain, "attackRoll")).toHaveProperty(
      "heroicInspirationRerolls",
    );
    expect(send(askedAgain, damage)).toMatchObject(AHEAD_OF_ROLL);

    expect(send(askedAgain, kept(miss)).tag).toBe("settled");
  });
});
