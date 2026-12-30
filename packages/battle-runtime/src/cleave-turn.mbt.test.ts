// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// RAW trace: .references/srd-5.2.1/equipment.md, "Cleave": "You can make this
// extra attack only once per turn." A Fighter attacks a Goblin on its own turn,
// and with its Reaction on either's turn. The model says when Cleave is offered
// and who has used it in the turn; the driver plays each attack through the
// production reducer and reports what it asked.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { Hp } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  characterSeed,
  chosenTargetFactsForTest,
  damageRollFill,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  greataxeWeaponMasterySelections,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFeet,
  opportunityAttackProcedureSelectionForTest,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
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
import type { BattleResolutionResult, CombatantId } from "./index.ts";
import {
  goblinHitsFighter,
  HIT,
  leavesReach,
  MISS,
  reactionTaken,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";

const HIT_POINTS = 200;
const WEAPON = "Greataxe";
const WEAPON_DIE = 4;

const NAMES = new Map<CombatantId, string>([
  [goblinId, "goblin"],
  [fighterId, "fighter"],
  [skeletonId, "second"],
]);
const nameOf = (id: CombatantId) => NAMES.get(id) ?? String(id);

/** The Goblin's turn, with Hit Points for all the blows of a trace. */
function cleaveTurnBattle(): BattleState {
  const state = retaliationBattle(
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
  return {
    ...state,
    combatants: new Map(
      [...state.combatants].map(([id, creature]) => [
        id,
        {
          ...creature,
          hp: Hp(HIT_POINTS),
          maxHp: Hp(HIT_POINTS),
        } as typeof creature,
      ]),
    ),
  };
}

const greataxe = (state: BattleState) =>
  attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(state, WEAPON),
  );

type Answer = "Declines" | "Misses" | "Hits";
type AttackPicks = { readonly hit: boolean; readonly cleave: unknown };
type Resolve = (fills: readonly BattleFill[]) => BattleResolutionResult;

const answers: readonly Answer[] = ["Declines", "Misses", "Hits"];
function answerOf(pick: unknown): Answer {
  const tag = quintVariantTag(pick);
  const answer = answers.find((candidate) => candidate === tag);
  if (answer === undefined) throw new Error(`The model answers ${tag}.`);
  return answer;
}

const asksCleave = (result: BattleResolutionResult) =>
  result.tag === "needsHoles" &&
  battleResolutionHolesForTest(result).some(
    (hole) =>
      hole.kind === "unitFeatureDecision" && hole.label === "Use Cleave",
  );

/** Cleave's extra attack on the second creature, or none if it is declined. */
function cleaveFills(
  state: BattleState,
  resolve: Resolve,
  before: readonly BattleFill[],
  answer: Answer,
): readonly BattleFill[] {
  const decision = requireHole(resolve(before), "unitFeatureDecision");
  if (answer === "Declines")
    return [...before, unitFeatureDecisionFill(decision, "decline")];
  const used = [...before, unitFeatureDecisionFill(decision, "use")];
  const target = requireHole(resolve(used), "targetChoice");
  const aimed = [
    ...used,
    targetFill(target, skeletonId, [
      attackTargetSpatialFact(fighterId, skeletonId, greataxe(state)),
      ...chosenTargetFactsForTest(target, skeletonId),
    ]),
  ];
  const roll = requireHole(resolve(aimed), "attackRoll");
  if (answer === "Misses")
    return [...aimed, attackRollFill(roll, { total: 2, naturalD20: 2 })];
  const rolled = [...aimed, attackRollFill(roll, HIT)];
  return [
    ...rolled,
    damageRollFill(requireHole(resolve(rolled), "rolledDice"), WEAPON_DIE),
  ];
}

/** The Fighter's attack on the Goblin from its roll on, and what it offered. */
function fighterAttacked(
  state: BattleState,
  resolve: Resolve,
  before: readonly BattleFill[],
  { hit, cleave }: AttackPicks,
): { readonly state: BattleState; readonly offered: boolean } {
  const roll = requireHole(resolve(before), "attackRoll");
  const rolled = [...before, attackRollFill(roll, hit ? HIT : MISS)];
  const primary = hit
    ? [
        ...rolled,
        damageRollFill(requireHole(resolve(rolled), "rolledDice"), WEAPON_DIE),
      ]
    : rolled;
  const offered = asksCleave(resolve(primary));
  const fills = offered
    ? cleaveFills(state, resolve, primary, answerOf(cleave))
    : primary;
  return { state: requireResolved(resolve(fills)).state, offered };
}

function ownAttack(state: BattleState, picks: AttackPicks) {
  const subject = fighterAttackSubject(state, WEAPON);
  const resolve: Resolve = (fills) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    goblinId,
    attackExecutionSelectionForSubjectForTest(subject),
  );
  return fighterAttacked(state, resolve, [target], picks);
}

/** The Fighter takes the Reaction it is offered, and attacks the Goblin. */
function reactionAttack(
  kind: "opportunityAttack" | "retaliationAttack",
  state: BattleState,
  offered: BattleResolutionResult,
  picks: AttackPicks,
) {
  const selection = greataxe(state);
  const { started, subject, facts } = reactionTaken(
    kind,
    offered,
    {
      kind: "targetSpatialFacts",
      holeId: ATTACK_TARGET_HOLE_ID,
      spatialFacts: [
        attackTargetDistanceSpatialFact(
          fighterId,
          goblinId,
          selection,
          movementFeet(5),
        ),
      ],
    },
    selection,
  );
  return fighterAttacked(
    state,
    (fills) => resolveBattleSubject({ state: started.state, subject, fills }),
    [facts],
    picks,
  );
}

/** The Fighter leaves the Goblin's reach, whose Opportunity Attack hits it. */
function goblinsOpportunityAttackHits(
  state: BattleState,
): BattleResolutionResult {
  const selection = attackExecutionSelectionForSubjectForTest(
    goblinAttackSubject(state, "Scimitar"),
  );
  const awaiting = requireNeedsHoles(
    leavesReach(state, fighterId, goblinId, selection),
  );
  const pending = battleFrontierInterruptDecisionForState(awaiting.state);
  const choice = pending?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "opportunityAttack" &&
      candidate.subject.procedureRef === selection.procedureRef,
  );
  if (pending == null || choice?.kind !== "nestedProcedure")
    throw new Error("Expected the Goblin's Opportunity Attack.");
  const facts: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        goblinId,
        fighterId,
        selection,
        movementFeet(5),
      ),
    ],
  };
  const started = requireNeedsHoles(
    resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: opportunityAttackProcedureSelectionForTest(choice, [facts]),
      }),
    }),
  );
  const resolve: Resolve = (fills) =>
    resolveBattleSubject({
      state: started.state,
      subject: choice.subject,
      fills,
    });
  const rolled = [
    facts,
    attackRollFill(requireHole(started, "attackRoll"), HIT),
  ];
  return resolve([
    ...rolled,
    damageRollFill(requireHole(resolve(rolled), "rolledDice"), 4),
  ]);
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

const createCleaveTurnDriver = () =>
  defineDriver(driverSchema, () => {
    let play = { state: cleaveTurnBattle(), offered: false };
    return {
      init: () => {
        play = { state: cleaveTurnBattle(), offered: false };
      },
      doAttack: (picks) => {
        play = ownAttack(play.state, picks);
      },
      doOpportunityAttack: (picks) => {
        const { state } = play;
        const leaves = leavesReach(state, goblinId, fighterId, greataxe(state));
        play = reactionAttack("opportunityAttack", state, leaves, picks);
      },
      doRetaliation: (picks) => {
        const { state } = play;
        const hurt = goblinHitsFighter(state);
        play = reactionAttack("retaliationAttack", state, hurt, picks);
      },
      doRetaliationOnOwnTurn: (picks) => {
        const { state } = play;
        const hurt = goblinsOpportunityAttackHits(state);
        play = reactionAttack("retaliationAttack", state, hurt, picks);
      },
      doEndTurn: () => {
        const { state } = play;
        const ended = endTurn({ state, actorId: currentActorId(state) });
        play = { state: requireResolved(ended).state, offered: false };
      },
      getState: () => projection(play),
    };
  });

function projection({ state, offered }: ReturnType<typeof ownAttack>) {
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
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const turn = quintRecordField(state, "qTurn");
  const usedBy = quintField(turn, "usedBy");
  if (!(usedBy instanceof Set)) throw new Error("Expected a set of attackers.");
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
