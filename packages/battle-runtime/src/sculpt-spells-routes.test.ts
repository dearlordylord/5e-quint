// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
// RAW: .references/srd-5.2.1/classes.md "Sculpt Spells" and "Potent Cantrip";
// rules-glossary.md "Ready [Action]": "When you Ready a spell, you cast it as
// normal (expending any resources used to cast it) but hold its energy, which
// you release with your Reaction when the trigger occurs."
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  classLevel,
  movementFeet,
  resourceCount,
  type MovementFeet,
} from "@dnd/shared/types";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";

import { carefulSpellProtectedTargetsHoleId } from "./battle-reducer/spells-damage-fills.ts";
import { spellSaveProtectedCreaturesHoleId } from "./battle-reducer/spell-save-protected-creatures.ts";
import { resolveBattleRuntimeSubjectWithTableD20TestCircumstances } from "./battle-session-execution.ts";
import { d20TestResolutionId } from "./d20-test-circumstance.ts";
import type {
  BattleFill,
  BattleHole,
  BattleSpellAreaChoice,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  at,
  DARK,
  LIT,
  senseUnitRefs,
  SIGHT_CASES,
  withSightConditions,
  type SightCase,
} from "./creature-sight-cases.test-support.ts";
import {
  battleProcedureExecutionRefForSpellHoleForTest,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  endTurn,
  evasionFeature,
  fighterId,
  goblinId,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  secondSkeletonId,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  spellTargetAllocationFill,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  battleTablePositionId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import {
  castAct,
  damageTaken,
  evokerBattle,
  protectedCreaturesFill,
  protectedCreaturesHole,
  PROTECTED_CREATURES_LABEL,
  sculptSpellsUnitRef,
  type EvokerSession,
} from "./sculpt-spells.test-support.ts";
import {
  gustOfWindAreaId,
  gustOfWindEastDirectionId,
  gustOfWindNorthDirectionId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  bonusSpellAct,
  directionalPersistentAreaDirectionChangeAct,
  directionalPersistentAreaDirectionChoiceFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

// Burning Hands' 3d6 at level 1, and what a success leaves of its 9.
const BURNING_HANDS_ROLL = [[4, 3, 2]] as const;
const HALF = 4;

function labels(holes: readonly BattleHole[]) {
  return holes.map(({ label }) => label);
}

function asked(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[] = [],
) {
  return battleResolutionHolesForTest(
    requireNeedsHoles(resolveBattleSubject({ state, subject, fills })),
  );
}

/** Resolves a spell with one damage roll, when anyone takes damage. */
function resolvedSpell(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
  damage: readonly (readonly number[])[] = BURNING_HANDS_ROLL,
): BattleState {
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...fills, damageRollFillWithGroups(roll, damage)],
    }),
  ).state;
}

/** The Evoker Readies the spell, then its turn ends. */
function withReadied(...cast: Parameters<typeof castAct>): BattleState {
  const [{ state }] = cast;
  const { subject } = castAct(...cast);
  if (subject.tag !== "actionSpell") throw new Error("Expected a spell.");
  const readied = requireResolved(
    resolveBattleSubject({
      state,
      subject: { ...subject, mode: { tag: "ready", trigger: "attackHit" } },
      fills: [],
    }),
  ).state;
  return requireResolved(endTurn({ state: readied, actorId: wizardId })).state;
}

function releaseAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "releaseReadiedSpell",
  );
  if (act === undefined) throw new Error("Expected the Readied release.");
  return act;
}

describe("Sculpt Spells asks for the choice before any save", () => {
  test.each([
    { spell: "burning_hands", slotLevel: 1 },
    { spell: "acid_splash", slotLevel: null },
    { spell: "faerie_fire", slotLevel: 1 },
    { spell: "gust_of_wind", slotLevel: 2 },
  ] as const)(
    "a cast of $spell offers what resolving it asks first",
    ({ spell, slotLevel }) => {
      const session = evokerBattle();
      const act = castAct(session, spell, slotLevel);
      expect(labels(act.initialHoles)).toEqual([PROTECTED_CREATURES_LABEL]);
      expect(act.initialHoles).toEqual(asked(session.state, act.subject));

      const unfeatured = evokerBattle({ evoker: { characterUnitRefs: [] } });
      expect(
        castAct(unfeatured, spell, slotLevel).initialHoles.map(
          ({ kind }) => kind,
        ),
      ).toEqual(["savingThrowOutcome"]);
    },
  );

  test("a Readied Burning Hands asks as it is released, and spares the ally", () => {
    const state = withReadied(evokerBattle(), "burning_hands", 1);
    const act = releaseAct(state);
    expect(labels(act.initialHoles)).toEqual([PROTECTED_CREATURES_LABEL]);
    expect(act.initialHoles).toEqual(asked(state, act.subject));

    const protection = protectedCreaturesFill(
      protectedCreaturesHole(act.initialHoles),
      [fighterId],
    );
    const save = requireHole(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [protection],
      }),
      "savingThrowOutcome",
    );
    expect(save.targetAutomaticSuccesses).toEqual([fighterId]);
    const released = resolvedSpell(state, act.subject, [
      protection,
      savingThrowOutcomeFill(save, [
        { targetId: fighterId, succeeded: true, withoutRoll: true },
        { targetId: skeletonId, succeeded: true, naturalD20: 15 },
      ]),
    ]);
    expect(damageTaken(state, released, fighterId)).toBe(0);
    expect(damageTaken(state, released, skeletonId)).toBe(HALF);
  });

  test("Gust of Wind pushes only the creature its caster left unprotected", () => {
    const session = evokerBattle();
    const { state } = session;
    const act = castAct(session, "gust_of_wind", 2);
    const protection = protectedCreaturesFill(
      protectedCreaturesHole(act.initialHoles),
      [fighterId],
    );
    const save = requireHole(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [protection],
      }),
      "savingThrowOutcome",
    );
    expect(save.targetAutomaticSuccesses).toEqual([fighterId]);
    const line = (
      pushedIds: readonly CombatantId[],
    ): Extract<
      BattleSpellAreaChoice,
      { kind: "directionalPersistentAreaArea" }
    > => ({
      kind: "directionalPersistentAreaArea",
      areaId: gustOfWindAreaId,
      directionId: gustOfWindNorthDirectionId,
      originAnchorId: wizardId,
      affectedTargetIds: [fighterId, skeletonId],
      creaturePushes: pushedIds.map((targetId) => ({
        targetId,
        disposition: {
          kind: "pushed",
          distanceFeet: movementFeet(15),
          destinationId: battleTablePositionId(`pushed:${targetId}`),
          provokesOpportunityAttacks: false,
        },
      })),
    });
    const cast = (allySucceeds: boolean) => {
      const rolled = savingThrowOutcomeFill(save, [
        { targetId: fighterId, succeeded: allySucceeds, withoutRoll: true },
        { targetId: skeletonId, succeeded: false, naturalD20: 2 },
      ]);
      return resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          protection,
          {
            ...rolled,
            value: {
              ...rolled.value,
              area: line(allySucceeds ? [skeletonId] : [fighterId, skeletonId]),
            },
          },
        ],
      });
    };
    expect(cast(true).tag).toBe("resolved");
    // It may still choose to fail, and then the wind pushes it too.
    expect(cast(false).tag).toBe("resolved");
  });
});

// classes.md:11534, Sculpt Spells: "When you cast an Evocation spell that
// affects other creatures that you can see, you can choose a number of them".
describe('Sculpt Spells chooses from "other creatures that you can see"', () => {
  type Conditions = Pick<SightCase, "blinded" | "targetInvisible" | "sense">;

  /** The Evoker's battle under the case's conditions on it and a creature. */
  const battleWith = (sightCase: Conditions, targetId: CombatantId) =>
    withSightConditions(
      evokerBattle({
        evoker: {
          characterUnitRefs: [
            sculptSpellsUnitRef(),
            ...senseUnitRefs(sightCase.sense, "wizard"),
          ],
        },
      }),
      sightCase,
      { observerId: wizardId, targetId },
    );

  /** The spell's questions once these answers are in, as a host is asked them. */
  const askedAtTheTable = (
    session: EvokerSession,
    subject: BattleSubject,
    fills: readonly BattleFill[] = [],
  ) => {
    const table = battleTable(session);
    const frontier = table.answer(subject, ...fills);
    if (frontier.kind !== "holes") throw new Error("Expected questions.");
    return { table, holes: frontier.holes };
  };

  const offersProtection = (holes: readonly BattleHole[]) =>
    labels(holes).includes(PROTECTED_CREATURES_LABEL);

  // The offer and the question count the same senses.
  test.each(SIGHT_CASES)("$name", (sightCase) => {
    const session = battleWith(sightCase, fighterId);
    const { subject, initialHoles } = castAct(session, "burning_hands", 1);
    const { table, holes } = askedAtTheTable(session, subject);
    expect(initialHoles).toEqual(holes);
    if (sightCase.blinded === true && sightCase.needs === false) {
      expect(holes.map(({ kind }) => kind)).toEqual(["savingThrowOutcome"]);
      return;
    }
    const hole = protectedCreaturesHole(holes);
    expect(hole.choices.includes(fighterId)).toBe(sightCase.needs !== false);
    if (sightCase.needs === false) return;
    // Blinding the caster puts every other creature beyond its normal sight.
    const needed = sightCase.blinded === true ? hole.choices : [fighterId];
    expect(hole.targetSightRequest).toEqual({
      kind: "actorSeesTarget",
      actorId: wizardId,
      sightFactsRequiredFor: sightCase.needs === "required" ? needed : [],
    });
    const answer = table.tryAnswer(
      subject,
      protectedCreaturesFill(hole, [fighterId], sightCase.sightFacts),
    );
    expect(
      answer.tag === "invalid" ? answer.resolution.message : undefined,
    ).toBe(
      sightCase.refused &&
        {
          factsMissing: `${fighterId}: Whether the caster sees it depends on a special sense: supply distanceFeet and targetSightFacts on its spellTarget entry.`,
          notSeen: `${fighterId}: The user can't see the target.`,
        }[sightCase.refused],
    );
  });

  test("another caster's sight of a creature isn't the Evoker's", () => {
    const session = evokerBattle();
    const { subject } = castAct(session, "burning_hands", 1);
    const { table, holes } = askedAtTheTable(session, subject);
    const dark = protectedCreaturesFill(
      protectedCreaturesHole(holes),
      [fighterId],
      at(30, DARK),
    );
    expect(table.tryAnswer(subject, dark).tag).toBe("invalid");
    expect(
      table.tryAnswer(subject, {
        ...dark,
        spatialFacts: dark.spatialFacts?.map((fact) => ({
          ...fact,
          casterId: skeletonId,
        })),
      }).tag,
    ).toBe("needsHoles");
  });

  /** Whether Sacred Flame, which needs sight of its target too, can take the Skeleton. */
  const offersTheSkeleton = (sightCase: Conditions) =>
    discoverBattleActs(battleWith(sightCase, skeletonId))
      .filter(
        (act) =>
          battleActSpellPresentation(act)?.invocation.spellId ===
          "sacred_flame",
      )
      .flatMap(({ initialHoles }) => initialHoles)
      .some(
        (hole) =>
          hole.kind === "targetChoice" && hole.choices.includes(skeletonId),
      );

  /** What Sacred Flame asks after its target, a Skeleton 5 feet away in good light. */
  const askedAtTheSkeleton = (sightCase: Conditions) => {
    const session = battleWith(sightCase, skeletonId);
    const { subject, initialHoles } = castAct(session, "sacred_flame", null);
    const [target] = initialHoles;
    if (target?.kind !== "targetChoice") throw new Error("Expected a target.");
    const { distanceFeet, cover, ...targetSightFacts } = at(5, LIT);
    const aimed = targetFill(target, skeletonId);
    return askedAtTheTable(session, subject, [
      {
        ...aimed,
        spatialFacts: (aimed.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget"
            ? { ...fact, distanceFeet, cover, targetSightFacts }
            : fact,
        ),
      },
    ]).holes;
  };

  test.each<Conditions & { readonly name: string }>([
    { name: "a Blinded Evoker", blinded: true },
    { name: "an Invisible target", targetInvisible: true },
  ])(
    "Sacred Flame spares nobody for $name, whom it can't strike",
    (sightCase) => {
      expect(offersTheSkeleton(sightCase)).toBe(false);
      expect(offersTheSkeleton({})).toBe(true);
    },
  );

  test.each<Conditions & { readonly name: string }>([
    { name: "Blinded with Blindsight", blinded: true, sense: "blindsight" },
    {
      name: "Invisible target with Truesight",
      targetInvisible: true,
      sense: "truesight",
    },
  ])("Sacred Flame asks the table to place its target: $name", (sightCase) => {
    expect(protectedCreaturesHole(askedAtTheSkeleton(sightCase))).toMatchObject(
      {
        choices: [skeletonId],
        maxTargets: 1,
        targetSightRequest: { sightFactsRequiredFor: [skeletonId] },
      },
    );
  });

  test("a Readied Burning Hands counts sight as it is released", () => {
    const readied = withReadied(evokerBattle(), "burning_hands", 1);
    const blinded = withSightConditions(
      battleRuntimeSessionForTest({ ...evokerBattle(), state: readied }),
      { blinded: true },
      { observerId: wizardId, targetId: fighterId },
    ).state;
    expect(offersProtection(releaseAct(readied).initialHoles)).toBe(true);
    const act = releaseAct(blinded);
    expect(offersProtection(act.initialHoles)).toBe(false);
    expect(act.initialHoles).toEqual(asked(blinded, act.subject));
  });

  /** Protects the ally, with what the table says about the caster's sight of it. */
  const protectingAlly = (
    session: EvokerSession,
    sight: {
      readonly distanceFeet?: MovementFeet;
      readonly targetSightFacts?: ObserverSightLineFacts;
    },
  ) => {
    const { subject } = castAct(session, "burning_hands", 1);
    const hole = protectedCreaturesHole(
      castAct(evokerBattle(), "burning_hands", 1).initialHoles,
    );
    return resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        {
          kind: "spellTargetList",
          holeId: hole.holeId,
          value: { targetIds: [fighterId] },
          spatialFacts: [
            {
              kind: "spellTarget",
              casterId: wizardId,
              targetId: fighterId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(hole),
              ...sight,
            },
          ],
        },
      ],
    });
  };

  test("a Blinded Evoker can see no other creature, so it isn't asked", () => {
    const session = evokerBattle({ evoker: { conditions: ["blinded"] } });
    const { subject, initialHoles } = castAct(session, "burning_hands", 1);
    expect(initialHoles.map(({ kind }) => kind)).toEqual([
      "savingThrowOutcome",
    ]);
    expect(initialHoles).toEqual(asked(session.state, subject));
    expect(protectingAlly(session, {})).toMatchObject({
      tag: "invalid",
      message:
        "Protected creatures require a caster feature that protects creatures from this spell's save, and another creature the spell can affect that the caster could see.",
    });
  });

  test("an Invisible ally isn't a creature the Evoker can see; the Skeletons are", () => {
    const session = evokerBattle({ ally: { conditions: ["invisible"] } });
    expect(
      protectedCreaturesHole(castAct(session, "burning_hands", 1).initialHoles)
        .choices,
    ).toEqual([skeletonId, secondSkeletonId]);
    expect(protectingAlly(session, {})).toMatchObject({
      tag: "invalid",
      message: `Choose 0 to 2 different creatures from: ${skeletonId}, ${secondSkeletonId}.`,
    });
  });

  test("the table's sight facts can say the Evoker can't see a creature it was offered", () => {
    const session = evokerBattle();
    const fog = { hasSightLine: false, illumination: "brightLight" } as const;
    expect(
      protectingAlly(session, {
        distanceFeet: movementFeet(10),
        targetSightFacts: fog,
      }),
    ).toMatchObject({
      tag: "invalid",
      message: `${fighterId}: The user can't see the target.`,
    });
    expect(protectingAlly(session, { targetSightFacts: fog })).toMatchObject({
      tag: "invalid",
      message: `${fighterId}: sight facts for a protected creature need its distanceFeet.`,
    });
    const seen = protectingAlly(session, {
      distanceFeet: movementFeet(10),
      targetSightFacts: { hasSightLine: true, illumination: "brightLight" },
    });
    expect(
      requireHole(seen, "savingThrowOutcome").targetAutomaticSuccesses,
    ).toEqual([fighterId]);
  });
});

describe("Sculpt Spells beside other rules", () => {
  /** An Evoker 6 / Sorcerer 3 that knows one Metamagic option. */
  function evokerSorcerer(
    option: NonNullable<
      Parameters<typeof characterSeed>[0]["metamagic"]
    >["knownOptions"][number],
    evoker: Partial<Parameters<typeof characterSeed>[0]> = {},
  ) {
    return evokerBattle({
      evoker: {
        ...evoker,
        classLevels: [
          { className: "wizard", level: 6 },
          { className: "sorcerer", level: 3 },
        ],
        resources: [
          {
            unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
            pointsRemaining: resourceCount(3),
          },
        ],
        metamagic: {
          sorceryPointResourceUnitId: parseSharedUnitId(
            "sorcerer_font_of_magic",
          ),
          spellUseLimit: "one_per_spell_unless_option_allows_stacking",
          knownOptions: [option],
        },
      },
    });
  }

  test("an ally that Careful Spell protects too is protected once", () => {
    const session = evokerSorcerer({
      effectKind: "saving_throw_protection",
      stackingMode: "one_per_spell",
      sorceryPointCost: resourceCount(1),
    });
    const { state } = session;
    const { initialHoles, subject } = castAct(
      session,
      "burning_hands",
      1,
      true,
    );
    expect(labels(initialHoles)).toEqual([
      "Spell Careful Spell protected targets",
      PROTECTED_CREATURES_LABEL,
    ]);
    expect(initialHoles).toEqual(asked(state, subject));
    const [careful] = initialHoles;
    if (careful === undefined) throw new Error("Expected Careful Spell.");
    const choices = [
      protectedCreaturesFill(careful, [fighterId, skeletonId]),
      protectedCreaturesFill(protectedCreaturesHole(initialHoles), [fighterId]),
    ];
    const save = requireHole(
      resolveBattleSubject({ state, subject, fills: choices }),
      "savingThrowOutcome",
    );
    expect(save.targetAutomaticSuccesses).toEqual([fighterId, skeletonId]);
    const after = resolvedSpell(state, subject, [
      ...choices,
      savingThrowOutcomeFill(save, [
        { targetId: fighterId, succeeded: true, withoutRoll: true },
        { targetId: skeletonId, succeeded: true, withoutRoll: true },
        { targetId: secondSkeletonId, succeeded: true, naturalD20: 15 },
      ]),
    ]);
    expect(damageTaken(state, after, fighterId)).toBe(0);
    expect(damageTaken(state, after, skeletonId)).toBe(0);
    expect(damageTaken(state, after, secondSkeletonId)).toBe(HALF);
  });

  // spells.md, Careful Spell: "choose a number of those creatures up to your
  // Charisma modifier" asks for no sight.
  test("a Blinded caster's Careful Spell still offers every creature, and Sculpt Spells isn't asked", () => {
    const session = evokerSorcerer(
      {
        effectKind: "saving_throw_protection",
        stackingMode: "one_per_spell",
        sorceryPointCost: resourceCount(1),
      },
      { conditions: ["blinded"] },
    );
    const { initialHoles } = castAct(session, "burning_hands", 1, true);
    expect(labels(initialHoles)).toEqual([
      "Spell Careful Spell protected targets",
    ]);
    const [careful] = initialHoles;
    expect(careful).toMatchObject({
      choices: [fighterId, skeletonId, secondSkeletonId],
    });
    expect(careful).not.toHaveProperty("targetSightRequest");
  });

  test("the table is asked about the creatures that roll, not the protected ones", () => {
    const requestedTargets = (
      session: EvokerSession,
      subject: BattleSubject,
      fills: readonly BattleFill[],
    ) => {
      const result = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session,
        subject,
        fills,
        d20TestResolutionId: d20TestResolutionId("sculpt-spells-save"),
        tableD20TestCircumstanceDecisions: [],
      });
      if (result.tag !== "needsHoles") throw new Error(result.tag);
      return result.d20TestCircumstanceRequests.map(({ targetId }) => targetId);
    };
    const session = evokerBattle();
    const act = castAct(session, "burning_hands", 1);
    expect(
      requestedTargets(session, act.subject, [
        protectedCreaturesFill(protectedCreaturesHole(act.initialHoles), [
          fighterId,
        ]),
      ]),
    ).toEqual([]);

    const heightened = evokerSorcerer({
      effectKind: "saving_throw_disadvantage",
      stackingMode: "one_per_spell",
      sorceryPointCost: resourceCount(2),
    });
    const heightenedAct = castAct(heightened, "burning_hands", 1, true);
    const target = heightenedAct.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    if (target === undefined) throw new Error("Expected Heightened Spell.");
    expect(
      requestedTargets(heightened, heightenedAct.subject, [
        targetFill(target, skeletonId),
        protectedCreaturesFill(
          protectedCreaturesHole(heightenedAct.initialHoles),
          [fighterId],
        ),
      ]),
    ).toEqual([skeletonId]);
  });

  test("Evasion and an automatic success keep their own damage beside a protected ally", () => {
    const failingRogueId = combatantId("failing-rogue");
    const succeedingRogueId = combatantId("succeeding-rogue");
    const rogue = (id: CombatantId, initiative: number) =>
      characterSeed({
        combatantId: id,
        displayName: id,
        initiative,
        classLevels: [{ className: "rogue", level: 7 }],
        attack: null,
        currentHp: 20,
        maxHp: 20,
        unitFeatures: [evasionFeature()],
        characterUnitRefs: [
          supportedBattleUnitRef(unitLibrary.requireUnit("rogue_evasion")),
        ],
      });
    const session = evokerBattle({
      enemies: [
        rogue(failingRogueId, 12),
        rogue(succeedingRogueId, 11),
        statBlockCreatureInit({
          combatantId: goblinId,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_rakshasa"),
          ),
          initiative: 10,
        }),
      ],
    });
    const { state } = session;
    const { initialHoles, subject } = castAct(session, "burning_hands", 1);
    const burn = (protectedIds: readonly CombatantId[]) => {
      const protection = protectedCreaturesFill(
        protectedCreaturesHole(initialHoles),
        protectedIds,
      );
      const save = requireHole(
        resolveBattleSubject({ state, subject, fills: [protection] }),
        "savingThrowOutcome",
      );
      expect(new Set(save.targetAutomaticSuccesses)).toEqual(
        new Set([...protectedIds, goblinId]),
      );
      const after = resolvedSpell(state, subject, [
        protection,
        savingThrowOutcomeFill(save, [
          { targetId: fighterId, succeeded: true, withoutRoll: true },
          { targetId: failingRogueId, succeeded: false, naturalD20: 2 },
          { targetId: succeedingRogueId, succeeded: true, naturalD20: 18 },
          { targetId: goblinId, succeeded: true, withoutRoll: true },
        ]),
      ]);
      return [fighterId, failingRogueId, succeedingRogueId, goblinId].map(
        (id) => damageTaken(state, after, id),
      );
    };
    expect(burn([fighterId])).toEqual([0, HALF, 0, HALF]);
    expect(burn([fighterId, goblinId])).toEqual([0, HALF, 0, 0]);
  });

  test("Potent Cantrip's half damage doesn't reach a protected creature", () => {
    const potentCantrip = unitLibrary.requireUnit("wizard_potent_cantrip");
    const session = evokerBattle({
      evoker: {
        characterUnitRefs: [
          sculptSpellsUnitRef(),
          supportedBattleUnitRef(potentCantrip),
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(potentCantrip, [
            { className: "wizard", level: classLevel(6) },
          ]),
        ],
      },
    });
    const { state } = session;
    const { initialHoles, subject } = castAct(session, "acid_splash", null);
    const protection = protectedCreaturesFill(
      protectedCreaturesHole(initialHoles),
      [fighterId],
    );
    const save = requireHole(
      resolveBattleSubject({ state, subject, fills: [protection] }),
      "savingThrowOutcome",
    );
    const after = resolvedSpell(
      state,
      subject,
      [
        protection,
        savingThrowOutcomeFill(save, [
          { targetId: fighterId, succeeded: true, withoutRoll: true },
          { targetId: skeletonId, succeeded: true, naturalD20: 18 },
        ]),
      ],
      [[5, 4]],
    );
    expect(damageTaken(state, after, fighterId)).toBe(0);
    expect(damageTaken(state, after, skeletonId)).toBe(HALF);
  });
});

test("a spell without a save refuses a choice of protected creatures", () => {
  const session = evokerBattle();
  const { state } = session;
  const { initialHoles, subject } = castAct(session, "magic_missile", 1);
  const [allocation] = initialHoles;
  if (allocation === undefined) throw new Error("Expected the darts.");
  const darts = spellTargetAllocationFill(allocation, [
    { targetId: skeletonId, count: 3 },
  ]);
  expect(asked(state, subject, [darts]).map(({ kind }) => kind)).toEqual([
    "rolledDice",
  ]);
  for (const holeIdFor of [
    spellSaveProtectedCreaturesHoleId,
    carefulSpellProtectedTargetsHoleId,
  ]) {
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          darts,
          {
            ...protectedCreaturesFill(allocation, [fighterId]),
            holeId: holeIdFor({ procedure: "repeatedDamageAllocation" }),
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "Spell target list does not match this spell act.",
    });
  }
});

describe("Sculpt Spells beyond the cast's own area save", () => {
  /** What Sacred Flame asks, cast or released at one target. */
  function sacredFlame(
    state: BattleState,
    act: Pick<ReturnType<typeof castAct>, "subject" | "initialHoles">,
    targetId: CombatantId = skeletonId,
  ) {
    const { subject, initialHoles } = act;
    // A choice asked beside the target could name creatures it can't affect.
    expect(initialHoles.map(({ kind }) => kind)).toEqual(["targetChoice"]);
    const [target] = initialHoles;
    if (target?.kind !== "targetChoice") throw new Error("Expected a target.");
    const aimed = targetFill(target, targetId);
    const answers = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills: [aimed, ...fills] });
    return { answers, asks: () => asked(state, subject, [aimed]) };
  }

  /** The target is spared, and no other creature can be chosen. */
  function expectOnlyTheTargetCanBeSpared(
    state: BattleState,
    { answers, asks }: ReturnType<typeof sacredFlame>,
  ) {
    expect(labels(asks())).toEqual([PROTECTED_CREATURES_LABEL]);
    const hole = protectedCreaturesHole(asks());
    expect(hole).toMatchObject({
      minTargets: 0,
      maxTargets: 1,
      choices: [skeletonId],
    });
    expect(answers(protectedCreaturesFill(hole, [fighterId]))).toMatchObject({
      tag: "invalid",
      message: `Choose 0 to 1 different creatures from: ${skeletonId}.`,
    });

    const protection = protectedCreaturesFill(hole, [skeletonId]);
    const save = requireHole(answers(protection), "savingThrowOutcome");
    expect(save.targetAutomaticSuccesses).toEqual([skeletonId]);
    const spared = requireResolved(
      answers(
        protection,
        savingThrowOutcomeFill(save, [
          { targetId: skeletonId, succeeded: true, withoutRoll: true },
        ]),
      ),
    );
    expect(damageTaken(state, spared.state, skeletonId)).toBe(0);
  }

  test("Sacred Flame asks after its target whether to spare that creature", () => {
    const session = evokerBattle();
    const { state } = session;
    const flame = sacredFlame(state, castAct(session, "sacred_flame", null));
    expectOnlyTheTargetCanBeSpared(state, flame);

    const nobody = protectedCreaturesFill(
      protectedCreaturesHole(flame.asks()),
      [],
    );
    const save = requireHole(flame.answers(nobody), "savingThrowOutcome");
    expect(save.targetAutomaticSuccesses).toBeUndefined();
    expect(
      requireHole(
        flame.answers(
          nobody,
          savingThrowOutcomeFill(save, [
            { targetId: skeletonId, succeeded: false, naturalD20: 2 },
          ]),
        ),
        "rolledDice",
      ),
    ).toBeDefined();
  });

  test("a Readied Sacred Flame asks the same as it is released", () => {
    const state = withReadied(evokerBattle(), "sacred_flame", null);
    expectOnlyTheTargetCanBeSpared(
      state,
      sacredFlame(state, releaseAct(state)),
    );
  });

  test("Sacred Flame at its own caster asks for no protected creature", () => {
    const session = evokerBattle();
    const flame = sacredFlame(
      session.state,
      castAct(session, "sacred_flame", null),
      wizardId,
    );
    expect(flame.asks().map(({ kind }) => kind)).toEqual([
      "savingThrowOutcome",
    ]);
  });

  test("a Sacred Flame that Sanctuary moves asks about its new target", () => {
    const wardedId = combatantId("warded");
    const session = evokerBattle({
      enemies: [
        characterSeed({
          combatantId: wardedId,
          displayName: "Warded",
          initiative: 25,
          attack: null,
          classLevels: [{ className: "wizard", level: 1 }],
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("sanctuary")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const sanctuary = bonusSpellAct({ session, spellId: "sanctuary" });
    const ward = sanctuary.initialHoles.find(
      ({ kind }) => kind === "spellTargetList",
    );
    if (ward?.kind !== "spellTargetList") throw new Error("Expected a ward.");
    const warded = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: sanctuary.subject,
        fills: [spellTargetListFillForTest(ward, wardedId, wardedId)],
      }),
    ).state;
    const { state } = requireResolved(
      endTurn({ state: warded, actorId: wardedId }),
    );
    const act = castAct(
      battleRuntimeSessionForTest({ ...session, state }),
      "sacred_flame",
      null,
    );
    const { answers } = sacredFlame(state, act, wardedId);
    const wardSave = requireHole(answers(), "targetingSaveInterdictionOutcome");
    const [target] = act.initialHoles;
    if (target?.kind !== "targetChoice") throw new Error("Expected a target.");
    const moved = answers({
      kind: "targetingSaveInterdictionOutcome",
      holeId: wardSave.holeId,
      value: {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId: skeletonId,
          replacementTargetKind: wardSave.replacementTargetKind,
          spatialFacts: targetFill(target, skeletonId).spatialFacts ?? [],
        },
      },
    });
    expect(
      protectedCreaturesHole(
        battleResolutionHolesForTest(requireNeedsHoles(moved)),
      ).choices,
    ).toEqual([skeletonId]);
  });

  test("a creature protected from Gust of Wind succeeds on its later Line saves without rolling", () => {
    const session = evokerBattle();
    const act = castAct(session, "gust_of_wind", 2);
    const protection = protectedCreaturesFill(
      protectedCreaturesHole(act.initialHoles),
      [fighterId, secondSkeletonId],
    );
    const save = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [protection],
      }),
      "savingThrowOutcome",
    );
    const rolled = savingThrowOutcomeFill(save, [
      { targetId: fighterId, succeeded: true, withoutRoll: true },
      { targetId: skeletonId, succeeded: true, naturalD20: 18 },
    ]);
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          protection,
          {
            ...rolled,
            value: {
              ...rolled.value,
              area: {
                kind: "directionalPersistentAreaArea",
                areaId: gustOfWindAreaId,
                directionId: gustOfWindNorthDirectionId,
                originAnchorId: wizardId,
                affectedTargetIds: [fighterId, skeletonId],
                creaturePushes: [],
              },
            },
          },
        ],
      }),
    ).state;
    // The second Skeleton is outside the Line: protecting it did nothing.
    expect(
      cast.combatants
        .get(wizardId)
        ?.activeEffects.flatMap((effect) =>
          effect.kind === "directionalPersistentArea"
            ? [effect.featureProtectedTargetIds]
            : [],
        ),
    ).toEqual([[fighterId]]);
    const lineSave = (state: BattleState) => {
      const act = discoverBattleActCandidates(state).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "directionalPersistentAreaSave",
      );
      const hole = act?.initialHoles.find(
        (candidate) => candidate.kind === "savingThrowOutcome",
      );
      if (act === undefined || hole?.kind !== "savingThrowOutcome") {
        throw new Error("Expected the Line save.");
      }
      return { act, hole };
    };

    // The Skeleton (initiative 10) acts next, then the ally (initiative 9).
    const skeletonTurn = requireResolved(
      endTurn({ state: cast, actorId: wizardId }),
    ).state;
    expect(
      lineSave(skeletonTurn).hole.targetAutomaticSuccesses,
    ).toBeUndefined();
    const allyTurn = requireResolved(
      endTurn({ state: skeletonTurn, actorId: skeletonId }),
    ).state;
    const ally = lineSave(allyTurn);
    expect(ally.hole.targetAutomaticSuccesses).toEqual([fighterId]);
    const answer = (
      outcome: Parameters<typeof savingThrowOutcomeFill>[1][number],
    ) => {
      const fill = savingThrowOutcomeFill(ally.hole, [outcome]);
      return resolveBattleSubject({
        state: allyTurn,
        subject: ally.act.subject,
        fills: [
          {
            ...fill,
            value: {
              ...fill.value,
              area: {
                kind: "directionalPersistentAreaArea",
                areaId: gustOfWindAreaId,
                directionId: gustOfWindNorthDirectionId,
                originAnchorId: wizardId,
                affectedTargetIds: [fighterId],
                creaturePushes: [],
              },
            },
          },
        ],
      });
    };
    expect(
      answer({ targetId: fighterId, succeeded: true, naturalD20: 15 }),
    ).toMatchObject({
      tag: "invalid",
      message: `${fighterId} automatically succeeds on this saving throw: give a success without a roll. Whoever plays it can also choose a failure without a roll.`,
    });
    const saved = requireResolved(
      answer({ targetId: fighterId, succeeded: true, withoutRoll: true }),
    ).state;

    // The Line keeps the choice when its caster turns it.
    const evokerTurn = requireResolved(
      endTurn({ state: saved, actorId: secondSkeletonId }),
    ).state;
    const turn = directionalPersistentAreaDirectionChangeAct(
      evokerTurn,
      wizardId,
    );
    const direction = requireHole(
      resolveBattleSubject({
        state: evokerTurn,
        subject: turn.subject,
        fills: [],
      }),
      "directionalPersistentAreaDirectionChoice",
    );
    const turned = requireResolved(
      resolveBattleSubject({
        state: evokerTurn,
        subject: turn.subject,
        fills: [directionalPersistentAreaDirectionChoiceFill(direction)],
      }),
    ).state;
    const nextAllyTurn = [wizardId, skeletonId].reduce(
      (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
      turned,
    );
    expect(lineSave(nextAllyTurn).hole).toMatchObject({
      directionalPersistentArea: { directionId: gustOfWindEastDirectionId },
      targetAutomaticSuccesses: [fighterId],
    });
  });
});
