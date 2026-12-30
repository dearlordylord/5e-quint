import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import {
  DieRollResult,
  Integer,
  movementFeet,
  NonNegativeInteger,
  PositiveInteger,
} from "@dnd/shared/types";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.druid-wild-shape-known-form
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-SENSE-LANGUAGE-PROJECTION druid_wild_shape
import { Result, Schema } from "effect";
import { expect, test } from "vitest";

import {
  battleActDruidWildShapePresentation,
  combatantCanSeeWithBlindsight,
  combatantSightOfTarget,
  combatantPerceptionCommunicationProjection,
  emptyBattleRuntimeContext,
  BattleFillSchema,
  resolveBattleInterrupt,
  type BattleFill,
  type BattleCreatureState,
  type BattleHole,
  type BattlePendingTransaction,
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
  defaultArmorClassState,
  interruptDecisionFill,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleRight,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  statBlockRecord,
  targetFill,
  testBattleCreatureStateWithConditions,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  endBattleRuntimeTurn,
  resolveBattleRuntimeSubject,
  resolveBattleRuntimeSubjectWithTableD20TestCircumstances,
} from "./battle-session-execution.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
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

function battleAfterBlur(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({ session, spellId: unitId("blur"), slotLevel: 2 });
  const cast = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") throw new Error("Expected Blur to resolve.");
  const turn = endBattleRuntimeTurn({
    session: cast.session,
    actorId: statBlockCombatantId,
  });
  if (turn.tag !== "resolved") throw new Error("Expected attacker turn.");
  return turn.session;
}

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

test("a passive Tremorsense that needs stone locates only on stone", () => {
  const syntheticStoneTremorsense = {
    ...syntheticDruidBlindsight,
    id: unitId("synthetic_druid_stone_tremorsense"),
    name: "Synthetic Druid Stone Tremorsense",
    mechanics: {
      family: "passive",
      grants: [
        {
          kind: "grant_sense",
          sense: "tremorsense",
          rangeFeet: 30,
          requiresContactWith: "stone",
        },
      ],
    },
  } satisfies UnitRecord;
  const session = startBattleSessionRight({
    battleId: battleId("battle:stone-tremorsense"),
    combatants: [
      characterSeed({
        combatantId: characterCombatantId,
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        conditions: ["blinded"],
        characterUnitRefs: [
          { unit: syntheticStoneTremorsense, supportProfiles: [] },
        ],
      }),
      statBlockCreatureInit({
        combatantId: statBlockCombatantId,
        initiative: 10,
      }),
    ],
  });
  const locates = (observerTouchingStone: boolean) =>
    combatantSightOfTarget({
      session,
      observerId: characterCombatantId,
      targetId: statBlockCombatantId,
      spatial: {
        distanceFeet: movementFeet(30),
        cover: "none",
        hasSightLine: true,
        illumination: "brightLight",
        sharedSurfaceContact: true,
        observerTouchingStone,
      },
    }).tag;
  expect(locates(true)).toBe("byTremorsense");
  expect(locates(false)).toBe("notLocated");
});

test.each([
  { circumstance: "Blinded", earned: true, mode: "disadvantage" },
  { circumstance: "Blinded", earned: false, mode: "disadvantage" },
  { circumstance: "Darkness only", earned: true, mode: "normal" },
  { circumstance: "Darkness only", earned: false, mode: "disadvantage" },
  { circumstance: "Blur", earned: true, mode: "normal" },
  { circumstance: "Blur", earned: false, mode: "disadvantage" },
  {
    circumstance: "Invisible attacker",
    earned: true,
    reverseCover: "none",
    mode: "normal",
  },
  {
    circumstance: "Invisible attacker with unseen fact",
    earned: true,
    reverseCover: "none",
    mode: "normal",
  },
  {
    circumstance: "Invisible attacker",
    earned: false,
    reverseCover: "none",
    mode: "advantage",
  },
  {
    circumstance: "Invisible attacker",
    earned: true,
    reverseCover: "total",
    mode: "advantage",
  },
  // Nobody named cover on the attacker's side, so there is none, and Blindsight
  // reaches it (rules-glossary.md, "Invisible": "If a creature can somehow see
  // you, you don't gain this benefit against that creature.").
  { circumstance: "Invisible attacker", earned: true, mode: "normal" },
  // Unless the table said that the target can't see the attacker.
  {
    circumstance: "Invisible attacker with unseen fact",
    earned: true,
    mode: "advantage",
  },
  {
    circumstance: "Invisible attacker and Blinded defender",
    earned: true,
    reverseCover: "none",
    mode: "advantage",
  },
] as const)(
  "ordinary attack uses scoped sight and independent effects ($circumstance, earned: $earned, mode: $mode)",
  (scenario) => {
    const { circumstance, earned, mode } = scenario;
    const blur = circumstance === "Blur";
    const reciprocal = circumstance.startsWith("Invisible attacker");
    const perceptionGrant = earned
      ? [{ unit: syntheticDruidBlindsight, supportProfiles: [] }]
      : [];
    const reverseCover =
      "reverseCover" in scenario ? scenario.reverseCover : undefined;
    const opening = startBattleSessionRight({
      battleId: battleId("battle:blindsight-attack"),
      combatants: [
        characterSeed({
          combatantId: characterCombatantId,
          initiative: 20,
          classLevels: [{ className: "druid", level: 2 }],
          conditions:
            circumstance === "Blinded"
              ? ["blinded"]
              : reciprocal
                ? ["invisible"]
                : [],
          characterUnitRefs: reciprocal ? [] : perceptionGrant,
          ...(blur && earned
            ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
            : {}),
        }),
        blur || reciprocal
          ? characterSeed({
              combatantId: statBlockCombatantId,
              initiative: blur ? 21 : 10,
              classLevels: [
                blur
                  ? { className: "wizard", level: 3 }
                  : { className: "druid", level: 2 },
              ],
              conditions:
                circumstance === "Invisible attacker and Blinded defender"
                  ? ["blinded"]
                  : [],
              characterUnitRefs: reciprocal ? perceptionGrant : [],
              ...(blur
                ? {
                    armorClass: defaultArmorClassState(),
                    attack: null,
                    spellcasting: wizardSpellcasting({
                      preparedSpells: [
                        spellRecord("blur"),
                        spellRecord("shield"),
                      ],
                      spellSlots: [
                        { spellLevel: 1, count: 1 },
                        { spellLevel: 2, count: 1 },
                      ],
                    }),
                  }
                : {}),
            })
          : statBlockCreatureInit({
              combatantId: statBlockCombatantId,
              initiative: 10,
            }),
      ],
    });
    const session = blur ? battleAfterBlur(opening) : opening;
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
    const unseenAttacker = {
      kind: "attackTargetCannotSeeAttacker",
      attackerId: characterCombatantId,
      targetId: statBlockCombatantId,
    } as const;
    const resolve = (spatial: Parameters<typeof targetFill>[2]) =>
      resolveBattleRuntimeSubject({
        session,
        subject,
        fills: [targetFill(target, statBlockCombatantId, spatial)],
      });
    if (
      circumstance === "Invisible attacker" &&
      earned &&
      reverseCover === "none"
    ) {
      const exposed = {
        ...distance,
        cover: "threeQuarters",
        attackerCover: "none",
      } as const;
      const concealed = { ...exposed, attackerCover: "total" } as const;
      expect(resolve([exposed, concealed])).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
      expect(resolve([concealed, exposed])).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
      expect(resolve([exposed, exposed])).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
      expect(resolve([exposed])).toMatchObject({ tag: "needsHoles" });
    }
    const selectedTarget = targetFill(target, statBlockCombatantId, [
      {
        ...distance,
        cover: "threeQuarters",
        ...(reverseCover === undefined ? {} : { attackerCover: reverseCover }),
        ...(blur || reciprocal
          ? {}
          : {
              targetSightFacts: {
                hasSightLine: true,
                illumination: "darkness" as const,
              },
            }),
      },
      ...(circumstance === "Invisible attacker with unseen fact"
        ? [unseenAttacker]
        : []),
    ]);
    const admittedTarget = Schema.decodeUnknownSync(BattleFillSchema)(
      Schema.encodeSync(BattleFillSchema)(selectedTarget),
    );
    expect(admittedTarget).toEqual(selectedTarget);
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [admittedTarget] },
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
    expect(roll.rollMode).toBe(mode === "normal" ? undefined : mode);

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
    const submit = (rollMode: typeof mode) => {
      const naturalOne = attackRollFill(roll, {
        total: 1 + roll.attackBonus,
        naturalD20: 1,
        rollMode,
        ...(blur && earned
          ? {
              d20TestRerolls: [
                {
                  kind: "decline",
                  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                },
              ],
            }
          : {}),
      });
      const ruled = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        ...resolution,
        fills: [selectedTarget, naturalOne],
        tableD20TestCircumstanceDecisions: [],
      });
      const completed = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills: [naturalOne] },
      });
      return { ruled, completed };
    };
    if (mode !== "normal") {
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
    const accepted = submit(mode);
    expect(accepted.ruled).toMatchObject({ tag: "resolved" });
    expect(accepted.completed).toMatchObject({ tag: "settled" });
    if (blur && earned)
      expectShieldReplaysOrdinaryAttack(current, transaction, subject, roll);
    expect(resolve([{ ...distance, cover: "total" }])).toMatchObject({
      tag: "invalid",
    });
    expect(resolve([])).toMatchObject({ tag: "invalid" });
  },
);

function expectShieldReplaysOrdinaryAttack(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction,
  subject: BattleSubject,
  roll: Extract<BattleHole, { readonly kind: "attackRoll" }>,
): void {
  const openingTarget = session.state.combatants.get(statBlockCombatantId);
  if (openingTarget === undefined) throw new Error("Expected the Blur caster.");
  const hitTotal = 16;
  const interrupted = settleBattleRuntimeTransaction({
    session,
    transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        attackRollFill(roll, {
          total: 2 + roll.attackBonus,
          naturalD20: 2,
          rollMode: "normal",
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
              replacement: {
                total: hitTotal,
                d20TestRoll: {
                  tag: "single",
                  naturalD20: DieRollResult(hitTotal - roll.attackBonus),
                },
              },
            },
          ],
        }),
      ],
    },
  });
  if (
    interrupted.tag !== "needsHoles" ||
    interrupted.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected an attack-hit reaction.");
  const { frontier } = interrupted.resolution.envelope;
  const shield = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "castTriggeredReactionSpell" &&
      choice.subject.reactorId === statBlockCombatantId,
  );
  if (
    shield?.kind !== "nestedProcedure" ||
    shield.subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected the Blur caster's Shield reaction.");
  expect(shield.initialHoles).toEqual([]);

  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      interrupted.resolution.session,
      interrupted.transaction,
    ),
  );
  const reopened = Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(retained)),
  );
  const decision = interruptDecisionFill(frontier.decisionHole, {
    kind: "resolve",
    responderId: statBlockCombatantId,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: shield.subject.procedureRef,
      fills: [],
    },
  });
  // The roll and its reroll were judged before Shield, so their mode stands even
  // where nothing tells the session's senses.
  expect(
    resolveBattleInterrupt({ state: reopened.session.state, fill: decision }),
  ).toMatchObject({ tag: "resolved" });
  const outcome = settleBattleRuntimeTransaction({
    ...reopened,
    operation: { kind: "interruptDecision", fill: decision },
  });
  if (outcome.tag !== "settled")
    throw new Error("Expected Shield to settle the ordinary attack as a miss.");
  const target =
    outcome.resolution.session.state.combatants.get(statBlockCombatantId);
  expect(target).toMatchObject({
    hp: openingTarget.hp,
    reactionAvailable: false,
  });
  const attacker =
    outcome.resolution.session.state.combatants.get(characterCombatantId);
  expect(attacker?.origin).toMatchObject({
    heroicInspiration: NO_HEROIC_INSPIRATION,
  });
  expect(outcome.resolution.session.state.interruptStack).toHaveLength(0);
}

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
    combatantPerceptionCommunicationProjection(
      session.state,
      combatant,
      session.context,
    ),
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

// RAW: .references/srd-5.2.1/rules-glossary.md, "Passive Perception": "If the
// creature has Disadvantage on them, decrease the score by 5."; "Poisoned
// [Condition]": "You have Disadvantage on attack rolls and ability checks."
test("a Poisoned Stat Block creature's printed Passive Perception drops by 5", () => {
  const { state, context } = statBlockSession(statBlockRecord());
  const combatant = requireCombatant(state, statBlockCombatantId);
  const poisoned = testBattleCreatureStateWithConditions(
    combatant,
    applyCondition(combatant.standaloneConditions, "poisoned"),
  );
  const passivePerception = (creature: BattleCreatureState) =>
    combatantPerceptionCommunicationProjection(
      {
        ...state,
        combatants: new Map(state.combatants).set(
          statBlockCombatantId,
          creature,
        ),
      },
      creature,
      context,
    ).passivePerception;
  expect(passivePerception(poisoned)).toBe(passivePerception(combatant) - 5);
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
    combatantPerceptionCommunicationProjection(
      session.state,
      combatant,
      session.context,
    ).communication,
  ).toEqual({
    kind: "statBlockCommunicationText",
    languages: { kind: "absentStatBlockLanguages" },
  });
  expect(
    combatantPerceptionCommunicationProjection(
      session.state,
      combatant,
      emptyBattleRuntimeContext(),
    ).communication,
  ).toEqual({
    kind: "statBlockCommunicationText",
    languages: { kind: "absentStatBlockLanguages" },
  });
});

test("projects character languages and speech while not Incapacitated", () => {
  const state = characterBattle({
    knownLanguages: ["Common", "Druidic", "Goblin"],
  });

  expect(
    combatantPerceptionCommunicationProjection(
      state,
      requireCombatant(state, characterCombatantId),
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
  const state = characterBattle({
    knownLanguages: ["Common", "Druidic", "Goblin"],
    conditions: ["incapacitated"],
  });

  expect(
    combatantPerceptionCommunicationProjection(
      state,
      requireCombatant(state, characterCombatantId),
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
    combatantPerceptionCommunicationProjection(
      assumed.state,
      combatant,
      assumed.context,
    ),
  ).toEqual({
    // The class Blindsight reaches farther than the form's own 10 feet.
    specialSenses: [{ kind: "blindsight", rangeFeet: 30 }],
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
      reverted.session.state,
      requireCombatant(reverted.session.state, characterCombatantId),
      reverted.session.context,
    ).specialSenses,
  ).toEqual([{ kind: "blindsight", rangeFeet: 30 }]);
  expect(sights(reverted.session, 30)).toBe(true);
});

test("lists a sense once unless only one of its sources pierces magical Darkness", () => {
  const base = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_riding_horse"),
  );
  const form = {
    ...base,
    statBlock: {
      ...base.statBlock,
      senses: [
        { kind: "blindsight", rangeFeet: PositiveInteger(30) },
        {
          kind: "darkvision",
          rangeFeet: PositiveInteger(60),
          qualifier: "unimpeded_by_magical_darkness",
        },
        { kind: "darkvision", rangeFeet: PositiveInteger(120) },
      ],
    },
  } satisfies StatBlockRecord;
  const assumed = resolveWildShapeSessionWithMergedEquipment(
    wildShapeBattle({
      knownLanguages: ["Common", "Druidic", "Goblin"],
      withClassBlindsight: true,
      knownForms: [form],
    }),
    form.id,
  );
  // The class Blindsight also reaches 30 feet.
  expect(
    combatantPerceptionCommunicationProjection(
      assumed.state,
      requireCombatant(assumed.state, characterCombatantId),
      assumed.context,
    ).specialSenses,
  ).toEqual(form.statBlock.senses);
});

test("Wild Shape passive Perception retains a higher character check bonus", () => {
  const base = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_riding_horse"),
  );
  const form = {
    ...base,
    statBlock: {
      ...base.statBlock,
      passivePerception: NonNegativeInteger(10),
      skillModifiers: [{ skill: "perception", modifier: Integer(0) }],
    },
  } satisfies StatBlockRecord;
  const initial = wildShapeBattle({
    knownLanguages: ["Common", "Druidic", "Goblin"],
    knownForms: [form],
    d20Statistics: {
      abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 14, cha: 10 },
      savingThrowProficiencies: [],
      skillProficiencies: [],
      skillExpertise: [],
    },
  });
  expect(
    combatantPerceptionCommunicationProjection(
      initial.state,
      requireCombatant(initial.state, characterCombatantId),
      initial.context,
    ).passivePerception,
  ).toBe(12);
  const assumed = resolveWildShapeSessionWithMergedEquipment(initial, form.id);
  const combatant = requireCombatant(assumed.state, characterCombatantId);

  expect(
    combatantPerceptionCommunicationProjection(
      assumed.state,
      combatant,
      assumed.context,
    ).passivePerception,
  ).toBe(12);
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
      assumed.state,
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

function characterBattle(input: {
  readonly knownLanguages: ["Common", ...("Druidic" | "Goblin")[]];
  readonly conditions?: readonly ["incapacitated"];
}): BattleState {
  return startBattleRight({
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
}

function wildShapeBattle(input: {
  readonly knownLanguages: ["Common", ...("Druidic" | "Goblin")[]];
  readonly knownForms: readonly StatBlockRecord[];
  readonly withClassBlindsight?: true;
  readonly d20Statistics?: Parameters<typeof characterSeed>[0]["d20Statistics"];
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
        ...(input.d20Statistics === undefined
          ? {}
          : { d20Statistics: input.d20Statistics }),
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
