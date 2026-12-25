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
  battleId,
  cantripSpellInvocationRef,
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
  startBattleSessionRight,
  statBlockCatalog,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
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
  savingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const HIT_POINTS = 200;
const caster = (...prepared: readonly string[]): Seed => ({
  spellcasting: wizardSpellcasting({
    className: "wizard",
    cantrips: [spellRecord("ray_of_frost")],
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

const actWhere =
  (matches: (subject: BattleSubject) => boolean): Act =>
  (session) => {
    const act = discoverBattleActs(session).find(({ subject }) =>
      matches(subject),
    );
    if (act === undefined) throw new Error("Expected this act.");
    return act.subject;
  };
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
