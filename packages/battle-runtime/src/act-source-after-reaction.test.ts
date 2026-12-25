// A Reaction ends what an act comes from: the spell or the form behind it. The
// act goes on (ASSUMPTIONS.md A190), and its creature doesn't have the source
// back. The battle is saved and loaded at every question.
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp, movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  type Act,
  allyId,
  type Answers,
  attackerId,
  played,
  type Seed,
  secondTargetId,
  targetId,
} from "./action-after-reaction.test-support.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  battleAreaId,
  battleId,
  cantripSpellInvocationRef,
  characterAttackSubjectForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  movementFill,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  savingThrowOutcomeFill as creaturesSavingThrowFill,
  startBattleSessionRight,
  statBlockCatalog,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import {
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
  discoverBattleActs,
} from "./index.ts";
import {
  flamingSphereAreaFill,
  flamingSphereRamMovementFill,
  knownWillingSpellTargetFill,
  moonbeamAreaFill,
  savingThrowOutcomeFill,
  sleetStormAreaFill,
  spellTargetFill,
  webAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const HIT_POINTS = 200;
const caster = (...prepared: readonly string[]): Seed => ({
  spellcasting: wizardSpellcasting({
    className: "wizard",
    cantrips: [spellRecord("ray_of_frost"), spellRecord("acid_splash")],
    preparedSpells: prepared.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel: 3, count: 3 }],
  }),
});
const wolfDruid: Seed = {
  classLevels: [{ className: "druid", level: 2 }],
  resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
  druidWildShapeAvailableForms: [
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_wolf")),
  ],
};

/** The attacker, its target, a creature beside that, and an ally with a ray. */
const battleOf = (attacker: Seed, target: Seed = {}): BattleRuntimeSession => {
  const tough: Seed = { currentHp: HIT_POINTS, maxHp: HIT_POINTS };
  const other = (combatantId: CombatantId, initiative: number, seed: Seed) =>
    characterSeed({
      ...tough,
      attack: null,
      ...seed,
      combatantId,
      displayName: combatantId,
      initiative,
    });
  return startBattleSessionRight({
    battleId: battleId("act-source-after-reaction"),
    combatants: [
      characterSeed({ ...tough, ...attacker, initiative: 20 }),
      other(targetId, 10, target),
      other(secondTargetId, 9, {}),
      other(allyId, 30, caster("counterspell")),
    ],
  });
};

const nextTurn = (state: BattleState): BattleState =>
  requireResolved(endTurn({ state, actorId: currentActorId(state) })).state;
/** The next turn of this creature, or the one that it is taking. */
const untilTurnOf = (state: BattleState, id: CombatantId): BattleState =>
  currentActorId(state) === id ? state : untilTurnOf(nextTurn(state), id);

const hitPointsOf = (state: BattleState, id: CombatantId) =>
  Number(state.combatants.get(id)?.hp);

function withHitPoints(state: BattleState, hitPoints: number): BattleState {
  const creature = state.combatants.get(attackerId);
  if (creature === undefined) throw new Error("Expected the attacker.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      attackerId,
      Object.assign({ ...creature }, { hp: Hp(hitPoints), tempHp: Hp(0) }),
    ),
  };
}

const conditionsOf = (state: BattleState, id: CombatantId) =>
  Object.entries(optionalCombatantConditions(state.combatants.get(id)) ?? {})
    .filter(([, holds]) => holds === true)
    .map(([condition]) => condition);

const sumOf = (dice: readonly number[]) =>
  dice.reduce((sum, die) => sum + die, 0);

/** Concentrates on nothing and has nothing but the ray's slowness on it. */
function expectNothingLeftOf(state: BattleState) {
  const attacker = state.combatants.get(attackerId);
  expect(attacker?.concentration).toBeNull();
  expect(attacker?.activeEffects.map(({ kind }) => kind)).toEqual([
    "speedModifier",
  ]);
}

/** The attacker's turn, once the ally has readied its ray in this round. */
function rayReadied(
  session: BattleRuntimeSession,
  trigger: BattleReadiedSpellTrigger,
  start: BattleState,
): BattleState {
  const ready = resolveReadySpellForTest({
    state: untilTurnOf(start, allyId),
    actorId: allyId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      allyId,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    ),
    trigger,
  });
  return untilTurnOf(requireResolved(ready).state, attackerId);
}

const actThat =
  (
    matches: (act: ReturnType<typeof discoverBattleActs>[number]) => boolean,
  ): Act =>
  (session) => {
    const act = discoverBattleActs(session).find(matches);
    if (act === undefined) throw new Error("Expected this act.");
    return act.subject;
  };
const actWhere = (matches: (subject: BattleSubject) => boolean): Act =>
  actThat(({ subject }) => matches(subject));
const actAsking = (matches: (question: BattleHole) => boolean): Act =>
  actThat(({ initialHoles }) => initialHoles.some(matches));
const preparedCast =
  (spellId: string, tag: "actionSpell" | "bonusActionSpell"): Act =>
  (session) => {
    const act = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === tag &&
        JSON.stringify(candidate).includes(spellId),
    );
    if (act === undefined) throw new Error(`Expected to cast ${spellId}.`);
    return act.subject;
  };

const concentrates =
  (holds: boolean): NonNullable<Answers["own"]> =>
  (question) =>
    question.kind === "concentrationSavingThrow"
      ? concentrationSavingThrowFill(question, holds)
      : undefined;

const inSphere = (question: BattleHole): BattleFill | undefined => {
  if (question.kind === "spellAreaChoice")
    return flamingSphereAreaFill(question);
  if (question.kind === "movableZoneRamMovement")
    return flamingSphereRamMovementFill(question);
  if (question.kind === "savingThrowOutcome")
    return savingThrowOutcomeFill(question, [
      { targetId, succeeded: false, withoutRoll: true },
    ]);
  return question.kind === "rolledDice" && question.label === "ram damage"
    ? damageRollFillWithGroups(question, [[3, 4, 5]])
    : undefined;
};

const spiritsAreaFill = (
  question: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
): BattleFill => ({
  kind: "spellAreaChoice",
  holeId: question.holeId,
  value: {
    kind: "casterDesignatedSelfEmanationArea",
    areaId: battleAreaId("spirits"),
    unaffectedCreatureIds: [],
  },
});

const castAtNobodyReacting = (
  session: BattleRuntimeSession,
  state: BattleState,
  spellId: string,
  answers: Omit<Answers, "total"> = {},
  tag: Parameters<typeof preparedCast>[1] = "actionSpell",
) =>
  played({
    session: battleRuntimeSessionWithState(session, state),
    acts: [preparedCast(spellId, tag)],
    answers: { total: 30, ...answers },
    reactions: "declined",
    savedAtQuestions: false,
  }).end;

type ActFromAnEffect = {
  readonly act: string;
  readonly spell: string;
  readonly cast: "actionSpell" | "bonusActionSpell";
  /** Whether it is taken on a turn after the spell's own. */
  readonly later?: true;
  readonly trigger: BattleReadiedSpellTrigger;
  readonly takes: Act;
  readonly own?: Answers["own"];
};
const ACTS: readonly ActFromAnEffect[] = [
  {
    act: "an attack with Flame Blade",
    spell: "flame_blade",
    cast: "bonusActionSpell",
    trigger: "attackHit",
    takes: preparedCast("flame_blade", "actionSpell"),
  },
  {
    act: "the next touch of Vampiric Touch",
    spell: "vampiric_touch",
    cast: "actionSpell",
    later: true,
    trigger: "attackHit",
    takes: actWhere(
      (subject) =>
        subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon",
    ),
  },
  {
    act: "a later attack with Spiritual Weapon",
    spell: "spiritual_weapon",
    cast: "bonusActionSpell",
    later: true,
    trigger: "attackHit",
    takes: actAsking(
      (hole) =>
        hole.kind === "spatialMeleeSpellAttackProxyPosition" &&
        hole.mode === "reposition",
    ),
  },
  {
    act: "a ram with Flaming Sphere",
    spell: "flaming_sphere",
    cast: "actionSpell",
    trigger: "saveFailed",
    takes: actWhere(
      (subject) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "movableZoneRam" &&
        subject.targetId === targetId,
    ),
    own: inSphere,
  },
];

const HOWS = [
  { how: "drops", hitPoints: 1, holds: true },
  { how: "only loses Concentration", hitPoints: 150, holds: false },
] as const;

describe("An act whose source a Reaction ends", () => {
  test.each(ACTS.flatMap((act) => HOWS.map((how) => ({ ...act, ...how }))))(
    "is $act, though its creature $how",
    ({
      spell,
      cast,
      later,
      trigger,
      takes,
      own: answersOfItsOwn,
      hitPoints,
      holds,
    }) => {
      const session = battleOf(caster(spell));
      const at = (state: BattleState) =>
        battleRuntimeSessionWithState(session, state);
      const own: Answers["own"] = (question) =>
        concentrates(holds)(question) ?? answersOfItsOwn?.(question);
      const playedAt = (
        state: BattleState,
        act: Act,
        reactions: "taken" | "declined",
      ) =>
        played({
          session: at(state),
          acts: [act],
          answers: { total: 30, own },
          reactions,
          savedAtQuestions: true,
        }).end;
      const castIt = (state: BattleState) =>
        playedAt(state, preparedCast(spell, cast), "declined");
      const start =
        later === undefined
          ? castIt(rayReadied(session, trigger, session.state))
          : rayReadied(
              session,
              trigger,
              nextTurn(castIt(untilTurnOf(session.state, attackerId))),
            );
      const weak = withHitPoints(start, hitPoints);
      const unreacted = playedAt(weak, takes, "declined");
      const end = playedAt(weak, takes, "taken");
      expect(hitPointsOf(end, targetId)).toBeLessThan(
        hitPointsOf(weak, targetId),
      );
      expect(hitPointsOf(end, targetId)).toBe(hitPointsOf(unreacted, targetId));
      expectNothingLeftOf(end);
      expect(() => takes(at(end))).toThrow();
      expect(nextTurn(end).interruptStack).toEqual([]);
    },
  );

  // Web's Restrained lasts "while in the webs", Sleet Storm's Prone doesn't.
  test.each([
    {
      spell: "web",
      area: webAreaFill,
      command: "persistentAreaSaveConditionEscapeSave",
      dice: [],
      conditions: [],
    },
    {
      spell: "sleet_storm",
      area: sleetStormAreaFill,
      command: "persistentAreaSaveCompositeSave",
      dice: [],
      conditions: ["prone"],
    },
    {
      spell: "flaming_sphere",
      area: flamingSphereAreaFill,
      command: "movableZoneSave",
      // The level 3 slot adds a die to 2d6 here, and to 2d10 below.
      dice: [3, 4, 5],
      conditions: [],
    },
    {
      spell: "moonbeam",
      area: moonbeamAreaFill,
      command: "movableZoneSave",
      dice: [3, 4, 5],
      conditions: [],
    },
    {
      spell: "spirit_guardians",
      area: spiritsAreaFill,
      command: "persistentAreaSaveDamageSave",
      dice: [3, 4, 5],
      conditions: [],
    },
  ] as const)(
    "is a save in the area of $spell, whose lasting part ends with it",
    ({ spell, area, command, dice, conditions }) => {
      const session = battleOf(caster(spell));
      const cast = castAtNobodyReacting(
        session,
        rayReadied(session, "saveFailed", session.state),
        spell,
        {
          own: (question) =>
            question.kind === "spellAreaChoice" ? area(question) : undefined,
        },
      );
      const start = nextTurn(cast);
      const { end, offered } = played({
        session: battleRuntimeSessionWithState(session, start),
        acts: [
          actWhere(
            (subject) =>
              subject.tag === "runtimeCommand" &&
              subject.command === command &&
              subject.actorId === targetId,
          ),
        ],
        answers: {
          total: 30,
          own: (question) =>
            question.kind === "rolledDice" && !/\dd\d/.test(question.label)
              ? damageRollFillWithGroups(question, [dice])
              : concentrates(false)(question),
        },
        reactions: "taken",
        savedAtQuestions: true,
      });
      expect(offered).toEqual([allyId]);
      expectNothingLeftOf(end);
      expect(hitPointsOf(end, targetId)).toBe(
        hitPointsOf(start, targetId) - sumOf(dice),
      );
      expect(conditionsOf(end, targetId)).toEqual(conditions);
      expect(nextTurn(end).interruptStack).toEqual([]);
    },
  );

  // rules-glossary.md, "Concentration": "you must succeed on a Constitution
  // saving throw to maintain Concentration", which has ended by then.
  test("doesn't ask a caster in their own area to keep up the spell that has ended", () => {
    const session = battleOf(caster("moonbeam"));
    const cast = castAtNobodyReacting(
      session,
      untilTurnOf(session.state, attackerId),
      "moonbeam",
      {
        own: (question) =>
          question.kind === "spellAreaChoice"
            ? moonbeamAreaFill(question)
            : undefined,
      },
    );
    const start = rayReadied(session, "saveFailed", nextTurn(cast));
    const { end, asked } = played({
      session: battleRuntimeSessionWithState(session, start),
      acts: [
        actWhere(
          (subject) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "movableZoneSave" &&
            subject.actorId === attackerId,
        ),
      ],
      answers: {
        total: 30,
        own: (question) => {
          if (question.kind === "savingThrowOutcome")
            return savingThrowOutcomeFill(question, [
              { targetId: attackerId, succeeded: false, withoutRoll: true },
            ]);
          return question.kind === "rolledDice" && !/\dd\d/.test(question.label)
            ? damageRollFillWithGroups(question, [[3, 4, 5]])
            : concentrates(false)(question);
        },
      },
      reactions: "taken",
      savedAtQuestions: true,
    });
    expect(
      asked.filter(({ question }) =>
        question.startsWith("concentrationSavingThrow"),
      ),
    ).toHaveLength(1);
    // The ray's 3 and the Moonbeam's 12.
    expect(hitPointsOf(end, attackerId)).toBe(HIT_POINTS - 15);
    expectNothingLeftOf(end);
    expect(nextTurn(end).interruptStack).toEqual([]);
  });

  // rules-glossary.md, "Ready [Action]": "hold its energy, which you release
  // with your Reaction when the trigger occurs".
  test.each(HOWS)(
    "is the release of a Readied spell, though its caster $how",
    ({ hitPoints, holds }) => {
      const session = battleOf(caster(), caster());
      const readied = resolveReadySpellForTest({
        state: rayReadied(session, "saveFailed", session.state),
        actorId: attackerId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          attackerId,
          cantripSpellInvocationRef("acid_splash", "saveGatedDamage"),
        ),
        trigger: "spellCast",
      });
      const start = withHitPoints(
        untilTurnOf(requireResolved(readied).state, targetId),
        hitPoints,
      );
      const splashes = (declines?: CombatantId) =>
        played({
          session: battleRuntimeSessionWithState(session, start),
          acts: [preparedCast("ray_of_frost", "actionSpell")],
          answers: {
            total: 30,
            own: (question) => {
              if (question.kind === "savingThrowOutcome")
                return creaturesSavingThrowFill(question, [
                  { targetId, succeeded: false, withoutRoll: true },
                ]);
              return question.kind === "targetChoice" &&
                question.spellTargetSpatialFactRequest?.casterId === targetId
                ? spellTargetFill(question, "", targetId, secondTargetId)
                : concentrates(holds)(question);
            },
          },
          reactions: "taken",
          declines,
          savedAtQuestions: true,
        });
      const { end, offered } = splashes();
      expect(offered).toEqual([attackerId, allyId]);
      expect(hitPointsOf(end, targetId)).toBeLessThan(HIT_POINTS);
      expect(hitPointsOf(end, targetId)).toBe(
        hitPointsOf(splashes(allyId).end, targetId),
      );
      expectNothingLeftOf(end);
      expect(end.readiedSpells.size).toBe(0);
      expect(nextTurn(end).interruptStack).toEqual([]);
    },
  );

  const asWolf = (session: BattleRuntimeSession): BattleState => {
    const state = rayReadied(session, "attackHit", session.state);
    const subject = actWhere(
      (candidate) =>
        candidate.tag === "druidWildShape" && candidate.action === "assumeForm",
    )(battleRuntimeSessionWithState(session, state));
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "wildShapeEquipmentDisposition",
    );
    const assumed = resolveBattleSubject({
      state,
      subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: disposition.holeId,
          value: {
            formLimbs: { kind: "cannotHandleObjects" },
            choices: disposition.candidates.map((item) => ({
              item,
              disposition: "merges" as const,
            })),
          },
        },
      ],
    });
    return withHitPoints(requireResolved(assumed).state, 1);
  };
  const biteOf = (state: BattleState) => {
    const [bite] = attackActionOptionsForActor(state, attackerId);
    if (bite === undefined) throw new Error("Expected the Wolf's Bite.");
    return attackExecutionSelectionForOption(bite);
  };

  test("is a Wolf's Bite, though its Druid drops out of the form", () => {
    const session = battleOf(wolfDruid);
    const { end } = played({
      session: battleRuntimeSessionWithState(session, asWolf(session)),
      acts: [
        ({ state }) => ({
          tag: "action",
          actorId: attackerId,
          action: "attack",
          ...biteOf(state),
        }),
      ],
      answers: { total: 30 },
      reactions: "taken",
      savedAtQuestions: true,
    });
    expect(hitPointsOf(end, attackerId)).toBe(0);
    // 1d6 + 2
    expect(hitPointsOf(end, targetId)).toBe(HIT_POINTS - 5);
    expect(nextTurn(end).interruptStack).toEqual([]);
  });

  test("is a Wolf's Opportunity Attack too", () => {
    const session = battleOf(wolfDruid);
    const walks = untilTurnOf(asWolf(session), targetId);
    const { end } = played({
      session: battleRuntimeSessionWithState(session, walks),
      acts: [
        () => ({ tag: "runtimeCommand", actorId: targetId, command: "move" }),
      ],
      answers: {
        total: 30,
        own: (question) =>
          question.kind === "movement"
            ? movementFill(question, {
                distanceFeet: 5,
                provokedOpportunityAttacks: [
                  {
                    reactorId: attackerId,
                    distanceFeet: movementFeet(5),
                    ...biteOf(walks),
                  },
                ],
              })
            : undefined,
      },
      reactions: "taken",
      savedAtQuestions: true,
    });
    expect(hitPointsOf(end, attackerId)).toBe(0);
    expect(hitPointsOf(end, targetId)).toBe(HIT_POINTS - 5);
    expect(nextTurn(end).interruptStack).toEqual([]);
  });
});

test("Haste's action goes with Haste when its creature drops on its own turn", () => {
  const session = battleOf(caster("haste"), caster("hellish_rebuke"));
  const at = (state: BattleState) =>
    battleRuntimeSessionWithState(session, state);
  const hasted = played({
    session: at(untilTurnOf(session.state, attackerId)),
    acts: [preparedCast("haste", "actionSpell")],
    answers: { total: 30, firstTarget: attackerId },
    reactions: "declined",
    savedAtQuestions: true,
  }).end;
  const start = withHitPoints(untilTurnOf(nextTurn(hasted), attackerId), 1);
  const plays = (reactions: "taken" | "declined") =>
    played({
      session: at(start),
      acts: [preparedCast("ray_of_frost", "actionSpell")],
      answers: { total: 30, spellSaver: attackerId },
      reactions,
      declines: allyId,
      savedAtQuestions: true,
    }).end;
  expect(plays("declined").currentTurnResources.actionResources).toMatchObject([
    { source: "spellEffect" },
  ]);
  const end = plays("taken");
  expect(hitPointsOf(end, attackerId)).toBe(0);
  expect(end.currentTurnResources.actionResources).toEqual([]);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(at(end), null),
  );
  expect(
    Result.isSuccess(restoreBattleRuntimeContinuation(structuredClone(saved))),
  ).toBe(true);
});

/** The battle once the ally has cast Haste on the attacker. */
const hastedByTheAlly = (...prepared: readonly string[]) => {
  const tough: Seed = { currentHp: HIT_POINTS, maxHp: HIT_POINTS };
  const session = startBattleSessionRight({
    battleId: battleId("act-source-after-reaction"),
    combatants: [
      characterSeed({ ...tough, ...caster(...prepared), initiative: 20 }),
      characterSeed({
        ...tough,
        ...caster("haste"),
        combatantId: targetId,
        initiative: 10,
      }),
      characterSeed({
        ...tough,
        ...caster(),
        attack: null,
        combatantId: secondTargetId,
        initiative: 25,
      }),
      characterSeed({
        ...tough,
        ...caster("haste", "counterspell"),
        attack: null,
        combatantId: allyId,
        initiative: 30,
      }),
    ],
  });
  const hasted = castAtNobodyReacting(session, session.state, "haste", {
    own: (question) =>
      question.kind === "targetChoice"
        ? knownWillingSpellTargetFill(question, "", allyId, attackerId)
        : undefined,
  });
  return { session, hasted };
};

describe("An attack begun with Haste's action", () => {
  const longsword: Act = ({ state }) =>
    characterAttackSubjectForTest(state, attackerId, "Longsword");
  const attacks = (
    session: BattleRuntimeSession,
    state: BattleState,
    reactions: "taken" | "declined",
    own: NonNullable<Answers["own"]>,
  ) =>
    played({
      session: battleRuntimeSessionWithState(session, state),
      acts: [longsword],
      answers: { total: 30, own },
      reactions,
      savedAtQuestions: true,
    }).end;

  test.each(
    HOWS.flatMap((how) => [
      { ...how, ownAction: "already taken" as const, left: [] },
      {
        ...how,
        ownAction: "still to take" as const,
        left: [{ source: "turn" }],
      },
    ]),
  )(
    "finishes though its creature $how, with its own action $ownAction",
    ({ hitPoints, holds, ownAction, left }) => {
      const session = battleOf(caster("haste"));
      const hasted = castAtNobodyReacting(
        session,
        untilTurnOf(session.state, attackerId),
        "haste",
        { firstTarget: attackerId },
      );
      const turn = rayReadied(session, "attackHit", nextTurn(hasted));
      const start = withHitPoints(
        ownAction === "still to take"
          ? turn
          : castAtNobodyReacting(session, turn, "ray_of_frost"),
        hitPoints,
      );
      const own = concentrates(holds);
      const unreacted = attacks(session, start, "declined", own);
      const end = attacks(session, start, "taken", own);
      expect(hitPointsOf(end, targetId)).toBeLessThan(
        hitPointsOf(start, targetId),
      );
      expect(hitPointsOf(end, targetId)).toBe(hitPointsOf(unreacted, targetId));
      expect(end.currentTurnResources.actionResources).toMatchObject(left);
      expect(end.currentTurnResources.actionResources).toHaveLength(
        left.length,
      );
      expect(end.combatants.get(attackerId)?.concentration).toBeNull();
      expect(nextTurn(end).interruptStack).toEqual([]);
    },
  );

  /** The attack that Haste's action pays for, once a readied ray ends the Haste of this caster. */
  const attackThatLosesHasteOf = (
    casterId: CombatantId,
    session: BattleRuntimeSession,
    hasted: BattleState,
  ) => {
    const readied = resolveReadySpellForTest({
      state: untilTurnOf(hasted, secondTargetId),
      actorId: secondTargetId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        secondTargetId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      trigger: "attackHit",
    });
    const start = castAtNobodyReacting(
      session,
      untilTurnOf(requireResolved(readied).state, attackerId),
      "ray_of_frost",
    );
    const end = attacks(session, start, "taken", (question) =>
      question.kind === "targetChoice" &&
      question.spellTargetSpatialFactRequest?.casterId === secondTargetId
        ? spellTargetFill(question, "", secondTargetId, casterId)
        : concentrates(false)(question),
    );
    expect(end.combatants.get(casterId)?.concentration).toBeNull();
    expect(hitPointsOf(end, targetId)).toBeLessThan(
      hitPointsOf(start, targetId),
    );
    expect(end.currentTurnResources.actionResources).toEqual([]);
    expect(nextTurn(end).interruptStack).toEqual([]);
  };

  test("finishes though the ally who cast Haste loses Concentration", () => {
    const { session, hasted } = hastedByTheAlly();
    attackThatLosesHasteOf(allyId, session, hasted);
  });

  test("takes the one action of two castings, though the later one ends", () => {
    const { session, hasted } = hastedByTheAlly();
    const hastedTwice = castAtNobodyReacting(
      session,
      untilTurnOf(hasted, targetId),
      "haste",
      {
        own: (question) =>
          question.kind === "targetChoice"
            ? knownWillingSpellTargetFill(question, "", targetId, attackerId)
            : undefined,
      },
    );
    attackThatLosesHasteOf(targetId, session, hastedTwice);
  });
});

test.each([
  {
    on: "a Readied spell",
    begins: (session: BattleRuntimeSession, state: BattleState) =>
      requireResolved(
        resolveReadySpellForTest({
          state,
          actorId: attackerId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            attackerId,
            cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
          ),
          trigger: "saveFailed",
        }),
      ).state,
  },
  {
    on: "a spell of its own",
    begins: (session: BattleRuntimeSession, state: BattleState) =>
      castAtNobodyReacting(
        session,
        state,
        "flame_blade",
        {},
        "bonusActionSpell",
      ),
  },
])(
  "The ally's Haste stays on a creature that drops on its own turn, concentrating on $on",
  ({ begins }) => {
    const { session, hasted } = hastedByTheAlly("flame_blade");
    const start = withHitPoints(
      begins(session, untilTurnOf(hasted, attackerId)),
      1,
    );
    const { end } = played({
      session: battleRuntimeSessionWithState(session, start),
      acts: [
        () => ({ tag: "runtimeCommand", actorId: attackerId, command: "move" }),
      ],
      answers: {
        total: 30,
        own: (question) =>
          question.kind === "movement"
            ? movementFill(question, {
                distanceFeet: 5,
                provokedOpportunityAttacks: [
                  {
                    reactorId: targetId,
                    distanceFeet: movementFeet(5),
                    ...attackExecutionSelectionForSubjectForTest(
                      characterAttackSubjectForTest(
                        start,
                        targetId,
                        "Longsword",
                      ),
                    ),
                  },
                ],
              })
            : undefined,
      },
      reactions: "taken",
      savedAtQuestions: true,
    });
    const attacker = end.combatants.get(attackerId);
    expect(hitPointsOf(end, attackerId)).toBe(0);
    expect(attacker?.concentration).toBeNull();
    expect(end.combatants.get(allyId)?.concentration).not.toBeNull();
    expect(attacker?.activeEffects.map(({ kind }) => kind)).toContain(
      "spellGrantedActionResource",
    );
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(
        battleRuntimeSessionWithState(session, end),
        null,
      ),
    );
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved)),
      ),
    ).toBe(true);
  },
);

test("Vampiric Touch that wakes its caster doesn't give them back their Concentration", () => {
  const session = battleOf(caster("vampiric_touch"));
  const start = withHitPoints(
    rayReadied(session, "spellCast", session.state),
    1,
  );
  const { end } = played({
    session: battleRuntimeSessionWithState(session, start),
    acts: [preparedCast("vampiric_touch", "actionSpell")],
    answers: { total: 30, spellSaver: attackerId },
    reactions: "taken",
    savedAtQuestions: true,
  });
  expect(hitPointsOf(end, attackerId)).toBeGreaterThan(0);
  expectNothingLeftOf(end);
});
