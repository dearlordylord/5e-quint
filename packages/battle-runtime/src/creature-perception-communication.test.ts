import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  Integer,
  movementFeet,
  NonNegativeInteger,
  PositiveInteger,
} from "@dnd/shared/types";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.druid-wild-shape-known-form
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-SENSE-LANGUAGE-PROJECTION druid_wild_shape
import { Result } from "effect";
import { expect, test } from "vitest";

import {
  battleActDruidWildShapePresentation,
  combatantCanSeeWithBlindsight,
  combatantPerceptionCommunicationProjection,
  emptyBattleRuntimeContext,
  type BattleFill,
  type BattleCreatureState,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import {
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  discoverBattleActs,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleRight,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  statBlockRecord,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  endBattleRuntimeTurn,
  resolveBattleRuntimeSubject,
  resolveBattleRuntimeSubjectWithTableD20TestCircumstances,
} from "./battle-session-execution.ts";
import { d20TestResolutionId } from "./d20-test-circumstance.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  battlePendingTransactionReplaySessionForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import type { StatBlockRecord, UnitRecord } from "@dnd/surface/surface/types";

const characterCombatantId = combatantId("projection-character");
const statBlockCombatantId = combatantId("projection-stat-block");

const syntheticDruidBlindsight = {
  kind: "class_feature",
  id: unitId("synthetic_druid_blindsight"),
  name: "Synthetic Druid Blindsight",
  provenance: { kind: "synthetic-test", section: "Synthetic test fixture" },
  className: "druid",
  acquiredAtLevel: PositiveInteger(2),
  mechanics: {
    family: "passive",
    grants: [{ kind: "grant_sense", sense: "blindsight", rangeFeet: 30 }],
  },
} satisfies UnitRecord;

test.each([
  { circumstance: "Blinded", blinded: true, earned: true, disadvantage: true },
  { circumstance: "Blinded", blinded: true, earned: false, disadvantage: true },
  {
    circumstance: "Darkness only",
    blinded: false,
    earned: true,
    disadvantage: false,
  },
  {
    circumstance: "Darkness only",
    blinded: false,
    earned: false,
    disadvantage: true,
  },
])(
  "ordinary attack uses scoped sight and independent conditions ($circumstance, earned: $earned)",
  ({ blinded, earned, disadvantage }) => {
    const session = startBattleSessionRight({
      battleId: battleId("battle:blindsight-attack"),
      combatants: [
        characterSeed({
          combatantId: characterCombatantId,
          initiative: 20,
          classLevels: [{ className: "druid", level: 2 }],
          conditions: blinded ? ["blinded"] : [],
          characterUnitRefs: earned
            ? [{ unit: syntheticDruidBlindsight, supportProfiles: [] }]
            : [],
        }),
        statBlockCreatureInit({
          combatantId: statBlockCombatantId,
          initiative: 10,
        }),
      ],
    });
    const subject = characterAttackSubjectForTest(
      session.state,
      characterCombatantId,
      "Unarmed Strike",
    );
    const targetNeeded = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [],
    });
    if (
      targetNeeded.tag !== "needsHoles" ||
      targetNeeded.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected ordinary attack target selection.");
    const target = targetNeeded.envelope.frontier.holes.find(
      ({ kind }) => kind === "targetChoice",
    );
    if (target?.kind !== "targetChoice" || target.attack === undefined)
      throw new Error("Expected a scoped attack target hole.");
    const distance = attackTargetDistanceSpatialFact(
      characterCombatantId,
      statBlockCombatantId,
      target.attack.selection,
      movementFeet(5),
    );
    const sight = {
      kind: "attackAttackerCannotSeeTarget",
      attackerId: characterCombatantId,
      targetId: statBlockCombatantId,
    } as const;
    const resolve = (spatial: Parameters<typeof targetFill>[2]) =>
      resolveBattleRuntimeSubject({
        session,
        subject,
        fills: [targetFill(target, statBlockCombatantId, spatial)],
      });
    const selectedTarget = targetFill(target, statBlockCombatantId, [
      { ...distance, cover: "threeQuarters" },
      sight,
    ]);
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [selectedTarget] },
    });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected pending attack.");
    const retained = retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    const { session: current, transaction } = restored.success;
    if (transaction === null)
      throw new Error("Expected retained attack transaction.");
    const saved = battlePendingTransactionEnvelopeForSession(
      transaction,
      current,
    );
    if (saved.tag !== "valid" || saved.envelope.frontier.kind !== "holes")
      throw new Error("Expected a restored attack roll frontier.");
    expect(saved.envelope).toEqual(pending.resolution.envelope);
    const roll = saved.envelope.frontier.holes.find(
      ({ kind }) => kind === "attackRoll",
    );
    if (roll?.kind !== "attackRoll")
      throw new Error("Expected restored attack roll.");
    expect(roll.rollMode).toBe(disadvantage ? "disadvantage" : undefined);

    const replay = battlePendingTransactionReplaySessionForSession(
      transaction,
      current,
    );
    if (replay.tag !== "valid")
      throw new Error("Expected owned replay session.");
    const resolution = {
      session: replay.replaySession,
      subject,
      d20TestResolutionId: d20TestResolutionId("synthetic-blindsight-replay"),
    };
    const tableFrontier =
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        ...resolution,
        fills: [selectedTarget],
        tableD20TestCircumstanceDecisions: [],
      });
    if (tableFrontier.tag !== "needsHoles")
      throw new Error("Expected Table attack request.");
    const requests = tableFrontier.d20TestCircumstanceRequests;
    const [request] = requests;
    if (requests.length !== 1 || request?.testKind !== "attackRoll")
      throw new Error("Expected one scoped attack roll request.");
    const submit = (rollMode: "normal" | "disadvantage") => {
      const naturalOne = attackRollFill(roll, {
        total: 1 + roll.attackBonus,
        naturalD20: 1,
        rollMode,
      });
      const ruled = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        ...resolution,
        fills: [selectedTarget, naturalOne],
        tableD20TestCircumstanceDecisions: [
          {
            requestRef: request.requestRef,
            testKind: "attackRoll",
            source: "none",
          },
        ],
      });
      const completed = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills: [naturalOne] },
      });
      return { ruled, completed };
    };
    if (disadvantage) {
      const rejected = submit("normal");
      expect(rejected.ruled).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
      expect(rejected.completed).toMatchObject({
        tag: "invalid",
        resolution: {
          reason: "invalidFill",
          message: expect.stringMatching(/disadvantage|roll mode/i),
        },
      });
    }
    const accepted = submit(disadvantage ? "disadvantage" : "normal");
    expect(accepted.ruled).toMatchObject({ tag: "resolved" });
    expect(accepted.completed).toMatchObject({ tag: "resolved" });
    expect(resolve([{ ...distance, cover: "total" }, sight])).toMatchObject({
      tag: "invalid",
    });
    expect(resolve([sight])).toMatchObject({ tag: "invalid" });
  },
);

test("projects Stat Block senses and authored communication text", () => {
  const base = statBlockRecord();
  const statBlock = {
    ...base,
    statBlock: {
      ...base.statBlock,
      senses: [{ kind: "darkvision", rangeFeet: PositiveInteger(60) }],
      passivePerception: NonNegativeInteger(14),
      communication: {
        kind: "spoken_and_understood",
        languages: {
          kind: "named",
          languages: ["Common", "Synthetic Signal Code"],
        },
      },
      skillModifiers: [{ skill: "perception", modifier: Integer(4) }],
    },
  } satisfies StatBlockRecord;
  const session = statBlockSession(statBlock);
  const combatant = requireCombatant(session.state, statBlockCombatantId);

  expect(
    combatantPerceptionCommunicationProjection(combatant, session.context),
  ).toEqual({
    specialSenses: [{ kind: "darkvision", rangeFeet: 60 }],
    passivePerception: 14,
    communication: {
      kind: "statBlockCommunicationText",
      languages: {
        kind: "authoredStatBlockLanguageEntries",
        entries: ["Common", "Synthetic Signal Code"],
      },
    },
  });
});

test("projects absent Stat Block languages distinctly from authored entries", () => {
  const base = statBlockRecord();
  const session = statBlockSession({
    ...base,
    statBlock: {
      ...base.statBlock,
      communication: { kind: "none" },
    },
  });
  const combatant = requireCombatant(session.state, statBlockCombatantId);

  expect(
    combatantPerceptionCommunicationProjection(combatant, session.context)
      .communication,
  ).toEqual({
    kind: "statBlockCommunicationText",
    languages: { kind: "absentStatBlockLanguages" },
  });
  expect(
    combatantPerceptionCommunicationProjection(
      combatant,
      emptyBattleRuntimeContext(),
    ).communication,
  ).toEqual({
    kind: "statBlockCommunicationText",
    languages: { kind: "absentStatBlockLanguages" },
  });
});

test("projects character languages and speech while not Incapacitated", () => {
  const combatant = characterCombatant({
    knownLanguages: ["Common", "Druidic", "Goblin"],
  });

  expect(
    combatantPerceptionCommunicationProjection(
      combatant,
      emptyBattleRuntimeContext(),
    ),
  ).toEqual({
    specialSenses: [],
    passivePerception: 12,
    communication: {
      kind: "characterRetainedCommunication",
      knownLanguages: ["Common", "Druidic", "Goblin"],
      speech: {
        kind: "retainedCharacterSpeech",
        blockedByCondition: false,
      },
    },
  });
});

test("projects retained character speech as blocked by Incapacitated", () => {
  const combatant = characterCombatant({
    knownLanguages: ["Common", "Druidic", "Goblin"],
    conditions: ["incapacitated"],
  });

  expect(
    combatantPerceptionCommunicationProjection(
      combatant,
      emptyBattleRuntimeContext(),
    ).communication,
  ).toEqual({
    kind: "characterRetainedCommunication",
    knownLanguages: ["Common", "Druidic", "Goblin"],
    speech: {
      kind: "retainedCharacterSpeech",
      blockedByCondition: true,
    },
  });
});

test("projects Wild Shape form senses while retaining character communication", () => {
  const form = {
    ...assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_riding_horse"),
    ),
    statBlock: {
      ...assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_riding_horse"),
      ).statBlock,
      senses: [{ kind: "blindsight", rangeFeet: PositiveInteger(10) }],
      passivePerception: NonNegativeInteger(15),
      communication: {
        kind: "spoken_and_understood",
        languages: {
          kind: "named",
          languages: ["Synthetic Beast Vocalization"],
        },
      },
      skillModifiers: [{ skill: "perception", modifier: Integer(5) }],
    },
  } satisfies StatBlockRecord;
  const initial = wildShapeBattle({
    knownLanguages: ["Common", "Druidic", "Goblin"],
    withClassBlindsight: true,
    knownForms: [
      assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_rat")),
      form,
      assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_lizard"),
      ),
      assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_cat")),
    ],
  });
  const assumed = resolveWildShapeSessionWithMergedEquipment(initial, form.id);
  const combatant = requireCombatant(assumed.state, characterCombatantId);
  const sights = (session: BattleRuntimeSession, distance: number) =>
    combatantCanSeeWithBlindsight({
      session,
      observerId: characterCombatantId,
      distanceFeet: movementFeet(distance),
      cover: "none",
    });
  expect(sights(assumed, 30)).toBe(true);
  expect(sights(assumed, 31)).toBe(false);

  expect(
    combatantPerceptionCommunicationProjection(combatant, assumed.context),
  ).toEqual({
    specialSenses: [
      { kind: "blindsight", rangeFeet: 10 },
      { kind: "blindsight", rangeFeet: 30 },
    ],
    passivePerception: 15,
    communication: {
      kind: "characterRetainedCommunication",
      knownLanguages: ["Common", "Druidic", "Goblin"],
      speech: {
        kind: "retainedCharacterSpeech",
        blockedByCondition: false,
      },
    },
  });

  const foeTurn = endBattleRuntimeTurn({
    session: assumed,
    actorId: characterCombatantId,
  });
  if (foeTurn.tag !== "resolved") throw new Error("Expected foe turn.");
  const druidTurn = endBattleRuntimeTurn({
    session: foeTurn.session,
    actorId: statBlockCombatantId,
  });
  if (druidTurn.tag !== "resolved") throw new Error("Expected Druid turn.");
  const dismiss = discoverBattleActs(druidTurn.session).find(
    ({ subject }) =>
      subject.tag === "druidWildShape" && subject.action === "dismiss",
  )?.subject;
  if (dismiss === undefined) throw new Error("Expected Wild Shape dismissal.");
  const reverted = resolveBattleRuntimeSubject({
    session: druidTurn.session,
    subject: dismiss,
    fills: [],
  });
  if (reverted.tag !== "resolved")
    throw new Error("Expected Wild Shape reversion.");
  expect(
    combatantPerceptionCommunicationProjection(
      requireCombatant(reverted.session.state, characterCombatantId),
      reverted.session.context,
    ).specialSenses,
  ).toEqual([{ kind: "blindsight", rangeFeet: 30 }]);
  expect(sights(reverted.session, 30)).toBe(true);
});

test("projects no special senses when the active Wild Shape form has none", () => {
  const form = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_riding_horse"),
  );
  const initial = wildShapeBattle({
    knownLanguages: ["Common", "Druidic", "Goblin"],
    knownForms: [
      assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_rat")),
      form,
      assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_lizard"),
      ),
      assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_cat")),
    ],
  });
  const assumed = requireResolved(
    resolveWildShapeAssumeFormWithMergedEquipment(initial, form.id),
  );
  const combatant = requireCombatant(assumed.state, characterCombatantId);

  expect(
    combatantPerceptionCommunicationProjection(
      combatant,
      emptyBattleRuntimeContext(),
    ).specialSenses,
  ).toEqual([]);
});

function statBlockSession(statBlock: StatBlockRecord): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:projection-stat-block"),
    combatants: [
      statBlockCreatureInit({
        combatantId: statBlockCombatantId,
        initiative: 10,
        statBlock,
      }),
    ],
  });
}

function characterCombatant(input: {
  readonly knownLanguages: ["Common", ...("Druidic" | "Goblin")[]];
  readonly conditions?: readonly ["incapacitated"];
}): BattleCreatureState {
  const state = startBattleRight({
    battleId: battleId("battle:projection-character"),
    combatants: [
      characterSeed({
        combatantId: characterCombatantId,
        initiative: 20,
        knownLanguages: input.knownLanguages,
        d20Statistics: {
          abilityScores: {
            str: 10,
            dex: 10,
            con: 10,
            int: 10,
            wis: 14,
            cha: 10,
          },
          savingThrowProficiencies: [],
          skillProficiencies: [],
          skillExpertise: [],
        },
        ...(input.conditions === undefined
          ? {}
          : { conditions: input.conditions }),
      }),
    ],
  });
  return requireCombatant(state, characterCombatantId);
}

function wildShapeBattle(input: {
  readonly knownLanguages: ["Common", ...("Druidic" | "Goblin")[]];
  readonly knownForms: readonly StatBlockRecord[];
  readonly withClassBlindsight?: true;
}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:projection-wild-shape"),
    combatants: [
      characterSeed({
        combatantId: characterCombatantId,
        displayName: "Druid",
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        knownLanguages: input.knownLanguages,
        ...(input.withClassBlindsight === true
          ? {
              characterUnitRefs: [
                { unit: syntheticDruidBlindsight, supportProfiles: [] },
              ],
            }
          : {}),
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: input.knownForms,
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [spellRecord("produce_flame")],
            preparedSpells: [spellRecord("cure_wounds")],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: 3,
          },
        },
      }),
      statBlockCreatureInit({
        combatantId: statBlockCombatantId,
        initiative: 10,
      }),
    ],
  });
}

function wildShapeAssumeFormSubject(
  session: BattleRuntimeSession,
  formStatBlockId: string,
): Extract<BattleSubject, { readonly tag: "druidWildShape" }> {
  const subject = discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === "assumeForm" &&
      battleActDruidWildShapePresentation(act)?.formStatBlockId ===
        formStatBlockId,
  )?.subject;
  if (subject?.tag !== "druidWildShape") {
    throw new Error("Expected Druid Wild Shape assume-form subject.");
  }
  return subject;
}

function resolveWildShapeAssumeFormWithMergedEquipment(
  session: BattleRuntimeSession,
  formStatBlockId: string,
) {
  const subject = wildShapeAssumeFormSubject(session, formStatBlockId);
  const needsDisposition = resolveBattleSubject({
    state: session.state,
    subject,
    fills: [],
  });
  if (needsDisposition.tag !== "needsHoles") {
    throw new Error("Expected Wild Shape object handling hole.");
  }
  const hole = requireWildShapeEquipmentDispositionHole(
    battleResolutionHolesForTest(needsDisposition),
  );
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills: [wildShapeDispositionFill(hole)],
  });
}

function resolveWildShapeSessionWithMergedEquipment(
  session: BattleRuntimeSession,
  formStatBlockId: string,
): BattleRuntimeSession {
  const subject = wildShapeAssumeFormSubject(session, formStatBlockId);
  const needsDisposition = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [],
  });
  if (
    needsDisposition.tag !== "needsHoles" ||
    needsDisposition.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected Wild Shape object handling hole.");
  const hole = requireWildShapeEquipmentDispositionHole(
    needsDisposition.envelope.frontier.holes,
  );
  const assumed = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [wildShapeDispositionFill(hole)],
  });
  if (assumed.tag !== "resolved")
    throw new Error("Expected completed Wild Shape.");
  return assumed.session;
}

function requireWildShapeEquipmentDispositionHole(
  holes: readonly BattleHole[],
): Extract<BattleHole, { readonly kind: "wildShapeEquipmentDisposition" }> {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<
      BattleHole,
      { readonly kind: "wildShapeEquipmentDisposition" }
    > => candidate.kind === "wildShapeEquipmentDisposition",
  );
  if (hole === undefined) {
    throw new Error("Expected Wild Shape equipment disposition hole.");
  }
  return hole;
}

function wildShapeDispositionFill(
  hole: Extract<BattleHole, { readonly kind: "wildShapeEquipmentDisposition" }>,
): Extract<BattleFill, { readonly kind: "wildShapeEquipmentDisposition" }> {
  return {
    kind: "wildShapeEquipmentDisposition",
    holeId: hole.holeId,
    value: {
      formLimbs: { kind: "canHandleObjects" },
      choices: hole.candidates.map((item) => ({
        item,
        disposition: "merges" as const,
      })),
    },
  };
}

function requireCombatant(
  state: BattleState,
  combatantId: typeof characterCombatantId | typeof statBlockCombatantId,
): BattleCreatureState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant: ${combatantId}.`);
  }
  return combatant;
}
