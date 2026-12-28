// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { requireResolved } from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { creatureTypeWardedAreas } from "./battle-reducer/creature-type-warded-area.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import type { BattleCreatureTypeWardDirection } from "./active-effect/types.ts";
import {
  atNextTurnOf,
  beastId,
  completeWard,
  fiendId,
  hindered,
  onlyWard,
  readyToComplete,
  reportInside,
  type WardChoice,
  settled,
  wardAreaId,
  wardBattle,
  withState,
  withWard,
} from "./creature-type-warded-area.test-support.ts";
import {
  battleAreaId,
  combatantId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "./identity.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import {
  applyCondition,
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  assertBattleSnapshotCodecRoundTripForTest,
  monsterMultiattackStatBlock,
  testBattleCreatureStateWithConditions,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleRuntimeSession, BattleState } from "./index.ts";
import { antimagicFieldFill } from "./soundless-area.test-support.ts";
import { afterMultiattack } from "./stat-block-attack-rider.test-support.ts";
import {
  attackTargetFill,
  requireResultHole,
  statBlockAttackAct,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  discoverBattleActCandidates,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

/** The roll mode of the creature's Scimitar attack against the target. */
function attackRollMode(
  session: BattleRuntimeSession,
  attackerId: CombatantId,
  targetId: CombatantId,
) {
  const turn = atNextTurnOf(session, attackerId);
  const { subject } = statBlockAttackAct(turn, attackerId, "Scimitar");
  const target = requireResultHole(
    resolveBattleSubject({ state: turn.state, subject, fills: [] }),
    "targetChoice",
  );
  return requireResultHole(
    resolveBattleSubject({
      state: turn.state,
      subject,
      fills: [attackTargetFill(target, attackerId, targetId)],
    }),
    "attackRoll",
  ).rollMode;
}

const HINDERED = {
  charmed: true,
  frightened: true,
  prone: false,
  possession: "prevented",
};
const UNHINDERED = {
  charmed: false,
  frightened: false,
  prone: false,
  possession: "unprevented",
};

const ward = (
  direction: BattleCreatureTypeWardDirection,
  insideIds: readonly CombatantId[],
) => withWard(wardBattle(), { direction, insideIds });

describe("what a ward keeps a creature of its types from", () => {
  test.each<{
    readonly name: string;
    readonly direction: BattleCreatureTypeWardDirection;
    readonly insideIds: readonly CombatantId[];
    readonly protects: boolean;
  }>([
    {
      name: "keeping it out, a target inside",
      direction: "keepsOut",
      insideIds: [spellTargetId],
      protects: true,
    },
    {
      name: "keeping it out, both inside",
      direction: "keepsOut",
      insideIds: [spellTargetId, fiendId],
      protects: true,
    },
    {
      name: "keeping it out, a target outside",
      direction: "keepsOut",
      insideIds: [spellCasterId],
      protects: false,
    },
    {
      name: "keeping it in, a target outside",
      direction: "keepsIn",
      insideIds: [fiendId],
      protects: true,
    },
    {
      name: "keeping it in, both inside",
      direction: "keepsIn",
      insideIds: [fiendId, spellTargetId],
      protects: false,
    },
    {
      name: "keeping in creatures it never held",
      direction: "keepsIn",
      insideIds: [],
      protects: false,
    },
  ])("$name", ({ direction, insideIds, protects }) => {
    const session = ward(direction, insideIds);
    expect(attackRollMode(session, fiendId, spellTargetId)).toBe(
      protects ? "disadvantage" : undefined,
    );
    expect(hindered(session, fiendId, spellTargetId)).toEqual(
      protects ? HINDERED : UNHINDERED,
    );
  });

  test.each([
    { direction: "keepsOut", insideIds: [spellTargetId] },
    { direction: "keepsIn", insideIds: [beastId] },
  ] as const)(
    "a creature of another type isn't hindered ($direction)",
    ({ direction, insideIds }) => {
      const session = ward(direction, insideIds);
      expect(attackRollMode(session, beastId, spellTargetId)).toBeUndefined();
      expect(hindered(session, beastId, spellTargetId)).toEqual(UNHINDERED);
      expect(hindered(session, spellCasterId, spellTargetId)).toEqual(
        UNHINDERED,
      );
    },
  );

  test("ends with the spell after an hour", () => {
    const session = ward("keepsOut", [spellTargetId]);
    const combatants = Array.from({ length: 599 }).reduce<
      BattleState["combatants"]
    >(
      (current) => tickDurationEffects(current).value,
      session.state.combatants,
    );
    const lastRound = withState(session, { ...session.state, combatants });
    expect(onlyWard(lastRound.state).insideIds).toEqual([spellTargetId]);
    const { state } = atNextTurnOf(lastRound, spellCasterId);
    expect(creatureTypeWardedAreas(state)).toEqual([]);
  });
});

describe("the table's report of the creatures inside a ward", () => {
  test("is offered with the creatures last reported", () => {
    const { state } = ward("keepsOut", [spellTargetId]);
    const { effectRef } = onlyWard(state);
    const offered = discoverBattleActCandidates(state).filter(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "reportCreatureTypeWardedAreaOccupants",
    );
    expect(offered).toEqual([
      {
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "reportCreatureTypeWardedAreaOccupants",
          effectOwnerId: spellCasterId,
          effectRef,
          insideIds: [spellTargetId],
        },
        initialHoles: [],
      },
    ]);
  });

  test("moves the protection, on any creature's turn", () => {
    const session = atNextTurnOf(ward("keepsOut", [spellTargetId]), fiendId);
    // A creature the ward keeps out can still be pushed into it.
    const reported = settled(reportInside(session, [spellCasterId, fiendId]));
    expect(onlyWard(reported.state).insideIds).toEqual([
      spellCasterId,
      fiendId,
    ]);
    expect(hindered(reported, fiendId, spellTargetId)).toEqual(UNHINDERED);
    expect(hindered(reported, fiendId, spellCasterId)).toEqual(HINDERED);
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(reported.state));
  });

  test("names creatures on the battlefield once each, without fills", () => {
    const session = ward("keepsOut", []);
    expect(reportInside(session, [beastId, beastId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(reportInside(session, [combatantId("nobody")])).toMatchObject({
      tag: "invalid",
      reason: "missingCombatant",
    });
    const away = withState(
      session,
      withCombatant(session.state, beastId, { onAnotherPlane: true }),
    );
    expect(reportInside(away, [beastId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
      message: "The creatures inside a warded area must be on the battlefield.",
    });
  });

  test("is stale once the ward is gone", () => {
    const { state } = ward("keepsOut", []);
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "reportCreatureTypeWardedAreaOccupants",
          effectOwnerId: spellCasterId,
          effectRef: battleEffectExecutionRefForTest("no-such-ward"),
          insideIds: [],
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("loses a creature that leaves the battle", () => {
    const { state } = ward("keepsOut", [beastId, spellTargetId]);
    const removed = Result.getOrThrow(
      removeCombatantsFromBattle({ state, combatantIds: [beastId] }),
    );
    expect(onlyWard(removed).insideIds).toEqual([spellTargetId]);
  });
});

function withCombatant(
  state: BattleState,
  id: CombatantId,
  changes: { readonly onAnotherPlane: true },
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...requireCombatant(state, id),
      ...changes,
    }),
  };
}

function crossingActs(state: BattleState) {
  return discoverBattleActCandidates(state).filter(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "creatureTypeWardedAreaCrossingSave",
  );
}

function crossingSave(session: BattleRuntimeSession, creatureId: CombatantId) {
  const { effectRef } = onlyWard(session.state);
  const subject = {
    tag: "runtimeCommand",
    actorId: creatureId,
    command: "creatureTypeWardedAreaCrossingSave",
    effectRef,
  } as const;
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: session.state, subject, fills });
  return { asked: resolve([]), resolve };
}

describe("the save to cross a ward by magic", () => {
  test("is a Charisma save against the caster's spell save DC", () => {
    const session = atNextTurnOf(ward("keepsOut", []), fiendId);
    const { effectRef, sourceProcedureRef } = onlyWard(session.state);
    const [act, ...others] = crossingActs(session.state);
    expect(others).toEqual([]);
    if (act === undefined) throw new Error("Expected the crossing save.");
    const hole = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(hole).toMatchObject({
      ability: "cha",
      dc: { kind: "caster_spell_save_dc" },
      creatureTypeWardedAreaCrossing: {
        targetId: fiendId,
        effectRef,
        sourceProcedureRef,
        sourceCombatantId: spellCasterId,
        areaId: wardAreaId,
      },
    });
    const { asked } = crossingSave(session, fiendId);
    expect(requireResultHole(asked, "savingThrowOutcome")).toEqual(hole);
  });

  test.each([
    {
      direction: "keepsOut",
      before: [spellTargetId],
      after: [spellTargetId, fiendId],
    },
    {
      direction: "keepsIn",
      before: [spellTargetId, fiendId],
      after: [spellTargetId],
    },
  ] as const)(
    "crosses on a success and stays on a failure ($direction)",
    ({ direction, before, after }) => {
      const session = atNextTurnOf(ward(direction, before), fiendId);
      const { asked, resolve } = crossingSave(session, fiendId);
      const hole = requireResultHole(asked, "savingThrowOutcome");
      const save = (succeeded: boolean) =>
        requireResolved(
          resolve([
            savingThrowOutcomeFill(hole, [
              { targetId: fiendId, succeeded, withoutRoll: true },
            ]),
          ]),
        ).state;
      expect(onlyWard(save(true)).insideIds).toEqual(after);
      expect(onlyWard(save(false))).toEqual(onlyWard(session.state));
      // Across it, the ward no longer stands in its way.
      expect(crossingActs(save(true))).toEqual([]);
    },
  );

  test("can come on another creature's turn", () => {
    const session = ward("keepsOut", []);
    expect(currentActorId(session.state)).toBe(spellCasterId);
    expect(crossingActs(session.state).map(({ subject }) => subject)).toEqual([
      {
        tag: "runtimeCommand",
        actorId: fiendId,
        command: "creatureTypeWardedAreaCrossingSave",
        effectRef: onlyWard(session.state).effectRef,
      },
    ]);
    expect(crossingSave(session, fiendId).asked.tag).toBe("needsHoles");
  });

  test("isn't made by a creature the ward doesn't bar", () => {
    const stale = { tag: "invalid", reason: "staleSubject" };
    expect(crossingSave(ward("keepsOut", []), beastId).asked).toMatchObject(
      stale,
    );
    expect(
      crossingSave(ward("keepsOut", [fiendId]), fiendId).asked,
    ).toMatchObject(stale);
    expect(crossingSave(ward("keepsIn", []), fiendId).asked).toMatchObject(
      stale,
    );
  });

  test("isn't made by a creature that can't act", () => {
    const session = atNextTurnOf(ward("keepsOut", []), fiendId);
    const fiend = requireCombatant(session.state, fiendId);
    const stunned = withState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(
        fiendId,
        testBattleCreatureStateWithConditions(
          fiend,
          applyCondition(fiend.standaloneConditions, "stunned"),
        ),
      ),
    });
    expect(crossingActs(stunned.state)).toEqual([]);
    expect(crossingSave(stunned, fiendId).asked).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
  });

  test("refuses another creature's outcome, and two of them", () => {
    const session = ward("keepsOut", []);
    const { asked, resolve } = crossingSave(session, fiendId);
    const hole = requireResultHole(asked, "savingThrowOutcome");
    const outcome = (targetId: CombatantId) =>
      ({ targetId, succeeded: true, withoutRoll: true }) as const;
    const right = savingThrowOutcomeFill(hole, [outcome(fiendId)]);
    for (const fills of [
      [savingThrowOutcomeFill(hole, [outcome(beastId)])],
      [savingThrowOutcomeFill(hole, [outcome(fiendId), outcome(beastId)])],
      [{ ...right, holeId: "another-hole" as typeof right.holeId }],
      [right, right],
    ]) {
      expect(resolve(fills)).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    }
  });
});

/** The caster's Banishment sends the creature to another plane. */
function banished(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  const { state } = session;
  const spellId = "banishment";
  const { subject, initialHoles } = spellAct({
    session,
    spellId,
    slotLevel: 5,
  });
  const targets = spellTargetListFill(
    requireHole(initialHoles, "spellTargetList"),
    spellCasterId,
    spellId,
    [creatureId],
  );
  const save = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targets] }),
    "savingThrowOutcome",
  );
  const failed = savingThrowOutcomeFill(save, [
    { targetId: creatureId, succeeded: false, withoutRoll: true },
  ]);
  return withState(
    session,
    requireResolved(
      resolveBattleSubject({ state, subject, fills: [targets, failed] }),
    ).state,
  );
}

describe("other magic against a ward", () => {
  const warded = (
    spellId: string,
    choice: WardChoice = { insideIds: [spellTargetId] },
  ) => atNextTurnOf(withWard(wardBattle({}, [spellId]), choice), spellCasterId);

  test("Dispel Magic ends it", () => {
    const session = warded("dispel_magic");
    const act = spellAct({ session, spellId: "dispel_magic", slotLevel: 3 });
    const hole = requireHole(act.initialHoles, "ongoingSpellTargetChoice");
    const target = {
      kind: "magicalEffect",
      effect: {
        kind: "spellActiveEffect",
        activeEffectKind: "creatureTypeWardedArea",
        effectRef: onlyWard(session.state).effectRef,
      },
    } as const;
    expect(hole.choices).toContainEqual(target);
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "ongoingSpellTargetChoice",
            holeId: hole.holeId,
            value: target,
            spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
          },
        ],
      }),
    );
    expect(creatureTypeWardedAreas(state)).toEqual([]);
  });

  // The caster has the aura around itself in each, and the table says who else
  // is in it.
  const CIRCLES = {
    keepsOut: [spellTargetId],
    keepsIn: [fiendId],
  } as const;
  test.each<{
    readonly name: string;
    readonly inAura: readonly CombatantId[];
    readonly protects: boolean;
    readonly bars: boolean;
  }>([
    {
      name: "over a part of it with neither creature protects and bars",
      inAura: [],
      protects: true,
      bars: true,
    },
    {
      name: "over the target alone bars, and doesn't protect the target",
      inAura: [spellTargetId],
      protects: false,
      bars: true,
    },
    {
      name: "over the creature of its types doesn't hamper that creature",
      inAura: [fiendId],
      protects: false,
      bars: false,
    },
    {
      name: "over everybody does nothing",
      inAura: [spellTargetId, fiendId],
      protects: false,
      bars: false,
    },
  ])("an Antimagic Field $name", ({ inAura, protects, bars }) => {
    for (const direction of ["keepsOut", "keepsIn"] as const) {
      const session = warded("antimagic_field", {
        direction,
        insideIds: CIRCLES[direction],
      });
      const { subject, initialHoles } = spellAct({
        session,
        spellId: "antimagic_field",
        slotLevel: 8,
      });
      const { state } = requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [
            antimagicFieldFill(
              requireHole(initialHoles, "spellAreaChoice"),
              inAura,
            ),
          ],
        }),
      );
      const overlapped = withState(session, state);
      expect(onlyWard(state).insideIds).toEqual(CIRCLES[direction]);
      expect(attackRollMode(overlapped, fiendId, spellTargetId)).toBe(
        protects ? "disadvantage" : undefined,
      );
      expect(hindered(overlapped, fiendId, spellTargetId)).toEqual(
        protects ? HINDERED : UNHINDERED,
      );
      expect(crossingSave(overlapped, fiendId).asked.tag).toBe(
        bars ? "needsHoles" : "invalid",
      );
    }
  });

  test("still holds a creature that returns to the space it left", () => {
    const held = withWard(wardBattle({}, ["banishment"]), {
      direction: "keepsIn",
      insideIds: [fiendId],
    });
    expect(hindered(held, fiendId, spellTargetId)).toEqual(HINDERED);

    const away = banished(atNextTurnOf(held, spellCasterId), fiendId);
    expect(snapshotBattle(away.state).creatureTypeWardedAreas).toMatchObject([
      { insideIds: [] },
    ]);
    expect(reportInside(away, [fiendId]).tag).toBe("invalid");
    // The table reports whom it sees, which says nothing about the one away.
    const reported = settled(reportInside(away, [spellCasterId]));
    const returned = withState(
      reported,
      requireResolved(
        resolveBattleSubject({
          state: reported.state,
          subject: {
            tag: "runtimeCommand",
            actorId: spellCasterId,
            command: "endConcentration",
          },
          fills: [],
        }),
      ).state,
    );
    expect(
      snapshotBattle(returned.state).creatureTypeWardedAreas,
    ).toMatchObject([{ insideIds: [spellCasterId, fiendId] }]);
    expect(hindered(returned, fiendId, spellTargetId)).toEqual(HINDERED);
    expect(crossingSave(returned, fiendId).asked.tag).toBe("needsHoles");
  });

  test("a creature that is away is neither protected nor hampered", () => {
    const session = ward("keepsOut", [spellTargetId]);
    const away = withState(
      session,
      withCombatant(session.state, spellTargetId, { onAnotherPlane: true }),
    );
    expect(hindered(away, fiendId, spellTargetId)).toEqual(UNHINDERED);
  });
});

test("a saved battle whose ward has lost its casting is refused", () => {
  const session = ward("keepsOut", []);
  const { state } = session;
  const caster = requireCombatant(state, spellCasterId);
  const reopened = (sourceProcedureRef: BattleProcedureExecutionRef) =>
    Result.flatMap(
      retainBattleRuntimeContinuation(
        withState(session, {
          ...state,
          combatants: new Map(state.combatants).set(spellCasterId, {
            ...caster,
            activeEffects: caster.activeEffects.map((effect) =>
              effect.kind === "creatureTypeWardedArea"
                ? { ...effect, sourceProcedureRef }
                : effect,
            ),
          }),
        }),
        null,
      ),
      (saved) => restoreBattleRuntimeContinuation(structuredClone(saved)),
    );
  expect(Result.isSuccess(reopened(onlyWard(state).sourceProcedureRef))).toBe(
    true,
  );
  expect(reopened(battleProcedureExecutionRefForTest("missing"))).toEqual(
    Result.fail("Saved lasting spell has no retained casting."),
  );
});

test("a ward cast with a creature already inside protects at once", () => {
  const ready = readyToComplete(wardBattle());
  const warded = settled(completeWard(ready, { insideIds: [spellTargetId] }));
  expect(hindered(warded, fiendId, spellTargetId)).toEqual(HINDERED);
});

/** The Fiend's turn, under the caster's Command to grovel. */
function toldToGrovel(): BattleRuntimeSession {
  const battle = wardBattle(
    {
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    },
    ["command"],
  );
  const session = atNextTurnOf(
    withWard(battle, { insideIds: [spellTargetId] }),
    spellCasterId,
  );
  const { state } = session;
  const { subject, initialHoles } = spellAct({ session, spellId: "command" });
  const option = requireHole(initialHoles, "compelledBehaviorOptionChoice");
  const chosen: readonly BattleFill[] = [
    spellTargetListFill(
      requireHole(initialHoles, "spellTargetList"),
      spellCasterId,
      "command",
      [fiendId],
    ),
    {
      kind: "compelledBehaviorOptionChoice",
      holeId: option.holeId,
      value: "grovel",
    },
  ];
  const save = requireResultHole(
    resolveBattleSubject({ state, subject, fills: chosen }),
    "savingThrowOutcome",
  );
  const failed = savingThrowOutcomeFill(save, [
    { targetId: fiendId, succeeded: false, withoutRoll: true },
  ]);
  const commanded = requireResolved(
    resolveBattleSubject({ state, subject, fills: [...chosen, failed] }),
  ).state;
  return atNextTurnOf(withState(session, commanded), fiendId);
}

/** The Fiend's turn, between the attacks of its Multiattack. */
function amidMultiattack(): BattleRuntimeSession {
  const base = monsterMultiattackStatBlock();
  const fiend = {
    ...base,
    statBlock: { ...base.statBlock, creatureType: "fiend" as const },
  };
  const session = atNextTurnOf(
    withWard(wardBattle({ fiend }), { insideIds: [spellTargetId] }),
    fiendId,
  );
  return withState(session, afterMultiattack(session.state));
}

describe("the table's reports on a turn that leaves its creature little else", () => {
  test.each([
    ["a Command to grovel", toldToGrovel, "executeCompelledGrovel"],
    ["an open Multiattack", amidMultiattack, "endTurn"],
  ] as const)("take the offered acts during %s", (_name, turn, owed) => {
    const session = turn();
    const offered = discoverBattleActCandidates(session.state).flatMap(
      ({ subject }) =>
        subject.tag === "runtimeCommand" ? [subject.command] : [],
    );
    expect(offered).toEqual(
      expect.arrayContaining([
        owed,
        "reportCreatureTypeWardedAreaOccupants",
        "creatureTypeWardedAreaCrossingSave",
      ]),
    );
    const pushedOut = settled(reportInside(session, [])).state;
    expect(onlyWard(pushedOut).insideIds).toEqual([]);
    const { asked, resolve } = crossingSave(session, fiendId);
    const crossed = requireResolved(
      resolve([
        savingThrowOutcomeFill(requireResultHole(asked, "savingThrowOutcome"), [
          { targetId: fiendId, succeeded: true, withoutRoll: true },
        ]),
      ]),
    ).state;
    expect(onlyWard(crossed).insideIds).toEqual([spellTargetId, fiendId]);
  });
});
