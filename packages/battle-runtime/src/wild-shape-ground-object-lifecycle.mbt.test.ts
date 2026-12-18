import { BATTLE_WITHOUT_AURAS } from "./condition-ledger.test-support.ts";
import { battleGroundObjectState } from "./battle-reducer/object-custody-queries.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  type HeldOwnedItem,
} from "@dnd/shared/types";
import { Match } from "effect";
import { describe, expect, it } from "vitest";

import {
  battleActDruidWildShapePresentation,
  battleActSpellPresentation,
} from "./battle-act-composition.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  characterEffectiveLoadout,
  heldItemBattleObjectId,
} from "./battle-reducer/character-effective-loadout.ts";
import { canonicalHeldObjectIdsForActor } from "./battle-reducer/compelled-behavior-discovery.ts";
import { combatantHandUses } from "./battle-reducer/creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import type { WildShapeEquipmentDispositionChoice } from "./procedure-execution/wild-shape-equipment.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleId,
  battleObjectId,
  battleTablePositionId,
  characterSeed,
  combatantId,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleSessionRight,
  statBlockCatalog,
  testCharacterWeaponAttackForUnit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  activeDruidWildShapeEffect,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeSession,
} from "./index.ts";

// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.druid-wild-shape-known-form
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Wild Shape, Objects:
//   equipment can fall in the space, merge into the form, or be worn.
// - .references/srd-5.2.1/spells.md#Shillelagh:
//   the spell requires a Club or Quarterstaff the caster is holding.
// - .references/srd-5.2.1/playing-the-game.md#Interacting with Things:
//   picking up an object is an object interaction.
// - .references/srd-5.2.1/equipment.md#Getting Into and Out of Armor:
//   armor has explicit donning times; pickup cannot restore it as equipped.
//   The Armor table separately requires a Utilize action to don a Shield.
// - UBIQUITOUS_LANGUAGE.md: Character Sheet, Creature, and Action Lifecycle.

const CUSTODY = {
  held: "held",
  merged: "merged",
  ground: "ground",
} as const;
type Custody = (typeof CUSTODY)[keyof typeof CUSTODY];
type GroundObjectLifecycleProjection = {
  readonly custody: Custody;
  readonly groundSource: "none" | "druidWildShape";
  readonly formActive: boolean;
  readonly shillelaghAvailable: boolean;
  readonly wildShapeUsesRemaining: number;
};

type RuntimeState = {
  readonly battle: BattleRuntimeSession;
};

const druidId = combatantId("wild-shape-ground-object-mbt-druid");
const opponentId = combatantId("wild-shape-ground-object-mbt-opponent");
const quarterstaffObjectId = battleObjectId("main:weapon_quarterstaff");
const groundPositionId = battleTablePositionId(
  "wild-shape-ground-object-mbt-position",
);
const physicalCopy = {
  instanceId: OwnedItemInstanceIdSchema.make("copy:one"),
  hand: "left",
} as const;
const siblingInstanceId = OwnedItemInstanceIdSchema.make("copy:two");
const ridingHorseId = statBlockId("stat_block_riding_horse");
const catId = statBlockId("stat_block_cat");

const driverSchema = {
  init: {},
  doFallOnWildShape: {},
  doRevertFallen: {},
  doPickupFallenWeapon: {},
  doAssumeAgainWhileFallen: {},
  doRevertFallenAgain: {},
  doPickupFallenWeaponAgain: {},
  doMergeOnWildShape: {},
  doRevertMerged: {},
  doStutter: {},
  step: {},
} as const;

describe("Wild Shape ground-object lifecycle MBT parity", () => {
  it("distinguishes merged restoration from fallen pickup", () => {
    const mergedReversion = revertForm(
      assumeForm(initialRuntimeState(), "merges"),
    );
    expect(projectRuntimeState(mergedReversion)).toMatchObject({
      custody: CUSTODY.held,
      groundSource: "none",
      shillelaghAvailable: true,
    });

    const fallenReversion = revertForm(
      assumeForm(initialRuntimeState(), "falls"),
    );
    expect(projectRuntimeState(fallenReversion)).toMatchObject({
      custody: "ground",
      groundSource: "druidWildShape",
      shillelaghAvailable: false,
    });
    expect(
      projectRuntimeState(pickUpQuarterstaff(fallenReversion)),
    ).toMatchObject({
      custody: "held",
      groundSource: "none",
      shillelaghAvailable: true,
    });

    const activeAgain = assumeFormWhileQuarterstaffIsGrounded(fallenReversion);
    expect(projectRuntimeState(activeAgain)).toMatchObject({
      custody: "ground",
      formActive: true,
      shillelaghAvailable: false,
      wildShapeUsesRemaining: 2,
    });
  });

  it(
    "keeps fallen equipment unavailable across reversion until pickup while merged equipment restores",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-wild-shape-ground-object-lifecycle.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(6),
        stateCheck: groundObjectLifecycleStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doFallOnWildShape: () => {
        state = assumeForm(state, "falls");
      },
      doRevertFallen: () => {
        state = revertForm(state);
      },
      doPickupFallenWeapon: () => {
        state = pickUpQuarterstaff(state);
      },
      doAssumeAgainWhileFallen: () => {
        state = assumeFormWhileQuarterstaffIsGrounded(state);
      },
      doRevertFallenAgain: () => {
        state = revertForm(state);
      },
      doPickupFallenWeaponAgain: () => {
        state = pickUpQuarterstaff(state);
      },
      doMergeOnWildShape: () => {
        state = assumeForm(state, "merges");
      },
      doRevertMerged: () => {
        state = revertForm(state);
      },
      doStutter: () => {},
      step: () => {},
      getState: () => projectRuntimeState(state),
    };
  });
}

const groundObjectLifecycleStateCheck = stateCheck(
  normalizeQuintState,
  (actual, expected) => {
    expect(actual).toEqual(expected);
    return true;
  },
);

function initialRuntimeState(
  equipment: "quarterstaff" | "ownedCopy" = "quarterstaff",
): RuntimeState {
  return {
    battle: startBattleSessionRight({
      battleId: battleId("wild-shape-ground-object-lifecycle-mbt"),
      combatants: [
        characterSeed({
          combatantId: druidId,
          displayName: "Synthetic Druid",
          initiative: 20,
          classLevels: [{ className: "druid", level: 18 }],
          resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
          druidWildShapeAvailableForms: [
            assertStatBlockForTest(statBlockCatalog, ridingHorseId),
            ...(equipment === "ownedCopy"
              ? [assertStatBlockForTest(statBlockCatalog, catId)]
              : []),
          ],
          ...(equipment === "quarterstaff"
            ? {
                selectedLoadout: {
                  weapon: {
                    itemId: quarterstaffObjectId,
                    unitId: parseSharedUnitId("weapon_quarterstaff"),
                    grip: "one_handed",
                  },
                },
                attack: testCharacterWeaponAttackForUnit(
                  parseSharedUnitId("weapon_quarterstaff"),
                ),
                spellcasting: {
                  ...wizardSpellcasting({
                    cantrips: [spellRecord("shillelagh")],
                  }),
                  spellcastingSource: {
                    tag: "classSpellcasting",
                    className: "druid",
                    abilityModifier: 3,
                  },
                },
              }
            : { selectedLoadout: { heldItem: physicalCopy }, attack: null }),
        }),
        characterSeed({
          combatantId: opponentId,
          displayName: "Synthetic Opponent",
          initiative: 10,
        }),
      ],
    }),
  };
}

function assumeForm(
  state: RuntimeState,
  disposition: "falls" | "merges",
): RuntimeState {
  const battle = battleRuntimeSessionForTest({
    ...state.battle,
    state: {
      ...state.battle.state,
      currentTurnResources: {
        ...state.battle.state.currentTurnResources,
        currentHasBonusAction: true,
      },
    },
  });
  const act = discoverBattleActs(battle).find(
    (candidate) =>
      battleActDruidWildShapePresentation(candidate)?.formStatBlockId ===
      ridingHorseId,
  );
  if (act?.subject.tag !== "druidWildShape") {
    throw new Error("Expected Druid Wild Shape assume-form act.");
  }
  const needsDisposition = requireNeedsHoles(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [],
    }),
  );
  const hole = battleResolutionHolesForTest(needsDisposition).find(
    (candidate) => candidate.kind === "wildShapeEquipmentDisposition",
  );
  if (hole === undefined) {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  const fill = {
    kind: "wildShapeEquipmentDisposition",
    holeId: hole.holeId,
    value: {
      formLimbs: { kind: "canHandleObjects" },
      choices: hole.candidates.map((item) =>
        disposition === "falls"
          ? {
              item,
              disposition,
              fallInActorSpace: {
                kind: "actorSpace" as const,
                positionId: groundPositionId,
              },
            }
          : { item, disposition },
      ),
    },
  } satisfies BattleFill;
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [fill],
    }),
  );
  return {
    battle: battleRuntimeSessionForTest({
      ...battle,
      state: resolved.state,
    }),
  };
}

function revertForm(state: RuntimeState): RuntimeState {
  const battle = battleRuntimeSessionForTest({
    ...state.battle,
    state: {
      ...state.battle.state,
      currentTurnResources: {
        ...state.battle.state.currentTurnResources,
        currentHasBonusAction: true,
      },
    },
  });
  return dismissForm({ battle });
}

function dismissForm({ battle }: RuntimeState): RuntimeState {
  const act = discoverBattleActs(battle).find(
    (candidate) =>
      candidate.subject.tag === "druidWildShape" &&
      candidate.subject.action === "dismiss",
  );
  if (act?.subject.tag !== "druidWildShape") {
    throw new Error("Expected Druid Wild Shape dismissal act.");
  }
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [],
    }),
  );
  return {
    battle: battleRuntimeSessionForTest({ ...battle, state: resolved.state }),
  };
}

function assumeFormWhileQuarterstaffIsGrounded(
  state: RuntimeState,
): RuntimeState {
  const battle = battleRuntimeSessionForTest({
    ...state.battle,
    state: {
      ...state.battle.state,
      currentTurnResources: {
        ...state.battle.state.currentTurnResources,
        currentHasBonusAction: true,
      },
    },
  });
  const act = discoverBattleActs(battle).find(
    (candidate) =>
      battleActDruidWildShapePresentation(candidate)?.formStatBlockId ===
      ridingHorseId,
  );
  if (act?.subject.tag !== "druidWildShape") {
    throw new Error("Expected second Druid Wild Shape assume-form act.");
  }
  const needsLimbWitness = resolveBattleSubject({
    state: battle.state,
    subject: act.subject,
    fills: [],
  });
  if (needsLimbWitness.tag !== "needsHoles") {
    throw new Error("Expected a second Wild Shape object-handling witness.");
  }
  const dispositionHole = battleResolutionHolesForTest(needsLimbWitness).find(
    (hole) => hole.kind === "wildShapeEquipmentDisposition",
  );
  if (dispositionHole === undefined) {
    throw new Error("Expected a second Wild Shape equipment disposition hole.");
  }
  expect(dispositionHole.candidates).toEqual([]);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: dispositionHole.holeId,
          value: {
            formLimbs: { kind: "canHandleObjects" },
            choices: [],
          },
        },
      ],
    }),
  );
  return {
    battle: battleRuntimeSessionForTest({ ...battle, state: resolved.state }),
  };
}

function pickUpQuarterstaff(state: RuntimeState): RuntimeState {
  const act = discoverBattleActs(state.battle).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "pickUpHeldWeapon" &&
      candidate.subject.objectId === quarterstaffObjectId,
  );
  const [ruling] = act?.initialHoles ?? [];
  if (act === undefined || ruling?.kind !== "objectInteractionRuling") {
    throw new Error("Expected the Quarterstaff pickup act.");
  }
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        {
          kind: "objectInteractionRuling",
          holeId: ruling.holeId,
          value: { requiresUtilize: false },
        },
      ],
    }),
  );
  return {
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
  };
}

function projectRuntimeState(
  state: RuntimeState,
): GroundObjectLifecycleProjection {
  const druid = state.battle.state.combatants.get(druidId);
  if (druid?.origin.kind !== "character") {
    throw new Error("Expected Druid character combatant.");
  }
  const selectedObjectId = druid.origin.selectedLoadout.weapon?.itemId;
  if (selectedObjectId === undefined) {
    throw new Error("Expected selected lifecycle weapon.");
  }
  const groundObject = battleGroundObjectState(
    state.battle.state,
    druidId,
    selectedObjectId,
  );
  const disposition = activeDruidWildShapeEffect(
    BATTLE_WITHOUT_AURAS,
    druid,
  )?.equipmentDisposition;
  const custody =
    groundObject !== undefined
      ? "ground"
      : disposition?.some(
            (entry) =>
              entry.item.objectId === selectedObjectId &&
              entry.disposition === "merges",
          )
        ? "merged"
        : "held";
  const eligibilitySession = battleRuntimeSessionForTest({
    ...state.battle,
    state: {
      ...state.battle.state,
      currentTurnResources: {
        ...state.battle.state.currentTurnResources,
        currentHasBonusAction: true,
      },
    },
  });
  return {
    custody,
    groundSource:
      groundObject?.source.kind === "druidWildShape"
        ? "druidWildShape"
        : "none",
    formActive:
      activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, druid) !== null,
    shillelaghAvailable: discoverBattleActs(eligibilitySession).some(
      (act) =>
        battleActSpellPresentation(act)?.invocation.spellId === "shillelagh",
    ),
    wildShapeUsesRemaining: druidWildShapeUsesRemaining(state.battle),
  };
}

function normalizeQuintState(raw: unknown): GroundObjectLifecycleProjection {
  const qState = quintField(quintStateRecord(raw), "qState");
  const lifecycleTag = quintVariantTag(qState, "qState");
  const payload = quintStateRecord(
    quintVariantValue(qState, lifecycleTag, "qState"),
  );
  const uses = decodeWildShapeUses(quintField(payload, "uses"));

  if (lifecycleTag === "EffectiveLoadout") {
    return {
      custody: "held",
      groundSource: "none",
      formActive: false,
      shillelaghAvailable: true,
      wildShapeUsesRemaining: uses,
    };
  }
  if (lifecycleTag === "MergedForm") {
    return {
      custody: CUSTODY.merged,
      groundSource: "none",
      formActive: true,
      shillelaghAvailable: false,
      wildShapeUsesRemaining: uses,
    };
  }
  if (lifecycleTag === "Grounded") {
    const formActive = quintField(payload, "formActive");
    if (typeof formActive !== "boolean") {
      throw new Error("Expected Quint grounded formActive boolean.");
    }
    return {
      custody: CUSTODY.ground,
      groundSource: "druidWildShape",
      formActive,
      shillelaghAvailable: false,
      wildShapeUsesRemaining: uses,
    };
  }
  throw new Error(`Unexpected Quint lifecycle ${lifecycleTag}.`);
}

function decodeWildShapeUses(raw: unknown): number {
  const tag = quintVariantTag(raw, "uses");
  const valueByTag: Readonly<Record<string, number>> = {
    FourUses: 4,
    ThreeUses: 3,
    TwoUses: 2,
  };
  const value = valueByTag[tag];
  if (value === undefined) {
    throw new Error(`Unexpected Quint Wild Shape uses ${tag}.`);
  }
  return value;
}

function druidWildShapeUsesRemaining(session: BattleRuntimeSession): number {
  const resourcePoolRef = session.context.characters
    .get(druidId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === "druid_wild_shape",
    )?.resourcePoolRef;
  const druid = session.state.combatants.get(druidId);
  if (druid?.origin.kind !== "character") {
    throw new Error("Expected Druid character combatant.");
  }
  const resource = druid.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Druid Wild Shape resource.");
  }
  return Number(resource.usesRemaining);
}

const OWNED_COPY_DISPOSITIONS = ["merges", "worn", "falls"] as const;
type OwnedCopyDisposition = (typeof OWNED_COPY_DISPOSITIONS)[number];

type OwnedCopyLifecycleProjection = {
  readonly custody: Custody | "worn";
  readonly formActive: boolean;
  readonly groundPositionId: typeof groundPositionId | null;
  readonly groundSource: "druidWildShape" | null;
  readonly occupiedHand: HeldOwnedItem["hand"] | null;
  readonly wildShapeUsesRemaining: number;
};

const ownedCopyDriverSchema = {
  initOwnedCopy: {},
  doMergeOwnedCopy: {},
  doWearOwnedCopy: {},
  doRevertRetainedCopy: {},
  doFallOwnedCopy: {},
  doRevertFallenCopy: {},
  doAssumeAgainWithGroundedCopy: {},
  doRevertFallenCopyAgain: {},
  doStutter: {},
  stepOwnedCopy: {},
} as const;

describe("Wild Shape physical copy lifecycle MBT parity", () => {
  it("rejects omitted and out-of-scope equipment choices before assuming form", () => {
    const initial = initialRuntimeState("ownedCopy");
    const { battle } = initial;
    const druid = ownedCopyDruid(initial);
    const opponent = battle.state.combatants.get(opponentId);
    if (!isCharacterBattleCreatureState(opponent)) {
      throw new Error("Expected character combatant for the foreign scope.");
    }
    const scope = druid.origin.execution.scopeRef;
    const objectId = heldItemBattleObjectId(scope, physicalCopy.instanceId);
    const sibling = heldItemBattleObjectId(scope, siblingInstanceId);
    const foreign = heldItemBattleObjectId(
      opponent.origin.execution.scopeRef,
      physicalCopy.instanceId,
    );
    const baseline = snapshotBattle(battle.state);
    const custody = structuredClone(battle.state.objectCustody);
    const { subject, requested, hole } = requestOwnedCopyDisposition(
      initial,
      ridingHorseId,
    );
    const { hole: otherFormHole } = requestOwnedCopyDisposition(initial, catId);
    expect(otherFormHole.holeId).not.toBe(hole.holeId);
    expect(hole.candidates).toEqual([{ kind: "ownedItem", objectId }]);
    expect(requested.snapshot).toEqual(baseline);
    expect(requested.state.objectCustody).toEqual(custody);
    expect(
      projectOwnedCopy({
        battle: battleRuntimeSessionForTest({
          ...battle,
          state: requested.state,
        }),
      }),
    ).toEqual(expectedOwnedCopy("held", 4));

    const rejectedChoices = [
      { holeId: hole.holeId, objectIds: [] },
      { holeId: hole.holeId, objectIds: [sibling] },
      { holeId: hole.holeId, objectIds: [foreign] },
      { holeId: otherFormHole.holeId, objectIds: [objectId] },
    ];
    for (const { holeId, objectIds } of rejectedChoices) {
      const choices = objectIds.map<WildShapeEquipmentDispositionChoice>(
        (objectId) => ({
          item: { kind: "ownedItem", objectId },
          disposition: "merges",
        }),
      );
      const result = resolveBattleSubject({
        state: battle.state,
        subject,
        fills: [
          {
            kind: "wildShapeEquipmentDisposition",
            holeId,
            value: { formLimbs: { kind: "cannotHandleObjects" }, choices },
          },
        ],
      });
      expect(result).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      expect(result.snapshot).toEqual(baseline);
      expect(projectOwnedCopy(initial)).toEqual(expectedOwnedCopy("held", 4));
      expect(battle.state.objectCustody).toEqual(custody);
    }
  });

  it.each(OWNED_COPY_DISPOSITIONS)(
    "preserves the selected copy through %s and reversion",
    (disposition) => {
      const initial = initialRuntimeState("ownedCopy");
      expect(projectOwnedCopy(initial)).toEqual(expectedOwnedCopy("held", 4));
      const shifted = assumeWithOwnedCopy(initial, disposition);
      const custody = Match.value(disposition).pipe(
        Match.when("merges", () => "merged" as const),
        Match.when("worn", () => "worn" as const),
        Match.when("falls", () => "ground" as const),
        Match.exhaustive,
      );
      expect(projectOwnedCopy(shifted)).toEqual(
        expectedOwnedCopy(custody, 3, true),
      );

      const reverted = revertOwnedCopy(shifted);
      expect(projectOwnedCopy(reverted)).toEqual(
        expectedOwnedCopy(disposition === "falls" ? "ground" : "held", 3),
      );
      if (disposition === "falls") {
        const shiftedAgain = assumeWithOwnedCopy(
          nextDruidTurn(reverted),
          "grounded",
        );
        expect(projectOwnedCopy(shiftedAgain)).toEqual(
          expectedOwnedCopy("ground", 2, true),
        );
        expect(projectOwnedCopy(revertOwnedCopy(shiftedAgain))).toEqual(
          expectedOwnedCopy("ground", 2),
        );
      }
    },
  );

  it(
    "matches the modeled physical-copy custody and effective hand",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-wild-shape-ground-object-lifecycle.mbt.qnt",
        ),
        init: "initOwnedCopy",
        step: "stepOwnedCopy",
        driver: createOwnedCopyDriver(),
        backend: "typescript",
        seed: process.env["QUINT_SEED"],
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(6),
        stateCheck: stateCheck(normalizeOwnedCopyState, (actual, expected) => {
          expect(actual).toEqual(expected);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createOwnedCopyDriver() {
  return defineDriver(ownedCopyDriverSchema, () => {
    let state = initialRuntimeState("ownedCopy");
    const revert = () => {
      state = revertOwnedCopy(state);
    };
    return {
      initOwnedCopy: () => {
        state = initialRuntimeState("ownedCopy");
      },
      doMergeOwnedCopy: () => {
        state = assumeWithOwnedCopy(state, "merges");
      },
      doWearOwnedCopy: () => {
        state = assumeWithOwnedCopy(state, "worn");
      },
      doFallOwnedCopy: () => {
        state = assumeWithOwnedCopy(state, "falls");
      },
      doRevertRetainedCopy: revert,
      doRevertFallenCopy: revert,
      doAssumeAgainWithGroundedCopy: () => {
        state = assumeWithOwnedCopy(nextDruidTurn(state), "grounded");
      },
      doRevertFallenCopyAgain: revert,
      doStutter: () => {},
      stepOwnedCopy: () => {},
      getState: () => projectOwnedCopy(state),
    };
  });
}

function nextDruidTurn({ battle }: RuntimeState): RuntimeState {
  const opponentTurn = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: druidId },
      fills: [],
    }),
  );
  const druidTurn = requireResolved(
    resolveBattleSubject({
      state: opponentTurn.state,
      subject: {
        tag: "runtimeCommand",
        command: "endTurn",
        actorId: opponentId,
      },
      fills: [],
    }),
  );
  return {
    battle: battleRuntimeSessionForTest({ ...battle, state: druidTurn.state }),
  };
}

function ownedCopyDruid({ battle }: RuntimeState) {
  const druid = battle.state.combatants.get(druidId);
  if (!isCharacterBattleCreatureState(druid)) {
    throw new Error("Expected Druid character combatant.");
  }
  return druid;
}

function requestOwnedCopyDisposition(
  { battle }: RuntimeState,
  formId: typeof ridingHorseId,
) {
  const act = discoverBattleActs(battle).find(
    (candidate) =>
      battleActDruidWildShapePresentation(candidate)?.formStatBlockId ===
      formId,
  );
  if (
    act?.subject.tag !== "druidWildShape" ||
    act.subject.action !== "assumeForm"
  ) {
    throw new Error("Expected Druid Wild Shape assume-form act.");
  }
  const subject = act.subject;
  const requested = requireNeedsHoles(
    resolveBattleSubject({ state: battle.state, subject, fills: [] }),
  );
  const hole = battleResolutionHolesForTest(requested).find(
    (candidate) => candidate.kind === "wildShapeEquipmentDisposition",
  );
  if (hole === undefined) {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  expect(hole.actorId).toBe(druidId);
  expect(hole.formExecutionRef).toBe(subject.formExecutionRef);
  return { subject, requested, hole };
}

function assumeWithOwnedCopy(
  state: RuntimeState,
  disposition: OwnedCopyDisposition | "grounded",
): RuntimeState {
  const { battle } = state;
  const druid = ownedCopyDruid(state);
  const objectId = heldItemBattleObjectId(
    druid.origin.execution.scopeRef,
    physicalCopy.instanceId,
  );
  const { subject, hole } = requestOwnedCopyDisposition(state, ridingHorseId);
  expect(hole.candidates).toEqual(
    disposition === "grounded" ? [] : [{ kind: "ownedItem", objectId }],
  );
  const choices = hole.candidates.flatMap<WildShapeEquipmentDispositionChoice>(
    (item) =>
      Match.value(disposition).pipe(
        Match.when("merges", (disposition) => [{ item, disposition } as const]),
        Match.when("worn", (disposition) => [
          {
            item,
            disposition,
            practicality: { kind: "practicalToWear" },
          } as const,
        ]),
        Match.when("falls", (disposition) => [
          {
            item,
            disposition,
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: groundPositionId,
            },
          } as const,
        ]),
        Match.when("grounded", () => []),
        Match.exhaustive,
      ),
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: hole.holeId,
          value: { formLimbs: { kind: "cannotHandleObjects" }, choices },
        },
      ],
    }),
  );
  const source = {
    kind: "druidWildShape",
    procedureRef: subject.procedureRef,
    formExecutionRef: subject.formExecutionRef,
  };
  expect(resolved.droppedObjects ?? []).toEqual(
    disposition === "falls"
      ? [{ kind: "objectDropped", actorId: druidId, objectId, source }]
      : [],
  );
  expect(battleGroundObjectState(resolved.state, druidId, objectId)).toEqual(
    disposition === "falls"
      ? { positionId: groundPositionId, source }
      : battleGroundObjectState(battle.state, druidId, objectId),
  );
  return {
    battle: battleRuntimeSessionForTest({ ...battle, state: resolved.state }),
  };
}

function revertOwnedCopy(state: RuntimeState): RuntimeState {
  const druid = ownedCopyDruid(state);
  const objectId = heldItemBattleObjectId(
    druid.origin.execution.scopeRef,
    physicalCopy.instanceId,
  );
  const reverted = dismissForm(nextDruidTurn(state));
  expect(
    reverted.battle.state.objectCustody.get(druidId)?.get(objectId),
  ).toEqual(state.battle.state.objectCustody.get(druidId)?.get(objectId));
  return reverted;
}

function projectOwnedCopy(state: RuntimeState): OwnedCopyLifecycleProjection {
  const { battle } = state;
  const druid = ownedCopyDruid(state);
  expect(druid.origin.selectedLoadout.heldItem).toEqual(physicalCopy);
  const scope = druid.origin.execution.scopeRef;
  const objectId = heldItemBattleObjectId(scope, physicalCopy.instanceId);
  const ground = battleGroundObjectState(battle.state, druidId, objectId);
  if (ground === undefined) {
    expect(
      battle.state.objectCustody.get(druidId)?.has(objectId) ?? false,
    ).toBe(false);
  }
  const form = activeDruidWildShapeEffect(BATTLE_WITHOUT_AURAS, druid);
  const effectiveItem = characterEffectiveLoadout(battle.state, druid).heldItem;
  const handUses = combatantHandUses(
    battle.state,
    druid,
    battle.state.grapples,
  );
  const retained = form?.equipmentDisposition;
  expect(
    battleGroundObjectState(
      battle.state,
      druidId,
      heldItemBattleObjectId(scope, siblingInstanceId),
    ),
  ).toBeUndefined();
  expect(
    battleGroundObjectState(battle.state, opponentId, objectId),
  ).toBeUndefined();
  expect(effectiveItem).toEqual(
    ground === undefined && form === null ? physicalCopy : undefined,
  );
  expect(handUses[physicalCopy.hand]).toBe(
    effectiveItem === undefined ? "free" : "ownedItem",
  );
  expect(handUses.right).toBe("free");
  expect(canonicalHeldObjectIdsForActor(battle.state, druidId)).toEqual(
    effectiveItem === undefined ? [] : [objectId],
  );

  const custody = ((): OwnedCopyLifecycleProjection["custody"] => {
    if (ground !== undefined) {
      expect(retained ?? []).toEqual([]);
      const acts = discoverBattleActs(battle);
      if (form === null) {
        expect(
          acts.some(
            ({ subject }) =>
              subject.tag === "runtimeCommand" &&
              subject.actorId === druidId &&
              subject.command === "interactWithObject",
          ),
        ).toBe(true);
      }
      expect(
        acts.some(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "pickUpHeldWeapon" &&
            subject.actorId === druidId,
        ),
      ).toBe(false);
      return "ground";
    } else if (effectiveItem !== undefined) {
      return "held";
    } else {
      const [disposition] = retained ?? [];
      if (disposition === undefined) {
        throw new Error("Expected explicit carried-copy disposition.");
      }
      expect(retained).toEqual([
        {
          item: { kind: "ownedItem", objectId },
          disposition: disposition.disposition,
        },
      ]);
      return Match.value(disposition.disposition).pipe(
        Match.when("merges", () => "merged" as const),
        Match.when("worn", () => "worn" as const),
        Match.exhaustive,
      );
    }
  })();
  return {
    custody,
    formActive: form !== null,
    groundPositionId: ground?.positionId ?? null,
    groundSource:
      ground?.source.kind === "druidWildShape" ? "druidWildShape" : null,
    occupiedHand: effectiveItem?.hand ?? null,
    wildShapeUsesRemaining: druidWildShapeUsesRemaining(battle),
  };
}

function expectedOwnedCopy(
  custody: OwnedCopyLifecycleProjection["custody"],
  uses: number,
  formActive = false,
): OwnedCopyLifecycleProjection {
  return {
    custody,
    formActive,
    groundPositionId: custody === "ground" ? groundPositionId : null,
    groundSource: custody === "ground" ? "druidWildShape" : null,
    occupiedHand: custody === "held" ? physicalCopy.hand : null,
    wildShapeUsesRemaining: uses,
  };
}

function normalizeOwnedCopyState(raw: unknown): OwnedCopyLifecycleProjection {
  const qState = quintField(quintStateRecord(raw), "qState");
  const tag = quintVariantTag(qState, "qState");
  const payload = quintStateRecord(quintVariantValue(qState, tag, "qState"));
  const uses = decodeWildShapeUses(quintField(payload, "uses"));
  if (tag === "OwnedCopyHeld") return expectedOwnedCopy("held", uses);
  if (tag === "OwnedCopyRetained") {
    const retained = quintVariantTag(
      quintField(payload, "disposition"),
      "disposition",
    );
    if (retained === "OwnedCopyMerged") {
      return expectedOwnedCopy("merged", uses, true);
    }
    if (retained === "OwnedCopyWorn") {
      return expectedOwnedCopy("worn", uses, true);
    }
  }
  if (tag === "OwnedCopyGrounded") {
    const formActive = quintField(payload, "formActive");
    if (typeof formActive === "boolean") {
      return expectedOwnedCopy("ground", uses, formActive);
    }
  }
  throw new Error(`Unexpected Quint physical-copy lifecycle ${tag}.`);
}
