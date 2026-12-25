// The engine takes only the facts of the table that its question asked for, so
// that a question which forgot to ask shows itself at once.
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { tableFactsAskedBy, UNNAMED_FACTS } from "./asked-table-facts.ts";
import {
  attackTargetFill,
  battleId,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  movementFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import { spawnedCompanionTouchDeliveryTargetHoles } from "./companion-subjects.ts";
import {
  cureWoundsUnitId,
  fireBoltUnitId,
  massCureWoundsUnitId,
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type TargetFill = ReturnType<typeof attackTargetFill>;
type Fact = NonNullable<TargetFill["spatialFacts"]>[number];

const fight = () =>
  startBattleSessionRight({
    battleId: battleId("asked-table-facts"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });

function withoutReaction(
  session: ReturnType<typeof fight>,
  id: CombatantId,
): ReturnType<typeof fight> {
  const combatant = session.state.combatants.get(id);
  if (combatant === undefined) throw new Error(`Expected ${id}.`);
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(id, {
      ...combatant,
      reactionAvailable: false,
    }),
  });
}

/** An act of the battle, begun with no answer yet. */
function begun(
  subjectIn: (state: ReturnType<typeof fight>["state"]) => BattleSubject,
  session = fight(),
) {
  const subject = subjectIn(session.state);
  const open = needsAnswer(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
  );
  return { subject, open };
}

function needsAnswer(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${result.tag}.`);
  return result;
}
type Open = ReturnType<typeof needsAnswer>;

function holesOf({
  resolution,
}: Pick<
  Exclude<BattleRuntimeTransactionResult, { readonly tag: "defect" }>,
  "resolution"
>): readonly BattleHole[] {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "holes") throw new Error("Expected a question.");
  return frontier.holes;
}

const answer = (
  { resolution, transaction }: Pick<Open, "resolution" | "transaction">,
  subject: BattleSubject,
  ...fills: readonly BattleFill[]
) =>
  settleBattleRuntimeTransaction({
    session: resolution.session,
    transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });

const hitsGoblin = (open: Open, ...more: readonly Fact[]): TargetFill =>
  attackTargetFill(
    findHole(holesOf(open), "targetChoice"),
    fighterId,
    goblinId,
    undefined,
    more,
  );

const aFactNobodyAskedFor: Fact =
  // refused-fact: the attack's question doesn't ask for it.
  {
    kind: "helpAttackTargetWithin5Feet",
    helperId: fighterId,
    targetEnemyId: goblinId,
  };

const attacking = () => begun((state) => fighterAttackSubject(state));

describe("an answer with a fact that its question doesn't ask for", () => {
  test("is refused by the fact's name, and the question stays open", () => {
    const { subject, open } = attacking();
    const refused = answer(
      open,
      subject,
      hitsGoblin(open, aFactNobodyAskedFor),
    );
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message:
          'The question "Attack target" doesn\'t ask for helpAttackTargetWithin5Feet. Answer it without that.',
      },
    });
    if (refused.tag !== "invalid" || refused.transaction === null)
      throw new Error("Expected the open question.");
    expect(holesOf(refused)).toEqual(holesOf(open));
    expect(answer(open, subject, hitsGoblin(open)).tag).toBe("needsHoles");
  });

  test("is refused with the first answer of an act too", () => {
    const { subject, open } = attacking();
    const refused = settleBattleRuntimeTransaction({
      session: fight(),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [hitsGoblin(open, aFactNobodyAskedFor)],
      },
    });
    expect(refused.tag).toBe("invalid");
    expect(holesOf(open)).toMatchObject([{ kind: "targetChoice" }]);
    if (refused.tag !== "invalid") return;
    expect(holesOf(refused)).toEqual(holesOf(open));
    expect(refused.transaction).not.toBeNull();
  });

  test("is refused for a part of a fact that the question asks for", () => {
    const { subject, open } = attacking();
    const fill = hitsGoblin(open);
    const facts = (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "attackTargetDistance"
        ? { ...fact, attackerCover: "half" as const }
        : fact,
    );
    // The Goblin has no Blindsight.
    expect(
      answer(open, subject, { ...fill, spatialFacts: facts }),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        message: expect.stringContaining("attackTargetDistance.attackerCover"),
      },
    });
  });

  test("is refused for a report on a creature that the walk's question doesn't name", () => {
    const walksFrom = (session: ReturnType<typeof fight>) => {
      const { subject, open } = begun(
        () => ({
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "move",
        }),
        session,
      );
      return answer(
        open,
        subject,
        movementFill(findHole(holesOf(open), "movement"), {
          distanceFeet: 10,
          provokedOpportunityAttacks: [
            { reactorId: goblinId, distanceFeet: movementFeet(5) },
          ],
        }),
      );
    };
    const session = fight();
    expect(walksFrom(session).tag).toBe("needsHoles");
    expect(walksFrom(withoutReaction(session, goblinId))).toMatchObject({
      tag: "invalid",
      resolution: {
        message: expect.stringContaining(
          `an Opportunity Attack of ${goblinId}`,
        ),
      },
    });
  });
});

// SRD 5.2.1 spells.md, "Sacred Flame": "The target gains no benefit from Half
// Cover or Three-Quarters Cover for this save." Total Cover still counts.
test("a spell without an attack roll asks for its target's cover, and not for the distance", () => {
  const session = spellBattle({ cantrips: [spellRecord(sacredFlameUnitId)] });
  const { subject, initialHoles } = spellAct({
    session,
    spellId: sacredFlameUnitId,
  });
  const casts = (ruling: Partial<Extract<Fact, { kind: "spellTarget" }>>) => {
    const fill = spellTargetFill(
      findHole(initialHoles, "targetChoice"),
      sacredFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    return settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          {
            ...fill,
            spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
              fact.kind === "spellTarget" ? { ...fact, ...ruling } : fact,
            ),
          },
        ],
      },
    });
  };
  expect(casts({ cover: "half" }).tag).toBe("needsHoles");
  expect(casts({ distanceFeet: movementFeet(30) })).toMatchObject({
    tag: "invalid",
    resolution: {
      message: expect.stringContaining("spellTarget.distanceFeet"),
    },
  });
});

// SRD 5.2.1 spells.md, "Counterspell": "a creature within 60 feet of yourself".
describe.each([
  ["a cast that asks for its target", fireBoltUnitId],
  ["a cast that asks for nothing else", "blur"],
])(
  "an answer about who could cast Counterspell against %s",
  (_cast, spellId) => {
    const session = spellBattle({
      cantrips: [spellRecord(fireBoltUnitId)],
      preparedSpells: [spellRecord("blur")],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetClassLevels: [{ className: "wizard", level: 7 }],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord("counterspell")],
        spellSlots: [
          { spellLevel: 3, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
    });
    const { subject, initialHoles } = spellAct({ session, spellId });
    const hole = initialHoles.find(
      (candidate) => "spellCastReactionRequests" in candidate,
    );
    if (hole === undefined || !("spellCastReactionRequests" in hole))
      throw new Error(
        "Expected the question before the Reactions to a casting.",
      );
    // One for each of the two Spell Slots.
    const [entry, other] = hole.spellCastReactionRequests.map(
      ({ requiresVisibleCaster: _asked, ...asked }) => ({
        ...asked,
        reactorCanSeeCaster: true,
      }),
    );
    if (entry === undefined || other === undefined)
      throw new Error("Expected two entries.");
    const answers = (...spatialFacts: readonly Fact[]) =>
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            { kind: "targetSpatialFacts", holeId: hole.holeId, spatialFacts },
          ],
        },
      });

    test.each([
      ["another range", { rangeFeet: movementFeet(90) }],
      ["a creature that can't cast it", { reactorId: spellCasterId }],
      [
        "another creature's procedure",
        { sourceProcedureRef: subject.procedureRef },
      ],
    ])("is refused with %s, and can be given again", (_what, wrong) => {
      const refused = answers({ ...entry, ...wrong });
      expect(refused).toMatchObject({
        tag: "invalid",
        // The act isn't begun: only its offer lists the question.
        transaction: null,
        resolution: {
          message:
            'The question "Spell-cast Reaction facts" doesn\'t ask for a spellCasterWithinReactionRange fact that copies none of its entries. Answer it without that.',
        },
      });
      if (refused.tag === "defect") throw new Error("Expected a refusal.");
      const { frontier } = refused.resolution.envelope;
      expect(frontier.kind === "acts" ? frontier.acts : []).toContainEqual(
        expect.objectContaining({
          subject,
          initialHoles: expect.arrayContaining([hole]),
        }),
      );
      expect(answers(entry).tag).toBe("needsHoles");
    });

    test("may copy each entry, some of them or none", () => {
      for (const facts of [[entry, other], [entry], [other], []])
        expect(answers(...facts).tag).not.toBe("invalid");
    });
  },
);

test("a saved game opens with an answer that was taken before this check", () => {
  const { subject, open } = attacking();
  const aimed = needsAnswer(answer(open, subject, hitsGoblin(open)));
  const saved = structuredClone(
    Result.getOrThrow(
      retainBattleRuntimeContinuation(
        aimed.resolution.session,
        aimed.transaction,
      ),
    ),
  );
  const withFact = (fill: BattleFill): BattleFill =>
    fill.kind === "targetChoice"
      ? {
          ...fill,
          spatialFacts: [...(fill.spatialFacts ?? []), aFactNobodyAskedFor],
        }
      : fill;
  if (saved.pending === null) throw new Error("Expected the pending attack.");
  const [first, ...later] = saved.pendingReplay.operations.map((operation) =>
    operation.kind === "ordinarySubject"
      ? { ...operation, fills: operation.fills.map(withFact) }
      : operation,
  );
  if (first === undefined) throw new Error("Expected an operation.");
  expect(
    Result.isSuccess(
      restoreBattleRuntimeContinuation({
        ...saved,
        pending: {
          ...saved.pending,
          fills: saved.pending.fills.map(withFact),
        },
        pendingReplay: {
          ...saved.pendingReplay,
          operations: [first, ...later],
        },
      }),
    ),
  ).toBe(true);
});

test("a fact that its question can't name yet has a question that still doesn't", () => {
  const session = spellBattle({
    preparedSpells: [
      spellRecord(massCureWoundsUnitId),
      spellRecord(cureWoundsUnitId),
    ],
    spellSlots: [{ spellLevel: 5, count: 1 }],
  });
  const holes = [massCureWoundsUnitId, cureWoundsUnitId].flatMap((spellId) =>
    spawnedCompanionTouchDeliveryTargetHoles(
      spellAct({ session, spellId }).initialHoles,
    ),
  );
  for (const { fact, at, isNeededBy } of UNNAMED_FACTS) {
    const asking = holes.filter(isNeededBy);
    expect(asking, at).not.toEqual([]);
    for (const hole of asking)
      expect(tableFactsAskedBy(hole), at).not.toContain(fact);
  }
});
