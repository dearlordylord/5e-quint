import { expect, test } from "vitest";
import { NonNegativeInteger } from "@dnd/shared/types";
import {
  battleId,
  characterSeed,
  discoverBattleActCandidates,
  fighterId,
  goblinId,
  heightenedStepOfTheWindCarryFillsForTest,
  monksFocusResource,
  movementFeet,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
  type BattleFill,
} from "./battle-runtime.test-support.ts";
import {
  battleProcedureExecutionRef,
  battleTablePositionId,
} from "./identity.ts";
import { ordinaryMovementPath } from "./battle-reducer/movement-path.ts";
import { monkAcrobaticMovementUnitId } from "./unit-profile-admission-catalog.test-support.ts";

test.each([
  { route: "alongVerticalSurface", activity: "ordinary", cost: 10 },
  { route: "acrossLiquid", activity: "ordinary", cost: 10 },
  { route: "ordinary", activity: "ordinary", cost: 10 },
  { route: "climbing", activity: "climbing", cost: 20 },
  { route: "swimming", activity: "swimming", cost: 20 },
] as const)(
  "Heightened Step of the Wind carries its ally on $route",
  ({ route, activity, cost }) => {
    const state = startBattleRight({
      battleId: battleId(`monk-carry-${route}`),
      combatants: [
        characterSeed({
          combatantId: fighterId,
          initiative: 20,
          classLevels: [{ className: "monk", level: 10 }],
          resources: [monksFocusResource({ usesRemaining: 10 })],
          characterUnitRefs: [
            supportedBattleUnitRef(
              unitLibrary.requireUnit(monkAcrobaticMovementUnitId),
            ),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const focus = discoverBattleActCandidates(state).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    );
    if (focus?.subject.tag !== "monkFocusOption")
      throw new Error("Expected Step of the Wind.");
    const stepped = requireResolved(
      resolveBattleSubject({
        state,
        subject: focus.subject,
        fills: heightenedStepOfTheWindCarryFillsForTest(
          { state, subject: focus.subject },
          goblinId,
        ),
      }),
    );
    const move = discoverBattleActCandidates(stepped.state).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "move" &&
        subject.actorId === fighterId,
    );
    if (move === undefined) throw new Error("Expected the carrier's Move.");
    const hole = move.initialHoles.find((hole) => hole.kind === "movement");
    if (hole === undefined)
      throw new Error("Expected the carrier's Movement question.");
    expect(hole.factRequests).toContainEqual({
      kind: "acrobaticMovement",
      paths: ["alongVerticalSurface", "acrossLiquid"],
    });
    const placement = {
      combatantId: goblinId,
      sourceProcedureRef: focus.subject.procedureRef,
      destinationId: battleTablePositionId(`carried-${route}`),
      areaCrossing: "none",
    } as const;
    const movement = {
      kind: "movement",
      holeId: hole.holeId,
      value: {
        speedKind: "walk",
        path: [{ ...ordinaryMovementPath(movementFeet(10))[0], activity }],
        provokedOpportunityAttacks: [],
        ...(route === "alongVerticalSurface" || route === "acrossLiquid"
          ? {
              acrobaticMovement: {
                kind: "acrobaticMovement",
                paths: [route],
                withoutFallingDuringMovement: true,
              },
            }
          : {}),
      },
    } as const satisfies BattleFill;
    const moving = (fill: BattleFill) =>
      resolveBattleSubject({
        state: stepped.state,
        subject: move.subject,
        fills: [fill],
      });
    expect(moving(movement)).toMatchObject({
      tag: "invalid",
      message:
        "Movement requires the active carried creature's destination and area crossing evidence.",
    });
    expect(
      moving({
        ...movement,
        value: {
          ...movement.value,
          carriedCreaturePlacement: { ...placement, combatantId: fighterId },
        },
      }),
    ).toMatchObject({ tag: "invalid" });
    const monk = stepped.state.combatants.get(fighterId);
    if (monk?.origin.kind !== "character")
      throw new Error("Expected the Monk.");
    expect(
      moving({
        ...movement,
        value: {
          ...movement.value,
          carriedCreaturePlacement: {
            ...placement,
            sourceProcedureRef: battleProcedureExecutionRef(
              monk.origin.execution.scopeRef,
              NonNegativeInteger(999),
            ),
          },
        },
      }),
    ).toMatchObject({ tag: "invalid" });
    expect(stepped.state.combatants.get(fighterId)?.movementSpentFeet).toBe(0);
    const moved = requireResolved(
      moving({
        ...movement,
        value: { ...movement.value, carriedCreaturePlacement: placement },
      }),
    );
    expect(moved.movements).toEqual([
      expect.objectContaining({
        movementCostFeet: cost,
        carriedCreature: { ...placement, provokesOpportunityAttacks: false },
      }),
    ]);
    expect(moved.state.combatants.get(fighterId)?.movementSpentFeet).toBe(cost);
    expect(moved.state.combatants.get(goblinId)?.movementSpentFeet).toBe(0);
  },
);
