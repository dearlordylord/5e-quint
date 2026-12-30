// A Paladin hits a Wizard who knows Shield and Counterspell. Whether the Wizard
// sees the Paladin cast Divine Smite is asked only once the Paladin casts it. A
// report that comes with the roll lies behind Shield's window: nobody was asked
// for it, so it can't stand for that question.
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  ANSWER_AHEAD_OF_QUESTION_MESSAGE,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleHole } from "./battle-state-execution.ts";
import { ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./index.ts";
import {
  attackRollFill,
  attackTargetFill,
  interruptDecisionFill,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  divineSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  counterspellTargetSpellcasting,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import type { BattleFill } from "./unit-profile-admission.test-support.ts";

type Pending = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;

function pending(result: BattleRuntimeTransactionResult): Pending {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${result.tag}.`);
  return result;
}

const holesOf = ({ resolution }: Pending): readonly BattleHole[] => {
  const { frontier } = resolution.envelope;
  return frontier.kind === "holes" ? frontier.holes : [frontier.decisionHole];
};

function question<Kind extends BattleHole["kind"]>(open: Pending, kind: Kind) {
  const hole = holesOf(open).find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected a ${kind} question.`);
  return hole;
}

/** The Paladin aims at the Wizard, and the attack roll is asked now. */
function aimedAtWizard() {
  const counterspells = counterspellTargetSpellcasting();
  const battle = spellBattle({
    preparedSpells: [spellRecord(divineSmiteUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    targetSpellcasting: {
      ...counterspells,
      preparedSpells: [...counterspells.preparedSpells, spellRecord("shield")],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    },
  });
  const session = battleRuntimeSessionForTest(battle);
  const subject = weaponAttackSubject(session, "Longsword");
  const begun = pending(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
  );
  const answers = (open: Pending, ...fills: readonly BattleFill[]) =>
    settleBattleRuntimeTransaction({
      session: open.resolution.session,
      transaction: open.transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });
  const aimed = pending(
    answers(
      begun,
      attackTargetFill(
        question(begun, "targetChoice"),
        spellCasterId,
        spellTargetId,
      ),
    ),
  );
  return { aimed, answers };
}

const NOBODY_SEES_THE_CASTING = {
  kind: "targetSpatialFacts",
  holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  spatialFacts: [],
} as const satisfies BattleFill;

const hits = (aimed: Pending) =>
  attackRollFill(question(aimed, "attackRoll"), { total: 25, naturalD20: 15 });

test("refuses an answer that lies behind the Reaction window its roll opens, and keeps the roll's question open", () => {
  const { aimed, answers } = aimedAtWizard();
  const together = answers(aimed, hits(aimed), NOBODY_SEES_THE_CASTING);
  expect(together).toMatchObject({
    tag: "invalid",
    resolution: {
      reason: "invalidFill",
      message: ANSWER_AHEAD_OF_QUESTION_MESSAGE,
      envelope: { frontier: { kind: "holes", holes: holesOf(aimed) } },
    },
  });
  expect(together).toHaveProperty("transaction", aimed.transaction);
});

test("asks who sees the smite cast, once Shield is declined and the Paladin casts it", () => {
  const { aimed, answers } = aimedAtWizard();
  const window = pending(answers(aimed, hits(aimed)));
  const struck = pending(
    settleBattleRuntimeTransaction({
      session: window.resolution.session,
      transaction: window.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(question(window, "interruptDecision"), {
          kind: "decline",
          responderId: spellTargetId,
        }),
      },
    }),
  );
  const { holeId } = question(struck, "triggeredUseDecision");
  const casting = pending(
    answers(struck, { kind: "triggeredUseDecision", holeId, value: "use" }),
  );
  expect(holesOf(casting)).toMatchObject([
    {
      kind: "targetSpatialFacts",
      holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spellBeingCast: { casterId: spellCasterId },
    },
  ]);
});
