// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-LARGE-FORM species_goliath_large_form
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-size-change
import { combatantEffectiveSize } from "../../battle-runtime/src/battle-reducer/druid-wild-shape.ts";
import { requiredAbilityCheckRollMode } from "../../battle-runtime/src/battle-reducer/hole-helpers.ts";
import { effectiveMovementSpeed } from "../../battle-runtime/src/battle-reducer/movement-speed-facts.ts";
import { savingThrowTargetModifiers } from "../../battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts";
import { battleStateWithAllocatedEffectForTest } from "../../battle-runtime/src/battle-effect-occurrence-allocation.test-support.ts";
import { battleProcedureExecutionRefForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  combatantId,
  discoverBattleActs,
  endTurn,
  resolveBattleSubject,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { describe, expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  requireCombatant,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const goliathId = combatantId("combatant:goliath");

/** A real-catalog Goliath of `level` in `classUnit` (a Fighter by default). */
function goliathSession(
  level: number,
  classUnit: "class_fighter" | "class_druid" = "class_fighter",
) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:goliath-large-form-${classUnit}-${level}`,
    unitLibrary,
    speciesUnitId: unitId("species_goliath"),
    progression: {
      startingClass: classUnitId(unitId(classUnit)),
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: classUnitId(unitId(classUnit)),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Goliath creation: ${result.tag}`);
  return battleSessionFromSheets({
    battleIdText: `battle:goliath-large-form-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:goliath-large-form-${classUnit}-${level}`,
        combatantId: goliathId,
        build: result.build,
        initiative: 20,
        ...(classUnit === "class_druid"
          ? {
              druidWildShapeKnownFormStatBlockIds:
                levelFiveDruidWildShapeKnownFormStatBlockIds,
              druidCircleLand: { land: "temperate" },
            }
          : {}),
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("opponent"),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

type GoliathSession = ReturnType<typeof goliathSession>;

function largeFormRef(session: GoliathSession) {
  return session.context.characters
    .get(goliathId)
    ?.unitProcedureOwnership.find(
      (entry) => entry.unitId === "species_goliath_large_form",
    )?.procedureRef;
}

function largeFormAct(session: GoliathSession) {
  const ref = largeFormRef(session);
  return discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.procedureRef === ref,
  );
}

function requireLargeFormAct(session: GoliathSession) {
  const act = largeFormAct(session);
  if (act === undefined) throw new Error("Missing Large Form act");
  return act;
}

function requireSpaceHole(result: BattleResolutionResult) {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    throw new Error(`Expected the space question, got ${result.tag}.`);
  }
  const [hole] = result.frontier.holes;
  if (
    hole?.kind !== "targetSpatialFacts" ||
    !("sizeChangeSpaceRequest" in hole)
  ) {
    throw new Error("Expected the size change space question.");
  }
  return hole;
}

function spaceAnswer(
  session: GoliathSession,
  bigEnough: boolean,
): readonly BattleFill[] {
  const act = requireLargeFormAct(session);
  const hole = requireSpaceHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
  );
  return [
    {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [{ ...hole.sizeChangeSpaceRequest, bigEnough }],
    },
  ];
}

function walkSpeed(state: BattleState) {
  return Number(
    effectiveMovementSpeed(state, requireCombatant(state, goliathId), "walk"),
  );
}

function goliathSize(state: BattleState) {
  return combatantEffectiveSize(state, requireCombatant(state, goliathId));
}

/** `state` with the Goliath under an Enlarge/Reduce size change. */
function withSpellSizeChange(
  state: BattleState,
  direction: "increase" | "decrease",
): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: goliathId,
    effect: {
      kind: "spellCreatureSizeChange",
      sourceCombatantId: combatantId("opponent"),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "goliath-large-form-enlarge-reduce",
      ),
      direction,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
}

function withBonusAction(session: GoliathSession): GoliathSession {
  return battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      currentTurnResources: {
        ...session.state.currentTurnResources,
        currentHasBonusAction: true,
      },
    },
  });
}

/** `session` after the Goliath takes its first Wild Shape form. */
function inWildShape(session: GoliathSession): GoliathSession {
  const assume = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "druidWildShape" &&
      candidate.subject.action === "assumeForm",
  );
  if (assume === undefined) throw new Error("Missing Wild Shape act");
  const needsDisposition = resolveBattleSubject({
    state: session.state,
    subject: assume.subject,
    fills: [],
  });
  if (
    needsDisposition.tag !== "needsHoles" ||
    needsDisposition.frontier.kind !== "holes"
  ) {
    throw new Error("Expected the Wild Shape object handling question.");
  }
  const [hole] = needsDisposition.frontier.holes;
  if (hole?.kind !== "wildShapeEquipmentDisposition") {
    throw new Error("Expected the Wild Shape object handling question.");
  }
  const assumed = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: assume.subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: hole.holeId,
          value: {
            formLimbs: { kind: "canHandleObjects" },
            choices: hole.candidates.map((item) => ({
              item,
              disposition: "merges" as const,
            })),
          },
        },
      ],
    }),
  );
  return battleRuntimeSessionForTest({
    context: session.context,
    state: assumed.state,
  });
}

/** The Goliath after becoming Large with its Bonus Action. */
function largeGoliath(session: GoliathSession = goliathSession(5)) {
  const grown = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: requireLargeFormAct(session).subject,
      fills: spaceAnswer(session, true),
    }),
  );
  return battleRuntimeSessionForTest({
    context: session.context,
    state: grown.state,
  });
}

describe("Goliath Large Form real-catalog SDK handoff", () => {
  test("a level 1 Goliath has no Large Form", () => {
    const session = goliathSession(1);
    expect(largeFormRef(session)).toBeUndefined();
  });

  test("at level 5 the act asks the table whether the space is big enough for Large", () => {
    const session = goliathSession(5);
    const hole = requireSpaceHole(
      resolveBattleSubject({
        state: session.state,
        subject: requireLargeFormAct(session).subject,
        fills: [],
      }),
    );
    expect(hole.sizeChangeSpaceRequest).toEqual({
      kind: "ongoingFeatureSizeChangeSpace",
      actorId: goliathId,
      sourceProcedureRef: largeFormRef(session),
      size: "large",
    });
  });

  test("in a big enough space a Bonus Action makes the Goliath Large, with Advantage on Strength checks and 10 more feet of Speed", () => {
    const before = goliathSession(5);
    const goliath = requireCombatant(before.state, goliathId);
    expect(combatantEffectiveSize(before.state, goliath)).toBe("medium");
    expect(walkSpeed(before.state)).toBe(35);
    expect(
      requiredAbilityCheckRollMode(before.state, goliathId, "str"),
    ).toBeUndefined();

    const session = largeGoliath();
    expect(
      combatantEffectiveSize(
        session.state,
        requireCombatant(session.state, goliathId),
      ),
    ).toBe("large");
    expect(walkSpeed(session.state)).toBe(45);
    expect(requiredAbilityCheckRollMode(session.state, goliathId, "str")).toBe(
      "advantage",
    );
    expect(
      requiredAbilityCheckRollMode(session.state, goliathId, "dex"),
    ).toBeUndefined();
    expect(session.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(largeFormAct(session)).toBeUndefined();
  });

  test("in a space too small for Large the act is refused and nothing is spent", () => {
    const session = goliathSession(5);
    const refused = resolveBattleSubject({
      state: session.state,
      subject: requireLargeFormAct(session).subject,
      fills: spaceAnswer(session, false),
    });
    expect(refused).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(refused).not.toHaveProperty("state");
    expect(session.state.currentTurnResources.currentHasBonusAction).toBe(true);
    expect(largeFormAct(session)).toBeDefined();
    const grown = largeGoliath(session);
    expect(goliathSize(grown.state)).toBe("large");
  });

  test("Large Form gives no Advantage on Strength saving throws", () => {
    const session = largeGoliath();
    expect(
      savingThrowTargetModifiers(session.state, { ability: "str" }, [goliathId])
        .targetRollModes,
    ).toEqual([]);
  });

  test("an enlarged Goliath in Large Form is Huge, and a reduced one is Medium (A76)", () => {
    const enlarged = battleRuntimeSessionForTest({
      context: goliathSession(5).context,
      state: withSpellSizeChange(goliathSession(5).state, "increase"),
    });
    expect(goliathSize(enlarged.state)).toBe("large");
    const hole = requireSpaceHole(
      resolveBattleSubject({
        state: enlarged.state,
        subject: requireLargeFormAct(enlarged).subject,
        fills: [],
      }),
    );
    expect(hole.sizeChangeSpaceRequest.size).toBe("huge");
    expect(goliathSize(largeGoliath(enlarged).state)).toBe("huge");

    const large = largeGoliath();
    expect(goliathSize(withSpellSizeChange(large.state, "decrease"))).toBe(
      "medium",
    );
  });

  test("taking a Wild Shape form ends Large Form, which can't then be started in the form (A77)", () => {
    const large = withBonusAction(
      largeGoliath(goliathSession(5, "class_druid")),
    );
    expect(goliathSize(large.state)).toBe("large");

    const rat = inWildShape(large);
    expect(goliathSize(rat.state)).toBe("tiny");
    expect(
      requiredAbilityCheckRollMode(rat.state, goliathId, "str"),
    ).toBeUndefined();
    expect(
      requireCombatant(rat.state, goliathId).activeOngoingFeatureOccurrences
        .size,
    ).toBe(0);

    const fresh = inWildShape(goliathSession(5, "class_druid"));
    expect(largeFormAct(withBonusAction(fresh))).toBeUndefined();
  });

  test("Large Form ends after 10 minutes, with its size, Speed and Advantage", () => {
    let state = largeGoliath().state;
    for (let round = 0; round < 100; round += 1) {
      state = requireResolved(endTurn({ state, actorId: goliathId })).state;
      state = requireResolved(
        endTurn({ state, actorId: combatantId("opponent") }),
      ).state;
    }
    expect(goliathSize(state)).toBe("large");
    state = requireResolved(endTurn({ state, actorId: goliathId })).state;
    expect(goliathSize(state)).toBe("medium");
    expect(walkSpeed(state)).toBe(35);
    expect(
      requiredAbilityCheckRollMode(state, goliathId, "str"),
    ).toBeUndefined();
  });

  test("an answer for another size is rejected", () => {
    const session = goliathSession(5);
    const [fill] = spaceAnswer(session, true);
    if (fill?.kind !== "targetSpatialFacts") throw new Error("Missing fill");
    const wrongSize = resolveBattleSubject({
      state: session.state,
      subject: requireLargeFormAct(session).subject,
      fills: [
        {
          ...fill,
          spatialFacts: fill.spatialFacts.map((fact) => ({
            ...fact,
            size: "huge" as const,
          })),
        },
      ],
    });
    expect(wrongSize).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("ending Large Form takes no action and restores the Goliath's size and Speed", () => {
    const session = largeGoliath();
    const end = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "endOngoingFeature",
    );
    if (end === undefined) throw new Error("Missing end act");
    const ended = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: end.subject,
        fills: [],
      }),
    );
    expect(
      combatantEffectiveSize(
        ended.state,
        requireCombatant(ended.state, goliathId),
      ),
    ).toBe("medium");
    expect(walkSpeed(ended.state)).toBe(35);
    expect(
      requiredAbilityCheckRollMode(ended.state, goliathId, "str"),
    ).toBeUndefined();
    expect(ended.state.currentTurnResources).toEqual(
      session.state.currentTurnResources,
    );
  });
});
