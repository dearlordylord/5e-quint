// RAW: .references/srd-5.2.1/rules-glossary.md, "Opportunity Attacks": "You
// can make an Opportunity Attack when a creature that you can see leaves your
// reach using its action, its Bonus Action, its Reaction, or one of its speeds.
// To make the Opportunity Attack, take a Reaction to make one melee attack with
// a weapon or an Unarmed Strike against the provoking creature."
// rules-glossary.md, "Disengage": "If you take the Disengage action, your
// movement doesn't provoke Opportunity Attacks for the rest of the current
// turn."
// The movement question names the creatures that could make one. The table
// says whose reach the route leaves, and the reactor picks its attack when it
// takes the Reaction.
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import type {
  BattleMovementHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { readiedMovementHole } from "./battle-reducer/movement-holes.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  battleFrontierInterruptDecisionForState,
  battleEffectExecutionRefForTest,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  endTurn,
  fighterAttackSubject,
  fighterId,
  movementFeet,
  movementFill,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  statBlockProcedurePresentationsForStateForTest,
} from "./battle-runtime.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";

const ogreId = combatantId("combatant:ogre");

const fighterTurn = (opponent = "stat_block_ogre"): BattleState =>
  startBattleRight({
    battleId: battleId("battle:opportunity-attack-reactor-choice"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({
        combatantId: ogreId,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId(opponent),
        ),
        initiative: 10,
      }),
    ],
  });
const ogreTurn = (): BattleState =>
  requireResolved(endTurn({ state: fighterTurn(), actorId: fighterId })).state;

const moveSubject = (actorId: CombatantId): BattleSubject => ({
  tag: "runtimeCommand",
  actorId,
  command: "move",
});
function moveHole(state: BattleState, actorId: CombatantId) {
  const hole = requireHole(
    resolveBattleSubject({ state, subject: moveSubject(actorId), fills: [] }),
    "movement",
  );
  if (hole.kind !== "movement") throw new Error("Expected the movement hole.");
  return hole;
}

/** The mover walks 10 feet, and the table reports that it leaves the reactor's reach. */
function walksAway(
  state: BattleState,
  moverId: CombatantId,
  reactorId: CombatantId,
  distanceFeet = 5,
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: moveSubject(moverId),
    fills: [
      movementFill(moveHole(state, moverId), {
        distanceFeet: 10,
        provokedOpportunityAttacks: [
          { reactorId, distanceFeet: movementFeet(distanceFeet) },
        ],
      }),
    ],
  });
}

/** The attacks the reactor is offered, as selections. */
function offered(result: BattleResolutionResult) {
  if (result.tag === "invalid") throw new Error(result.message);
  const pending = battleFrontierInterruptDecisionForState(result.state);
  if (pending === null) throw new Error("Expected the Reaction decision.");
  return pending.choices.flatMap((choice) =>
    "subject" in choice && choice.subject.command === "opportunityAttack"
      ? [attackExecutionSelectionForSubject(choice.subject)]
      : [],
  );
}

function attackExecutionSelectionForSubject(
  subject: Extract<BattleSubject, { readonly command: "opportunityAttack" }>,
) {
  const {
    tag: _tag,
    actorId: _actorId,
    command: _command,
    reactorId: _reactorId,
    targetId: _targetId,
    distanceFeet: _distanceFeet,
    cover: _cover,
    ...selection
  } = subject;
  return selection;
}

const reactors = (hole: BattleMovementHole) => hole.opportunityAttackReactors;
/** What a report on a creature that sees by the light may add. */
const factRequests = [{ field: "cover" }, { field: "moverSightFacts" }];

function blinded(state: BattleState, id: CombatantId): BattleState {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) throw new Error("Expected the combatant.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...combatant,
      activeEffects: [
        ...combatant.activeEffects,
        {
          kind: "condition",
          effectRef: battleEffectExecutionRefForTest("blinded"),
          sourceProcedureRef: battleProcedureExecutionRefForTest("blinded"),
          sourceCombatantId: fighterId,
          conditions: ["blinded"],
          turnStartDamage: null,
          turnRestriction: null,
          speed: null,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
          end: { kind: "expiry" },
        },
      ],
    }),
  };
}

function walk(
  state: BattleState,
  moverId: CombatantId,
  provokedOpportunityAttacks: Parameters<
    typeof movementFill
  >[1]["provokedOpportunityAttacks"],
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: moveSubject(moverId),
    fills: [
      movementFill(moveHole(state, moverId), {
        distanceFeet: 10,
        provokedOpportunityAttacks,
      }),
    ],
  });
}

describe("the movement question names who could make an Opportunity Attack", () => {
  test("a Fighter's walk names the Ogre and the reach of its melee attacks", () => {
    expect(reactors(moveHole(fighterTurn(), fighterId))).toEqual([
      { reactorId: ogreId, reachesFeet: [5], factRequests },
    ]);
  });

  test("the Ogre's walk names the Fighter", () => {
    expect(reactors(moveHole(ogreTurn(), ogreId))).toEqual([
      { reactorId: fighterId, reachesFeet: [5], factRequests },
    ]);
  });

  test("a readied walk's question names the Ogre too", () => {
    expect(
      reactors(readiedMovementHole(fighterTurn(), fighterId, undefined)),
    ).toEqual([{ reactorId: ogreId, reachesFeet: [5], factRequests }]);
  });

  test("after the Disengage action, nobody is named", () => {
    const disengaged = requireResolved(
      resolveBattleSubject({
        state: fighterTurn(),
        subject: { tag: "action", actorId: fighterId, action: "disengage" },
        fills: [],
      }),
    ).state;
    expect(reactors(moveHole(disengaged, fighterId))).toEqual([]);
  });

  test("a creature that has used its Reaction isn't named", () => {
    const state = fighterTurn();
    const spent: BattleState = {
      ...state,
      combatants: new Map(
        [...state.combatants].map(([id, combatant]) => [
          id,
          id === ogreId
            ? { ...combatant, reactionAvailable: false }
            : combatant,
        ]),
      ),
    };
    expect(reactors(moveHole(spent, fighterId))).toEqual([]);
  });

  test("a creature that can't see the mover isn't named", () => {
    expect(
      reactors(moveHole(blinded(fighterTurn(), ogreId), fighterId)),
    ).toEqual([]);
  });
});

// SRD 5.2.1 monsters-A-Z.md, "Bearded Devil": "Beard. ... reach 5 ft." and
// "Infernal Glaive. ... reach 10 ft." An Unarmed Strike reaches 5 feet.
describe("a creature whose attacks have two reaches", () => {
  const besideDevil = () => fighterTurn("stat_block_bearded_devil");
  const attacksOffered = (...leftAtFeet: readonly number[]) => {
    const state = besideDevil();
    const attacks = statBlockProcedurePresentationsForStateForTest(
      state,
      ogreId,
    ).flatMap((presentation) =>
      presentation.kind === "attack" ? [presentation] : [],
    );
    const result = walk(
      state,
      fighterId,
      leftAtFeet.map((distanceFeet) => ({
        reactorId: ogreId,
        distanceFeet: movementFeet(distanceFeet),
      })),
    );
    return [
      ...new Set(
        offered(result).map(
          ({ procedureRef }) =>
            attacks.find((attack) => attack.procedureRef === procedureRef)
              ?.name,
        ),
      ),
    ];
  };

  test("the question gives both reaches", () => {
    expect(reactors(moveHole(besideDevil(), fighterId))).toEqual([
      { reactorId: ogreId, reachesFeet: [5, 10], factRequests },
    ]);
  });

  test("a mover that leaves the shorter reach is still in the Glaive's", () => {
    expect(attacksOffered(5)).toEqual(["Beard", "Unarmed Strike"]);
  });

  test("a mover that leaves the longer reach meets the Glaive", () => {
    expect(attacksOffered(10)).toEqual(["Infernal Glaive"]);
  });

  test("a mover that leaves both reaches can meet each attack", () => {
    expect(attacksOffered(5, 10)).toEqual([
      "Beard",
      "Unarmed Strike",
      "Infernal Glaive",
    ]);
  });

  test("the same reach reported twice is refused", () => {
    expect(() => attacksOffered(5, 5)).toThrow(
      "name each reach of a creature that the route leaves once",
    );
  });
});

describe("the reactor chooses its attack when it takes the Reaction", () => {
  test("the Ogre is offered its Greatclub, its Javelin in melee and its Unarmed Strike", () => {
    const state = fighterTurn();
    const offers = offered(walksAway(state, fighterId, ogreId));
    const attacks = statBlockProcedurePresentationsForStateForTest(
      state,
      ogreId,
    ).flatMap((presentation) =>
      presentation.kind === "attack" ? [presentation] : [],
    );
    // Each Stat Block attack is offered with its rolled and its static damage (#1218).
    expect(
      offers.map(
        ({ procedureRef }) =>
          attacks.find((attack) => attack.procedureRef === procedureRef)?.name,
      ),
    ).toEqual([
      "Greatclub",
      "Greatclub",
      "Javelin",
      "Javelin",
      "Unarmed Strike",
    ]);
    expect(offers).toContainEqual(
      attackExecutionSelectionForSubjectForTest(
        statBlockAttackSubjectForTest(state, ogreId, "Greatclub", "actions"),
      ),
    );
    // The Javelin is thrown or used in melee: the Opportunity Attack is melee.
    expect(
      offers.flatMap((offer) =>
        "statBlockAttackType" in offer ? [offer.statBlockAttackType] : [],
      ),
    ).not.toContain("ranged");
  });

  test("the Fighter is offered its Longsword and its Unarmed Strike", () => {
    const state = ogreTurn();
    expect(offered(walksAway(state, ogreId, fighterId))).toEqual([
      attackExecutionSelectionForSubjectForTest(
        fighterAttackSubject(state, "Longsword"),
      ),
      attackExecutionSelectionForSubjectForTest(
        fighterAttackSubject(state, "Unarmed Strike"),
      ),
    ]);
  });

  test("a creature with Total Cover from the reactor is refused as a threat", () => {
    expect(
      walk(fighterTurn(), fighterId, [
        { reactorId: ogreId, distanceFeet: movementFeet(5), cover: "total" },
      ]),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movement Opportunity Attack threat distance is outside the reach of each of the reactor's melee attacks, or the mover has Total Cover from the reactor.",
    });
  });

  test("a creature with one reach named twice is refused", () => {
    const threat = { reactorId: ogreId, distanceFeet: movementFeet(5) };
    expect(walk(fighterTurn(), fighterId, [threat, threat])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movement Opportunity Attack threats repeat an attack: name each reach of a creature that the route leaves once.",
    });
  });

  test("the mover itself, or a creature not in the battle, is refused", () => {
    for (const reactorId of [fighterId, combatantId("combatant:nobody")]) {
      expect(
        walk(fighterTurn(), fighterId, [
          { reactorId, distanceFeet: movementFeet(5) },
        ]),
      ).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message:
          "Movement Opportunity Attack threat must name another creature in the battle.",
      });
    }
  });

  test("a reported distance that none of the reactor's attacks reach is refused", () => {
    expect(walksAway(fighterTurn(), fighterId, ogreId, 10)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movement Opportunity Attack threat distance is outside the reach of each of the reactor's melee attacks, or the mover has Total Cover from the reactor.",
    });
  });
});
