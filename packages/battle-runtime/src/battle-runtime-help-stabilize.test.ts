// playing-the-game.md:1245 (Stabilizing a Character): "You can take the Help
// action to try to stabilize a creature with 0 Hit Points, which requires a
// successful DC 10 Wisdom (Medicine) check." :1247: "A Stable creature doesn't
// make Death Saving Throws even though it has 0 Hit Points, but it still has the
// Unconscious condition. If the creature takes damage, it stops being Stable and
// starts making Death Saving Throws again."
//
// playing-the-game.md:1205 (Knocking Out a Creature): "The condition ends early if
// the creature regains any Hit Points or if someone takes an action to administer
// first aid to it, making a successful DC 10 Wisdom (Medicine) check."
//
// The text gives no distance. First aid is given by hand, so the table says that
// the creature is within 5 feet, as for stanching a wound (ASSUMPTIONS A124).
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { d20Roll, deathSaveCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  answered,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import {
  abilityCheckFill,
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  cuttingWordsResource,
  cuttingWordsUnit,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  difficultyClass,
  elapsedTimeTicks,
  endTurn,
  fighterId,
  findAct,
  goblinId,
  interruptDecisionFill,
  reactionModifierChoice,
  reactionModifierUnitRef,
  readyDeclarationFillForTest,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  rolledDiceGroup,
  startBattleSessionRight,
  statBlockCreatureInit,
  testCharacterD20Statistics,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import {
  combatantId,
  discoverBattleActs,
  KNOCKED_OUT_UNCONSCIOUS,
  SpellCombiningKeySchema,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";

type Seed = Partial<Parameters<typeof characterSeed>[0]>;
type CheckHole = Extract<BattleHole, { readonly kind: "abilityCheck" }>;
type CheckValue = Parameters<typeof abilityCheckFill>[1];

const helperId = fighterId;
const allyId = combatantId("fallen-ally");
const bardId = combatantId("lore-bard");
const DC = 10;

const dyingWith = (successes: 0 | 1 | 2, failures: 0 | 1 | 2) =>
  ({
    policy: "usesDeathSavingThrows",
    deathSaves: {
      tag: "dying",
      deathSaves: {
        successes: deathSaveCount(successes),
        failures: deathSaveCount(failures),
      },
    },
  }) as const;
const STABLE = {
  currentHp: 0,
  zeroHpLifecycle: {
    policy: "usesDeathSavingThrows",
    deathSaves: { tag: "stable" },
  },
} as const satisfies Seed;
const DYING = {
  currentHp: 0,
  zeroHpLifecycle: dyingWith(1, 2),
} as const satisfies Seed;
const KNOCKED_OUT = {
  currentHp: 1,
  conditions: ["unconscious"],
  positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
} as const satisfies Seed;

/** The helper has the first turn, then the ally, then the Goblin. */
const battle = (
  ally: Seed,
  helper: Seed = {},
  others: Parameters<
    typeof startBattleSessionRight
  >[0]["combatants"][number][] = [statBlockCreatureInit({ initiative: 5 })],
): BattlePlay =>
  openedPlay(
    startBattleSessionRight({
      battleId: battleId("help-stabilize"),
      combatants: [
        characterSeed({ ...helper, combatantId: helperId, initiative: 20 }),
        characterSeed({ ...ally, combatantId: allyId, initiative: 10 }),
        ...others,
      ],
    }),
  );

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Expected ${what}.`);
  return value;
}

const isMedicineCheck = (hole: BattleHole | undefined): hole is CheckHole =>
  hole?.kind === "abilityCheck" && hole.skill === "medicine";
/** Every offered act that is only a Wisdom (Medicine) check, with its check. */
const firstAid = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap((act) => {
    const [hole, ...others] = act.initialHoles;
    return isMedicineCheck(hole) && others.length === 0 ? [{ act, hole }] : [];
  });
const theFirstAid = (play: BattlePlay) => {
  const [offer, ...others] = firstAid(play);
  expect(others).toEqual([]);
  return required(offer, "an offer of first aid");
};

/** The check with the table's fact that the helper is near enough. */
function checkFill(hole: BattleHole, value: CheckValue): BattleFill {
  if (!isMedicineCheck(hole)) throw new Error("Expected a Medicine check.");
  const reach = required(hole.helperReachRequest, "a question of the distance");
  return { ...abilityCheckFill(hole, value), spatialFacts: [reach] };
}
const helped = (play: BattlePlay, value: CheckValue) =>
  playedThrough(play, theFirstAid(play).act, (hole) => checkFill(hole, value));

/** The state of a battle that waits for an answer. */
function asking(result: BattleResolutionResult): BattleState {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected an open question, got ${result.tag}.`);
  return result.state;
}

const stateOf = ({ session }: BattlePlay) => session.state;
const creature = (state: BattleState, id: CombatantId = allyId) =>
  required(state.combatants.get(id), id);
const deathSaves = (state: BattleState) => {
  const { zeroHpLifecycle } = creature(state);
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a creature with Death Saving Throws.");
  return zeroHpLifecycle.deathSaves;
};
const isUnconscious = (state: BattleState) =>
  combatantConditions(state, creature(state)).unconscious;
const actionTaken = (play: BattlePlay) =>
  stateOf(play).currentTurnResources.actionTakenThisTurn;
const turnEnd = (play: BattlePlay): AvailableBattleAct =>
  required(commandAct(play, "endTurn"), "End Turn");
const passes = (play: BattlePlay) =>
  playedThrough(play, turnEnd(play), (hole) => {
    throw new Error(`Expected no question, got ${hole.kind}.`);
  });

describe("Help to stabilize a dying creature", () => {
  test("is one act with one DC 10 Wisdom (Medicine) check", () => {
    const { act, hole } = theFirstAid(battle(DYING));
    expect(act.subject).toMatchObject({ tag: "action", actorId: helperId });
    expect(`${act.label} ${act.summary}`).toMatch(/Help.*stabilize/i);
    expect(act.summary).toContain(allyId);
    expect(hole).toMatchObject({
      ability: "wis",
      skill: "medicine",
      dc: DC,
      helperReachRequest: { actorId: helperId, targetId: allyId },
    });
    expect(hole).not.toHaveProperty("rollMode");
  });

  test("a 10 makes it Stable: still down at 0 Hit Points, with no Death Saving Throw", () => {
    const stable = helped(battle(DYING), DC);
    expect(deathSaves(stateOf(stable))).toEqual({ tag: "stable" });
    expect(creature(stateOf(stable)).hp).toBe(0);
    expect(isUnconscious(stateOf(stable))).toBe(true);
    expect(actionTaken(stable)).toBe(true);

    const allyTurn = passes(stable);
    expect(stateOf(allyTurn).currentTurnStart).toBe("started");
    const round2 = passes(passes(allyTurn));
    expect(deathSaves(stateOf(round2))).toEqual({ tag: "stable" });
    expect(firstAid(round2)).toEqual([]);
  });

  test("a 9 changes nothing but the action, and it can be tried again next turn", () => {
    const before = battle(DYING);
    const failed = helped(before, DC - 1);
    expect(creature(stateOf(failed))).toEqual(creature(stateOf(before)));
    expect(actionTaken(failed)).toBe(true);
    expect(firstAid(failed)).toEqual([]);

    const asked = begun(failed, turnEnd(failed));
    expect(onlyHole(asked).kind).toBe("deathSavingThrow");
    const round2 = passes(
      passes(answered(asked, deathSavingThrowFill(onlyHole(asked), 12))),
    );
    expect(deathSaves(stateOf(round2))).toEqual(dyingWith(2, 2).deathSaves);
    expect(firstAid(round2)).toHaveLength(1);
  });

  test("damage starts its Death Saving Throws again, and it can be stabilized again", () => {
    // The helper hits its Stable ally: a hit from within 5 feet on an Unconscious
    // creature is a Critical Hit, which is two failures.
    const stable = battle({ ...STABLE, maxHp: 30 });
    const strike = required(
      discoverBattleActs(stable.session).find(
        ({ subject, summary }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          !summary.includes("Unarmed"),
      ),
      "a weapon attack",
    );
    const hurt = playedThrough(stable, strike, (hole) => {
      switch (hole.kind) {
        case "targetChoice":
          return attackTargetFill(hole, helperId, allyId);
        case "attackRoll":
          return attackRollFill(hole, {
            total: 25,
            naturalD20: 15,
            rollMode: "advantage",
          });
        case "rolledDice":
          return damageRollFillWithGroups(hole, [[2, 2]]);
        default:
          throw new Error(`Unexpected question ${hole.kind}.`);
      }
    });
    const saves = deathSaves(stateOf(hurt));
    expect(saves.tag).toBe("dying");
    const asked = begun(hurt, turnEnd(hurt));
    const round2 = passes(
      passes(answered(asked, deathSavingThrowFill(onlyHole(asked), 12))),
    );
    expect(deathSaves(stateOf(helped(round2, DC)))).toEqual({ tag: "stable" });
  });

  test("needs the table to say that the helper is within 5 feet", () => {
    const start = battle(DYING);
    const asked = begun(start, theFirstAid(start).act);
    const hole = onlyHole(asked);
    const far = tryAnswer(asked, abilityCheckFill(hole, 20));
    if (far.tag !== "refused") throw new Error("Expected a refusal.");
    expect(far.reason).toBe("invalidFill");
    expect(far.message).toMatch(/within 5 feet/);
    expect(onlyHole(far.play)).toEqual(hole);
    expect(actionTaken(far.play)).toBe(false);
    expect(
      deathSaves(stateOf(answered(far.play, checkFill(hole, 20)))),
    ).toEqual({ tag: "stable" });
  });

  test.each<readonly [string, Seed]>([
    ["awake", {}],
    ["awake at 1 Hit Point", { currentHp: 1 }],
    ["Stable", STABLE],
  ])("isn't offered for an ally that is %s", (_, ally) => {
    expect(firstAid(battle(ally))).toEqual([]);
  });

  test("isn't offered for an ally that has died", () => {
    const start = battle(DYING);
    const asked = begun(start, turnEnd(start));
    const dead = answered(asked, deathSavingThrowFill(onlyHole(asked), 5));
    expect(deathSaves(stateOf(dead))).toEqual({ tag: "dead" });
    // The dead ally's turn is over, and the Goblin's waits for its start.
    const goblinTurn = begun(
      dead,
      required(commandAct(dead, "startTurn"), "Start Turn"),
    );
    expect(firstAid(goblinTurn)).toEqual([]);
    expect(firstAid(passes(goblinTurn))).toEqual([]);
  });

  test("isn't offered for a monster, which dies at 0 Hit Points", () => {
    const play = battle({});
    const goblin = creature(stateOf(play), goblinId);
    const state = {
      ...stateOf(play),
      combatants: new Map(stateOf(play).combatants).set(goblinId, {
        ...goblin,
        hp: creature(stateOf(battle(DYING))).hp,
        positiveHpUnconscious: null,
      }),
    } satisfies BattleState;
    expect(
      firstAid(
        openedPlay(battleRuntimeSessionForTest({ ...play.session, state })),
      ),
    ).toEqual([]);
  });

  test("a creature that can't take actions can't give it", () => {
    expect(firstAid(battle(DYING, { conditions: ["incapacitated"] }))).toEqual(
      [],
    );
  });

  test("a creature with 0 Hit Points doesn't stabilize itself", () => {
    const start = battle(DYING);
    const asked = begun(start, turnEnd(start));
    const allyTurn = answered(asked, deathSavingThrowFill(onlyHole(asked), 12));
    expect(stateOf(allyTurn).combatants.get(allyId)?.hp).toBe(0);
    expect(firstAid(allyTurn)).toEqual([]);
  });
});

describe("the Wisdom (Medicine) check", () => {
  // rules-glossary.md, Blinded: "you automatically fail any ability check that
  // requires sight". Nothing says that first aid does. Grappled and Restrained take
  // the Speed and hinder attack rolls, not checks.
  test.each<readonly [string, Seed, string | undefined]>([
    ["Blinded", { conditions: ["blinded"] }, undefined],
    ["Restrained", { conditions: ["restrained"] }, undefined],
    // rules-glossary.md, Poisoned: "Disadvantage on attack rolls and ability checks".
    ["Poisoned", { conditions: ["poisoned"] }, "disadvantage"],
  ])("of a %s helper", (_, helper, rollMode) => {
    const play = battle(DYING, helper);
    expect(theFirstAid(play).hole.rollMode).toBe(rollMode);
    const value = {
      total: DC,
      ...(rollMode === "disadvantage" ? { rollMode } : {}),
    } as const;
    expect(deathSaves(stateOf(helped(play, value)))).toEqual({
      tag: "stable",
    });
  });

  test("of a helper that a creature grapples", () => {
    const grappled = openedPlay(
      startBattleSessionRight({
        battleId: battleId("help-stabilize-grappled"),
        combatants: [
          characterSeed({ combatantId: helperId, initiative: 20 }),
          characterSeed({ ...DYING, combatantId: allyId, initiative: 10 }),
          statBlockCreatureInit({ initiative: 5 }),
        ],
        initialHandGrapples: [
          {
            grapplerId: goblinId,
            targetId: helperId,
            escapeDc: difficultyClass(13),
          },
        ],
      }),
    );
    expect(theFirstAid(grappled).hole).not.toHaveProperty("rollMode");
    expect(deathSaves(stateOf(helped(grappled, DC)))).toEqual({
      tag: "stable",
    });
  });

  test("gets the Advantage of another creature's Help, and uses it up", () => {
    const play = battle(DYING);
    const state = {
      ...stateOf(play),
      helpAbilityChecks: [
        { helperId: goblinId, allyId: helperId, skill: "medicine" },
      ],
    } satisfies BattleState;
    const assisted = openedPlay(
      battleRuntimeSessionForTest({ ...play.session, state }),
    );
    expect(theFirstAid(assisted).hole.rollMode).toBe("advantage");
    const stable = helped(assisted, { total: DC, rollMode: "advantage" });
    expect(stateOf(stable).helpAbilityChecks).toEqual([]);
  });

  test("shows Guidance's die for Medicine", () => {
    const play = battle(DYING);
    const { state } = battleStateWithAllocatedEffectOccurrencesForTest({
      state: stateOf(play),
      occurrences: [
        {
          kind: "activeEffect" as const,
          ownerId: helperId,
          effect: {
            kind: "d20RollModifier" as const,
            sourceProcedureRef: battleProcedureExecutionRefForTest("guidance"),
            sourceCombatantId: helperId,
            spellCombiningKey: SpellCombiningKeySchema.make("guidance"),
            on: ["ability_check"],
            delta: { dice: 1, dieSize: 4, sign: "+" },
            skillFilter: { kind: "fixed", skill: "medicine" },
            expiresAt: {
              kind: "duration" as const,
              durationTicks: elapsedTimeTicks(10),
            },
          },
        },
      ],
    });
    const guided = openedPlay(
      battleRuntimeSessionForTest({ ...play.session, state }),
    );
    expect(theFirstAid(guided).hole.d20RollModifiers).toMatchObject([
      { delta: { dice: 1, dieSize: 4, sign: "+" } },
    ]);
  });

  test("Heroic Inspiration turns a 3 into a 14", () => {
    const play = battle(DYING, {
      heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
    });
    const single = (roll: number) =>
      ({ tag: "single", naturalD20: d20Roll(roll) }) as const;
    const stable = helped(play, {
      total: 3,
      d20TestRoll: single(3),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          replacement: { total: 14, d20TestRoll: single(14) },
        },
      ],
    });
    expect(deathSaves(stateOf(stable))).toEqual({ tag: "stable" });
    const { origin } = creature(stateOf(stable), helperId);
    expect(origin).toMatchObject({
      kind: "character",
      heroicInspiration: NO_HEROIC_INSPIRATION,
    });
  });

  // classes.md, Bard, Cutting Words: "When a creature that you can see within 60
  // feet of yourself ... succeeds on an ability check ..., you can take a Reaction".
  test.each([
    { roll: 1, tag: "stable" },
    { roll: 3, tag: "dying" },
  ])("12 less $roll by Cutting Words leaves it $tag", ({ roll, tag }) => {
    const words = cuttingWordsUnit();
    const play = battle(DYING, {}, [
      characterSeed({
        combatantId: bardId,
        displayName: "Lore Bard",
        initiative: 5,
        classLevels: [{ className: "bard", level: 3 }],
        attack: null,
        resources: [cuttingWordsResource({ unit: words, usesRemaining: 1 })],
        characterUnitRefs: [reactionModifierUnitRef(words.id)],
      }),
    ]);
    const { act, hole } = theFirstAid(play);
    const placing = resolveBattleSubject({
      state: stateOf(play),
      subject: act.subject,
      fills: [checkFill(hole, 12)],
    });
    const request = required(
      requireResultHole(placing, "abilityCheck")
        .reactionReductionRangeFactRequests?.[0],
      "the Bard's range request",
    );
    const window = asking(
      resolveBattleSubject({
        state: stateOf(play),
        subject: act.subject,
        fills: [
          {
            ...abilityCheckFill(hole, 12),
            spatialFacts: [
              required(hole.helperReachRequest, "a reach request"),
            ],
            reactionReductionRangeFacts: [
              {
                kind: "reactionRollOrDamageReductionTargetWithinRange",
                targetId: helperId,
                reactorId: request.reactorId,
                sourceProcedureRef: request.sourceProcedureRef,
                rangeFeet: request.rangeFeet,
              },
            ],
          },
        ],
      }),
    );
    const decision = required(
      battleFrontierInterruptDecisionForState(window) ?? undefined,
      "the Bard's window",
    );
    const choice = reactionModifierChoice(
      decision.choices,
      "bard_cutting_words",
      "abilityCheckReduction",
    );
    const reduced = requireResolved(
      resolveBattleInterrupt({
        state: window,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: bardId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "abilityCheckReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: required(choice.initialHoles[0], "a die").holeId,
                value: [rolledDiceGroup([roll])],
              },
            ],
          },
        }),
      }),
    );
    expect(deathSaves(reduced.state).tag).toBe(tag);
    expect(reduced.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  });

  test("a battle saved at the check opens again at the same check", () => {
    const play = battle(DYING);
    const { session, pending } = begun(play, theFirstAid(play).act);
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(session, pending?.transaction ?? null),
    );
    const { subject, holes } = required(pending ?? undefined, "a question");
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(structuredClone(saved)),
    );
    expect(restored.session.state).toEqual(session.state);
    const stable = answered(
      {
        session: restored.session,
        pending: {
          transaction: restored.transaction,
          subject,
          holes,
        },
      },
      checkFill(required(holes[0], "a check"), DC),
    );
    expect(deathSaves(stateOf(stable))).toEqual({ tag: "stable" });
  });
});

// rules-glossary.md:1206 (Ready): the action is taken with the Reaction when the
// trigger occurs.
test("a readied Help stabilizes the creature with the Reaction", () => {
  const play = battle(DYING);
  const { act } = theFirstAid(play);
  const ready = { tag: "action", actorId: helperId, action: "ready" } as const;
  const declaration = findAct(stateOf(play), ready).initialHoles[0];
  if (declaration?.kind !== "readyDeclaration")
    throw new Error("Expected the Ready declaration.");
  const response = required(
    declaration.responseChoices.find(
      (choice) =>
        choice.kind === "action" &&
        JSON.stringify(choice.subject) === JSON.stringify(act.subject),
    ),
    "Help among the readied actions",
  );
  const readied = requireResolved(
    resolveBattleSubject({
      state: stateOf(play),
      subject: ready,
      fills: [readyDeclarationFillForTest(declaration, "a noise", response)],
    }),
  ).state;
  const saving = requireResultHole(
    endTurn({ state: readied, actorId: helperId }),
    "deathSavingThrow",
  );
  const allyTurn = requireResolved(
    endTurn({
      state: readied,
      actorId: helperId,
      fills: [deathSavingThrowFill(saving, 12)],
    }),
  ).state;
  const goblinTurn = requireResolved(
    endTurn({ state: allyTurn, actorId: allyId }),
  ).state;
  const reported = asking(
    resolveBattleSubject({
      state: goblinTurn,
      subject: {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "reportReadyTrigger",
        readiedActorId: helperId,
      },
      fills: [],
    }),
  );
  const released = resolveBattleInterrupt({
    state: reported,
    fill: interruptDecisionFill(
      required(
        battleFrontierInterruptDecisionForState(reported) ?? undefined,
        "the readied creature's window",
      ).decisionHole,
      {
        kind: "resolve",
        responderId: helperId,
        choice: { kind: "releaseReadiedAction", fills: [] },
      },
    ),
  });
  if (released.tag !== "needsHoles" || released.frontier.kind !== "holes")
    throw new Error("Expected the released Help's check.");
  const stable = requireResolved(
    resolveBattleSubject({
      state: released.state,
      subject: released.frontier.replaySubject,
      fills: [checkFill(requireResultHole(released, "abilityCheck"), DC)],
    }),
  ).state;
  expect(deathSaves(stable)).toEqual({ tag: "stable" });
  expect(creature(stable, helperId).reactionAvailable).toBe(false);
  expect(stable.currentTurnResources).toEqual(goblinTurn.currentTurnResources);
});

describe("first aid for a knocked-out creature", () => {
  test("is offered with the same check", () => {
    const { act, hole } = theFirstAid(battle(KNOCKED_OUT));
    expect(act.summary).toContain(allyId);
    expect(`${act.label} ${act.summary}`).not.toMatch(/stabili[sz]/i);
    expect(hole).toMatchObject({ ability: "wis", skill: "medicine", dc: DC });
  });

  test("a 10 wakes it at 1 Hit Point, still Prone", () => {
    const before = battle({
      ...KNOCKED_OUT,
      conditions: ["unconscious", "prone"],
    });
    expect(isUnconscious(stateOf(before))).toBe(true);
    const awake = helped(before, DC);
    expect(creature(stateOf(awake))).toMatchObject({
      hp: 1,
      positiveHpUnconscious: null,
    });
    // rules-glossary.md:1507: "When this condition ends, you remain Prone."
    expect(
      combatantConditions(stateOf(awake), creature(stateOf(awake))),
    ).toMatchObject({ unconscious: false, prone: true });
    expect(actionTaken(awake)).toBe(true);
    expect(firstAid(awake)).toEqual([]);
  });

  test("a 9 leaves it knocked out", () => {
    const before = battle(KNOCKED_OUT);
    const failed = helped(before, DC - 1);
    expect(creature(stateOf(failed))).toEqual(creature(stateOf(before)));
    expect(actionTaken(failed)).toBe(true);
  });
});
