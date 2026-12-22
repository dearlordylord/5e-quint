// SRD 5.2.1 classes.md. "Cutting Words": "When a creature that you can see
// within 60 feet of yourself makes a damage roll or succeeds on an ability check
// or attack roll, you can take a Reaction". "Uncanny Dodge": "When an attacker
// that you can see hits you with an attack roll, you can take a Reaction".
import { classLevel, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  abilityCheckFill,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  cuttingWordsResource,
  cuttingWordsUnit,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  hidePrerequisites,
  huntersPreyUnitRef,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionModifierReductionRollFill,
  reactionModifierUnitRef,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  uncannyDodgeUnit,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type ObserverSightSpatialFacts,
} from "./index.ts";
import {
  withBlindedCombatant,
  withInvisibleCombatant,
} from "./opportunity-attack-sight.test-support.ts";
import {
  chromaticOrbUnitId,
  fireBoltUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Sense = Parameters<typeof senseFeature>[0];
const SENSE_RANGE_FEET = 30;
const bardId = combatantId("lore-bard");

/** Cutting Words, and the sense a class feature grants, on a level 3 Bard. */
function bardFeatures(sense: Sense | undefined) {
  return {
    classLevels: [{ className: "bard", level: 3 }] as const,
    resources: [cuttingWordsResource()],
    characterUnitRefs: [
      reactionModifierUnitRef(cuttingWordsUnit().id),
      ...senseUnitRefs(sense, "bard"),
    ],
  };
}

function senseUnitRefs(sense: Sense | undefined, className: "bard" | "rogue") {
  return sense === undefined
    ? []
    : [
        {
          unit: senseFeature(sense, SENSE_RANGE_FEET, className),
          supportProfiles: [],
        },
      ];
}

function rogueFeatures(sense: Sense | undefined) {
  return {
    classLevels: [{ className: "rogue", level: 5 }] as const,
    unitFeatures: [
      characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
        { className: "rogue", level: classLevel(5) },
      ]),
    ],
    characterUnitRefs: [
      reactionModifierUnitRef(uncannyDodgeUnit().id),
      ...senseUnitRefs(sense, "rogue"),
    ],
  };
}

const LIT = {
  hasSightLine: true,
  illumination: "brightLight",
} satisfies ObserverSightLineFacts;
const DARK = {
  hasSightLine: true,
  illumination: "darkness",
} satisfies ObserverSightLineFacts;

function at(
  distanceFeet: number,
  line: ObserverSightLineFacts,
  cover: ObserverSightSpatialFacts["cover"] = "none",
): ObserverSightSpatialFacts {
  return { distanceFeet: movementFeet(distanceFeet), cover, ...line };
}

const ASKS =
  "Whether the responder sees the creature depends on a special sense: supply the choice's sightFacts.";
const UNSEEN = "The responder can't see the creature this Reaction answers.";
const OUT_OF_RANGE =
  "The sightFacts put the creature beyond this Reaction's 60 feet.";

type SightCase = {
  readonly name: string;
  readonly blinded?: true;
  readonly attackerInvisible?: true;
  readonly sense?: Sense;
  readonly sightFacts?: ObserverSightSpatialFacts;
  /** Whether the choice is offered, and whether it says it needs the facts. */
  readonly offered: "required" | "optional" | false;
  /** Why the choice is refused; absent when it goes through. */
  readonly refused?: string;
};

const SIGHT_CASES: readonly SightCase[] = [
  { name: "plain sight, no facts", offered: "optional" },
  { name: "plain sight, lit", sightFacts: at(5, LIT), offered: "optional" },
  {
    name: "Darkness",
    sightFacts: at(5, DARK),
    offered: "optional",
    refused: UNSEEN,
  },
  {
    name: "Darkness with Darkvision",
    sense: "darkvision",
    sightFacts: at(30, DARK),
    offered: "optional",
  },
  {
    name: "fog",
    sightFacts: at(5, { ...LIT, obscuredBy: "heavyObscurement" }),
    offered: "optional",
    refused: UNSEEN,
  },
  { name: "Blinded", blinded: true, offered: false },
  {
    name: "Blinded with Blindsight, place not stated",
    blinded: true,
    sense: "blindsight",
    offered: "required",
    refused: ASKS,
  },
  {
    name: "Blinded with Blindsight at its range, in the dark",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(30, DARK),
    offered: "required",
  },
  {
    name: "Blinded with Blindsight past its range",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(35, LIT),
    offered: "required",
    refused: UNSEEN,
  },
  {
    name: "Blinded with Blindsight, attacker behind Total Cover",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(5, LIT, "total"),
    offered: "required",
    refused: UNSEEN,
  },
  {
    name: "Blinded with Truesight, which needs working eyes",
    blinded: true,
    sense: "truesight",
    offered: false,
  },
  {
    name: "Blinded with Tremorsense, which isn't sight",
    blinded: true,
    sense: "tremorsense",
    offered: false,
  },
  { name: "Invisible attacker", attackerInvisible: true, offered: false },
  {
    name: "Invisible attacker with Truesight, place not stated",
    attackerInvisible: true,
    sense: "truesight",
    offered: "required",
    refused: ASKS,
  },
  {
    name: "Invisible attacker with Truesight at its range",
    attackerInvisible: true,
    sense: "truesight",
    sightFacts: at(30, LIT),
    offered: "required",
  },
  {
    name: "Invisible attacker with Truesight, no line",
    attackerInvisible: true,
    sense: "truesight",
    sightFacts: at(5, { ...LIT, hasSightLine: false }),
    offered: "required",
    refused: UNSEEN,
  },
];

/** The Goblin hits the character, who holds one of the two Reactions. */
function goblinHits(
  reaction: "Cutting Words" | "Uncanny Dodge",
  sightCase: Omit<SightCase, "name" | "offered">,
) {
  const started = startBattleSessionRight({
    battleId: battleId("battle:reaction-reduction-sight"),
    combatants: [
      statBlockCreatureInit({ initiative: 20 }),
      characterSeed({
        initiative: 10,
        ...(reaction === "Cutting Words"
          ? bardFeatures(sightCase.sense)
          : rogueFeatures(sightCase.sense)),
      }),
    ],
  });
  const blinded =
    sightCase.blinded === true
      ? withBlindedCombatant(started.state, fighterId)
      : started.state;
  const table = battleTable(
    battleRuntimeSessionForTest({
      ...started,
      state:
        sightCase.attackerInvisible === true
          ? withInvisibleCombatant(blinded, goblinId)
          : blinded,
    }),
  );
  const subject = goblinAttackSubject(table.state(), "Scimitar");
  const roll = table.hole(
    table.answer(
      subject,
      attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        goblinId,
        fighterId,
      ),
    ),
    "attackRoll",
  );
  table.answer(
    subject,
    attackRollFill(roll, {
      total: 20,
      naturalD20: 15,
      ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
    }),
  );
  return table;
}

/** The pending Reaction reduction, and the fill that takes it. */
function pendingReduction(
  table: ReturnType<typeof battleTable>,
  sightFacts?: ObserverSightSpatialFacts,
) {
  const pending = battleFrontierInterruptDecisionForState(table.state());
  const choice = pending?.choices.find(
    (candidate) => candidate.kind === "reactionModifier",
  );
  if (pending == null || choice?.kind !== "reactionModifier") return undefined;
  return {
    choice,
    take: interruptDecisionFill(pending.decisionHole, {
      kind: "resolve",
      responderId: choice.responderId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        ...(sightFacts === undefined ? {} : { sightFacts }),
        fills:
          choice.initialHoles.length === 0
            ? []
            : [reactionModifierReductionRollFill(choice, 1)],
      },
    }),
  };
}

describe.each([
  { reaction: "Cutting Words", range: { withinFeet: 60 } },
  { reaction: "Uncanny Dodge", range: {} },
] as const)("$reaction needs its user to see the attacker", (row) => {
  test.each(SIGHT_CASES)("$name", (sightCase) => {
    const table = goblinHits(row.reaction, sightCase);
    const reduction = pendingReduction(table, sightCase.sightFacts);
    expect(reduction?.choice.sightRequirement).toEqual(
      sightCase.offered === false
        ? undefined
        : { targetId: goblinId, ...row.range, sightFacts: sightCase.offered },
    );
    if (reduction === undefined) return;
    if (sightCase.refused === undefined) {
      table.hole(table.decide(reduction.take), "rolledDice");
    } else {
      expect(table.refusal(reduction.take)).toBe(sightCase.refused);
    }
    expect(table.state().combatants.get(fighterId)?.reactionAvailable).toBe(
      sightCase.refused !== undefined,
    );
  });
});

test.each([
  { reaction: "Cutting Words", distanceFeet: 60, refused: undefined },
  { reaction: "Cutting Words", distanceFeet: 65, refused: OUT_OF_RANGE },
  { reaction: "Uncanny Dodge", distanceFeet: 65, refused: undefined },
] as const)(
  "$reaction on an attacker $distanceFeet feet away: $refused",
  ({ reaction, distanceFeet, refused }) => {
    const table = goblinHits(reaction, {});
    const reduction = pendingReduction(table, at(distanceFeet, LIT));
    if (reduction === undefined) throw new Error("Expected the Reaction.");
    if (refused === undefined) {
      table.hole(table.decide(reduction.take), "rolledDice");
    } else {
      expect(table.refusal(reduction.take)).toBe(refused);
    }
  },
);

/** Plays an attack to its end, declining every Reaction to a roll or damage. */
function declinedWindows(
  initial: BattleRuntimeSession,
  start: BattleSubject,
  answer: (hole: BattleHole) => BattleFill,
): readonly string[] {
  type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
  let session = initial;
  let transaction: Input["transaction"] = null;
  let operation: Input["operation"] = {
    kind: "ordinarySubject",
    subject: start,
    fills: [],
  };
  const windows: string[] = [];
  for (let step = 0; step < 30; step += 1) {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "settled") return windows;
    if (result.tag !== "needsHoles") {
      throw new Error(
        `Expected the attack to go on: ${JSON.stringify(result)}`,
      );
    }
    session = result.resolution.session;
    transaction = result.transaction;
    const { frontier } = result.resolution.envelope;
    if (frontier.kind === "interruptDecision") {
      const { decisionHole, choices } = frontier;
      windows.push(decisionHole.trigger);
      const attack = choices.find(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "opportunityAttack",
      );
      operation = {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          decisionHole,
          attack === undefined
            ? { kind: "decline", responderId: bardId }
            : {
                kind: "resolve",
                responderId: fighterId,
                choice: opportunityAttackProcedureSelectionForTest(attack),
              },
        ),
      };
    } else {
      operation = {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [answer(frontier.holes[0])],
      };
    }
  }
  throw new Error("Expected the attack to end.");
}

/** A Blinded Bard watches the Fighter's attack. */
function watchedFighterBattle(
  sense: Sense | undefined,
  fighterInitiative: number,
): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle:reaction-reduction-sight-routes"),
    combatants: [
      characterSeed({
        initiative: fighterInitiative,
        characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
      characterSeed({
        combatantId: bardId,
        displayName: "Lore Bard",
        initiative: 5,
        attack: null,
        ...bardFeatures(sense),
      }),
    ],
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: withBlindedCombatant(session.state, bardId),
  });
}

/** The Bard as every target the caster is asked for, with no cover either way. */
function spellTargetsInTheOpen(
  holes: readonly BattleHole[],
  spellId: string,
): readonly BattleFill[] {
  return holes
    .filter((hole) => hole.kind === "targetChoice")
    .map((hole) => {
      const fill = spellTargetFill(hole, spellId, spellCasterId, spellTargetId);
      return {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget"
            ? {
                ...fact,
                distanceFeet: movementFeet(30),
                attackerCover: "none" as const,
              }
            : fact,
        ),
      };
    });
}

describe("every attack route reads the Bard's own senses", () => {
  test.each([
    {
      sense: "blindsight",
      windows: ["attackHit", "attackDamage", "attackHit", "attackDamage"],
    },
    { sense: undefined, windows: [] },
  ] as const)(
    "a weapon attack and Horde Breaker's, watched with $sense: $windows",
    ({ sense, windows }) => {
      const session = watchedFighterBattle(sense, 20);
      const subject = fighterAttackSubject(session.state, "Longsword");
      const selection = attackExecutionSelectionForSubjectForTest(subject);
      let targets = 0;
      expect(
        declinedWindows(session, subject, (hole) => {
          if (hole.kind === "attackRoll") {
            return attackRollFill(hole, { total: 15, naturalD20: 14 });
          }
          if (hole.kind === "rolledDice") {
            return damageRollFillWithGroups(hole, [[1]]);
          }
          if (hole.kind === "unitFeatureDecision") {
            return unitFeatureDecisionFill(hole, "use");
          }
          if (hole.kind !== "targetChoice") {
            throw new Error(`Unexpected ${hole.kind} hole.`);
          }
          targets += 1;
          return targets === 1
            ? attackTargetFill(hole, fighterId, goblinId)
            : targetFill(hole, skeletonId, [
                attackTargetSpatialFact(fighterId, skeletonId, selection),
                {
                  kind: "hordeBreakerSecondTargetEligible",
                  attackerId: fighterId,
                  sourceProcedureRef:
                    battleProcedureExecutionRefForSpellHoleForTest(hole),
                  originalTargetId: goblinId,
                  secondTargetId: skeletonId,
                },
              ]);
        }),
      ).toEqual(windows);
    },
  );

  test.each([
    {
      sense: "blindsight",
      windows: ["opportunityAttack", "attackHit", "attackDamage"],
    },
    { sense: undefined, windows: ["opportunityAttack"] },
  ] as const)(
    "an Opportunity Attack watched with $sense: $windows",
    ({ sense, windows }) => {
      const session = watchedFighterBattle(sense, 1);
      const selection = attackExecutionSelectionForSubjectForTest(
        fighterAttackSubject(session.state, "Longsword"),
      );
      expect(
        declinedWindows(
          session,
          { tag: "runtimeCommand", actorId: goblinId, command: "move" },
          (hole) => {
            if (hole.kind === "movement") {
              return movementFill(hole, {
                distanceFeet: 5,
                provokedOpportunityAttacks: [
                  {
                    reactorId: fighterId,
                    distanceFeet: movementFeet(5),
                    ...selection,
                  },
                ],
              });
            }
            return hole.kind === "attackRoll"
              ? attackRollFill(hole, { total: 15, naturalD20: 14 })
              : damageRollFillWithGroups(hole, [[1]]);
          },
        ),
      ).toEqual(windows);
    },
  );

  test.each(
    [
      fireBoltUnitId,
      scorchingRayUnitId,
      iceKnifeUnitId,
      chromaticOrbUnitId,
    ].flatMap((spellId) => [
      { spellId, sense: "blindsight" as const, frontier: "interruptDecision" },
      { spellId, sense: undefined, frontier: "holes" },
    ]),
  )(
    "$spellId hitting a Blinded Bard with $sense: $frontier",
    ({ spellId, sense, frontier }) => {
      const bard = bardFeatures(sense);
      const session = spellBattle({
        cantrips: [spellRecord(fireBoltUnitId)],
        preparedSpells: [
          spellRecord(scorchingRayUnitId),
          spellRecord(iceKnifeUnitId),
          spellRecord(chromaticOrbUnitId),
        ],
        spellSlots: [
          { spellLevel: 1, count: 1 },
          { spellLevel: 2, count: 1 },
        ],
        casterClassLevels: [{ className: "wizard", level: 3 }],
        targetClassLevels: bard.classLevels,
        targetResources: bard.resources,
        targetUnitRefs: bard.characterUnitRefs,
        targetConditions: ["blinded"],
      });
      const table = battleTable(session);
      const { subject, initialHoles } = spellAct({ session, spellId });
      const damageType = initialHoles.find(
        (hole) => hole.kind === "damageTypeChoice",
      );
      const targetHoles =
        damageType === undefined
          ? initialHoles
          : [
              table.hole(
                table.answer(subject, damageTypeChoiceFill(damageType, "acid")),
                "targetChoice",
              ),
            ];
      const roll = table.hole(
        table.answer(subject, ...spellTargetsInTheOpen(targetHoles, spellId)),
        "attackRoll",
      );
      expect(
        table.answer(
          subject,
          attackRollFill(roll, {
            total: 20,
            naturalD20: 15,
            ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
          }),
        ).kind,
      ).toBe(frontier);
    },
  );
});

describe("Cutting Words on an ability check", () => {
  /** A hidden-to-be creature's Hide, watched or made by a Blinded Bard. */
  function blindedBardHide(sense: Sense | undefined, roller: "bard" | "other") {
    const rollerId = roller === "bard" ? bardId : fighterId;
    const started = startBattleSessionRight({
      battleId: battleId("battle:reaction-reduction-sight-hide"),
      combatants: [
        characterSeed({ initiative: roller === "bard" ? 5 : 20 }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: bardId,
          displayName: "Lore Bard",
          initiative: roller === "bard" ? 20 : 5,
          attack: null,
          ...bardFeatures(sense),
        }),
      ],
      hidePrerequisites: hidePrerequisites([
        [rollerId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
      ]),
    });
    const table = battleTable(
      battleRuntimeSessionForTest({
        ...started,
        state: withBlindedCombatant(started.state, bardId),
      }),
    );
    const subject = {
      tag: "action",
      actorId: rollerId,
      action: "hide",
    } satisfies BattleSubject;
    const check = table.hole(table.answer(subject), "abilityCheck");
    return { table, subject, fill: abilityCheckFill(check, 17) };
  }

  test("a Blinded Bard with Blindsight sees its own check without a table answer", () => {
    const { table, subject, fill } = blindedBardHide("blindsight", "bard");
    table.answer(subject, fill);
    const reduction = pendingReduction(table, at(0, LIT));
    if (reduction === undefined) throw new Error("Expected Cutting Words.");
    expect(reduction.choice.sightRequirement).toBeUndefined();
    expect(table.refusal(reduction.take)).toBe(
      "This Reaction doesn't turn on seeing another creature, so it takes no sightFacts.",
    );
  });

  test("a Blinded Bard with Blindsight is asked where another roller stands", () => {
    const { table, subject, fill } = blindedBardHide("blindsight", "other");
    const asked = table.hole(table.answer(subject, fill), "abilityCheck");
    const request = asked.reactionReductionRangeFactRequests?.[0];
    if (request === undefined) throw new Error("Expected a range request.");
    table.answer(subject, {
      ...fill,
      reactionReductionRangeFacts: [
        {
          kind: "reactionRollOrDamageReductionTargetWithinRange",
          targetId: fighterId,
          ...request,
        },
      ],
    });
    const unstated = pendingReduction(table);
    expect(unstated?.choice.sightRequirement).toEqual({
      targetId: fighterId,
      withinFeet: 60,
      sightFacts: "required",
    });
    const beyond = pendingReduction(table, at(35, LIT));
    if (unstated === undefined || beyond === undefined) {
      throw new Error("Expected Cutting Words.");
    }
    expect(table.refusal(unstated.take)).toBe(ASKS);
    expect(table.refusal(beyond.take)).toBe(UNSEEN);
  });
});
