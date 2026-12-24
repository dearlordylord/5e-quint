// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
// RAW: .references/srd-5.2.1/classes.md "Sculpt Spells" and "Potent Cantrip";
// rules-glossary.md "Ready [Action]": "When you Ready a spell, you cast it as
// normal (expending any resources used to cast it) but hold its energy, which
// you release with your Reaction when the trigger occurs."
import { classLevel, movementFeet, resourceCount } from "@dnd/shared/types";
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
import {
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
  skeletonId,
  spellTargetAllocationFill,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardId,
} from "./battle-runtime.test-support.ts";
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
  gustOfWindNorthDirectionId,
} from "./unit-profile-admission-catalog.test-support.ts";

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

/** The Evoker Readies Burning Hands, then its turn ends. */
function withReadiedBurningHands(session: EvokerSession): BattleState {
  const cast = castAct(session, "burning_hands", 1).subject;
  if (cast.tag !== "actionSpell") throw new Error("Expected an action spell.");
  const readied = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: { ...cast, mode: { tag: "ready", trigger: "attackHit" } },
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
    const state = withReadiedBurningHands(evokerBattle());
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
    expect(cast(false)).toMatchObject({
      tag: "invalid",
      message:
        "Each protected creature the spell affects must succeed on the saving throw without rolling.",
    });
  });
});

describe("Sculpt Spells beside other rules", () => {
  /** An Evoker 6 / Sorcerer 3 that knows one Metamagic option. */
  function evokerSorcerer(
    option: NonNullable<
      Parameters<typeof characterSeed>[0]["metamagic"]
    >["knownOptions"][number],
  ) {
    return evokerBattle({
      evoker: {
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
  test("Sacred Flame asks for protected creatures with its target, and spares a chosen target", () => {
    const session = evokerBattle();
    const { state } = session;
    const act = castAct(session, "sacred_flame", null);
    const target = act.initialHoles.find(({ kind }) => kind === "targetChoice");
    if (target === undefined) throw new Error("Expected the target.");
    const protectionHole = protectedCreaturesHole(act.initialHoles);
    // A cantrip is level 0: 1 plus its level is one creature.
    expect(protectionHole).toMatchObject({ minTargets: 0, maxTargets: 1 });
    const aimed = targetFill(target, skeletonId);

    const save = (protectedIds: readonly CombatantId[]) =>
      requireHole(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [aimed, protectedCreaturesFill(protectionHole, protectedIds)],
        }),
        "savingThrowOutcome",
      );
    const spared = save([skeletonId]);
    expect(spared.targetAutomaticSuccesses).toEqual([skeletonId]);
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          aimed,
          protectedCreaturesFill(protectionHole, [skeletonId]),
          savingThrowOutcomeFill(spared, [
            { targetId: skeletonId, succeeded: true, withoutRoll: true },
          ]),
        ],
      }),
    );
    expect(damageTaken(state, resolved.state, skeletonId)).toBe(0);

    const unprotected = save([]);
    expect(unprotected.targetAutomaticSuccesses).toBeUndefined();
    expect(
      asked(state, act.subject, [
        aimed,
        protectedCreaturesFill(protectionHole, []),
        savingThrowOutcomeFill(unprotected, [
          { targetId: skeletonId, succeeded: false, naturalD20: 2 },
        ]),
      ]).map(({ kind }) => kind),
    ).toEqual(["rolledDice"]);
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
      message: `${fighterId} automatically succeeds on this saving throw; its outcome is a success without a roll.`,
    });
    expect(
      answer({ targetId: fighterId, succeeded: true, withoutRoll: true }),
    ).toMatchObject({ tag: "resolved" });
  });
});
