import { Result, Schema } from "effect";
import { describe, expect, expectTypeOf, test } from "vitest";
import type { BattleActiveEffectExpiration } from "./active-effect/expiration.ts";
import {
  BattleActiveEffectExpirationSchema,
  ConcentrationBattleActiveEffectExpirationSchema,
} from "./active-effect/expiration-codecs.ts";
import { endTurn, requireResolved } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
  faerieFireObjectOutlineFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleObjectId,
  breakBattleConcentration,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import { tickBattleStateDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";

function endsTurns(state: BattleState, count: number): BattleState {
  let next = state;
  for (let end = 0; end < count; end++) {
    const actorId = end % 2 === 0 ? spellCasterId : spellTargetId;
    next = requireResolved(endTurn({ state: next, actorId })).state;
  }
  return next;
}

function castBuff(spellId: "bless" | "shield_of_faith") {
  const session = spellBattle({ preparedSpells: [spellRecord(spellId)] });
  const act =
    spellId === "bless"
      ? spellAct({ session, spellId })
      : bonusSpellAct({ session, spellId });
  const fill =
    spellId === "bless"
      ? spellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          spellCasterId,
          spellId,
          [spellTargetId],
        )
      : spellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          spellId,
          spellCasterId,
          spellTargetId,
        );
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [fill],
    }),
  ).state;
}

// SRD 5.2.1 spells.md: Bless is Concentration up to 1 minute;
// Shield of Faith is Concentration up to 10 minutes and grants +2 AC.
// A round is 6 seconds: the two-creature battle ends 20 or 200 turns.
describe("finite spell Concentration", () => {
  test.each([
    {
      spellId: "bless" as const,
      turns: 20,
      ticks: 10,
      kind: "d20RollModifier",
    },
    {
      spellId: "shield_of_faith" as const,
      turns: 200,
      ticks: 100,
      kind: "spellArmorClassBonus",
    },
  ])(
    "$spellId ends only at its maximum duration",
    ({ spellId, turns, ticks, kind }) => {
      const cast = castBuff(spellId);
      expect(
        requireCombatant(cast, spellTargetId).activeEffects,
      ).toContainEqual(
        expect.objectContaining({
          kind,
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
            durationTicks: ticks,
          },
        }),
      );
      const before = endsTurns(cast, turns - 1);
      expect(
        requireCombatant(before, spellCasterId).concentration,
      ).not.toBeNull();
      expect(
        requireCombatant(before, spellTargetId).activeEffects.some(
          (effect) => effect.kind === kind,
        ),
      ).toBe(true);
      if (spellId === "shield_of_faith") {
        expect(
          snapshotBattle(before).combatants.find(
            (creature) => creature.combatantId === spellTargetId,
          )?.armorClass,
        ).toBe(12);
      }
      const after = requireResolved(
        endTurn({ state: before, actorId: spellTargetId }),
      ).state;
      expect(requireCombatant(after, spellCasterId).concentration).toBeNull();
      expect(
        requireCombatant(after, spellTargetId).activeEffects.some(
          (effect) => effect.kind === kind,
        ),
      ).toBe(false);
      if (spellId === "shield_of_faith") {
        expect(
          snapshotBattle(after).combatants.find(
            (creature) => creature.combatantId === spellTargetId,
          )?.armorClass,
        ).toBe(10);
      }
    },
  );

  test("Concentration duration cannot be omitted in types or either codec", () => {
    type FiniteConcentration = Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    >;
    expectTypeOf<FiniteConcentration>().toHaveProperty("durationTicks");
    expectTypeOf<{
      readonly kind: "concentration";
      readonly combatantId: typeof spellCasterId;
    }>().not.toExtend<FiniteConcentration>();
    const missing = { kind: "concentration", combatantId: spellCasterId };
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleActiveEffectExpirationSchema)(missing),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(
          ConcentrationBattleActiveEffectExpirationSchema,
        )(missing),
      ),
    ).toBe(true);
  });

  test("objects-only Faerie Fire owns one clock, synchronizes its light and ends on time", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("faerie_fire")],
    });
    const objectId = battleObjectId("outlined-door");
    const act = spellAct({ session, spellId: "faerie_fire" });
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          faerieFireObjectOutlineFill(
            requireHole(act.initialHoles, "savingThrowOutcome"),
            [objectId],
          ),
        ],
      }),
    ).state;
    const clock = requireCombatant(cast, spellCasterId).activeEffects.filter(
      (effect) => effect.kind === "spellConcentrationDuration",
    );
    expect(clock).toHaveLength(1);
    expect(cast.objectOutlines[0]?.concentrationEffectRef).toBe(
      clock[0]?.effectRef,
    );
    const before = endsTurns(cast, 19);
    expect(before.objectOutlines[0]?.expiresAt.durationTicks).toBe(1);
    expect(snapshotBattle(before).lightEmitters).toHaveLength(1);
    const after = requireResolved(
      endTurn({ state: before, actorId: spellTargetId }),
    ).state;
    expect(after.objectOutlines).toEqual([]);
    expect(snapshotBattle(after).lightEmitters).toEqual([]);
    expect(requireCombatant(after, spellCasterId).concentration).toBeNull();
    expect(
      breakBattleConcentration(cast, spellCasterId).objectOutlines,
    ).toEqual([]);
    expect(
      tickBattleStateDurationEffects(cast).value.objectOutlines[0]?.expiresAt
        .durationTicks,
    ).toBe(9);
  });

  test("recasting before the first deadline gives Faerie Fire a new occurrence", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("faerie_fire")],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    });
    const cast = (state: BattleState, name: string) => {
      const act = spellAct({
        session: battleRuntimeSessionForTest({ ...session, state }),
        spellId: "faerie_fire",
      });
      return requireResolved(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            faerieFireObjectOutlineFill(
              requireHole(act.initialHoles, "savingThrowOutcome"),
              [battleObjectId(name)],
            ),
          ],
        }),
      ).state;
    };
    const first = cast(session.state, "old-outline");
    const next = cast(endsTurns(first, 18), "new-outline");
    expect(next.objectOutlines).toHaveLength(1);
    expect(next.objectOutlines[0]?.concentrationEffectRef).not.toBe(
      first.objectOutlines[0]?.concentrationEffectRef,
    );
    const oldDeadline = endsTurns(next, 2);
    expect(oldDeadline.objectOutlines[0]?.expiresAt.durationTicks).toBe(9);
    expect(
      requireCombatant(oldDeadline, spellCasterId).concentration,
    ).not.toBeNull();
    expect(endsTurns(oldDeadline, 18).objectOutlines).toEqual([]);
  });

  test("mixed Faerie Fire keeps its object clock when its last outlined creature leaves", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("faerie_fire")],
    });
    const act = spellAct({ session, spellId: "faerie_fire" });
    const savingThrows = requireHole(act.initialHoles, "savingThrowOutcome");
    const objects = faerieFireObjectOutlineFill(savingThrows, [
      battleObjectId("mixed-outline"),
    ]);
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...objects,
            value: {
              area: {
                kind: "saveGatedTargetProjectionArea",
                originAnchorId: spellCasterId,
                affectedTargetIds: [spellTargetId],
                affectedObjectIds: [battleObjectId("mixed-outline")],
              },
              outcomes: [
                {
                  targetId: spellTargetId,
                  succeeded: false,
                  withoutRoll: true,
                },
              ],
            },
          },
        ],
      }),
    ).state;
    const oneRound = endsTurns(cast, 2);
    const projection = requireCombatant(
      oneRound,
      spellTargetId,
    ).activeEffects.find(
      (effect) => effect.kind === "saveGatedTargetProjection",
    );
    expect(projection).toMatchObject({
      expiresAt: { kind: "concentration", durationTicks: 9 },
    });
    expect(oneRound.objectOutlines[0]?.expiresAt.durationTicks).toBe(9);
    let alone = Result.getOrThrow(
      removeCombatantsFromBattle({
        state: oneRound,
        combatantIds: [spellTargetId],
      }),
    );
    const ref = alone.objectOutlines[0]?.concentrationEffectRef;
    for (let round = 0; round < 8; round++)
      alone = requireResolved(
        endTurn({ state: alone, actorId: spellCasterId }),
      ).state;
    expect(alone.objectOutlines[0]?.concentrationEffectRef).toBe(ref);
    expect(alone.objectOutlines[0]?.expiresAt.durationTicks).toBe(1);
    alone = requireResolved(
      endTurn({ state: alone, actorId: spellCasterId }),
    ).state;
    expect(alone.objectOutlines).toEqual([]);
    expect(requireCombatant(alone, spellCasterId).concentration).toBeNull();
  });

  test("one caster's expired Faerie Fire leaves the second caster's newer cast", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("faerie_fire")],
      targetPreparedSpells: [spellRecord("faerie_fire")],
    });
    const objectId = battleObjectId("two-caster-outline");
    const castAtCurrentTurn = (
      state: BattleState,
      originAnchorId: typeof spellCasterId,
    ) => {
      const act = spellAct({
        session: battleRuntimeSessionForTest({ ...session, state }),
        spellId: "faerie_fire",
      });
      const hole = requireHole(act.initialHoles, "savingThrowOutcome");
      return requireResolved(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            {
              ...faerieFireObjectOutlineFill(hole, [objectId]),
              value: {
                area: {
                  kind: "saveGatedTargetProjectionArea",
                  originAnchorId,
                  affectedTargetIds: [],
                  affectedObjectIds: [objectId],
                },
                outcomes: [],
              },
            },
          ],
        }),
      ).state;
    };
    const first = castAtCurrentTurn(session.state, spellCasterId);
    const oldDeadlineTurn = requireResolved(
      endTurn({ state: endsTurns(first, 18), actorId: spellCasterId }),
    ).state;
    const both = castAtCurrentTurn(oldDeadlineTurn, spellTargetId);
    expect(both.objectOutlines).toHaveLength(2);
    expect(
      breakBattleConcentration(both, spellCasterId).objectOutlines,
    ).toEqual([expect.objectContaining({ sourceCombatantId: spellTargetId })]);
    const firstExpired = requireResolved(
      endTurn({ state: both, actorId: spellTargetId }),
    ).state;
    expect(firstExpired.objectOutlines).toEqual([
      expect.objectContaining({
        sourceCombatantId: spellTargetId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellTargetId,
          durationTicks: 9,
        },
      }),
    ]);
    expect(
      requireCombatant(firstExpired, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(firstExpired, spellTargetId).concentration,
    ).not.toBeNull();
    expect(endsTurns(firstExpired, 18).objectOutlines).toEqual([]);
  });
});
