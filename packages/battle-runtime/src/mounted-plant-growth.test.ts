import { describe, expect, test } from "vitest";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import { findSteedUnitId, steedId } from "./find-steed.test-support.ts";
import {
  mountActed,
  nextRound,
  offered,
  onSteed,
  riderId,
} from "./mounted-combat.test-support.ts";
import {
  overgrows,
  plantGrowthUnitId,
  thicketId,
  walkFill,
} from "./movement-cost-area.test-support.ts";
import type { CombatantId } from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const remaining = ({ session }: BattlePlay, actorId: CombatantId) =>
  Number(battleMovementBudgetForActor(session.state, actorId).remainingFeet);

// Real castings establish both the controlled steed and the overgrown area.
const mountedInPlants = () =>
  overgrows(
    nextRound(
      onSteed({
        preparedSpells: [findSteedUnitId, plantGrowthUnitId].map((unitId) =>
          spellRecord(unitId),
        ),
        spellSlots: [
          { spellLevel: 2, count: 1 },
          { spellLevel: 3, count: 1 },
        ],
      }),
    ),
  );

const askingMountToMove = (play: BattlePlay) =>
  begun(play, offered(play, "moveMount"));

const throughPlants = (play: BattlePlay, feet: number) =>
  walkFill(askedHole(play, "movement"), {
    path: [{ distanceFeet: feet }],
    inside: [[thicketId, feet]],
  });

describe("a controlled steed in Plant Growth", () => {
  test("charges four feet to the mount per foot travelled, leaving the rider's movement", () => {
    const start = mountedInPlants();
    const asking = askingMountToMove(start);
    expect(askedHole(asking, "movement").factRequests).toContainEqual({
      kind: "movementCostArea",
      areas: [{ areaId: thicketId, feetPerFoot: 4 }],
    });
    const moved = answered(asking, throughPlants(asking, 5));
    expect(remaining(moved, steedId)).toBe(remaining(start, steedId) - 20);
    expect(remaining(moved, riderId)).toBe(remaining(start, riderId));
  });

  test("refuses a route over the mount's budget and leaves the question cancellable", () => {
    const start = mountedInPlants();
    const asking = askingMountToMove(start);
    const refused = tryAnswer(asking, throughPlants(asking, 20));
    expect(refused.tag).toBe("refused");
    expect(remaining(refused.play, steedId)).toBe(remaining(start, steedId));
    expect(remaining(refused.play, riderId)).toBe(remaining(start, riderId));
    const restored = cancelled(refused.play);
    const retry = askingMountToMove(restored);
    const moved = answered(retry, throughPlants(retry, 5));
    expect(remaining(moved, steedId)).toBe(remaining(start, steedId) - 20);
  });

  test("can pay a longer overgrown route with the mount's own Dash", () => {
    const start = mountedInPlants();
    const dashing = mountActed(start, "dash");
    expect(remaining(dashing, steedId)).toBe(120);
    const asking = askingMountToMove(dashing);
    const moved = answered(asking, throughPlants(asking, 20));
    expect(remaining(moved, steedId)).toBe(40);
    expect(remaining(moved, riderId)).toBe(remaining(start, riderId));
  });
});
