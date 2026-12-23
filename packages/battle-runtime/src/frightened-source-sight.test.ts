import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";
import {
  initiativeScore,
  startBattleSessionRight,
  characterSeed,
  wizardSpellcasting,
  spellRecord,
  wizardId,
  statBlockCreatureInit,
  monsterResourceStatBlock,
  combatantId,
  battleId,
  discoverBattleActCandidates,
  attackTargetFill,
} from "./battle-runtime.test-support.ts";
import { castResolvedSpawnedCompanion } from "./companion-lifecycle.ts";
import { difficultyClass } from "@dnd/shared/types";
import {
  resolveBattleSubject,
  requireHole,
  targetFill,
  abilityCheckFill,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { Schema } from "effect";
import { movementFeet } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  BattleFillSchema,
  BattleHoleSchema,
} from "./battle-reducer/battle-codecs.ts";
import { reconstructReplayContinuationFills } from "./battle-reducer/replay-continuation.ts";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-reducer/battle-fill-equality.ts";
import { acceptedSubjectReplayEvidence } from "./battle-reducer/subject-continuation-phase.ts";
import {
  frightenedSourceIds,
  frightenedSourceSightHole,
  resolveFrightenedSourceSight,
  frightenedRollHasDisadvantage,
} from "./battle-reducer/frightened-source-sight.ts";
import {
  fighterId,
  goblinId,
  fighterVsGoblinBattle,
  fighterAttackSubject,
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
} from "./battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleState,
} from "./battle-state-execution.ts";

function battle(): BattleState {
  const state = fighterVsGoblinBattle();
  const fighter = state.combatants.get(fighterId)!;
  const effect = {
    kind: "condition",
    effectRef: battleEffectExecutionRefForTest("fear-sight"),
    sourceProcedureRef: battleProcedureExecutionRefForTest("fear-sight"),
    sourceCombatantId: goblinId,
    conditions: ["frightened"],
    turnStartDamage: null,
    turnRestriction: null,
    speed: null,
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    end: { kind: "expiry" },
  } as const satisfies BattleActiveEffect;
  return {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...fighter,
      activeEffects: [...fighter.activeEffects, effect],
    }),
  };
}

function qualify(
  state: BattleState,
  hasSightLine: boolean,
  illumination: "brightLight" | "darkness" = "brightLight",
  senses: readonly { kind: "darkvision"; rangeFeet: number }[] = [],
) {
  const subject = fighterAttackSubject(state);
  const hole = frightenedSourceSightHole({
    rollerId: fighterId,
    rollHoleId: holeId("sight-test-roll"),
    rollHoleInstanceKey: holeInstanceKey("sight-test-roll"),
    sourceIds: frightenedSourceIds(state, fighterId),
  });
  const fill = {
    kind: "frightenedSourceSight",
    holeId: hole.holeId,
    value: {
      sourceFacts: [
        {
          sourceId: goblinId,
          spatial: {
            distanceFeet: movementFeet(30),
            cover: "none",
            hasSightLine,
            illumination,
          },
        },
      ],
    },
  } as const satisfies BattleFill;
  return {
    hole,
    fill,
    result: resolveFrightenedSourceSight({
      state,
      subject,
      hole,
      fill,
      battleObserverSenses: () => senses,
    }),
  };
}

describe("Frightened source line of sight", () => {
  test("open line gives disadvantage only to the qualified roll; loss and recovery are separate answers", () => {
    const state = battle();
    for (const visible of [true, false, true]) {
      const { hole, result } = qualify(state, visible);
      expect(result.tag).toBe("resolved");
      if (result.tag !== "resolved") throw Error(result.message);
      expect(result.witness.withinLineOfSight).toBe(visible);
      expect(
        frightenedRollHasDisadvantage(result.state, fighterId, hole.rollHoleId),
      ).toBe(visible);
      expect(
        frightenedRollHasDisadvantage(
          result.state,
          fighterId,
          holeId("other-roll"),
        ),
      ).toBe(false);
      if (result.state.subjectResolutionPhase.kind !== "subjectContinuation")
        throw new Error("Expected accepted subject continuation");
      expect(
        acceptedSubjectReplayEvidence(result.state.subjectResolutionPhase),
      ).toMatchObject({ acceptedFrightenedSourceSight: [result.witness] });
    }
  });
  test("Blinded observer and Invisible source do not close an otherwise open line of sight", () => {
    let state = battle();
    const fighter = state.combatants.get(fighterId)!;
    const goblin = state.combatants.get(goblinId)!;
    state = {
      ...state,
      combatants: new Map(state.combatants)
        .set(
          fighterId,
          battleCreatureStateWithKnockOutPreservedConditions(
            fighter,
            applyCondition(fighter.standaloneConditions, "blinded"),
          ),
        )
        .set(
          goblinId,
          battleCreatureStateWithKnockOutPreservedConditions(
            goblin,
            applyCondition(goblin.standaloneConditions, "invisible"),
          ),
        ),
    };
    const { result } = qualify(state, true);
    expect(result).toMatchObject({
      tag: "resolved",
      witness: { withinLineOfSight: true },
    });
  });
  test("unpierced darkness closes the line, sufficient Darkvision restores it", () => {
    expect(qualify(battle(), true, "darkness").result).toMatchObject({
      tag: "resolved",
      witness: { withinLineOfSight: false },
    });
    expect(
      qualify(battle(), true, "darkness", [
        { kind: "darkvision", rangeFeet: 60 },
      ]).result,
    ).toMatchObject({ tag: "resolved", witness: { withinLineOfSight: true } });
  });
  test("public hole and fill codecs preserve source-bound sight evidence", () => {
    const { hole, fill } = qualify(battle(), true);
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
  test("duplicate or missing source answers are refused", () => {
    const state = battle();
    const { hole, fill } = qualify(state, true);
    for (const sourceFacts of [
      [],
      [...fill.value.sourceFacts, ...fill.value.sourceFacts],
    ]) {
      expect(
        resolveFrightenedSourceSight({
          state,
          subject: fighterAttackSubject(state),
          hole,
          fill: { ...fill, value: { sourceFacts } },
        }),
      ).toMatchObject({ tag: "invalid" });
    }
  });
});

describe("Frightened ability checks through the runtime", () => {
  const spatial = {
    distanceFeet: movementFeet(30),
    cover: "none",
    hasSightLine: true,
    illumination: "brightLight",
  } as const;
  test("Search qualifies fear before asking for its Perception roll and accepts the qualified check", () => {
    let state = battle();
    const goblin = state.combatants.get(goblinId)!;
    state = {
      ...state,
      combatants: new Map(state.combatants).set(goblinId, {
        ...goblin,
        hidden: { discoveryDc: difficultyClass(15) },
      }),
    };
    const subject = {
      tag: "action",
      actorId: fighterId,
      action: "search",
    } as const;
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const choice = targetFill(target, goblinId);
    const sight = requireHole(
      resolveBattleSubject({ state, subject, fills: [choice] }),
      "frightenedSourceSight",
    );
    const answer = {
      kind: "frightenedSourceSight",
      holeId: sight.holeId,
      value: { sourceFacts: [{ sourceId: goblinId, spatial }] },
    } as const satisfies BattleFill;
    const check = requireHole(
      resolveBattleSubject({ state, subject, fills: [choice, answer] }),
      "abilityCheck",
    );
    expect(check.rollMode).toBe("disadvantage");
    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          choice,
          answer,
          abilityCheckFill(check, { total: 18, rollMode: "disadvantage" }),
        ],
      }),
    );
    expect(result.state.combatants.get(goblinId)?.hidden).toBe(null);
  });
  test("escaping a grapple receives the same sight-qualified disadvantage", () => {
    const base = battle();
    const state = {
      ...base,
      grapples: [
        {
          grapplerId: goblinId,
          targetId: fighterId,
          escapeDc: difficultyClass(12),
          reachFeet: movementFeet(5),
          hand: "left" as const,
        },
      ],
    };
    const subject = {
      tag: "action",
      actorId: fighterId,
      action: "escapeGrapple",
      skill: "athletics",
    } as const;
    const sight = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "frightenedSourceSight",
    );
    const answer = {
      kind: "frightenedSourceSight",
      holeId: sight.holeId,
      value: { sourceFacts: [{ sourceId: goblinId, spatial }] },
    } as const satisfies BattleFill;
    const roll = requireHole(
      resolveBattleSubject({ state, subject, fills: [answer] }),
      "grappleOutcome",
    );
    expect(roll).toMatchObject({
      mode: "escapeCheck",
      rollMode: "disadvantage",
    });
    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          answer,
          {
            kind: "grappleOutcome",
            holeId: roll.holeId,
            value: { succeeded: true },
          },
        ],
      }),
    );
    expect(result.state.grapples).toHaveLength(0);
  });
});

test("a Pact familiar's attack qualifies its fear, while its owner's fear does not affect the familiar's roll", () => {
  const owner = startBattleSessionRight({
    battleId: battleId("frightened-familiar-owner"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        initiative: 20,
        attack: null,
        classLevels: [{ className: "warlock", level: 1 }],
        spellcasting: {
          ...wizardSpellcasting({
            preparedSpells: [spellRecord("find_familiar")],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "warlock",
            abilityModifier: 3,
          },
          invocationSpellAccesses: [
            {
              tag: "pactOfTheChainSpawnedCompanion",
              spell: spellRecord("find_familiar"),
            },
          ],
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const familiarId = combatantId("frightened-familiar");
  const cast = castResolvedSpawnedCompanion({
    state: owner.state,
    casterId: wizardId,
    familiarId,
    ammunitionStocks: [],
    resolvedForm: {
      statBlock: monsterResourceStatBlock(),
      creatureTypeOverride: "fey",
    },
    initiative: initiativeScore(5),
    placement: { kind: "unoccupiedSpaceWithinSpellRange" },
    retainedTransition: "reject",
  });
  if (cast.tag !== "resolved")
    throw Error(`Expected familiar, got ${JSON.stringify(cast)}`);
  const subject = discoverBattleActCandidates(cast.state).find(
    (act) => act.subject.tag === "companionAttack",
  )?.subject;
  if (subject === undefined || subject.tag !== "companionAttack")
    throw Error("Expected companion attack");
  const effect = battle()
    .combatants.get(fighterId)!
    .activeEffects.find((effect) => effect.kind === "condition")!;
  const familiar = cast.state.combatants.get(familiarId)!;
  const state = {
    ...cast.state,
    combatants: new Map(cast.state.combatants).set(familiarId, {
      ...familiar,
      activeEffects: [...familiar.activeEffects, effect],
    }),
  };
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const choice = attackTargetFill(target, familiarId, goblinId);
  const sight = requireHole(
    resolveBattleSubject({ state, subject, fills: [choice] }),
    "frightenedSourceSight",
  );
  expect(sight).toMatchObject({ rollerId: familiarId, sourceIds: [goblinId] });
  const answer = {
    kind: "frightenedSourceSight",
    holeId: sight.holeId,
    value: {
      sourceFacts: [
        {
          sourceId: goblinId,
          spatial: {
            distanceFeet: movementFeet(5),
            cover: "none",
            hasSightLine: true,
            illumination: "brightLight",
          },
        },
      ],
    },
  } as const satisfies BattleFill;
  expect(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [choice, answer] }),
      "attackRoll",
    ).rollMode,
  ).toBe("disadvantage");
  const caster = cast.state.combatants.get(wizardId)!;
  const onlyOwnerFear = {
    ...cast.state,
    combatants: new Map(cast.state.combatants).set(wizardId, {
      ...caster,
      activeEffects: [...caster.activeEffects, effect],
    }),
  };
  const normalTarget = requireHole(
    resolveBattleSubject({ state: onlyOwnerFear, subject, fills: [] }),
    "targetChoice",
  );
  expect(
    requireHole(
      resolveBattleSubject({
        state: onlyOwnerFear,
        subject,
        fills: [attackTargetFill(normalTarget, familiarId, goblinId)],
      }),
      "attackRoll",
    ).rollMode,
  ).toBeUndefined();
});

test("a replay keeps one source-sight answer when identical per-source facts change order", () => {
  const initial = battle();
  const actor = initial.combatants.get(fighterId)!;
  const effect = actor.activeEffects.find(
    (effect) => effect.kind === "condition",
  )!;
  const state = {
    ...initial,
    combatants: new Map(initial.combatants).set(fighterId, {
      ...actor,
      activeEffects: [
        ...actor.activeEffects,
        { ...effect, sourceCombatantId: fighterId },
      ],
    }),
  };
  const subject = fighterAttackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const choice = attackTargetFill(target, fighterId, goblinId);
  const sight = requireHole(
    resolveBattleSubject({ state, subject, fills: [choice] }),
    "frightenedSourceSight",
  );
  const recorded = {
    kind: "frightenedSourceSight",
    holeId: sight.holeId,
    value: {
      sourceFacts: sight.sourceIds.map((sourceId) => ({
        sourceId,
        spatial: {
          distanceFeet: movementFeet(30),
          cover: "none",
          illumination: "brightLight",
          hasSightLine: true,
        },
      })),
    },
  } as const satisfies BattleFill;
  const second = recorded.value.sourceFacts[1]!;
  const reordered = {
    ...recorded,
    value: { sourceFacts: [...recorded.value.sourceFacts].reverse() },
  };
  expect(reconstructReplayContinuationFills([recorded], [reordered])).toEqual([
    recorded,
  ]);
  expect(battleResubmittedFillKeepsAcceptedFill(recorded, reordered)).toBe(
    true,
  );
  const replayed = reconstructReplayContinuationFills(
    [choice, recorded],
    [choice, reordered],
  );
  expect(
    requireHole(
      resolveBattleSubject({ state, subject, fills: replayed }),
      "attackRoll",
    ).rollMode,
  ).toBe("disadvantage");
  // Two separately submitted answers to the same hole remain invalid.
  expect(
    resolveBattleSubject({
      state,
      subject,
      fills: [choice, recorded, reordered],
    }).tag,
  ).toBe("invalid");
  const contradicted = {
    ...reordered,
    value: {
      sourceFacts: reordered.value.sourceFacts.map((fact) => ({
        ...fact,
        spatial: { ...fact.spatial, hasSightLine: false },
      })),
    },
  };
  expect(
    reconstructReplayContinuationFills([recorded], [contradicted]),
  ).toEqual([recorded, contradicted]);
  expect(battleResubmittedFillKeepsAcceptedFill(recorded, contradicted)).toBe(
    false,
  );
  const duplicated = { ...recorded, value: { sourceFacts: [second, second] } };
  expect(battleResubmittedFillKeepsAcceptedFill(recorded, duplicated)).toBe(
    false,
  );
});
