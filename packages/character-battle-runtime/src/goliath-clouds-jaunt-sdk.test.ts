// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY-TELEPORT species_goliath_giant_ancestry
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-teleport
//
// Cloud's Jaunt (SRD 5.2.1 character-origins.md:263): "As a Bonus Action, you
// magically teleport up to 30 feet to an unoccupied space you can see."
import {
  battleAreaId,
  battleExecutionScopeOrdinal,
  battleStatBlockExecutionScopeRef,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  difficultyClass,
  movementFeet,
  NonNegativeInteger,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "../../battle-runtime/src/antimagic-field.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "../../battle-runtime/src/battle-effect-occurrence-allocation.test-support.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "../../battle-runtime/src/battle-reducer/creature-hit-point-state.ts";
import { combatantIsEnclosed } from "../../battle-runtime/src/battle-reducer/enclosing-barrier.ts";
import { battleWithRiderMounted } from "../../battle-runtime/src/battle-reducer/mounted-combat.ts";
import { withMistCloudForm } from "../../battle-runtime/src/gaseous-form.test-support.ts";
import { withEnclosingBarrier } from "../../battle-runtime/src/resilient-sphere.test-support.ts";
import {
  battleId,
  battleStatBlockProcedureExecutionRef,
} from "../../battle-runtime/src/identity.ts";

import {
  giantAncestryUses,
  goliath,
  goliathId,
  opponentId,
} from "./goliath.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  assumeFirstKnownWildShapeForm,
  battleSessionFromSheets,
  monsterBattleInput,
  requireCombatant,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

type DestinationHole = Extract<
  BattleHole,
  { readonly kind: "teleportDestination" }
>;
type DestinationFill = Extract<
  BattleFill,
  { readonly kind: "teleportDestination" }
>;

const horseId = combatantId("horse");

/** A level 5 Goliath (Proficiency Bonus 3) with Cloud's Jaunt, whose turn it is. */
function jauntBattle(
  benefit = "clouds_jaunt",
  className = "class_fighter",
  horses = 0,
) {
  const hero = goliath(5, benefit, goliathId, className);
  return {
    hero,
    session: battleSessionFromSheets({
      battleIdText: "battle:goliath-clouds-jaunt",
      characters: [hero],
      monsters: [
        monsterBattleInput(
          opponentId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
        ...Array.from({ length: horses }, () =>
          monsterBattleInput(
            horseId,
            5,
            srdStatBlock(statBlockId("stat_block_warhorse")),
          ),
        ),
      ],
    }),
  };
}

const withState = (
  session: BattleRuntimeSession,
  state: BattleRuntimeSession["state"],
) => battleRuntimeSessionForTest({ context: session.context, state });

function jauntOf(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const [hole] = act.initialHoles;
    return act.subject.tag === "unitFeature" &&
      act.subject.actorId === goliathId &&
      hole?.kind === "teleportDestination"
      ? [{ subject: act.subject, hole, label: act.label, summary: act.summary }]
      : [];
  });
}

function onlyJaunt(session: BattleRuntimeSession) {
  const [jaunt, ...others] = jauntOf(session);
  if (jaunt === undefined || others.length > 0)
    throw new Error("The battle offers no single Cloud's Jaunt.");
  return jaunt;
}

/** The table's answer: a space the question asks for, 30 feet away. */
function destination(
  hole: DestinationHole,
  value: Partial<DestinationFill["value"]> = {},
): DestinationFill {
  return {
    kind: "teleportDestination",
    holeId: hole.holeId,
    value: {
      kind: hole.destinationKind,
      actorId: hole.actorId,
      sourceProcedureRef: hole.sourceProcedureRef,
      destinationId: battleTablePositionId("cloud-jaunt-landing"),
      distanceFeet: hole.maxDistanceFeet,
      magicSuppressionTransit: [],
      ...value,
    },
  };
}

function jaunts(
  session: BattleRuntimeSession,
  fills: (hole: DestinationHole) => readonly BattleFill[],
) {
  const { subject, hole } = onlyJaunt(session);
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: fills(hole) },
  });
}

function jaunted(session: BattleRuntimeSession) {
  const result = jaunts(session, (hole) => [destination(hole)]);
  if (result.tag !== "settled")
    throw new Error(`Cloud's Jaunt stopped at ${result.tag}.`);
  return result;
}

function endsTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const ends = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (ends === undefined) throw new Error("No turn can end.");
  const ended = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: ends.subject, fills: [] },
  });
  if (ended.tag !== "settled") throw new Error(`End Turn: ${ended.tag}.`);
  return ended.session;
}

/** The Goliath's next turn: its own turn ends, then the opponent's. */
const nextTurn = (session: BattleRuntimeSession) => endsTurn(endsTurn(session));

const usesLeft = (session: BattleRuntimeSession) => {
  const goliathState = session.state.combatants.get(goliathId);
  return goliathState?.origin.kind === "character"
    ? goliathState.origin.resources.map((resource) =>
        "usesRemaining" in resource ? Number(resource.usesRemaining) : null,
      )
    : [];
};

const movementOf = (session: BattleRuntimeSession) =>
  snapshotBattle(session.state).combatants.find(
    ({ combatantId }) => combatantId === goliathId,
  )?.movement;

describe("Cloud's Jaunt (SRD 5.2.1 character-origins.md:263)", () => {
  test("a battle asks for an unoccupied space within 30 feet that the Goliath can see", () => {
    const { hero, session } = jauntBattle();
    // "a number of times equal to your Proficiency Bonus".
    expect(giantAncestryUses(hero.sheet)).toMatchObject({
      count: 3,
      expended: 0,
    });
    const { hole, label, summary } = onlyJaunt(session);
    expect([label, summary]).toEqual([
      "Giant Ancestry: Cloud's Jaunt",
      "Teleport up to 30 feet with Cloud's Jaunt as a Bonus Action.",
    ]);
    expect(hole).toMatchObject({
      actorId: goliathId,
      destinationKind: "unoccupiedVisibleDestination",
      maxDistanceFeet: 30,
      label:
        "Cloud's Jaunt: an unoccupied space within 30 feet that the character can see, to teleport to",
    });
  });

  test("the teleport spends the Bonus Action and one use, and no movement", () => {
    const { hero, session } = jauntBattle();
    const before = movementOf(session);
    const result = jaunted(session);
    const { hole } = onlyJaunt(session);
    // Teleportation "doesn't expend movement" and "never provokes
    // Opportunity Attacks" (rules-glossary.md, "Teleportation").
    expect(result.resolution.teleports).toEqual([
      {
        kind: "selfTeleport",
        actorId: goliathId,
        sourceProcedureRef: hole.sourceProcedureRef,
        destination: {
          kind: "unoccupiedVisibleDestination",
          destinationId: "cloud-jaunt-landing",
          distanceFeet: 30,
        },
        spendsMovement: false,
        provokesOpportunityAttacks: false,
        transportsWornAndCarriedEquipment: true,
      },
    ]);
    expect(movementOf(result.session)).toEqual(before);
    expect(
      result.session.state.currentTurnResources.currentHasBonusAction,
    ).toBe(false);
    expect(jauntOf(result.session)).toEqual([]);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: hero.sheet,
        battleSession: result.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ expended: 1 });
  });

  test("it is offered on each turn until the uses are gone", () => {
    let { session } = jauntBattle();
    for (let use = 1; use <= 3; use += 1) {
      session = nextTurn(jaunted(session).session);
    }
    expect(jauntOf(session)).toEqual([]);
  });

  test.each([
    {
      name: "a space that the Goliath can't see",
      fill: (hole: DestinationHole) =>
        destination(hole, { kind: "unoccupiedDestination" }),
      issue: "The destination must be the one that the question asks for.",
    },
    {
      name: "a space more than 30 feet away",
      fill: (hole: DestinationHole) =>
        destination(hole, { distanceFeet: movementFeet(35) }),
      issue: "The destination must be another space within 30 feet.",
    },
    {
      name: "the Goliath's own space",
      fill: (hole: DestinationHole) =>
        destination(hole, { distanceFeet: movementFeet(0) }),
      issue: "The destination must be another space within 30 feet.",
    },
    {
      name: "a space for the opponent",
      fill: (hole: DestinationHole) =>
        destination(hole, { actorId: opponentId }),
      issue: "The destination must be the one that the question asks for.",
    },
  ])("$name is refused, and nothing is spent", ({ fill, issue }) => {
    const { session } = jauntBattle();
    const refused = jaunts(session, (hole) => [fill(hole)]);
    if (refused.tag !== "invalid") throw new Error(`Got ${refused.tag}.`);
    expect(refused.resolution.message).toBe(issue);
    expect(usesLeft(refused.resolution.session)).toEqual(usesLeft(session));
    expect(jauntOf(refused.resolution.session)).toHaveLength(1);
  });

  test("a second answer to the one question is refused", () => {
    const { session } = jauntBattle();
    const refused = jaunts(session, (hole) => [
      destination(hole),
      destination(hole),
    ]);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { message: "Cloud's Jaunt takes only the destination." },
    });
  });

  // A225: Cloud's Jaunt is magical, so an Antimagic Field keeps it in.
  test("in an Antimagic Field it isn't offered, and it can't take the Goliath into one", () => {
    const { session } = jauntBattle();
    const inField = (goliathInside: boolean) =>
      battleRuntimeSessionForTest({
        context: session.context,
        state: battleStateWithAllocatedEffectForTest({
          state: session.state,
          ownerId: opponentId,
          effect: magicSuppressionEmanationEffectTemplateForTest({
            areaId: battleAreaId("cloud-jaunt-antimagic-field"),
            aura: magicSuppressionEmanationMembershipForTest({
              sourceCombatantId: opponentId,
              originIncluded: true,
              nonOriginCombatantIds: goliathInside ? [goliathId] : [],
            }),
          }),
        }),
      });
    expect(jauntOf(inField(true))).toEqual([]);
    const outside = inField(false);
    const witness = (destinationInsideAura: boolean) => ({
      kind: "magicSuppressionTransit" as const,
      areaId: battleAreaId("cloud-jaunt-antimagic-field"),
      sourceCombatantId: opponentId,
      originInsideAura: false,
      destinationInsideAura,
    });
    expect(
      jaunts(outside, (hole) => [
        destination(hole, { magicSuppressionTransit: [witness(true)] }),
      ]),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "Teleportation into or out of a magic-suppression area is blocked.",
      },
    });
    expect(
      jaunts(outside, (hole) => [
        destination(hole, { magicSuppressionTransit: [witness(false)] }),
      ]).tag,
    ).toBe("settled");
  });

  // A174: a misty cloud keeps what is neither an attack nor a spell, and a
  // teleport isn't a method of movement.
  test("a Goliath that is a misty cloud can teleport", () => {
    const { session } = jauntBattle();
    const misty = battleRuntimeSessionForTest({
      context: session.context,
      state: withMistCloudForm(session.state, goliathId),
    });
    expect(jaunted(misty).resolution.teleports).toHaveLength(1);
  });

  // A225: a stat block grapple that prevents teleportation keeps it in.
  test("a grapple that prevents teleportation keeps it in, also once asked", () => {
    const { session } = jauntBattle();
    const held = withState(session, {
      ...session.state,
      grapples: [
        {
          grapplerId: opponentId,
          targetId: goliathId,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
          attackProcedureRef: battleStatBlockProcedureExecutionRef(
            battleStatBlockExecutionScopeRef(
              battleId("goliath-grapple"),
              opponentId,
              battleExecutionScopeOrdinal(0),
            ),
            NonNegativeInteger(0),
          ),
          preventsTeleportation: true,
        },
      ],
    });
    expect(jauntOf(held)).toEqual([]);
    const { subject, hole } = onlyJaunt(session);
    expect(
      settleBattleRuntimeTransaction({
        session: held,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [destination(hole)],
        },
      }),
    ).toMatchObject({
      resolution: {
        message: "Cloud's Jaunt is no longer available for the current actor.",
      },
    });
  });

  // Teleportation takes what the creature wears and carries, not its mount
  // (rules-glossary.md, "Teleportation"), so the rider is on foot after.
  test("a rider teleports alone, and is on foot after", () => {
    const { session } = jauntBattle("clouds_jaunt", "class_fighter", 1);
    const mounted = withState(
      session,
      battleWithRiderMounted(
        session.state,
        requireCombatant(session.state, goliathId),
        requireCombatant(session.state, horseId),
      ),
    );
    expect(requireCombatant(mounted.state, goliathId).riding?.mountId).toBe(
      horseId,
    );
    const result = jaunted(mounted);
    expect(result.resolution.teleports).toHaveLength(1);
    expect(requireCombatant(result.session.state, goliathId).riding).toBe(
      undefined,
    );
  });

  // A teleport goes "without moving through the intervening space", so it
  // leaves a Resilient Sphere, as Fey Step does (A214).
  test("it takes the Goliath out of a barrier that encloses it", () => {
    const { session } = jauntBattle();
    const enclosed = withState(
      session,
      withEnclosingBarrier(session.state, goliathId),
    );
    expect(combatantIsEnclosed(enclosed.state, goliathId)).toBe(true);
    expect(
      combatantIsEnclosed(jaunted(enclosed).session.state, goliathId),
    ).toBe(false);
  });

  test("an Incapacitated Goliath has no Cloud's Jaunt", () => {
    const { session } = jauntBattle();
    const goliathState = requireCombatant(session.state, goliathId);
    const incapacitated = withState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(
        goliathId,
        battleCreatureStateWithKnockOutPreservedConditions(
          goliathState,
          applyCondition(goliathState.standaloneConditions, "incapacitated"),
        ),
      ),
    });
    expect(jauntOf(incapacitated)).toEqual([]);
  });

  test("an act asked for once no use is left is refused", () => {
    let { session } = jauntBattle();
    for (let use = 1; use <= 2; use += 1) {
      session = nextTurn(jaunted(session).session);
    }
    const { subject, hole } = onlyJaunt(session);
    const spent = jaunted(session).session;
    expect(
      settleBattleRuntimeTransaction({
        session: nextTurn(spent),
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [destination(hole)],
        },
      }),
    ).toMatchObject({
      resolution: {
        message: "Cloud's Jaunt is no longer available for the current actor.",
      },
    });
  });

  // A225: a Wild Shape form keeps no species trait.
  test("a Goliath Druid in a Wild Shape form has no Cloud's Jaunt", () => {
    const { session } = jauntBattle("clouds_jaunt", "class_druid");
    expect(jauntOf(session)).toHaveLength(1);
    const form = assumeFirstKnownWildShapeForm(session);
    expect(
      jauntOf(
        withState(form, {
          ...form.state,
          currentTurnResources: {
            ...form.state.currentTurnResources,
            currentHasBonusAction: true,
          },
        }),
      ),
    ).toEqual([]);
  });

  test("a Goliath with another benefit has no Cloud's Jaunt", () => {
    expect(jauntOf(jauntBattle("stones_endurance").session)).toEqual([]);
  });
});
