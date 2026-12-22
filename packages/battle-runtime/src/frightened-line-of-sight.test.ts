// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT BATTLE.CONDITION.FRIGHTENED_SOURCE
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// RAW (SRD 5.2.1, rules-glossary.md, "Frightened"): "You have Disadvantage on
// ability checks and attack rolls while the source of fear is within line of
// sight."
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { difficultyClass, Hp, movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { attackTargetLineOfSightSpatial } from "./battle-reducer/attack-roll-mode-collector.ts";
import {
  frightenedSourceIds,
  frightenedSourceWithinLineOfSight,
} from "./battle-reducer/frightened-line-of-sight.ts";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  abilityCheckFill,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackTargetFill,
  battleId,
  battleObjectId,
  characterSeed,
  discoverBattleActs,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  grappleOutcomeFill,
  hidePrerequisites,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  at,
  DARK,
  LIT,
  senseUnitRefs,
  withSightConditions,
  type Sense,
} from "./creature-sight-cases.test-support.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleSubject,
  BattleTargetSpatialFact,
  CombatantId,
  ObserverSightSpatialFacts,
} from "./index.ts";
import {
  fireBoltUnitId,
  shockingGraspUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { fear, frightenedOf } from "./frightened.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellObjectTargetFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const FOG = {
  ...LIT,
  obscuredBy: "heavyObscurement",
} satisfies ObserverSightLineFacts;
const MAGICAL_DARKNESS = {
  ...LIT,
  obscuredBy: "magicalDarkness",
} satisfies ObserverSightLineFacts;
const NO_LINE = {
  ...LIT,
  hasSightLine: false,
} satisfies ObserverSightLineFacts;

const ASKS =
  "A Frightened creature's roll turns on its line of sight to the source of its condition: supply a frightenedSourceSight fact for each source.";

/** The fill as a host sends it, through the public schema. */
function throughCodec(fill: BattleFill): BattleFill {
  return Schema.decodeUnknownSync(BattleFillSchema)(
    Schema.encodeSync(BattleFillSchema)(fill),
  );
}

function fighterSession(
  input: {
    readonly sense?: Sense;
    readonly fighterInitiative?: number;
    readonly fearless?: true;
    readonly goblinHidden?: true;
  } = {},
): BattleRuntimeSession {
  const started = startBattleSessionRight({
    battleId: battleId("battle:frightened-line-of-sight"),
    combatants: [
      characterSeed({
        initiative: input.fighterInitiative ?? 20,
        characterUnitRefs: senseUnitRefs(input.sense, "fighter"),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Dread Wizard",
        initiative: 5,
        attack: null,
      }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
  const goblin = started.state.combatants.get(goblinId);
  if (goblin === undefined) throw new Error("Expected the goblin.");
  return input.goblinHidden === true
    ? battleRuntimeSessionForTest({
        ...started,
        state: {
          ...started.state,
          combatants: new Map(started.state.combatants).set(goblinId, {
            ...goblin,
            hidden: { discoveryDc: difficultyClass(12) },
          }),
        },
      })
    : started;
}

type RollMode = "advantage" | "disadvantage" | "normal" | undefined;

type FrightenedSightCase = {
  readonly name: string;
  readonly blinded?: true;
  readonly sourceInvisible?: true;
  readonly sense?: Sense;
  readonly sightFacts: ObserverSightSpatialFacts;
  readonly withinLineOfSight: boolean;
};

const FRIGHTENED_SIGHT_CASES: readonly FrightenedSightCase[] = [
  { name: "in good light", sightFacts: at(30, LIT), withinLineOfSight: true },
  {
    name: "behind a wall",
    sightFacts: at(30, NO_LINE),
    withinLineOfSight: false,
  },
  { name: "in fog", sightFacts: at(30, FOG), withinLineOfSight: false },
  { name: "in Darkness", sightFacts: at(30, DARK), withinLineOfSight: false },
  {
    name: "in Darkness with Darkvision",
    sense: "darkvision",
    sightFacts: at(30, DARK),
    withinLineOfSight: true,
  },
  {
    name: "in Darkness past Darkvision",
    sense: "darkvision",
    sightFacts: at(35, DARK),
    withinLineOfSight: false,
  },
  {
    name: "in magical Darkness with Truesight",
    sense: "truesight",
    sightFacts: at(30, MAGICAL_DARKNESS),
    withinLineOfSight: true,
  },
  // Blindsight perceives without relying on sight, so it opens no line.
  {
    name: "in fog with Blindsight",
    sense: "blindsight",
    sightFacts: at(30, FOG),
    withinLineOfSight: false,
  },
  {
    name: "Invisible",
    sourceInvisible: true,
    sightFacts: at(30, LIT),
    withinLineOfSight: true,
  },
];

function fearfulFighter(input: FrightenedSightCase): BattleRuntimeSession {
  return frightenedOf(
    withSightConditions(
      fighterSession(input.sense === undefined ? {} : { sense: input.sense }),
      input.sourceInvisible === true ? { targetInvisible: true } : {},
      { observerId: fighterId, targetId: wizardId },
    ),
    fighterId,
    wizardId,
  );
}

function longsword(
  session: BattleRuntimeSession,
  facts: readonly BattleTargetSpatialFact[],
) {
  const table = battleTable(session);
  const subject = fighterAttackSubject(table.state(), "Longsword");
  const hole = attackInitialTargetHole(table.state(), subject);
  const fill = throughCodec(
    attackTargetFill(hole, fighterId, goblinId, undefined, facts),
  );
  return { table, subject, hole, fill };
}

function longswordRollMode(
  session: BattleRuntimeSession,
  facts: readonly BattleTargetSpatialFact[],
): RollMode {
  const { table, subject, fill } = longsword(session, facts);
  return table.hole(table.answer(subject, fill), "attackRoll").rollMode;
}

describe("a Frightened creature's attack rolls", () => {
  test.each(FRIGHTENED_SIGHT_CASES)(
    "with the source $name: Disadvantage $withinLineOfSight",
    (input) => {
      expect(
        longswordRollMode(fearfulFighter(input), [
          fear(fighterId, wizardId, input.sightFacts),
        ]),
      ).toBe(input.withinLineOfSight ? "disadvantage" : undefined);
    },
  );

  test("the target hole names the source, and its sight has to be stated", () => {
    const { table, subject, hole, fill } = longsword(
      frightenedOf(fighterSession(), fighterId, wizardId),
      [],
    );
    expect(hole).toMatchObject({
      frightenedSourceSightRequest: {
        observerId: fighterId,
        sourceIds: [wizardId],
      },
    });
    expect(table.tryAnswer(subject, fill)).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message: ASKS },
    });
  });

  test("a creature that isn't Frightened is asked nothing", () => {
    const { hole } = longsword(fighterSession(), []);
    expect(hole).not.toHaveProperty("frightenedSourceSightRequest");
  });

  test("two facts for one source are refused", () => {
    const { table, subject, fill } = longsword(
      frightenedOf(fighterSession(), fighterId, wizardId),
      [
        fear(fighterId, wizardId, at(30, LIT)),
        fear(fighterId, wizardId, at(30, NO_LINE)),
      ],
    );
    expect(table.tryAnswer(subject, fill)).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "A source of a Frightened creature's condition takes at most one frightenedSourceSight fact.",
      },
    });
  });

  test("the target's own facts place a source that is the target", () => {
    const session = frightenedOf(fighterSession(), fighterId, goblinId);
    expect(longswordRollMode(session, [])).toBe("disadvantage");
    expect(
      longswordRollMode(session, [fear(fighterId, goblinId, at(5, FOG))]),
    ).toBeUndefined();
  });

  test("not seeing a target that is the source doesn't settle its line of sight", () => {
    // Darkness breaks the line of sight and an Invisible target doesn't, so
    // the table says which.
    const session = frightenedOf(fighterSession(), fighterId, goblinId);
    const unseen = {
      kind: "attackAttackerCannotSeeTarget",
      attackerId: fighterId,
      targetId: goblinId,
    } as const satisfies BattleTargetSpatialFact;
    const { table, subject, fill } = longsword(session, [unseen]);
    expect(table.tryAnswer(subject, fill)).toMatchObject({
      tag: "invalid",
      resolution: { message: ASKS },
    });
    expect(
      longswordRollMode(session, [
        unseen,
        fear(fighterId, goblinId, at(5, LIT)),
      ]),
    ).toBe("disadvantage");
  });

  test.each([
    { line: LIT, withinLineOfSight: true },
    { line: MAGICAL_DARKNESS, withinLineOfSight: false },
  ])(
    "the attack's own sight facts settle an unseen source: $withinLineOfSight",
    ({ line, withinLineOfSight }) => {
      const { state } = frightenedOf(fighterSession(), fighterId, goblinId);
      const target = state.combatants.get(goblinId);
      if (target === undefined) throw new Error("Expected the goblin.");
      const spatial = attackTargetLineOfSightSpatial(
        {
          attackerId: fighterId,
          targetSpatialFacts: [
            {
              kind: "attackAttackerCannotSeeTarget",
              attackerId: fighterId,
              targetId: goblinId,
            },
          ],
          attackerSight: {
            senses: [],
            place: { distanceFeet: movementFeet(5), cover: "none" },
            line,
          },
        },
        target,
      );
      if (spatial === undefined) throw new Error("Expected the target placed.");
      expect(
        frightenedSourceWithinLineOfSight({
          state,
          observerId: fighterId,
          facts: [],
          placedSource: { sourceId: goblinId, spatial },
          battleObserverSenses: undefined,
        }),
      ).toBe(withinLineOfSight);
    },
  );

  test.each([
    { wizard: LIT, goblin: NO_LINE, mode: "disadvantage" },
    { wizard: NO_LINE, goblin: LIT, mode: "disadvantage" },
    { wizard: NO_LINE, goblin: NO_LINE, mode: undefined },
  ] as const)(
    "of two sources, one within line of sight is enough ($mode)",
    ({ wizard, goblin, mode }) => {
      expect(
        longswordRollMode(
          frightenedOf(fighterSession(), fighterId, wizardId, goblinId),
          [
            fear(fighterId, wizardId, at(30, wizard)),
            fear(fighterId, goblinId, at(5, goblin)),
          ],
        ),
      ).toBe(mode);
    },
  );

  test("a source within line of sight settles it with the other unplaced", () => {
    const session = frightenedOf(
      fighterSession(),
      fighterId,
      wizardId,
      goblinId,
    );
    expect(longswordRollMode(session, [])).toBe("disadvantage");
    const { table, subject, fill } = longsword(session, [
      fear(fighterId, goblinId, at(5, NO_LINE)),
    ]);
    expect(table.tryAnswer(subject, fill)).toMatchObject({
      tag: "invalid",
      resolution: { message: ASKS },
    });
  });

  test("a source that left the battle is not asked about", () => {
    const session = frightenedOf(fighterSession(), fighterId, wizardId);
    const combatants = new Map(session.state.combatants);
    combatants.delete(wizardId);
    expect(frightenedSourceIds(session.state, fighterId)).toEqual([wizardId]);
    expect(
      frightenedSourceIds({ ...session.state, combatants }, fighterId),
    ).toEqual([]);
    expect(frightenedSourceIds(session.state, goblinId)).toEqual([]);
  });

  test.each([
    { line: LIT, rollMode: "disadvantage" },
    { line: NO_LINE, rollMode: undefined },
  ] as const)(
    "a weapon attack at an object: $rollMode",
    ({ line, rollMode }) => {
      const table = battleTable(
        frightenedOf(fighterSession(), fighterId, wizardId),
      );
      const subject = fighterAttackSubject(table.state(), "Longsword");
      const objectId = battleObjectId("feared-door");
      const fill = (facts: readonly ReturnType<typeof fear>[]) =>
        throughCodec({
          kind: "objectTargetChoice",
          holeId: attackInitialTargetHole(table.state(), subject).holeId,
          value: objectId,
          spatialFacts: [
            {
              kind: "attackObjectTarget",
              actorId: fighterId,
              objectId,
              range: { kind: "meleeReach" },
              attackerCanSeeObject: true,
              cover: "none",
              armorClass: armorClass(15),
              damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
            },
            ...facts,
          ],
        });
      expect(table.tryAnswer(subject, fill([]))).toMatchObject({
        tag: "invalid",
        resolution: { message: ASKS },
      });
      expect(
        table.hole(
          table.answer(
            subject,
            fill([fear(fighterId, wizardId, at(30, line))]),
          ),
          "attackRoll",
        ).rollMode,
      ).toBe(rollMode);
    },
  );
});

describe("a Frightened caster's spell attacks", () => {
  function session(spellId: string) {
    return spellBattle({
      cantrips: [spellRecord(spellId)],
      casterClassLevels: [{ className: "wizard", level: 1 }],
    });
  }

  test.each([fireBoltUnitId, "eldritch_blast"])(
    "%s reads the target's own facts when it is the source",
    (spellId) => {
      const frightened = frightenedOf(
        session(spellId),
        spellCasterId,
        spellTargetId,
      );
      const act = spellAct({ session: frightened, spellId });
      const hole = requireHole(act.initialHoles, "targetChoice");
      expect(hole.frightenedSourceSightRequest).toEqual({
        observerId: spellCasterId,
        sourceIds: [spellTargetId],
      });
      const table = battleTable(frightened);
      const fill = spellTargetFill(hole, spellId, spellCasterId, spellTargetId);
      expect(
        table.hole(table.answer(act.subject, throughCodec(fill)), "attackRoll")
          .rollMode,
      ).toBe("disadvantage");
    },
  );

  test("a melee spell attack without its distance asks for the source's sight", () => {
    const frightened = frightenedOf(
      session(shockingGraspUnitId),
      spellCasterId,
      spellTargetId,
    );
    const act = spellAct({ session: frightened, spellId: shockingGraspUnitId });
    const table = battleTable(frightened);
    const fill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      shockingGraspUnitId,
      spellCasterId,
      spellTargetId,
    );
    const facts = (fill.spatialFacts ?? []).map(
      (fact): BattleTargetSpatialFact => {
        if (fact.kind !== "spellTarget") return fact;
        const { distanceFeet: _distance, ...rest } = fact;
        return rest;
      },
    );
    expect(
      table.tryAnswer(act.subject, { ...fill, spatialFacts: facts }),
    ).toMatchObject({ tag: "invalid", resolution: { message: ASKS } });
    expect(
      table.hole(
        table.answer(act.subject, {
          ...fill,
          spatialFacts: [
            ...facts,
            fear(spellCasterId, spellTargetId, at(5, LIT)),
          ],
        }),
        "attackRoll",
      ).rollMode,
    ).toBe("disadvantage");
  });

  test.each([
    { spellId: fireBoltUnitId, line: LIT, rollMode: "disadvantage" },
    { spellId: fireBoltUnitId, line: NO_LINE, rollMode: undefined },
    { spellId: "eldritch_blast", line: LIT, rollMode: "disadvantage" },
    { spellId: "eldritch_blast", line: NO_LINE, rollMode: undefined },
  ] as const)(
    "$spellId at an object: $rollMode",
    ({ spellId, line, rollMode }) => {
      const frightened = frightenedOf(
        session(spellId),
        spellCasterId,
        spellTargetId,
      );
      const act = spellAct({ session: frightened, spellId });
      const hole = requireHole(act.initialHoles, "objectTargetChoice");
      expect(hole.frightenedSourceSightRequest?.sourceIds).toEqual([
        spellTargetId,
      ]);
      const table = battleTable(frightened);
      const fill = spellObjectTargetFill({
        hole,
        objectId: battleObjectId("feared-crate"),
        spellId,
        casterId: spellCasterId,
        rangeFeet: movementFeet(120),
        distanceFeet: movementFeet(30),
        enemies: [],
        attackerCanSeeObject: true,
        ...(spellId === fireBoltUnitId
          ? { ignitionDisposition: { kind: "notFlammable" as const } }
          : {}),
      });
      expect(table.tryAnswer(act.subject, fill)).toMatchObject({
        tag: "invalid",
        resolution: { message: ASKS },
      });
      expect(
        table.hole(
          table.answer(
            act.subject,
            throughCodec({
              ...fill,
              spatialFacts: [
                ...fill.spatialFacts,
                fear(spellCasterId, spellTargetId, at(30, line)),
              ],
            }),
          ),
          "attackRoll",
        ).rollMode,
      ).toBe(rollMode);
    },
  );
});

describe("a Frightened reactor's Opportunity Attack", () => {
  /** The goblin leaves the fighter's reach, and the fighter reacts. */
  function opportunityAttack(sourceId: CombatantId) {
    const session = frightenedOf(
      fighterSession({ fighterInitiative: 1 }),
      fighterId,
      sourceId,
    );
    const table = battleTable(session);
    const subject = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "move",
    } satisfies BattleSubject;
    const provoked = table.answer(
      subject,
      movementFill(table.hole(table.answer(subject), "movement"), {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              fighterAttackSubject(table.state(), "Longsword"),
            ),
          },
        ],
      }),
    );
    if (provoked.kind !== "interruptDecision")
      throw new Error("Expected the Opportunity Attack window.");
    const choice = provoked.choices.find(
      (candidate) => candidate.kind === "nestedProcedure",
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "opportunityAttack"
    )
      throw new Error("Expected the Opportunity Attack.");
    const started = table.decide(
      interruptDecisionFill(provoked.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    );
    return { table, subject: choice.subject, started };
  }

  test("reads the threat's place when the mover is the source", () => {
    const { table, started } = opportunityAttack(goblinId);
    expect(table.hole(started, "attackRoll").rollMode).toBe("disadvantage");
  });

  test.each([
    { line: LIT, rollMode: "disadvantage" },
    { line: NO_LINE, rollMode: undefined },
  ] as const)(
    "asks where another source is: $rollMode",
    ({ line, rollMode }) => {
      const { table, subject, started } = opportunityAttack(wizardId);
      const hole = table.hole(started, "targetChoice");
      expect(hole.choices).toEqual([goblinId]);
      expect(hole.frightenedSourceSightRequest?.sourceIds).toEqual([wizardId]);
      expect(
        table.hole(
          table.answer(
            subject,
            targetFill(hole, goblinId, [
              fear(fighterId, wizardId, at(30, line)),
            ]),
          ),
          "attackRoll",
        ).rollMode,
      ).toBe(rollMode);
    },
  );
});

describe("a Frightened creature's ability checks", () => {
  const hide = {
    tag: "action",
    actorId: fighterId,
    action: "hide",
  } satisfies BattleSubject;
  const search = {
    tag: "action",
    actorId: fighterId,
    action: "search",
  } satisfies BattleSubject;

  function sightFill(
    hole: { readonly holeId: BattleFill["holeId"] },
    ...facts: readonly BattleTargetSpatialFact[]
  ) {
    return throughCodec({
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: facts,
    });
  }

  test.each(FRIGHTENED_SIGHT_CASES)(
    "Hide with the source $name: Disadvantage $withinLineOfSight",
    (input) => {
      const session = fearfulFighter(input);
      const act = discoverBattleActs(session).find(
        (candidate) =>
          candidate.subject.tag === "action" &&
          candidate.subject.action === "hide",
      );
      if (act === undefined) throw new Error("Expected Hide.");
      const asked = findHole(act.initialHoles, "targetSpatialFacts");
      expect(asked).toMatchObject({
        frightenedSourceSightRequest: {
          observerId: fighterId,
          sourceIds: [wizardId],
        },
      });
      const table = battleTable(session);
      const sight = sightFill(
        asked,
        fear(fighterId, wizardId, input.sightFacts),
      );
      const check = table.hole(table.answer(hide, sight), "abilityCheck");
      expect(check.rollMode).toBe(
        input.withinLineOfSight ? "disadvantage" : undefined,
      );
      expect(table.tryAnswer(hide, abilityCheckFill(check, 17)).tag).toBe(
        "settled",
      );
    },
  );

  test("the answer names each source once, and nothing else", () => {
    const table = battleTable(
      frightenedOf(fighterSession(), fighterId, wizardId),
    );
    const asked = table.hole(table.answer(hide), "targetSpatialFacts");
    const seen = fear(fighterId, wizardId, at(30, LIT));
    for (const facts of [
      [],
      [seen, seen],
      [fear(fighterId, goblinId, at(5, LIT))],
      [fear(goblinId, wizardId, at(5, LIT))],
    ])
      expect(table.tryAnswer(hide, sightFill(asked, ...facts))).toMatchObject({
        tag: "invalid",
        resolution: {
          message:
            "A Frightened creature's line of sight takes one frightenedSourceSight fact for each source it names, and nothing else.",
        },
      });
  });

  test("Search asks after its target is chosen", () => {
    const table = battleTable(
      frightenedOf(fighterSession({ goblinHidden: true }), fighterId, wizardId),
    );
    const target = targetFill(
      table.hole(table.answer(search), "targetChoice"),
      goblinId,
    );
    const asked = table.hole(
      table.answer(search, target),
      "targetSpatialFacts",
    );
    const sight = sightFill(asked, fear(fighterId, wizardId, at(30, LIT)));
    const check = table.hole(table.answer(search, sight), "abilityCheck");
    expect(check.rollMode).toBe("disadvantage");
    expect(table.tryAnswer(search, abilityCheckFill(check, 17)).tag).toBe(
      "settled",
    );
  });

  test("escaping a Grapple asks before the check", () => {
    const session = fighterSession();
    const grappled = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        grapples: [
          {
            grapplerId: goblinId,
            targetId: fighterId,
            escapeDc: difficultyClass(12),
            reachFeet: movementFeet(5),
            hand: "left",
          },
        ],
      },
    });
    const table = battleTable(frightenedOf(grappled, fighterId, goblinId));
    const escape = {
      tag: "action",
      actorId: fighterId,
      action: "escapeGrapple",
      skill: "athletics",
    } satisfies BattleSubject;
    const asked = table.hole(table.answer(escape), "targetSpatialFacts");
    const sight = sightFill(asked, fear(fighterId, goblinId, at(5, LIT)));
    const check = table.hole(table.answer(escape, sight), "grappleOutcome");
    expect(check).toMatchObject({ rollMode: "disadvantage" });
    expect(table.tryAnswer(escape, grappleOutcomeFill(check, true)).tag).toBe(
      "settled",
    );
  });
});
