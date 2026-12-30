// What is left of a walk is priced from the battle as it is after a Reaction, not
// as it was when the walk was declared. The numbers follow the text:
//
// - "every foot of movement in that space costs 1 extra foot" (rules-glossary.md,
//   "Difficult Terrain"): not in a space whose spell is over.
// - "every foot of movement costs it 1 extra foot" to drag a Grappled creature
//   (rules-glossary.md, "Grappled"): not one that isn't grappled any more. A
//   grapple ends "if the distance between the Grappled target and the grappler
//   exceeds the grapple's range" (rules-glossary.md:842).
// - Spirit Guardians halves the Speed only while it lasts (ASSUMPTIONS A100).
// - "you choose to move up to your Speed in response" to a trigger
//   (rules-glossary.md:1203): the feet that were walked on the own turn don't count.
import { unitId } from "@dnd/shared/game-facts";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  attackTargetFill,
  battleId,
  battleTablePositionId,
  movementFill,
  pushedTargetFill,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  testLibraryWeaponAttack,
  testMovementPath,
  triggeredUseDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  huntTable,
  person,
  PLAYS,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { spiritGuardiansAreaFill } from "./resilient-sphere.test-support.ts";
import {
  among,
  druid,
  E,
  fiveFeet,
  hurts,
  RAY_OFFER,
  rayOfFrost,
  spikesOf,
  walks,
} from "./walk-hazard.test-support.ts";

const masterOf = (weapon: string, mastery: string): Traits => ({
  attack: testLibraryWeaponAttack(weapon),
  weaponMasteries: [{ weaponUnitId: unitId(weapon) }],
  characterUnitRefs: [admittedWeaponMasteryUnitRef(mastery)],
});
const slowClub = masterOf("weapon_club", "mastery_slow");
const pushHammer = masterOf("weapon_warhammer", "mastery_push");
const OPPORTUNITY = "opportunityAttack? B:opportunityAttack";

/** B's Opportunity Attack hits and uses its mastery; a push ends each grapple. */
const strikes = (t: HuntTable, target: CombatantId) => {
  expect(t.asks()).toBe(OPPORTUNITY);
  t.take(B, "opportunityAttack");
  t.roll(18);
  for (let asked = 0; asked < 8; asked += 1) {
    const kind = t.asks();
    if (kind === "simultaneousEffectOrder")
      t.answer(simultaneousEffectOrderFill(t.hole("simultaneousEffectOrder")));
    else if (kind === "triggeredUseDecision")
      t.answer(triggeredUseDecisionFill(t.hole("triggeredUseDecision"), "use"));
    else if (kind === "targetChoice") {
      const hole = t.hole("targetChoice");
      t.answer(
        "pushRequest" in hole && hole.pushRequest !== undefined
          ? pushedTargetFill(
              hole,
              {
                kind: "pushed",
                distanceFeet: movementFeet(10),
                destinationId: battleTablePositionId("away from B"),
                provokesOpportunityAttacks: false,
              },
              () => false,
            )
          : attackTargetFill(hole, B, target),
      );
    } else if (
      kind === "rolledDice" &&
      !("areaMovementDistanceDamage" in t.hole("rolledDice"))
    )
      t.damage([1]);
    else return;
  }
};
const spent = (t: HuntTable, id: CombatantId) => {
  expect(t.asks()).toBe("nothing");
  return { spent: t.feetSpent(id), moved: t.moves().map(({ feet }) => feet) };
};

/** E's Spirit Guardians, with A in its Emanation. */
const guards = (t: HuntTable) => {
  t.cast("spirit_guardians");
  t.answer(spiritGuardiansAreaFill(t.hole("spellAreaChoice")));
  t.answer({
    kind: "damageTypeChoice",
    holeId: t.hole("damageTypeChoice").holeId,
    value: "radiant",
  });
  const aura = snapshotBattle(t.state()).emanationAuras.find(
    ({ originId }) => originId === E,
  );
  if (aura === undefined)
    throw new Error(`Expected the Emanation, got ${t.asks()}.`);
  t.begin({
    tag: "runtimeCommand",
    actorId: E,
    command: "reportEmanationAuraMembers",
    originId: E,
    auraRef: aura.auraRef,
    memberIds: [A],
  });
  expect(t.asks()).toBe("nothing");
};

describe.each(PLAYS)("%s", (_play, saved) => {
  // 15 feet for 30. The hit takes 10 feet of Speed and ends the spikes with D's
  // Concentration: 15 feet of plain ground fit into the Speed of 20.
  test("the hit that slows a druid ends its spikes, so it still gets there", () => {
    const t = among(
      saved,
      druid(D, 50),
      person(B, 40, 40, slowClub),
      person(A, 30, 40),
    );
    spikesOf(t, D);
    walks(t, D, 15, { leaves: [B] });
    t.take(B, "opportunityAttack");
    t.roll(18);
    t.damage([1]);
    while (t.asks() !== "nothing") {
      if (t.asks() === "concentrationSavingThrow") t.keepsConcentration(false);
      else if (t.asks() === "triggeredUseDecision")
        t.answer(
          triggeredUseDecisionFill(t.hole("triggeredUseDecision"), "use"),
        );
      else throw new Error(`Nobody expected ${t.asks()}.`);
    }
    expect(spent(t, D)).toEqual({ spent: 15, moved: [15] });
  });

  // A drags D: 10 feet for 20. The Warhammer pushes A out of D's reach.
  test("a creature that is no longer grappled costs nothing to drag", () => {
    const t = huntTable(
      startBattleSessionRight({
        battleId: battleId("walk-priced-again"),
        combatants: [
          person(A, 30, 40),
          person(B, 20, 40, pushHammer),
          person(D, 10, 40),
        ],
        initialHandGrapples: [
          { grapplerId: A, targetId: D, escapeDc: difficultyClass(15) },
        ],
      }),
      saved,
    );
    t.begin({ tag: "runtimeCommand", actorId: A, command: "move" });
    t.answer(
      movementFill(t.hole("movement"), {
        path: testMovementPath({
          distanceFeet: 10,
          draggedGrappledTargetIds: [D],
        }),
        provokedOpportunityAttacks: [
          { reactorId: B, distanceFeet: movementFeet(5) },
        ],
      }),
    );
    strikes(t, A);
    expect(t.state().grapples).toEqual([]);
    expect(spent(t, A)).toEqual({ spent: 10, moved: [10] });
  });

  // Each of A's feet costs 2 in the Emanation: 5 feet among the spikes cost 20 and
  // the next 5 feet 10. Once the Ray has ended it, they cost 5.
  test("the feet after Spirit Guardians cost their plain price", () => {
    const t = among(
      saved,
      druid(D, 50),
      person(E, 45, 40, spells(["spirit_guardians"], 3)),
      person(C, 40, 20, rayOfFrost),
      person(A, 30, 40),
    );
    spikesOf(t, D);
    t.endTurn(D);
    guards(t);
    t.endTurn(E);
    t.cast("ray_of_frost", "ready", "afterDamage");
    t.endTurn(C);
    walks(t, A, 10, {
      inSpikes: [[D, 5]],
      path: [
        { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
        { distanceFeet: 5 },
      ],
    });
    hurts(t, [1, 1], fiveFeet(A));
    expect(t.asks()).toBe(RAY_OFFER);
    expect(t.feetSpent(A)).toBe(20);
    t.take(C, "releaseReadiedSpell");
    t.spellTarget(C, E);
    t.roll(18);
    t.damage([5]);
    t.keepsConcentration(false);
    expect(spent(t, A)).toEqual({ spent: 25, moved: [25] });
  });

  test("a creature that has walked its whole Speed can still ready a step", () => {
    const t = among(saved, person(A, 30, 40), person(B, 20, 40));
    t.walk(A, 30);
    t.ready(A, ({ kind }) => kind === "movement");
    t.endTurn(A);
    t.trigger(B, A);
    t.take(A, "releaseReadiedMovement");
    t.go(30);
    expect(t.asks()).toBe("nothing");
    expect(t.moves()).toEqual([{ moverId: A, feet: 30 }]);
  });
});
