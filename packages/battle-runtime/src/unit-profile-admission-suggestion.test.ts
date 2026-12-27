import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L2-SUGGESTION suggestion
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-suggested-activity
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUGGESTED_ACTIVITY
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { Schema } from "effect";
import {
  battleCheckpointFrontierEnvelope,
  BattleCheckpointFrontierEnvelopeSchema,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { describe, expect, test } from "vitest";
import {
  charmPersonUnitId,
  commandUnitId,
  spellCasterId,
  spellTargetId,
  suggestionUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

type SpellTargetListHole = Extract<
  BattleHole,
  { readonly kind: "spellTargetList" }
>;

const goblinId = combatantId("unit-profile-suggestion-goblin");

/** The caster, the creature it speaks to, and a goblin whose turn follows. */
function suggestionBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(suggestionUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetHp: 30,
    targetMaxHp: 30,
    statBlockTargets: [
      {
        combatantId: goblinId,
        statBlock: statBlockWithCreatureType("fey"),
        initiative: 5,
      },
    ],
    ...input,
  });
}

function requireResolved(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected a resolved result: ${result.tag === "invalid" ? result.message : result.tag}`,
    );
  }
  return result.state;
}

function suggestionAct(session: BattleRuntimeSession, slotLevel: 2 | 5 = 2) {
  const act = spellAct({ session, spellId: suggestionUnitId, slotLevel });
  return { act, targets: requireHole(act.initialHoles, "spellTargetList") };
}

function suggestTo(targets: SpellTargetListHole) {
  return spellTargetListFill(targets, spellCasterId, suggestionUnitId, [
    spellTargetId,
  ]);
}

function castSuggestion(
  session: BattleRuntimeSession,
  { succeeded, slotLevel = 2 }: { succeeded: boolean; slotLevel?: 2 | 5 },
): BattleState {
  const { act, targets } = suggestionAct(session, slotLevel);
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [suggestTo(targets), ...fills],
    });
  const save = requireResultHole(resolve(), "savingThrowOutcome");
  expect(save).toMatchObject({ ability: "wis", targetRollModes: [] });
  return requireResolved(
    resolve(
      savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded, withoutRoll: true },
      ]),
    ),
  );
}

const persuadedCreature = (session = suggestionBattle()): BattleState =>
  castSuggestion(session, { succeeded: false });

const isCharmed = (state: BattleState): boolean =>
  optionalCombatantConditions(state.combatants.get(spellTargetId))?.charmed ===
  true;

const concentration = (state: BattleState, id: CombatantId = spellCasterId) =>
  requireCombatant(state, id).concentration;

function atTurnOf(state: BattleState, actorId: CombatantId): BattleState {
  let current = state;
  for (const passing of [spellCasterId, spellTargetId, goblinId]) {
    if (passing === actorId) return current;
    current = requireResolved(endTurn({ state: current, actorId: passing }));
  }
  throw new Error("Expected a turn of the battle's own creatures.");
}

const completionActs = (state: BattleState) =>
  discoverBattleActs(
    battleRuntimeSessionForTest({ ...suggestionBattle(), state }),
  ).flatMap(({ subject, label, summary }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "completeSuggestedActivity"
      ? [{ subject, text: { label, summary } }]
      : [],
  );

const offeredCompletions = (state: BattleState) =>
  completionActs(state).map(({ subject }) => subject);

const completionTexts = (state: BattleState) =>
  completionActs(state).map(({ text }) => text);

/** The table's report is on offer in this battle, and it ends the spell. */
function expectReportEndsIt(state: BattleState): void {
  const [subject] = offeredCompletions(state);
  if (subject === undefined) throw new Error("Expected a completion act.");
  const done = requireResolved(
    resolveBattleSubject({ state, subject, fills: [] }),
  );
  expect(isCharmed(done)).toBe(false);
  expect(concentration(done)).toBeNull();
}

/** The goblin's Scimitar hits the persuaded creature on the goblin's turn. */
function goblinStrikes(charmed: BattleState, goblinIsAlly: boolean) {
  const state = atTurnOf(charmed, goblinId);
  const { subject } = statBlockAttackAct(
    battleRuntimeSessionForTest({ ...suggestionBattle(), state }),
    goblinId,
    "Scimitar",
  );
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireResultHole(resolve(), "targetChoice"),
    goblinId,
    spellTargetId,
  );
  const roll = attackRollFill(
    requireResultHole(resolve(target), "attackRoll"),
    { total: 18, naturalD20: 12 },
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(resolve(target, roll), "rolledDice"),
    [[3]],
  );
  const relationship = requireResultHole(
    resolve(target, roll, damage),
    "damageRelationshipDecisions",
  );
  const [question] = relationship.questions;
  expect(relationship.questions).toEqual([
    expect.objectContaining({
      kind: "targetDamagedByCasterOrAlly",
      targetId: spellTargetId,
    }),
  ]);
  return requireResolved(
    resolve(target, roll, damage, {
      kind: "damageRelationshipDecisions",
      holeId: relationship.holeId,
      answers: [{ questionId: question.questionId, answer: goblinIsAlly }],
    }),
  );
}

describe("Suggestion", () => {
  test("asks for one creature that the caster sees and that hears and understands it", () => {
    const session = suggestionBattle({
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 5, count: 1 },
      ],
    });
    for (const slotLevel of [2, 5] as const) {
      expect(suggestionAct(session, slotLevel).targets).toMatchObject({
        choices: expect.arrayContaining([spellTargetId, goblinId]),
        minTargets: 1,
        maxTargets: 1,
        targetHearingFactRequest: {
          kind: "spellTargetHearsAndUnderstandsCaster",
          casterId: spellCasterId,
        },
        spellTargetSpatialFactRequest: {
          rangeFeet: 30,
          visibility: "requiresSight",
        },
      });
    }

    const { act, targets } = suggestionAct(session);
    const said = suggestTo(targets);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...said,
            spatialFacts: said.spatialFacts.filter(
              ({ kind }) => kind !== "spellTargetHearsAndUnderstandsCaster",
            ),
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell's target must hear and understand the caster.",
    });
  });

  test("a Deafened creature can't be told anything", () => {
    const session = suggestionBattle({ targetConditions: ["deafened"] });
    expect(suggestionAct(session).targets.choices).toContain(goblinId);
    expect(suggestionAct(session).targets.choices).not.toContain(spellTargetId);
  });

  test.each([2, 5] as const)(
    "a level %i slot charms the creature for up to 8 hours of Concentration",
    (slotLevel) => {
      const state = castSuggestion(
        suggestionBattle({ spellSlots: [{ spellLevel: slotLevel, count: 1 }] }),
        { succeeded: false, slotLevel },
      );

      expect(isCharmed(state)).toBe(true);
      expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
        expect.objectContaining({
          kind: "condition",
          sourceCombatantId: spellCasterId,
          conditions: ["charmed"],
          end: {
            kind: "escape",
            escape: {
              kind: "targetDamagedByCasterOrAlly",
              alsoEndsWhen: "suggestedActivityCompleted",
            },
          },
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
            durationTicks: elapsedTimeTicks(8 * 60 * 10),
          },
        }),
      ]);
      expect(concentration(state)).not.toBeNull();
    },
  );

  test("a successful save leaves the creature free and the caster not concentrating", () => {
    const state = castSuggestion(suggestionBattle(), { succeeded: true });

    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([]);
    expect(concentration(state)).toBeNull();
    expect(offeredCompletions(state)).toEqual([]);
  });

  test("a failed save by a creature immune to Charmed ends the spell", () => {
    const beast = statBlockWithCreatureType("beast");
    const state = castSuggestion(
      suggestionBattle({
        targetStatBlock: {
          ...beast,
          statBlock: {
            ...beast.statBlock,
            immunities: decodeCreatureImmunityDeclarationSync({
              conditions: ["charmed"],
            }),
          },
        },
      }),
      { succeeded: false },
    );

    expect(isCharmed(state)).toBe(false);
    expect(concentration(state)).toBeNull();
    expect(offeredCompletions(state)).toEqual([]);
  });

  test.each([
    { name: "an ally of the caster", goblinIsAlly: true, charmed: false },
    { name: "anybody else", goblinIsAlly: false, charmed: true },
  ])("damage from $name: charmed $charmed", ({ goblinIsAlly, charmed }) => {
    const state = goblinStrikes(persuadedCreature(), goblinIsAlly);

    expect(Number(requireCombatant(state, spellTargetId).hp)).toBeLessThan(30);
    expect(isCharmed(state)).toBe(charmed);
    expect(concentration(state) !== null).toBe(charmed);
  });

  test("the table reports the activity done on any creature's turn, which ends the spell", () => {
    const charmed = persuadedCreature();
    for (const actorId of [spellCasterId, spellTargetId, goblinId]) {
      const state = atTurnOf(charmed, actorId);
      const [subject, ...others] = offeredCompletions(state);
      if (subject === undefined) throw new Error("Expected a completion act.");
      expect(others).toEqual([]);
      expect(subject).toMatchObject({ actorId, targetId: spellTargetId });

      expect(completionTexts(state)).toEqual([
        {
          label: `${spellTargetId} Completes the Activity of Suggestion`,
          summary: `Report that ${spellTargetId} has done what ${spellCasterId} suggested to it with Suggestion. The spell ends.`,
        },
      ]);

      const done = requireResolved(
        resolveBattleSubject({ state, subject, fills: [] }),
      );
      expect(requireCombatant(done, spellTargetId).activeEffects).toEqual([]);
      expect(isCharmed(done)).toBe(false);
      expect(concentration(done)).toBeNull();
      expect(offeredCompletions(done)).toEqual([]);
      expect(
        resolveBattleSubject({ state: done, subject, fills: [] }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    }
  });

  test("the report takes no answers", () => {
    const session = suggestionBattle();
    const state = persuadedCreature(session);
    const [subject] = offeredCompletions(state);
    if (subject === undefined) throw new Error("Expected a completion act.");
    const answer = suggestTo(suggestionAct(session).targets);
    expect(
      resolveBattleSubject({ state, subject, fills: [answer] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "A completed suggested activity accepts no fills.",
    });
  });

  test("the table can report it on the turn of a creature that Command halts", () => {
    const session = suggestionBattle({
      preparedSpells: [
        spellRecord(suggestionUnitId),
        spellRecord(commandUnitId),
      ],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    });
    const charmed = requireResolved(
      endTurn({
        state: atTurnOf(persuadedCreature(session), goblinId),
        actorId: goblinId,
      }),
    );
    const command = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state: charmed }),
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const halts = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: charmed,
        subject: command.subject,
        fills: [
          spellTargetListFill(
            requireHole(command.initialHoles, "spellTargetList"),
            spellCasterId,
            commandUnitId,
            [spellTargetId],
          ),
          {
            kind: "compelledBehaviorOptionChoice",
            holeId: requireHole(
              command.initialHoles,
              "compelledBehaviorOptionChoice",
            ).holeId,
            value: "halt",
          },
          ...fills,
        ],
      });
    const halted = atTurnOf(
      requireResolved(
        halts(
          savingThrowOutcomeFill(
            requireResultHole(halts(), "savingThrowOutcome"),
            [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
          ),
        ),
      ),
      spellTargetId,
    );
    expect(halted.currentTurnResources.compelledHalt).toBeDefined();
    expectReportEndsIt(halted);
  });

  test("the table can report it on the turn of a creature that is on another plane", () => {
    const state = atTurnOf(persuadedCreature(), goblinId);
    expectReportEndsIt({
      ...state,
      combatants: new Map(state.combatants).set(goblinId, {
        ...requireCombatant(state, goblinId),
        onAnotherPlane: true,
      }),
    });
  });

  // spells.md "Charm Person" has no activity to complete: the charm lasts "until
  // the spell ends or until you or your allies damage it".
  test("a creature charmed by Charm Person has no activity to complete", () => {
    const session = suggestionBattle({
      preparedSpells: [spellRecord(charmPersonUnitId)],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const cast = spellAct({ session, spellId: charmPersonUnitId });
    const charms = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills: [
          spellTargetListFill(
            requireHole(cast.initialHoles, "spellTargetList"),
            spellCasterId,
            charmPersonUnitId,
            [spellTargetId],
          ),
          ...fills,
        ],
      });
    const state = requireResolved(
      charms(
        savingThrowOutcomeFill(
          requireResultHole(charms(), "savingThrowOutcome"),
          [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
        ),
      ),
    );
    expect(isCharmed(state)).toBe(true);
    expect(offeredCompletions(state)).toEqual([]);

    const [charm] = requireCombatant(state, spellTargetId).activeEffects;
    if (charm === undefined) throw new Error("Expected the charm.");
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "completeSuggestedActivity",
          effectRef: charm.effectRef,
          targetId: spellTargetId,
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "The creature no longer pursues that suggestion.",
    });
  });

  test("the charm ends when the caster stops concentrating", () => {
    const state = requireResolved(
      resolveBattleSubject({
        state: persuadedCreature(),
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "endConcentration",
        },
        fills: [],
      }),
    );
    expect(isCharmed(state)).toBe(false);
    expect(offeredCompletions(state)).toEqual([]);
  });

  test("a saved battle keeps the charm and its completion act", () => {
    const envelope = battleCheckpointFrontierEnvelope(persuadedCreature());
    const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
      envelope,
    );
    expect(
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
        JSON.parse(JSON.stringify(encoded)),
      ),
    ).toEqual(envelope);
    expect(JSON.stringify(encoded)).toContain("completeSuggestedActivity");
  });
});
