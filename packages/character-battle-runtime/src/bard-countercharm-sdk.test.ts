// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.failed-saving-throw-reaction-reroll
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.COUNTERCHARM
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH580-BARD-COUNTERCHARM bard_countercharm
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH580-BARD-COUNTERCHARM bard_countercharm
// UNIT-IDENTITY-REPLAY: GH580-BARD-COUNTERCHARM bard_countercharm doOfferFailedSavingThrowReactionReroll
// RAW: .references/srd-5.2.1/classes.md:914-916, Level 7: Countercharm.
import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import {
  battleActSpellPresentation,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  d20TestResolutionId,
  resolveBattleRuntimeSubject,
  resolveBattleRuntimeSubjectWithTableD20TestCircumstances,
  spellId,
  type BattleFailedSavingThrowReactionRerollDecision,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type CombatantId,
  type TableD20TestCircumstanceDecision,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE,
} from "../../battle-runtime/src/battle-reducer/failed-saving-throw-reaction-reroll.ts";
import type { BattleRolledSavingThrowOutcome } from "../../battle-runtime/src/battle-state-execution.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { bardCreationAtLevel } from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("combatant:countercharm-wizard");
const bardId = combatantId("combatant:countercharm-bard");
const fighterId = combatantId("combatant:countercharm-fighter");
const charmPerson = unitId("charm_person");
const burningHands = unitId("burning_hands");
const holdPerson = unitId("hold_person");
const fear = unitId("fear");

type SaveHole = Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>;

/** The Countercharm offers of a save hole, on the holes that can have them. */
const reactionRerollsOf = (hole: SaveHole) =>
  "failedSavingThrowReactionRerolls" in hole
    ? hole.failedSavingThrowReactionRerolls
    : undefined;

/** The conditions a failed save applies, on the holes that can name them. */
const failedSaveConditionsOf = (hole: SaveHole) =>
  "failedSaveConditions" in hole ? hole.failedSaveConditions : undefined;

function countercharmBattle(input: {
  readonly bardLevel: number;
  readonly bardReactionSpent?: boolean;
}): BattleRuntimeSession {
  const session = battleSessionFromSheets({
    battleIdText: `battle:countercharm-${input.bardLevel}`,
    characters: [
      characterSheet({
        characterIdText: "character:countercharm-wizard",
        combatantId: wizardId,
        build: levelFiveWizardBuild({
          preparedSpells: [charmPerson, burningHands, holdPerson, fear],
        }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:countercharm-bard",
        combatantId: bardId,
        build: bardCreationAtLevel(input.bardLevel, unitLibrary).build,
        initiative: 15,
      }),
      characterSheet({
        characterIdText: "character:countercharm-fighter",
        combatantId: fighterId,
        build: levelFiveLegalFighterBuild(),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
  if (input.bardReactionSpent !== true) return session;
  const bard = requireCharacterCombatant(session.state, bardId);
  return battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(bardId, {
        ...bard,
        reactionAvailable: false,
      }),
    },
  });
}

function holeOf<K extends BattleHole["kind"]>(
  result: BattleRuntimeResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
    throw new Error(
      `Expected ${kind} Battle hole, got ${result.tag}${result.tag === "invalid" ? `: ${result.message}` : ""}.`,
    );
  return requireHoleFromList(result.envelope.frontier.holes, kind);
}

function resolved(result: BattleRuntimeResolutionResult): BattleRuntimeSession {
  if (result.tag !== "resolved")
    throw new Error(
      `Expected resolved Battle act, got ${result.tag}${result.tag === "invalid" ? `: ${result.message}` : ""}.`,
    );
  return result.session;
}

/** The reason an answer is refused, or the tag of the result that took it. */
const refusalOf = (result: BattleRuntimeResolutionResult): string =>
  result.tag === "invalid" ? result.message : result.tag;

/** The Wizard's act that casts the spell with a slot of its own level. */
function castingOf(
  session: BattleRuntimeSession,
  spell: typeof charmPerson,
  slotLevel: number,
) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId(spell) &&
      invocation.slotLevel === slotLevel
    );
  });
  if (act === undefined) throw new Error(`Expected prepared ${spell}.`);
  return act;
}

const charmPersonAt = (session: BattleRuntimeSession, targetId: CombatantId) =>
  castAt(session, targetId, charmPerson, 1);

/** The Wizard's spell, cast at one target, up to its save hole. */
function castAt(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  spell: typeof charmPerson,
  slotLevel: number,
) {
  const act = castingOf(session, spell, slotLevel);
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const targets = spellTargetListFill(
    holeOf(submit([]), "spellTargetList"),
    wizardId,
    spell,
    [targetId],
  );
  const save = holeOf(submit([targets]), "savingThrowOutcome");
  return {
    save,
    submitSave: (outcome: Omit<BattleRolledSavingThrowOutcome, "targetId">) =>
      submit([
        targets,
        savingThrowOutcomeFill(save, [{ targetId, ...outcome }]),
      ]),
  };
}

/** A failed save under the roll mode the hole states for the target. */
function failedRoll(save: SaveHole, targetId: CombatantId) {
  const mode = save.targetRollModes.find(
    (projection) => projection.targetId === targetId,
  )?.rollMode;
  return mode === "advantage" || mode === "disadvantage"
    ? ({
        succeeded: false,
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(3),
          second: DieRollResult(2),
          rollMode: mode,
        },
      } as const)
    : ({
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
      } as const);
}

const advantageNewRoll = (succeeded: boolean) =>
  ({
    succeeded,
    d20TestRoll: {
      tag: "multiple",
      first: DieRollResult(succeeded ? 18 : 5),
      second: DieRollResult(4),
      rollMode: "advantage",
    },
  }) as const;

function charmed(session: BattleRuntimeSession, id: CombatantId): boolean {
  return hasCondition(
    combatantConditions(
      session.state,
      requireCharacterCombatant(session.state, id),
    ),
    "charmed",
  );
}

describe("Bard Countercharm real-catalog SDK route", () => {
  test("a Bard 7 who fails a save against Charm Person is offered Countercharm, and the new roll with Advantage stands", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const failed = failedRoll(save, bardId);

    const asked = holeOf(submitSave(failed), "savingThrowOutcome");
    expect(reactionRerollsOf(asked)).toEqual([
      expect.objectContaining({
        effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
        reactorId: bardId,
        rollerId: bardId,
        rangeFeet: 30,
        reactorWithinRangeFact: "notRequired",
        newRollMode: "advantage",
      }),
    ]);

    const after = resolved(
      submitSave({
        ...failed,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
            reactorId: bardId,
            replacement: advantageNewRoll(true),
          },
        ],
      }),
    );
    expect(charmed(after, bardId)).toBe(false);
    expect(
      requireCharacterCombatant(after.state, bardId).reactionAvailable,
    ).toBe(false);
  });

  test("a new roll that fails stands too: the Bard is Charmed and its Reaction is spent", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const after = resolved(
      submitSave({
        ...failedRoll(save, bardId),
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
            reactorId: bardId,
            replacement: advantageNewRoll(false),
          },
        ],
      }),
    );
    expect(charmed(after, bardId)).toBe(true);
    expect(
      requireCharacterCombatant(after.state, bardId).reactionAvailable,
    ).toBe(false);
  });

  test("declining keeps the failed save and the Bard's Reaction", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const after = resolved(
      submitSave({
        ...failedRoll(save, bardId),
        d20TestRerolls: [
          {
            kind: "decline",
            effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
          },
        ],
      }),
    );
    expect(charmed(after, bardId)).toBe(true);
    expect(
      requireCharacterCombatant(after.state, bardId).reactionAvailable,
    ).toBe(true);
  });

  test("an ally's failed save needs the table's word that the Bard is within 30 feet", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, fighterId);
    const failed = failedRoll(save, fighterId);
    expect(
      reactionRerollsOf(holeOf(submitSave(failed), "savingThrowOutcome")),
    ).toEqual([
      expect.objectContaining({
        reactorId: bardId,
        rollerId: fighterId,
        reactorWithinRangeFact: "required",
      }),
    ]);
    const reroll = (reactorWithinRange?: true) =>
      submitSave({
        ...failed,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
            reactorId: bardId,
            ...(reactorWithinRange === undefined ? {} : { reactorWithinRange }),
            replacement: advantageNewRoll(true),
          },
        ],
      });
    expect(refusalOf(reroll())).toBe(
      FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
    );
    const after = resolved(reroll(true));
    expect(charmed(after, fighterId)).toBe(false);
    expect(
      requireCharacterCombatant(after.state, bardId).reactionAvailable,
    ).toBe(false);
  });

  test("the Bard's own save takes no range fact", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const result = submitSave({
      ...failedRoll(save, bardId),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
          reactorId: bardId,
          reactorWithinRange: true,
          replacement: advantageNewRoll(true),
        },
      ],
    });
    expect(refusalOf(result)).toBe(
      FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
    );
  });

  test("a new roll without Advantage is refused", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const result = submitSave({
      ...failedRoll(save, bardId),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
          reactorId: bardId,
          replacement: {
            succeeded: true,
            d20TestRoll: { tag: "single", naturalD20: DieRollResult(18) },
          },
        },
      ],
    });
    expect(refusalOf(result)).toBe(
      FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE,
    );
  });

  // playing-the-game.md:409: with both Advantage and Disadvantage "you roll one
  // d20", so the table's Disadvantage cancels Charm Person's Advantage on the
  // save, and Countercharm's Advantage on the new roll.
  test("the table's Disadvantage on the save reaches the new roll", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const act = castingOf(session, charmPerson, 1);
    const targets = spellTargetListFill(
      requireHoleFromList(act.initialHoles, "spellTargetList"),
      wizardId,
      charmPerson,
      [bardId],
    );
    const ruled = (
      fills: readonly BattleFill[],
      decisions: readonly TableD20TestCircumstanceDecision[],
    ) =>
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session,
        subject: act.subject,
        fills,
        d20TestResolutionId: d20TestResolutionId("countercharm-table"),
        tableD20TestCircumstanceDecisions: decisions,
      });
    const asked = ruled([targets], []);
    const save = holeOf(asked, "savingThrowOutcome");
    const request =
      "d20TestCircumstanceRequests" in asked
        ? asked.d20TestCircumstanceRequests.find(
            (candidate) => candidate.targetId === bardId,
          )
        : undefined;
    if (request === undefined) throw new Error("Expected the save's request.");
    const decisions = [
      {
        requestRef: request.requestRef,
        testKind: "savingThrow" as const,
        source: "disadvantage" as const,
      },
    ];
    const failed = {
      targetId: bardId,
      succeeded: false,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
    } as const;
    expect(
      reactionRerollsOf(
        holeOf(
          ruled([targets, savingThrowOutcomeFill(save, [failed])], decisions),
          "savingThrowOutcome",
        ),
      )?.map(({ newRollMode }) => newRollMode),
    ).toEqual(["normal"]);
    const rerolled = (
      replacement: BattleRolledSavingThrowOutcome["d20TestRoll"],
    ) =>
      ruled(
        [
          targets,
          savingThrowOutcomeFill(save, [
            {
              ...failed,
              d20TestRerolls: [
                {
                  kind: "reroll",
                  effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
                  reactorId: bardId,
                  replacement: { succeeded: true, d20TestRoll: replacement },
                },
              ],
            },
          ]),
        ],
        decisions,
      );
    expect(rerolled({ tag: "single", naturalD20: DieRollResult(17) }).tag).toBe(
      "resolved",
    );
    expect(rerolled(advantageNewRoll(true).d20TestRoll).tag).toBe("invalid");
  });

  test("a save that succeeded can't take Countercharm", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const result = submitSave({
      ...failedRoll(save, bardId),
      succeeded: true,
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
          reactorId: bardId,
          replacement: advantageNewRoll(true),
        },
      ],
    });
    expect(refusalOf(result)).toBe(
      FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE,
    );
  });

  test("a Bard without a Reaction is not offered Countercharm and can't take it", () => {
    const session = countercharmBattle({
      bardLevel: 7,
      bardReactionSpent: true,
    });
    const { save, submitSave } = charmPersonAt(session, bardId);
    const failed = failedRoll(save, bardId);
    expect(charmed(resolved(submitSave(failed)), bardId)).toBe(true);
    expect(
      refusalOf(
        submitSave({
          ...failed,
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
              reactorId: bardId,
              replacement: advantageNewRoll(true),
            },
          ],
        }),
      ),
    ).toBe(FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE);
  });

  test("a Bard 6 has no Countercharm to offer", () => {
    const session = countercharmBattle({ bardLevel: 6 });
    const { save, submitSave } = charmPersonAt(session, bardId);
    expect(
      charmed(resolved(submitSave(failedRoll(save, bardId))), bardId),
    ).toBe(true);
  });

  test("a save against an effect that applies neither Charmed nor Frightened offers nothing", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const act = castingOf(session, burningHands, 1);
    const save = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
    expect(failedSaveConditionsOf(save)).toBeUndefined();
    const failed = {
      targetId: bardId,
      succeeded: false,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
    } as const;
    const submit = (outcome: BattleRolledSavingThrowOutcome) =>
      resolveBattleRuntimeSubject({
        session,
        subject: act.subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              area: { originAnchorId: wizardId, affectedTargetIds: [bardId] },
              outcomes: [outcome],
            },
          },
        ],
      });
    expect(holeOf(submit(failed), "rolledDice")).toBeDefined();
    expect(
      refusalOf(
        submit({
          ...failed,
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
              reactorId: bardId,
              replacement: advantageNewRoll(true),
            },
          ],
        }),
      ),
    ).toBe(FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE);
  });

  test("a save whose failure surely applies another condition offers nothing", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const { save, submitSave } = castAt(session, bardId, holdPerson, 2);
    expect(failedSaveConditionsOf(save)).toEqual(["paralyzed"]);
    const after = resolved(submitSave(failedRoll(save, bardId)));
    expect(
      hasCondition(
        combatantConditions(
          after.state,
          requireCharacterCombatant(after.state, bardId),
        ),
        "paralyzed",
      ),
    ).toBe(true);
  });

  // classes.md:916: "you can take a Reaction to cause the save to be
  // rerolled": one Reaction, so one of the two saves.
  test("Fear on the Bard and the Fighter: the Bard's one Reaction rerolls one of their saves", () => {
    const session = countercharmBattle({ bardLevel: 7 });
    const act = castingOf(session, fear, 3);
    const save = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
    expect(failedSaveConditionsOf(save)).toEqual(["frightened"]);
    const decline = {
      kind: "decline",
      effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
    } as const;
    const take = {
      kind: "reroll",
      effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
      reactorId: bardId,
      replacement: advantageNewRoll(true),
    } as const;
    const failedWith = (
      targetId: CombatantId,
      decision: BattleFailedSavingThrowReactionRerollDecision | undefined,
    ) => ({
      targetId,
      ...failedRoll(save, targetId),
      ...(decision === undefined
        ? {}
        : { d20TestRerolls: [decision] as const }),
    });
    const submit = (
      forBard?: BattleFailedSavingThrowReactionRerollDecision,
      forFighter?: BattleFailedSavingThrowReactionRerollDecision,
    ) =>
      resolveBattleRuntimeSubject({
        session,
        subject: act.subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [bardId, fighterId],
              },
              outcomes: [
                failedWith(bardId, forBard),
                failedWith(fighterId, forFighter),
              ],
            },
          },
        ],
      });
    const askedFor = (result: BattleRuntimeResolutionResult) =>
      reactionRerollsOf(holeOf(result, "savingThrowOutcome"))?.map(
        ({ rollerId }) => rollerId,
      );
    expect(askedFor(submit())).toEqual([bardId]);
    expect(askedFor(submit(decline))).toEqual([fighterId]);
    // The Bard's Reaction went to its own save: the Fighter drops what it
    // holds, and nobody is asked about the Fighter's save.
    expect(holeOf(submit(take), "compelledDropPosition")).toBeDefined();
    expect(refusalOf(submit(take, { ...take, reactorWithinRange: true }))).toBe(
      FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE,
    );
  });
});

function countercharmOffered(bardLevel: number): boolean {
  const { save, submitSave } = charmPersonAt(
    countercharmBattle({ bardLevel }),
    bardId,
  );
  const result = submitSave(failedRoll(save, bardId));
  return (
    result.tag === "needsHoles" &&
    reactionRerollsOf(holeOf(result, "savingThrowOutcome"))?.[0]?.reactorId ===
      bardId
  );
}

defineSelectedIdentityReplayWitness({
  describeLabel: "Countercharm selected identity replay",
  taskId: "GH580-BARD-COUNTERCHARM",
  initialProjection: { selectedOffered: false, unselectedNotOffered: false },
  units: [
    {
      unitId: "bard_countercharm",
      procedures: [
        {
          actionName: "doOfferFailedSavingThrowReactionReroll",
          discover: () => ({
            selectedOffered: countercharmOffered(7),
            unselectedNotOffered: !countercharmOffered(6),
          }),
          projectionAfter: {
            selectedOffered: true,
            unselectedNotOffered: true,
          },
        },
      ],
    },
  ],
});
