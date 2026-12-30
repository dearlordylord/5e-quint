// The engine takes only the facts of the table that its question asked for, so
// that a question which forgot to ask shows itself at once.
import { movementFeet } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  tableFactsAskedBy,
  unaskedTableFactIssue,
} from "./asked-table-facts.ts";
import {
  attackRollFill,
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
import { BattleHoleSchema } from "./battle-reducer/battle-codecs.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { spawnedCompanionTouchDeliveryTargetHoles } from "./companion-subjects.ts";
import {
  cureWoundsUnitId,
  fireBoltUnitId,
  massCureWoundsUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  abilityChoiceFill,
  bonusSpellAct,
  POINT_IN_PLAIN_VIEW,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type TargetFill = ReturnType<typeof attackTargetFill>;
type Fact = NonNullable<TargetFill["spatialFacts"]>[number];

const familiarId = combatantId("familiar");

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
  {
    resolution,
    transaction,
  }: Pick<
    Extract<
      BattleRuntimeTransactionResult,
      { readonly tag: "needsHoles" | "invalid" }
    >,
    "resolution" | "transaction"
  >,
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

describe("an answer among several of one operation", () => {
  const settle = (
    subject: BattleSubject,
    start: Pick<Open, "resolution" | "transaction"> | null,
    ...fills: readonly BattleFill[]
  ) =>
    settleBattleRuntimeTransaction({
      session: start?.resolution.session ?? fight(),
      transaction: start?.transaction ?? null,
      operation: { kind: "ordinarySubject", subject, fills },
    });

  test.each(["not begun yet", "begun"])(
    "with an unasked fact, before a wrong one, leaves the act open that is %s",
    (act) => {
      const { open, subject } = attacking();
      const aimed = needsAnswer(answer(open, subject, hitsGoblin(open)));
      const hit = attackRollFill(findHole(holesOf(aimed), "attackRoll"), {
        total: 25,
        naturalD20: 15,
      });
      const refused = settle(
        subject,
        act === "begun" ? open : null,
        hitsGoblin(open, aFactNobodyAskedFor),
        { kind: "damageTypeChoice", holeId: hit.holeId, value: "fire" },
      );
      expect(refused).toMatchObject({
        tag: "invalid",
        resolution: {
          message: expect.stringContaining("helpAttackTargetWithin5Feet"),
        },
      });
      if (refused.tag !== "invalid") return;
      expect(holesOf(refused)).toEqual(holesOf(open));
      const again = needsAnswer(answer(refused, subject, hitsGoblin(open)));
      expect(holesOf(needsAnswer(answer(again, subject, hit)))).toMatchObject([
        { kind: "rolledDice" },
      ]);
    },
  );

  test("is refused for an unasked fact of its own, after one that is right", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("hex")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const { subject, initialHoles } = bonusSpellAct({
      session,
      spellId: "hex",
    });
    const target = spellTargetFill(
      findHole(initialHoles, "targetChoice"),
      "hex",
      spellCasterId,
      spellTargetId,
    );
    const casts = (...more: readonly Fact[]) =>
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            abilityChoiceFill(findHole(initialHoles, "abilityChoice"), "str"),
            {
              ...target,
              spatialFacts: [...(target.spatialFacts ?? []), ...more],
            },
          ],
        },
      });
    expect(casts().tag).toBe("settled");
    expect(casts(aFactNobodyAskedFor)).toMatchObject({
      tag: "invalid",
      resolution: {
        message: expect.stringContaining("helpAttackTargetWithin5Feet"),
      },
    });
  });
});

describe("a question that asks for a part of the facts", () => {
  test("takes of each creature's Opportunity Attack only what its own entry names", () => {
    const { open } = begun(() => ({
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "move",
    }));
    const hole = findHole(holesOf(open), "movement");
    const [reactor] = hole.opportunityAttackReactors;
    if (reactor === undefined) throw new Error("Expected the Goblin.");
    const {
      distanceFeet: _asked,
      cover: _given,
      ...sight
    } = POINT_IN_PLAIN_VIEW;
    for (const [field, other, report] of [
      ["cover", "moverSightFacts", { cover: "half" }],
      ["moverSightFacts", "cover", { moverSightFacts: sight }],
    ] as const) {
      const fill = movementFill(hole, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [
          { reactorId: goblinId, distanceFeet: movementFeet(5), ...report },
        ],
      });
      const issueWhen = (
        factRequests: (typeof reactor)["factRequests"],
      ): string | null =>
        unaskedTableFactIssue(
          {
            ...hole,
            opportunityAttackReactors: [{ ...reactor, factRequests }],
          },
          fill,
          undefined,
        );
      expect(issueWhen([{ field }])).toBeNull();
      expect(issueWhen([{ field: other }])).toContain(
        `${field} of ${goblinId}'s Opportunity Attack`,
      );
    }
  });

  test("takes the caster's view of a point only if it asks for that", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(spikeGrowthUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const { initialHoles } = spellAct({ session, spellId: spikeGrowthUnitId });
    const hole = findHole(initialHoles, "spellAreaChoice");
    const { requiresCasterSight: _asked, ...unasking } = hole;
    const fill: BattleFill = {
      kind: "spellAreaChoice",
      holeId: hole.holeId,
      value: {
        kind: "unanchoredPointOriginGroundSquareArea",
        areaId: spikeGrowthAreaId,
        casterSightFacts: POINT_IN_PLAIN_VIEW,
      },
    };
    expect(
      unaskedTableFactIssue(
        { ...hole, requiresCasterSight: true },
        fill,
        undefined,
      ),
    ).toBeNull();
    expect(unaskedTableFactIssue(unasking, fill, undefined)).toContain(
      "casterSightFacts",
    );
  });
});

// SRD 5.2.1 spells.md, "Resilient Sphere": "encloses a Large or smaller creature
// or object within range", with a Dexterity save that cover helps, and no word
// of sight, which would ask for the distance too.
test("a spell without an attack roll asks for its target's cover, and not for the distance", () => {
  const spellId = "resilient_sphere";
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: 4, count: 1 }],
  });
  const { subject, initialHoles } = spellAct({
    session,
    spellId,
    slotLevel: 4,
  });
  const casts = (ruling: Partial<Extract<Fact, { kind: "spellTarget" }>>) => {
    const fill = spellTargetFill(
      findHole(initialHoles, "targetChoice"),
      spellId,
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
            'A spellCasterWithinReactionRange fact copies none of the entries of the question "Spell-cast Reaction facts". Copy the entry of the creature that it is about.',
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

test("healing in a Sphere and a familiar's touch name their facts", () => {
  const session = spellBattle({
    preparedSpells: [
      spellRecord(massCureWoundsUnitId),
      spellRecord(cureWoundsUnitId),
    ],
    spellSlots: [{ spellLevel: 5, count: 1 }],
  });
  const [sphere] = spellAct({
    session,
    spellId: massCureWoundsUnitId,
  }).initialHoles;
  const [touch] = spawnedCompanionTouchDeliveryTargetHoles(
    spellAct({ session, spellId: cureWoundsUnitId }).initialHoles,
    familiarId,
  );
  const readBack = Schema.decodeUnknownSync(BattleHoleSchema)(
    JSON.parse(JSON.stringify(Schema.encodeSync(BattleHoleSchema)(sphere))),
  );
  expect(readBack).toEqual(sphere);
  expect([...tableFactsAskedBy(sphere)]).toContain(
    "spellTargetsInPointOriginSphere",
  );
  expect([...tableFactsAskedBy(touch)]).toEqual(
    expect.arrayContaining([
      "spawnedCompanionTouchSpellTarget",
      "spawnedCompanionTouchSpellTarget.cover",
    ]),
  );
  expect([...tableFactsAskedBy(touch)]).not.toContain("spellTarget");
});
