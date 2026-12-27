import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { movementFeet, type Condition } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  endTurn,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  battleAreaId,
  discoverBattleActCandidates,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  greaseSavingThrowOutcomeFill,
  sleetStormAreaFill,
  spellAct,
  webAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type AreaHole = Extract<BattleHole, { readonly kind: "spellAreaChoice" }>;

function areaFill(spell: string, hole: AreaHole): BattleFill {
  if (spell === "web") return webAreaFill(hole);
  if (spell === "sleet_storm") return sleetStormAreaFill(hole);
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value:
      spell === "stinking_cloud"
        ? {
            kind: "anchoredPointOriginSphereArea",
            areaId: battleAreaId("condition-test-cloud"),
            originAnchor: { kind: "tableSelectedPoint" },
          }
        : {
            kind: "unanchoredPointOriginGroundSquareArea",
            areaId: battleAreaId("condition-test-tentacles"),
            casterSightFacts: {
              distanceFeet: movementFeet(30),
              cover: "none",
              hasSightLine: true,
              illumination: "brightLight",
            },
          },
  };
}

// The spell has really been cast; these are the initial/recurring area reports
// the runtime offers, not an invented effect carrying a desired condition.
describe("a persistent spell's failed-save condition", () => {
  test.each([
    ["grease", 1, "prone", "persistentAreaSaveConditionSave"],
    ["web", 2, "restrained", "persistentAreaSaveConditionEscapeSave"],
    ["sleet_storm", 3, "prone", "persistentAreaSaveCompositeSave"],
    ["black_tentacles", 4, "restrained", "persistentAreaSaveDamageSave"],
    ["stinking_cloud", 3, "poisoned", "persistentAreaSaveCompositeSave"],
  ] as const)(
    "%s carries condition avoidance into its offered area saves",
    (spell, level, condition, command) => {
      const session = spellBattle({
        preparedSpells: [spellRecord(spell)],
        spellSlots: [{ spellLevel: level, count: 1 }],
      });
      const act = spellAct({ session, spellId: spell, slotLevel: level });
      const fills =
        spell === "grease"
          ? [
              greaseSavingThrowOutcomeFill(
                requireHole(act.initialHoles, "savingThrowOutcome"),
                [],
              ),
            ]
          : [areaFill(spell, requireHole(act.initialHoles, "spellAreaChoice"))];
      const cast = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
      if (cast.tag !== "resolved")
        throw new Error(`Expected canonical ${spell} cast to resolve.`);
      const ended = endTurn({ state: cast.state, actorId: spellCasterId });
      if (ended.tag !== "resolved")
        throw new Error(`Expected ${spell} caster's turn to end.`);
      for (const protectedCondition of [
        condition,
        "blinded",
      ] satisfies Condition[]) {
        const state = battleStateWithAllocatedEffectForTest({
          state: ended.state,
          ownerId: spellTargetId,
          effect: {
            kind: "conditionSavingThrowRollMode",
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-area-condition-save-advantage",
            ),
            sourceCombatantId: spellCasterId,
            condition: protectedCondition,
            mode: "advantage",
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(100),
            },
          },
        });
        const acts = discoverBattleActCandidates(state).filter(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.actorId === spellTargetId &&
            subject.command === command,
        );
        expect(acts.length, `${spell} offered reports`).toBeGreaterThan(0);
        for (const report of acts) {
          const result = resolveBattleSubject({
            state,
            subject: report.subject,
            fills: [],
          });
          const hole = requireResultHole(result, "savingThrowOutcome");
          expect(
            hole.targetRollModes.find(
              ({ targetId }) => targetId === spellTargetId,
            )?.rollMode ?? "normal",
            `${spell} avoiding ${protectedCondition}`,
          ).toBe(protectedCondition === condition ? "advantage" : "normal");
        }
      }
    },
  );
});
