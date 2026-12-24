// SRD 5.2.1 classes.md, the features that choose a creature by sight.
// "Deflect Attacks": "choose a creature you can see within 5 feet of yourself
// if the attack was a melee attack or a creature you can see within 60 feet of
// yourself that isn't behind Total Cover if the attack was a ranged attack".
// "Abjure Foes": "target a number of creatures [...] that you can see within 60
// feet of yourself". "Superior Hunter's Prey": "a different creature that you
// can see within 30 feet of the first creature". "Bardic Inspiration": "another
// creature within 60 feet of yourself who can see or hear you".
import {
  abilityModifier as battleAbilityModifier,
  classLevel,
  movementFeet,
} from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActs,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinAttackSubject,
  goblinId,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  testShortswordAttack,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  at,
  LIT,
  senseUnitRefs,
  SIGHT_CASES,
  withSightConditions,
  type SightCase,
} from "./creature-sight-cases.test-support.ts";
import {
  chargedItemActs,
  chargedItemSaveFill,
  heldChargedItemSeed,
} from "./held-charged-item.test-support.ts";
import {
  battleActUnitPresentation,
  BattleFillSchema,
  BattleHoleSchema,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
  type ObserverSightSpatialFacts,
} from "./index.ts";
import { BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE } from "./unit-feature-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-profile-admission.test-support.ts";

const userId = fighterId;
const targetId = combatantId("sight-choice-target");

type Conditions = Omit<SightCase, "name" | "needs" | "sightFacts" | "refused">;
type SightRequest = NonNullable<
  Extract<BattleHole, { readonly kind: "targetChoice" }>["targetSightRequest"]
>;
type FillChoice = (
  sightFacts?: ObserverSightSpatialFacts,
  chosenId?: CombatantId,
) => BattleFill;

/** A feature's pending choice of creature, and what each answer would do. */
function pendingChoice(input: {
  readonly table: ReturnType<typeof battleTable>;
  readonly subject: BattleSubject;
  readonly hole: BattleHole;
  readonly targetIds: readonly CombatantId[];
  readonly sightRequest: SightRequest | undefined;
  readonly fill: FillChoice;
}) {
  const { table, subject, fill } = input;
  return {
    ...input,
    choose: (...answer: Parameters<FillChoice>) =>
      table.tryAnswer(subject, fill(...answer)),
  };
}
type Choice = ReturnType<typeof pendingChoice>;

function targetSeed(input: Partial<Parameters<typeof characterSeed>[0]> = {}) {
  return characterSeed({
    combatantId: targetId,
    displayName: "Target",
    initiative: 5,
    currentHp: 40,
    maxHp: 40,
    attack: null,
    ...input,
  });
}

/** A spellcaster of the feature's own class. */
function spellcastingAs(className: "paladin" | "ranger") {
  return {
    ...wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("hunters_mark")],
    }),
    spellcastingSource: {
      tag: "classSpellcasting" as const,
      className,
      abilityModifier: 3,
    },
  };
}

/** The act of the user's feature, if the battle offers it. */
function featureAct(session: BattleRuntimeSession, featureUnitId: string) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === featureUnitId,
  );
  return act?.subject.tag === "unitFeature"
    ? { ...act, subject: act.subject }
    : undefined;
}

/** A Goblin's attack, reduced to 0 by a Monk who redirects it. */
function deflectAttacks(
  sightCase: Conditions,
  attack: "Scimitar" | "Shortbow" = "Shortbow",
): Choice {
  const unit = unitLibrary.requireUnit("monk_deflect_attacks");
  const classLevels = [{ className: "monk", level: classLevel(3) }] as const;
  const table = battleTable(
    withSightConditions(
      startBattleSessionRight({
        battleId: battleId("battle:sight-choice-deflect"),
        combatants: [
          statBlockCreatureInit({ initiative: 20 }),
          characterSeed({
            initiative: 10,
            classLevels,
            attack: null,
            resources: [monkDeflectAttacksFocusResource({ usesRemaining: 3 })],
            unitFeatures: [
              characterBattleFeatureInitForTest(unit, classLevels),
            ],
            characterUnitRefs: [
              reactionModifierUnitRefWithProfile(
                unit.id,
                ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
              ),
              ...senseUnitRefs(sightCase.sense, "monk"),
            ],
          }),
          targetSeed(),
        ],
      }),
      sightCase,
      { observerId: userId, targetId },
    ),
  );
  const subject = goblinAttackSubject(table.state(), attack);
  const roll = table.hole(
    table.answer(
      subject,
      attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        goblinId,
        userId,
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
  const pending = battleFrontierInterruptDecisionForState(table.state());
  if (pending == null) throw new Error("Expected the hit's Reaction window.");
  const reduction = reactionModifierChoice(
    pending.choices,
    unit.id,
    "attackDamageReduction",
  );
  const damage = table.hole(
    table.decide(
      interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: userId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: reduction.modifier.procedureRef,
          modifierKind: "attackDamageReduction",
          fills: [reactionModifierReductionRollFill(reduction, 10)],
        },
      }),
    ),
    "rolledDice",
  );
  const election = table.hole(
    // A Blinded Monk gives the Goblin Advantage, which adds a second die.
    table.answer(
      subject,
      damageRollFillWithGroups(
        damage,
        sightCase.blinded === true ? [[1], [1]] : [[1]],
      ),
    ),
    "unitFeatureDecision",
  );
  const hole = table.hole(
    table.answer(subject, unitFeatureDecisionFill(election, "use")),
    "targetChoice",
  );
  return pendingChoice({
    table,
    subject,
    hole,
    targetIds: hole.choices,
    sightRequest: hole.targetSightRequest,
    fill: (sightFacts, chosenId = targetId) =>
      targetFill(hole, chosenId, [
        {
          kind:
            attack === "Scimitar"
              ? "meleeRedirectTargetWithin5Feet"
              : "rangedRedirectTargetWithin60FeetWithoutTotalCover",
          sourceId: userId,
          targetId: chosenId,
          ...(sightFacts === undefined ? {} : { sightFacts }),
        },
      ]),
  });
}

const ABJURE_FOES = unitLibrary.requireUnit("paladin_abjure_foes");

function abjureFoesBattle(sightCase: Conditions): BattleRuntimeSession {
  const unit = ABJURE_FOES;
  const classLevels = [{ className: "paladin", level: classLevel(9) }] as const;
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
    classLevels,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return withSightConditions(
    startBattleSessionRight({
      battleId: battleId("battle:sight-choice-abjure-foes"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels,
          attack: null,
          resources: [
            {
              unit: unitLibrary.requireUnit("paladin_channel_divinity"),
              usesRemaining: 2,
            },
          ],
          unitFeatures: [characterBattleFeatureInitForTest(unit, classLevels)],
          characterUnitRefs: [
            unitRef.success,
            ...senseUnitRefs(sightCase.sense, "paladin"),
          ],
          spellcasting: spellcastingAs("paladin"),
        }),
        targetSeed(),
      ],
    }),
    sightCase,
    { observerId: userId, targetId },
  );
}

function wandOfParalysis(sightCase: Conditions): Choice | undefined {
  const session = withSightConditions(
    startBattleSessionRight({
      battleId: battleId("battle:sight-choice-wand-of-paralysis"),
      combatants: [
        heldChargedItemSeed("magic_item_wand_of_paralysis", 7, {
          combatantId: userId,
          initiative: 20,
          classLevels: [{ className: "fighter", level: 1 }],
          attack: null,
          characterUnitRefs: senseUnitRefs(sightCase.sense, "fighter"),
        }),
        targetSeed(),
      ],
    }),
    sightCase,
    { observerId: userId, targetId },
  );
  const [act] = chargedItemActs(session);
  if (act === undefined) return undefined;
  const { hole } = act;
  return pendingChoice({
    table: battleTable(session),
    subject: act.subject,
    hole,
    targetIds: hole.targetIds,
    sightRequest: hole.targetSightRequest,
    fill: (sightFacts, chosenId = targetId) =>
      chargedItemSaveFill(hole, chosenId, { succeeded: false, sightFacts }),
  });
}

function abjureFoes(sightCase: Conditions): Choice | undefined {
  const session = abjureFoesBattle(sightCase);
  const table = battleTable(session);
  const act = featureAct(session, ABJURE_FOES.id);
  if (act === undefined) return undefined;
  const { subject } = act;
  const hole = findHole(act.initialHoles, "savingThrowOutcome");
  if (!("targetSightRequest" in hole)) {
    throw new Error("Expected the choice to say whose sight it needs.");
  }
  return pendingChoice({
    table,
    subject,
    hole,
    targetIds: hole.targetIds,
    sightRequest: hole.targetSightRequest,
    fill: (sightFacts, chosenId = targetId) => ({
      ...savingThrowOutcomeFill(hole, [
        { targetId: chosenId, succeeded: false, withoutRoll: true },
      ]),
      spatialFacts: [
        {
          kind: "unitFeatureVisibleTargetWithinRange",
          actorId: userId,
          targetId: chosenId,
          sourceProcedureRef: subject.procedureRef,
          rangeFeet: movementFeet(60),
          ...(sightFacts === undefined ? {} : { sightFacts }),
        },
      ],
    }),
  });
}

/** A Ranger hits the creature it marked, a Goblin, with another in range. */
function superiorHuntersPrey(sightCase: Conditions): Choice | undefined {
  const unit = unitLibrary.requireUnit("ranger_superior_hunters_prey");
  const started = startBattleSessionRight({
    battleId: battleId("battle:sight-choice-superior-hunters-prey"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "ranger", level: 11 }],
        attack: testShortswordAttack(),
        spellcasting: spellcastingAs("ranger"),
        characterUnitRefs: [
          supportedBattleUnitRef(unit),
          ...senseUnitRefs(sightCase.sense, "ranger"),
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
      targetSeed(),
    ],
  });
  const mark = discoverBattleActs(started).find(
    ({ subject }) => subject.tag === "bonusActionSpell",
  );
  if (mark === undefined) throw new Error("Expected Hunter's Mark.");
  const marked = requireResolved(
    resolveBattleSubject({
      state: started.state,
      subject: mark.subject,
      fills: [
        targetFill(findHole(mark.initialHoles, "targetChoice"), goblinId),
      ],
    }),
  );
  const table = battleTable(
    withSightConditions(
      battleRuntimeSessionForTest({ ...started, state: marked.state }),
      sightCase,
      { observerId: userId, targetId },
    ),
  );
  const subject = fighterAttackSubject(table.state(), "Shortsword");
  const roll = table.hole(
    table.answer(
      subject,
      attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        userId,
        goblinId,
      ),
    ),
    "attackRoll",
  );
  const damage = table.hole(
    table.answer(
      subject,
      attackRollFill(roll, {
        total: 20,
        naturalD20: 15,
        ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
      }),
    ),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damage, [[2], [2]]);
  const primary = table.tryAnswer(subject, damageFill);
  // With nobody it could see, the feature doesn't ask and the attack ends.
  if (primary.tag === "settled") return undefined;
  const election = table.hole(
    table.answer(subject, damageFill),
    "unitFeatureDecision",
  );
  const hole = table.hole(
    table.answer(subject, unitFeatureDecisionFill(election, "use")),
    "targetChoice",
  );
  const sourceProcedureRef = hole.procedureRef;
  if (sourceProcedureRef === undefined) {
    throw new Error("Expected the feature's own choice.");
  }
  return pendingChoice({
    table,
    subject,
    hole,
    targetIds: hole.choices,
    sightRequest: hole.targetSightRequest,
    fill: (sightFacts, chosenId = targetId) =>
      targetFill(hole, chosenId, [
        {
          kind: "visibleSecondaryDamageTarget",
          observerId: userId,
          originalTargetId: goblinId,
          targetId: chosenId,
          sourceProcedureRef,
          distanceFromOriginalTargetFeet: movementFeet(30),
          ...(sightFacts === undefined ? {} : { sightFacts }),
        },
      ]),
  });
}

/** Bardic Inspiration, whose target is the one that needs to see the Bard. */
function bardicInspiration(
  sightCase: Conditions,
  hears: boolean = false,
): Choice {
  const unit = unitLibrary.requireUnit("bard_bardic_inspiration");
  const session = withSightConditions(
    startBattleSessionRight({
      battleId: battleId("battle:sight-choice-bardic-inspiration"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "bard", level: 1 }],
          attack: null,
          resources: [{ unit, capAbilityModifier: battleAbilityModifier(3) }],
          characterUnitRefs: [
            {
              unit,
              supportProfiles: [BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE],
            },
          ],
        }),
        targetSeed({
          classLevels: [{ className: "fighter", level: 1 }],
          characterUnitRefs: senseUnitRefs(sightCase.sense, "fighter"),
        }),
      ],
    }),
    sightCase,
    { observerId: targetId, targetId: userId },
  );
  const table = battleTable(session);
  const act = featureAct(session, unit.id);
  if (act === undefined) throw new Error("Expected Bardic Inspiration.");
  const { subject } = act;
  const hole = findHole(act.initialHoles, "targetChoice");
  const link = {
    bardId: userId,
    targetId,
    sourceProcedureRef: subject.procedureRef,
  };
  return pendingChoice({
    table,
    subject,
    hole,
    targetIds: hole.choices,
    sightRequest: hole.targetSightRequest,
    fill: (sightFacts) =>
      targetFill(hole, targetId, [
        {
          kind: "bardicInspirationTargetWithinRange",
          ...link,
          rangeFeet: movementFeet(60),
          ...(sightFacts === undefined ? {} : { sightFacts }),
        },
        ...(hears
          ? [{ kind: "bardicInspirationTargetCanHear" as const, ...link }]
          : []),
      ]),
  });
}

const USER_REFUSALS = {
  factsMissing:
    "Whether the user sees the target depends on a special sense: supply sightFacts with the target's spatial fact.",
  notSeen: "The user can't see the target.",
};
const BEYOND_RANGE =
  "The sightFacts put the target beyond the feature's range.";
const SELF_NEEDS_NO_FACTS =
  "The user is at its own place: a choice of itself takes no sightFacts.";
const BARD_REFUSALS = {
  factsMissing:
    "Whether the Bardic Inspiration target sees the Bard depends on a special sense: supply sightFacts with its range fact, or the fact that it can hear the Bard.",
  notSeen: "Bardic Inspiration target must be able to see or hear the Bard.",
};

/** Why the table refuses the choice; undefined when the battle goes on. */
function refusal(
  result: ReturnType<Choice["choose"]> | undefined,
): string | undefined {
  if (result === undefined) throw new Error("Expected the feature's choice.");
  return result.tag === "invalid" ? result.resolution.message : undefined;
}

describe.each([
  { feature: "Deflect Attacks", prepare: deflectAttacks },
  { feature: "Abjure Foes", prepare: abjureFoes },
  { feature: "Wand of Paralysis", prepare: wandOfParalysis },
  { feature: "Superior Hunter's Prey", prepare: superiorHuntersPrey },
] as const)("$feature targets a creature its user sees", ({ prepare }) => {
  test.each(SIGHT_CASES)("$name", (sightCase) => {
    const choice = prepare(sightCase);
    expect(choice?.targetIds.includes(targetId) ?? false).toBe(
      sightCase.needs !== false,
    );
    if (choice === undefined || sightCase.needs === false) return;
    // Blinding the user puts every other creature beyond its normal sight.
    const needed =
      sightCase.blinded === true
        ? choice.targetIds.filter((id) => id !== userId)
        : [targetId];
    expect(choice.sightRequest).toEqual({
      kind: "actorSeesTarget",
      actorId: userId,
      sightFactsRequiredFor: sightCase.needs === "required" ? needed : [],
    });
    expect(refusal(choice.choose(sightCase.sightFacts))).toBe(
      sightCase.refused && USER_REFUSALS[sightCase.refused],
    );
  });
});

describe("Bardic Inspiration's target sees or hears the Bard", () => {
  test.each(SIGHT_CASES)("$name", (sightCase) => {
    const { targetIds, sightRequest, choose } = bardicInspiration(sightCase);
    expect(targetIds).toEqual([targetId]);
    expect(sightRequest).toEqual({
      kind: "targetSeesOrHearsActor",
      actorId: userId,
      sightFactsRequiredFor: sightCase.needs === "required" ? [targetId] : [],
    });
    const refused = sightCase.needs === false ? "notSeen" : sightCase.refused;
    expect(refusal(choose(sightCase.sightFacts))).toBe(
      refused && BARD_REFUSALS[refused],
    );
    // A target that hears the Bard doesn't need to see it.
    expect(
      refusal(bardicInspiration(sightCase, true).choose(sightCase.sightFacts)),
    ).toBeUndefined();
  });
});

const OPEN: Conditions = {};
test.each([
  {
    feature: "Deflect Attacks, melee",
    choice: () => deflectAttacks(OPEN, "Scimitar"),
    distances: { 5: undefined, 10: BEYOND_RANGE },
  },
  {
    feature: "Deflect Attacks, ranged",
    choice: () => deflectAttacks(OPEN),
    distances: { 60: undefined, 65: BEYOND_RANGE },
  },
  {
    feature: "Abjure Foes",
    choice: () => abjureFoes(OPEN),
    distances: { 60: undefined, 65: BEYOND_RANGE },
  },
  {
    feature: "Wand of Paralysis",
    choice: () => wandOfParalysis(OPEN),
    distances: { 60: undefined, 65: BEYOND_RANGE },
  },
  {
    // Its range is measured from the marked creature, not from the Ranger.
    feature: "Superior Hunter's Prey",
    choice: () => superiorHuntersPrey(OPEN),
    distances: { 65: undefined },
  },
  {
    feature: "Bardic Inspiration, though the target hears",
    choice: () => bardicInspiration(OPEN, true),
    distances: {
      60: undefined,
      65: "The sightFacts put the Bardic Inspiration target beyond 60 feet.",
    },
  },
])("$feature keeps its own range", ({ choice, distances }) => {
  expect(
    Object.fromEntries(
      Object.keys(distances).map((feet) => [
        feet,
        refusal(choice()?.choose(at(Number(feet), LIT))),
      ]),
    ),
  ).toEqual(distances);
});

test("Deflect Attacks redirects past Total Cover it can see through only in melee", () => {
  const behindGlass = at(5, LIT, "total");
  expect(refusal(deflectAttacks(OPEN).choose(behindGlass))).toBe(
    "The sightFacts put the redirect target behind Total Cover.",
  );
  expect(
    refusal(deflectAttacks(OPEN, "Scimitar").choose(behindGlass)),
  ).toBeUndefined();
});

test("a Wand of Paralysis can't target past Total Cover, even one its holder sees through", () => {
  expect(refusal(wandOfParalysis(OPEN)?.choose(at(5, LIT, "total")))).toBe(
    "The sightFacts put the target behind Total Cover.",
  );
});

test.each([
  { feature: "Deflect Attacks", prepare: deflectAttacks, then: "needsHoles" },
  { feature: "Abjure Foes", prepare: abjureFoes, then: "settled" },
  { feature: "Wand of Paralysis", prepare: wandOfParalysis, then: "settled" },
])("$feature's user is at its own place", ({ prepare, then }) => {
  const choice = prepare(OPEN);
  expect(choice?.choose(undefined, userId).tag).toBe(then);
  expect(refusal(choice?.choose(at(0, LIT), userId))).toBe(SELF_NEEDS_NO_FACTS);
  expect(prepare({ blinded: true })?.targetIds ?? []).not.toContain(userId);
});

test.each([
  { feature: "Deflect Attacks, melee", choice: deflectAttacks({}, "Scimitar") },
  { feature: "Deflect Attacks, ranged", choice: deflectAttacks({}) },
  { feature: "Abjure Foes", choice: abjureFoes({}) },
  { feature: "Wand of Paralysis", choice: wandOfParalysis({}) },
  { feature: "Superior Hunter's Prey", choice: superiorHuntersPrey({}) },
  { feature: "Bardic Inspiration", choice: bardicInspiration({}) },
])("$feature's request and sightFacts survive the wire", ({ choice }) => {
  if (choice === undefined) throw new Error("Expected the feature's choice.");
  const { hole } = choice;
  const fill = choice.fill(at(5, LIT));
  expect(JSON.stringify(fill)).toContain('"sightFacts"');
  expect(
    Schema.decodeUnknownSync(BattleHoleSchema)(
      Schema.encodeSync(BattleHoleSchema)(hole),
    ),
  ).toEqual(hole);
  expect(
    Schema.decodeUnknownSync(BattleFillSchema)(
      Schema.encodeSync(BattleFillSchema)(fill),
    ),
  ).toEqual(fill);
});

test("the acts a turn's settlement offers count the user's own senses", () => {
  let session = abjureFoesBattle({ blinded: true, sense: "blindsight" });
  const { subject } = featureAct(session, ABJURE_FOES.id) ?? {};
  const settledActs = (actorId: CombatantId) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: { tag: "runtimeCommand", command: "endTurn", actorId },
        fills: [],
      },
    });
    if (result.tag !== "settled") throw new Error("Expected the turn to end.");
    session = result.session;
    return result.resolution.envelope.frontier;
  };
  settledActs(userId);
  const frontier = settledActs(targetId);
  if (frontier.kind !== "acts") throw new Error("Expected the user's turn.");
  expect(
    frontier.acts.find(
      (act) =>
        act.subject.tag === "unitFeature" &&
        act.subject.procedureRef === subject?.procedureRef,
    )?.initialHoles,
  ).toEqual([
    expect.objectContaining({
      targetIds: [userId, targetId],
      targetSightRequest: {
        kind: "actorSeesTarget",
        actorId: userId,
        sightFactsRequiredFor: [targetId],
      },
    }),
  ]);
});
