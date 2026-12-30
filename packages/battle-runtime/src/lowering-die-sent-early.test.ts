// Resistance's d4 (spells.md:4632) and Ray of Enfeeblement's d8 (spells.md:4499)
// are rolled only when the damage asks for them. One sent beside an earlier
// answer would be kept, and then every right damage roll refused, with no way to
// cancel the act.
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { DieRollResult, proficiencyBonus } from "@dnd/shared/types";
import { Match } from "effect";
import { describe, expect, test } from "vitest";
import { battlePendingActionCancellationForSession } from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  BattleHoleIdSchema,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";
import {
  battleProcedureExecutionRefForSpellHoleForTest,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  chromaticOrbUnitId,
  fireBoltUnitId,
  fireballUnitId,
  heatMetalUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  shieldUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  spellTargetFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const leapTargetId = combatantId("lowering-die-leap-target");

const EARLY_DICE = [
  "battle:spell-damage-reduction-roll:early",
  "battle:source-damage-roll-penalty-roll:early",
].map(
  (id): BattleFill => ({
    kind: "rolledDice",
    holeId: BattleHoleIdSchema.make(id),
    value: [{ results: [DieRollResult(1)] }],
  }),
);

/** The right answer of a caster who hits, and a target that fails its save. */
const answerTo = (question: BattleHole): BattleFill =>
  Match.value(question).pipe(
    Match.discriminators("kind")({
      damageTypeChoice: (hole): BattleFill =>
        damageTypeChoiceFill(hole, "fire"),
      targetChoice: (hole): BattleFill =>
        spellTargetFill(hole, "", spellCasterId, spellTargetId),
      objectTargetChoice: (hole): BattleFill =>
        spellManufacturedMetalObjectTargetFill({
          hole,
          spellId: heatMetalUnitId,
          casterId: spellCasterId,
        }),
      objectContactTargets: (hole): BattleFill =>
        spellObjectContactTargetsFill({ hole, targetIds: [spellTargetId] }),
      attackRoll: (hole): BattleFill =>
        attackRollFill(hole, { total: 14, naturalD20: 12 }),
      savingThrowOutcome: (hole): BattleFill => {
        const failed = savingThrowOutcomeFill(hole, [
          { targetId: spellTargetId, succeeded: false, withoutRoll: true },
        ]);
        return {
          ...failed,
          value: {
            ...failed.value,
            area: hole.label.includes("primary-target")
              ? {
                  originAnchorId: spellTargetId,
                  affectedTargetIds: [spellTargetId],
                }
              : {
                  kind: "pointOriginSphereSaveDamageArea",
                  originAnchor: {
                    kind: "combatant",
                    combatantId: spellCasterId,
                  },
                  affectedTargetIds: [spellTargetId],
                  objectIgnitionFacts: [],
                },
          },
        };
      },
      rolledDice: (hole): BattleFill =>
        "spellDamageReduction" in hole
          ? damageRollFillWithGroups(hole, [[1]])
          : damageRollFillWithGroups(
              hole,
              [...hole.label.matchAll(/(\d+)d\d+/g)].map(([, dice]) =>
                // The orb's d8s are all different, so that it doesn't leap.
                Array.from({ length: Number(dice) }, (_, die) => 1 + (die % 6)),
              ),
            ),
    }),
    Match.orElse(({ kind, label }) => {
      throw new Error(`Unexpected question ${kind} ${label}.`);
    }),
  );

/** With a level 3 slot, and what the dice of `answerTo` add up to. */
const SPELLS = [
  { spellId: chromaticOrbUnitId, ward: "fire", damage: 15 },
  { spellId: iceKnifeUnitId, ward: "cold", damage: 1 + 10 },
  { spellId: heatMetalUnitId, ward: "fire", damage: 6 },
  { spellId: fireballUnitId, ward: "fire", damage: 24 },
  { spellId: fireBoltUnitId, ward: "fire", damage: 1 },
  { spellId: scorchingRayUnitId, ward: "fire", damage: 4 * 3 },
] as const;

function casting(
  spellId: string,
  battle: Partial<Parameters<typeof spellBattle>[0]> = {},
) {
  const record = spellRecord(spellId);
  const session = spellBattle({
    ...(spellId === fireBoltUnitId
      ? { cantrips: [record] }
      : { preparedSpells: [record] }),
    spellSlots: [{ spellLevel: 3, count: 1 }],
    targetHp: 60,
    targetMaxHp: 60,
    ...battle,
  });
  const { subject } = spellAct({ session, spellId });
  return { session, subject };
}

const warded = (
  session: BattleRuntimeSession,
  ...ward: readonly ["fire" | "cold", boolean]
) =>
  battleRuntimeSessionForTest({
    ...session,
    state: withResistanceEffect(session.state, spellTargetId, ...ward),
  });

const isResistanceDie = ({ kind, holeId }: BattleFill) =>
  kind === "rolledDice" && holeId.includes("damage-reduction-roll");

const hpOf = (table: ReturnType<typeof battleTable>) =>
  Number(requireCombatant(table.state(), spellTargetId).hp);

/** Gives each right answer, after `before` has seen it. Returns them all. */
function playedOut(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  before: (
    table: ReturnType<typeof battleTable>,
    answer: BattleFill,
    question: BattleHole,
  ) => void = () => {},
) {
  const table = battleTable(session);
  const answers: BattleFill[] = [];
  let frontier = table.answer(subject);
  while (frontier.kind === "holes") {
    const question = frontier.holes[0];
    const answer = answerTo(question);
    before(table, answer, question);
    answers.push(answer);
    if (table.tryAnswer(subject, answer).tag === "settled") {
      table.finish(subject, answer);
      return { table, answers };
    }
    frontier = table.answer(subject, answer);
  }
  throw new Error("Expected no Reaction.");
}

describe("a die that lowers damage, sent before the damage asks for it", () => {
  test.each(SPELLS)(
    "$spellId refuses it beside each answer, and the right answers go on",
    ({ spellId, damage }) => {
      const { session, subject } = casting(spellId);
      const { table } = playedOut(session, subject, (open, answer) => {
        for (const early of EARLY_DICE) {
          // Beside the last answer nothing is kept, so it can't block.
          const result = open.tryAnswer(subject, answer, early);
          if (result.tag === "settled") continue;
          expect(result).toMatchObject({
            tag: "invalid",
            resolution: { reason: "invalidFill" },
          });
        }
      });
      expect(hpOf(table)).toBe(60 - damage);
    },
  );

  test.each(SPELLS)(
    "$spellId refuses the die of a ward that was used this turn",
    ({ spellId, ward, damage }) => {
      const { session, subject } = casting(spellId);
      const { answers } = playedOut(warded(session, ward, false), subject);
      const die = answers.find(isResistanceDie);
      if (die === undefined) throw new Error("Expected the Resistance die.");
      const { table } = playedOut(
        warded(session, ward, true),
        subject,
        (open, answer) => {
          const result = open.tryAnswer(subject, answer, die);
          expect(result.tag === "settled" || result.tag === "invalid").toBe(
            true,
          );
        },
      );
      expect(hpOf(table)).toBe(60 - damage);
    },
  );

  test("Chromatic Orb can still be cancelled after the refusal", () => {
    const { session, subject } = casting(chromaticOrbUnitId);
    const table = battleTable(session);
    const type = answerTo(
      table.hole(table.answer(subject), "damageTypeChoice"),
    );
    const refused = table.tryAnswer(subject, type, ...EARLY_DICE);
    if (refused.tag !== "invalid" || refused.transaction === null)
      throw new Error("Expected a refusal that keeps the question open.");
    expect(refused.resolution.message).toBe(
      "No open question asks for this die that lowers the damage. Send it when the damage asks for it.",
    );
    expect(
      battlePendingActionCancellationForSession(refused.transaction, session),
    ).toEqual({ kind: "available" });
  });

  test("Shield still stops an Orb whose answers were sent at once, without the die", () => {
    const { session, subject } = casting(chromaticOrbUnitId, {
      targetPreparedSpells: [spellRecord(shieldUnitId)],
    });
    const calm = casting(chromaticOrbUnitId);
    const { answers } = playedOut(warded(calm.session, "fire", false), subject);
    const table = battleTable(warded(session, "fire", false));
    const refused = table.tryAnswer(subject, ...answers);
    if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
    expect(refused.resolution.message).toBe(
      "A Reaction comes before the damage. Send the die that lowers it, Resistance's 1d4 or Ray of Enfeeblement's 1d8, when it is asked.",
    );
    const window = table.answer(subject, ...answers.slice(0, -1));
    if (window.kind !== "interruptDecision")
      throw new Error("Expected Shield to be offered.");
    const shield = window.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell",
    );
    if (
      shield?.kind !== "nestedProcedure" ||
      shield.subject.command !== "castTriggeredReactionSpell"
    )
      throw new Error("Expected Shield.");
    table.finishDecision(
      interruptDecisionFill(window.decisionHole, {
        kind: "resolve",
        responderId: spellTargetId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: shield.subject.procedureRef,
          fills: [],
        },
      }),
    );
    expect(hpOf(table)).toBe(60);
  });

  test("an Orb that leaps past a declined Shield keeps the first target's die", () => {
    const { session, subject } = casting(chromaticOrbUnitId, {
      extraTargetIds: [leapTargetId],
      extraTargetHp: 60,
      extraTargetMaxHp: 60,
      extraTargetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spellRecord(shieldUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      },
    });
    const bothWarded = battleRuntimeSessionForTest({
      ...session,
      state: withResistanceEffect(
        withResistanceEffect(session.state, spellTargetId, "fire", false),
        leapTargetId,
        "fire",
        false,
      ),
    });
    const table = battleTable(bothWarded);
    const die = (faces: readonly number[]) => {
      const hole = table.hole(frontier, "rolledDice");
      return damageRollFillWithGroups(hole, [faces]);
    };
    let frontier = table.answer(subject);
    const next = (fill: BattleFill) => {
      frontier = table.answer(subject, fill);
    };
    next(answerTo(table.hole(frontier, "damageTypeChoice")));
    next(answerTo(table.hole(frontier, "targetChoice")));
    next(answerTo(table.hole(frontier, "attackRoll")));
    next(die([4, 4, 1, 2, 3]));
    next(die([3]));
    const leap = table.hole(frontier, "targetChoice");
    const aimed = spellTargetFill(leap, "", spellCasterId, leapTargetId);
    if (leap.spellLeapTargetSpatialFactRequest === undefined)
      throw new Error("Expected a leap.");
    next({
      ...aimed,
      spatialFacts: [
        ...(aimed.spatialFacts ?? []),
        {
          kind: "spellLeapTargetWithinRange",
          targetId: leapTargetId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(leap),
          ...leap.spellLeapTargetSpatialFactRequest,
        },
      ],
    });
    next(answerTo(table.hole(frontier, "attackRoll")));
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected Shield to be offered.");
    frontier = table.decide(
      interruptDecisionFill(frontier.decisionHole, {
        kind: "decline",
        responderId: leapTargetId,
      }),
    );
    next(die([1, 2, 3, 4, 5]));
    table.finish(subject, die([2]));
    expect(hpOf(table)).toBe(60 - 14 + 3);
    expect(Number(requireCombatant(table.state(), leapTargetId).hp)).toBe(
      60 - 15 + 2,
    );
  });
});
