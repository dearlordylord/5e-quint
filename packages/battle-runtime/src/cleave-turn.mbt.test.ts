// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// RAW trace: .references/srd-5.2.1/equipment.md, "Cleave": "You can make this
// extra attack only once per turn." A Fighter attacks a Goblin on its own turn,
// and with its Reaction on either's turn. The model says when Cleave is offered
// and who has used it in the turn; the driver plays each attack through the
// host's transactions and reports what the battle asked.
// .references/srd-5.2.1/spells.md, "Resistance": "the creature reduces the total
// damage taken by 1d4. A creature can benefit from this spell only once per
// turn." The Goblin and Cleave's second creature are both under it.
// .references/srd-5.2.1/spells.md, "Ray of Enfeeblement": "it also subtracts 1d8
// from all its damage rolls." The Fighter is under it, and each hit is its own roll.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { Hp, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { expect, it } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  characterSeed,
  chosenTargetFactsForTest,
  damageRollFill,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  skeletonId,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  discoverBattleActs,
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  HIT,
  MISS,
  retaliationSession,
} from "./reaction-attack.test-support.ts";
import { castThroughReactions } from "./spell-cast-reactions.test-support.ts";
import { withRayOfEnfeeblementEffect } from "./follow-up-attack-table.test-support.ts";
import { withResistanceEffect } from "./unit-profile-admission-spell-fill.test-support.ts";

const HIT_POINTS = 200;
/** What the die of every damage roll shows. */
const DAMAGE_DIE = 4;
const RESISTANCE_DIE = 1;
const RAY_DIE = 2;

const NAMES = new Map<CombatantId, string>([
  [goblinId, "goblin"],
  [fighterId, "fighter"],
  [skeletonId, "second"],
]);
const nameOf = (id: CombatantId) => NAMES.get(id) ?? String(id);

/** The Goblin's turn, with Hit Points for all the blows of a trace. */
function cleaveTurnBattle(): BattleRuntimeSession {
  const session = retaliationSession(
    {
      characterUnitRefs: masteryCleaveUnitRefs(),
      weaponMasteries: greataxeWeaponMasterySelections(),
      attack: testGreataxeAttack(),
    },
    {
      others: [
        characterSeed({
          combatantId: skeletonId,
          displayName: "Second Creature",
          initiative: 5,
          attack: null,
        }),
      ],
    },
  );
  const warded = [goblinId, skeletonId].reduce(
    (state, id) => withResistanceEffect(state, id, "slashing", false),
    session.state,
  );
  const enfeebled = withRayOfEnfeeblementEffect(warded, fighterId, skeletonId);
  return battleRuntimeSessionWithState(session, {
    ...enfeebled,
    combatants: new Map(
      [...enfeebled.combatants].map(([id, creature]) => [
        id,
        {
          ...creature,
          hp: Hp(HIT_POINTS),
          maxHp: Hp(HIT_POINTS),
        } as typeof creature,
      ]),
    ),
  });
}

type Play = {
  readonly session: BattleRuntimeSession;
  /** Whether the battle asked the Fighter to use Cleave. */
  readonly offered: boolean;
};
type Hole<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** What happens in one act, for the questions that it opens. */
type Script = {
  /** Who attacks whom, in order, and whether it hits. Cleave's is apart. */
  readonly attacks: readonly {
    readonly attackerId: CombatantId;
    readonly hit: boolean;
  }[];
  readonly cleave: unknown;
};

const opponentOf = (id: CombatantId) =>
  id === goblinId ? fighterId : goblinId;

const weaponSelection = (state: BattleState, attackerId: CombatantId) =>
  attackExecutionSelectionForSubjectForTest(
    attackerId === goblinId
      ? goblinAttackSubject(state, "Scimitar")
      : fighterAttackSubject(state, "Greataxe"),
  );

/** Plays an act that the battle offers, one question at a time. */
function played(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  script: Script = { attacks: [], cleave: null },
): Play {
  if (
    !discoverBattleActs(session).some((act) =>
      sameBattleSubject(act.subject, subject),
    )
  )
    throw new Error(`The battle doesn't offer ${JSON.stringify(subject)}.`);
  let rollsMade = 0;
  let offered = false;
  const nextAttack = () => {
    const attack = script.attacks[rollsMade];
    if (attack === undefined) throw new Error("Expected no further attack.");
    return attack;
  };
  const damageSourceFacts = (
    hole: Hole<"targetChoice"> | Hole<"targetSpatialFacts">,
  ) =>
    "damageTakenReactionRequests" in hole &&
    hole.damageTakenReactionRequests !== undefined
      ? damageSourceFactsAsAsked(hole, {
          nearSourceId: goblinId,
          reactorIds: [fighterId],
          reactorSeesSource: true,
        })
      : [];
  const target = (hole: Hole<"targetChoice">): BattleFill => {
    if (
      hole.targetSpatialFactRequest?.kind !==
      "cleaveSecondTargetWithin5FeetOfFirstTarget"
    ) {
      const { attackerId } = nextAttack();
      return attackTargetFill(
        hole,
        attackerId,
        opponentOf(attackerId),
        undefined,
        damageSourceFacts(hole),
      );
    }
    if (hole.attack === undefined)
      throw new Error("Expected Cleave's attack to ask for its reach.");
    return targetFill(hole, skeletonId, [
      attackTargetDistanceSpatialFact(
        fighterId,
        skeletonId,
        hole.attack.selection,
        movementFeet(5),
      ),
      ...chosenTargetFactsForTest(hole, skeletonId),
      ...damageSourceFacts(hole),
    ]);
  };
  const roll = (hole: Hole<"attackRoll">): BattleFill => {
    if (hole.label === "Cleave attack roll")
      return attackRollFill(
        hole,
        quintVariantTag(script.cleave) === "Hits"
          ? HIT
          : { total: 2, naturalD20: 2 },
      );
    const { hit } = nextAttack();
    rollsMade += 1;
    return attackRollFill(hole, hit ? HIT : MISS);
  };
  const cleaveDecision = (hole: Hole<"unitFeatureDecision">): BattleFill => {
    if (hole.label !== "Use Cleave")
      throw new Error(`Unexpected decision ${hole.label}.`);
    offered = true;
    return unitFeatureDecisionFill(
      hole,
      quintVariantTag(script.cleave) === "Declines" ? "decline" : "use",
    );
  };
  const answer = (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        targetChoice: target,
        attackRoll: roll,
        unitFeatureDecision: cleaveDecision,
        rolledDice: (hole): BattleFill =>
          damageRollFill(
            hole,
            "spellDamageReduction" in hole
              ? RESISTANCE_DIE
              : "sourceDamageRollPenalty" in hole
                ? RAY_DIE
                : DAMAGE_DIE,
          ),
        targetSpatialFacts: (hole): BattleFill => ({
          kind: "targetSpatialFacts",
          holeId: hole.holeId,
          spatialFacts: damageSourceFacts(hole),
        }),
        // The mover leaves the reach of its opponent, who reacts.
        movement: (hole): BattleFill => {
          const { attackerId } = nextAttack();
          return movementFill(hole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: hole.opportunityAttackReactors
              .filter(({ reactorId }) => reactorId === attackerId)
              .map(({ reactorId }) => ({
                reactorId,
                distanceFeet: movementFeet(5),
                ...weaponSelection(session.state, reactorId),
              })),
          });
        },
      }),
      Match.orElse(({ kind, label }) => {
        throw new Error(`Unexpected question ${kind} ${label}.`);
      }),
    );
  const { outcome, state } = castThroughReactions({
    session,
    subject,
    answer,
    decide: (responderId, pending) =>
      reactionAttack(responderId, pending, answer),
  });
  if (outcome !== "settled") throw new Error(`The act is ${outcome}.`);
  if (rollsMade !== script.attacks.length)
    throw new Error(`Expected ${script.attacks.length} attacks.`);
  return { session: battleRuntimeSessionWithState(session, state), offered };
}

/** The responder takes the Opportunity Attack or Retaliation it is offered. */
function reactionAttack(
  responderId: CombatantId,
  state: BattleState,
  answer: (hole: BattleHole) => BattleFill,
): BattleInterruptDecision {
  const selection = weaponSelection(state, responderId);
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) => interruptChoiceResponderId(candidate) === responderId,
  );
  if (choice?.kind !== "nestedProcedure")
    throw new Error("Expected a Reaction attack.");
  const fills = choice.initialHoles
    .filter((hole) => hole.kind === "targetSpatialFacts")
    .map(answer);
  if (choice.subject.command === "opportunityAttack")
    return {
      kind: "resolve",
      responderId,
      choice: opportunityAttackProcedureSelectionForTest(choice, fills),
    };
  if (choice.subject.command !== "retaliationAttack")
    throw new Error(`Unexpected Reaction ${choice.subject.command}.`);
  return {
    kind: "resolve",
    responderId,
    choice: { kind: "retaliationAttack", selection, fills },
  };
}

const attackPicks = {
  hit: mbtPickSchemas.bool,
  cleave: mbtPickSchemas.unknown,
} as const;
const driverSchema = {
  init: {},
  doAttack: attackPicks,
  doOpportunityAttack: attackPicks,
  doRetaliation: attackPicks,
  doRetaliationOnOwnTurn: attackPicks,
  doEndTurn: {},
} as const;

const GOBLIN_HITS = { attackerId: goblinId, hit: true } as const;
const moves = (actorId: CombatantId): BattleSubject => ({
  tag: "runtimeCommand",
  actorId,
  command: "move",
});

const createCleaveTurnDriver = () =>
  defineDriver(driverSchema, () => {
    const opening: Play = { session: cleaveTurnBattle(), offered: false };
    let play = opening;
    return {
      init: () => {
        play = opening;
      },
      doAttack: ({ hit, cleave }) => {
        const { session } = play;
        play = played(
          session,
          fighterAttackSubject(session.state, "Greataxe"),
          { attacks: [{ attackerId: fighterId, hit }], cleave },
        );
      },
      doOpportunityAttack: ({ hit, cleave }) => {
        play = played(play.session, moves(goblinId), {
          attacks: [{ attackerId: fighterId, hit }],
          cleave,
        });
      },
      doRetaliation: ({ hit, cleave }) => {
        const { session } = play;
        play = played(session, goblinAttackSubject(session.state, "Scimitar"), {
          attacks: [GOBLIN_HITS, { attackerId: fighterId, hit }],
          cleave,
        });
      },
      doRetaliationOnOwnTurn: ({ hit, cleave }) => {
        play = played(play.session, moves(fighterId), {
          attacks: [GOBLIN_HITS, { attackerId: fighterId, hit }],
          cleave,
        });
      },
      doEndTurn: () => {
        const { session } = play;
        play = played(session, {
          tag: "runtimeCommand",
          command: "endTurn",
          actorId: currentActorId(session.state),
        });
      },
      getState: () => projection(play),
    };
  });

function projection({ session: { state }, offered }: Play) {
  const creature = (id: CombatantId) => {
    const found = state.combatants.get(id);
    if (found === undefined) throw new Error(`Expected ${nameOf(id)}.`);
    return found;
  };
  return {
    turnOf: nameOf(currentActorId(state)),
    usedBy:
      state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.map(
        nameOf,
      ),
    offered,
    fightersReaction: creature(fighterId).reactionAvailable,
    goblinsReaction: creature(goblinId).reactionAvailable,
    fighterHp: Number(creature(fighterId).hp),
    goblinHp: Number(creature(goblinId).hp),
    secondHp: Number(creature(skeletonId).hp),
    resisted: new Set(
      [goblinId, skeletonId]
        .filter((id) =>
          creature(id).activeEffects.some(
            (effect) =>
              effect.kind === "spellDamageReduction" && effect.usedThisTurn,
          ),
        )
        .map(nameOf),
    ),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const turn = quintRecordField(state, "qTurn");
  const usedBy = quintField(turn, "usedBy");
  if (!(usedBy instanceof Set)) throw new Error("Expected a set of attackers.");
  const resisted = quintField(state, "qResisted");
  if (!(resisted instanceof Set))
    throw new Error("Expected a set of creatures.");
  const int = (field: string) =>
    numberFromQuintInt(quintField(state, field), field);
  return {
    turnOf: String(quintField(turn, "turnOf")),
    usedBy: [...usedBy].map(String),
    offered: booleanField(state, "qOffered"),
    fightersReaction: booleanField(state, "qFightersReaction"),
    goblinsReaction: booleanField(state, "qGoblinsReaction"),
    fighterHp: int("qFighterHp"),
    goblinHp: int("qGoblinHp"),
    secondHp: int("qSecondHp"),
    resisted: new Set([...resisted].map(String)),
  };
}

it(
  "Cleave follows the model of one use for each attacker in each turn, also after a Reaction attack",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-cleave-turn.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createCleaveTurnDriver(),
      maxSteps: 14,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
