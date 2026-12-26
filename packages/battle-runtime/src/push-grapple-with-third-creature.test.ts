// The Push mastery on a creature that a third creature holds, or that holds one.
// rules-glossary.md:842 (Ending a Grapple): "The condition also ends if [...] the
// distance between the Grappled target and the grappler exceeds the grapple's
// range." The engine has no positions, so the push question asks the table.
import { describe, expect, test } from "vitest";
import type {
  BattleGrappleLink,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import {
  admittedWeaponMasteryUnitRef,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleObjectId,
  battleTablePositionId,
  characterSeed,
  combatantId,
  damageRollFill,
  difficultyClass,
  fighterAttackSubject,
  fighterId,
  goblinId,
  movementFeet,
  pushedTargetFill,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  simultaneousEffectOrderFill,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  triggeredUseDecisionFill,
  unitLibrary,
  type BattleFill,
  type BattleState,
} from "./battle-runtime.test-support.ts";

const secondSkeletonId = combatantId("second-skeleton");

type Disposition = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "attackForcedMovement" }
>["disposition"];

const pushedTen: Disposition = {
  kind: "pushed",
  distanceFeet: movementFeet(10),
  destinationId: battleTablePositionId("push-destination"),
  provokesOpportunityAttacks: false,
};
const blocked: Disposition = {
  kind: "blocked",
  distanceFeet: movementFeet(0),
  reason: "blocked",
  provokesOpportunityAttacks: false,
};

const grapple = (
  grapplerId: typeof goblinId,
  targetId: typeof goblinId,
  hand: "left" | "right" = "left",
): BattleGrappleLink => ({
  grapplerId,
  targetId,
  hand,
  escapeDc: difficultyClass(13),
  reachFeet: movementFeet(5),
});

/** A Fighter whose Warhammer pushes, a Goblin and two other creatures. */
function warhammerFighterBeside(grapples: readonly BattleGrappleLink[]) {
  const weapon = unitLibrary.requireUnit("weapon_warhammer");
  if (weapon.kind !== "weapon") throw new Error("Expected the Warhammer.");
  const started = startBattleRight({
    battleId: battleId("battle-push-third-grappler"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [admittedWeaponMasteryUnitRef(weapon.masteryUnitId)],
        weaponMasteries: [{ weaponUnitId: weapon.id }],
        selectedLoadout: {
          weapon: {
            itemId: battleObjectId(`main:${weapon.id}`),
            unitId: weapon.id,
            grip: "one_handed",
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({ initiative: 5, combatantId: skeletonId }),
      statBlockCreatureInit({ initiative: 4, combatantId: secondSkeletonId }),
    ],
  });
  const state: BattleState = { ...started, grapples };
  return { state, subject: fighterAttackSubject(state, weapon.name) };
}

/** The Fighter hits the Goblin and uses Push; the push question. */
function pushQuestion(grapples: readonly BattleGrappleLink[]) {
  const { state, subject } = warhammerFighterBeside(grapples);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    attackInitialTargetHole(state, subject),
    fighterId,
    goblinId,
    attackExecutionSelectionForSubjectForTest(subject),
  );
  const roll = attackRollFill(requireHole(resolve([target]), "attackRoll"), {
    total: 15,
    naturalD20: 10,
  });
  const order = requireHole(resolve([target, roll]), "simultaneousEffectOrder");
  const hit = [
    target,
    roll,
    simultaneousEffectOrderFill(order, ["Use Push", "The attack's damage"]),
  ];
  const used = [
    ...hit,
    triggeredUseDecisionFill(
      requireHole(resolve(hit), "triggeredUseDecision"),
      "use",
    ),
  ];
  const question = requireHole(resolve(used), "targetChoice");
  const answered = (fill: BattleFill) => {
    const fills = [...used, fill];
    const result = resolve(fills);
    if (result.tag !== "needsHoles") return result;
    return resolve([
      ...fills,
      damageRollFill(requireHole(result, "rolledDice"), 1),
    ]);
  };
  return { question, answered };
}

describe.each([
  {
    held: "a third creature holds the pushed creature",
    link: grapple(skeletonId, goblinId),
  },
  {
    held: "the pushed creature holds a third creature",
    link: grapple(goblinId, skeletonId),
  },
])("Push when $held", ({ link }) => {
  test("asks whether the grapple is still in range", () => {
    const { question } = pushQuestion([link]);
    expect(question).toMatchObject({
      label:
        "Push, where does the target end after the push, and is each listed grapple still in range?",
      pushRequest: {
        grappleRangeRequests: [
          {
            kind: "grappleRangeAfterPush",
            grapplerId: link.grapplerId,
            targetId: link.targetId,
            rangeFeet: link.reachFeet,
          },
        ],
      },
    });
  });

  test.each([
    { range: "out of range ends it", withinRange: false, after: [] },
    { range: "within range keeps it", withinRange: true, after: [link] },
  ])("a push $range", ({ withinRange, after }) => {
    const { question, answered } = pushQuestion([link]);
    const resolved = requireResolved(
      answered(pushedTargetFill(question, pushedTen, () => withinRange)),
    );
    expect(resolved.state.grapples).toEqual(after);
  });

  test("a blocked push keeps it and asks nothing of it", () => {
    const { question, answered } = pushQuestion([link]);
    const resolved = requireResolved(
      answered(pushedTargetFill(question, blocked)),
    );
    expect(resolved.state.grapples).toEqual([link]);
  });

  test("refuses a push without the grapple's range", () => {
    const { question, answered } = pushQuestion([link]);
    const fill = pushedTargetFill(question, pushedTen);
    const withoutRange =
      fill.kind === "targetChoice"
        ? {
            ...fill,
            spatialFacts: (fill.spatialFacts ?? []).filter(
              ({ kind }) => kind !== "grappleRangeAfterPush",
            ),
          }
        : fill;
    expect(answered(withoutRange)).toMatchObject({
      tag: "invalid",
      message:
        "Push: state one grappleRangeAfterPush fact for each grapple in pushRequest.grappleRangeRequests, and no other.",
    });
  });

  test("refuses a grapple's range for a blocked push", () => {
    const { question, answered } = pushQuestion([link]);
    const pushed = pushedTargetFill(question, pushedTen);
    const blockedFill = pushedTargetFill(question, blocked);
    const withRange =
      pushed.kind === "targetChoice" && blockedFill.kind === "targetChoice"
        ? {
            ...blockedFill,
            spatialFacts: [
              ...(blockedFill.spatialFacts ?? []),
              ...(pushed.spatialFacts ?? []).filter(
                ({ kind }) => kind === "grappleRangeAfterPush",
              ),
            ],
          }
        : blockedFill;
    expect(answered(withRange)).toMatchObject({
      tag: "invalid",
      message:
        "Push: a creature that doesn't move keeps its grapples; state no grappleRangeAfterPush fact.",
    });
  });
});

test("a push settles each grapple of a creature that holds two by itself", () => {
  const kept = grapple(goblinId, skeletonId);
  const lost = grapple(goblinId, secondSkeletonId, "right");
  const { question, answered } = pushQuestion([kept, lost]);
  const fill = pushedTargetFill(question, pushedTen);
  if (fill.kind !== "targetChoice") throw new Error("Expected a target.");
  const resolved = requireResolved(
    answered({
      ...fill,
      spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
        fact.kind === "grappleRangeAfterPush"
          ? { ...fact, withinRange: fact.targetId === skeletonId }
          : fact,
      ),
    }),
  );
  expect(resolved.state.grapples).toEqual([kept]);
});

test("Push asks nothing of the pusher's own grapple, which it ends by distance", () => {
  const own = grapple(fighterId, goblinId);
  const { question, answered } = pushQuestion([own]);
  expect(question).toMatchObject({
    label: "Push, where does the target end after the push?",
  });
  expect(question).not.toHaveProperty("pushRequest.grappleRangeRequests");
  const resolved = requireResolved(
    answered(pushedTargetFill(question, pushedTen)),
  );
  expect(resolved.state.grapples).toEqual([]);
});
