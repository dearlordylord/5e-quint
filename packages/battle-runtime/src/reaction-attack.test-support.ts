// A Fighter's Reaction attack on the Goblin, by each route that makes one, up
// to its attack roll.
import { Result } from "effect";
import { classLevel } from "@dnd/shared/types";
import {
  battleProcedureExecutionRefForTest,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleAbilityModifier,
  battleId,
  battleFrontierInterruptDecisionForState,
  battleUnitSupportProfilesForUnit,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinAttackSubject,
  goblinId,
  grazeWeaponMasterySelections,
  interruptDecisionFill,
  masteryGrazeUnitRefs,
  movementFeet,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyDeclarationFillForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testGrazeWeaponAttack,
  testGrazeWeaponUnitRef,
  unitLibrary,
  retaliationDamageSourceFactForTest,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleState,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";

export const GRAZE_WEAPON = String(testGrazeWeaponUnitRef().unit.id);
export const MISS = { total: 10, naturalD20: 8 } as const;
export const HIT = { total: 18, naturalD20: 15 } as const;
export const grazeSeed = {
  characterUnitRefs: [...masteryGrazeUnitRefs(), testGrazeWeaponUnitRef()],
  weaponMasteries: grazeWeaponMasterySelections(),
  attack: testGrazeWeaponAttack(battleAbilityModifier(3)),
};

export function retaliationSession(
  seed: Required<
    Pick<
      Parameters<typeof characterSeed>[0],
      "characterUnitRefs" | "weaponMasteries" | "attack"
    >
  > = grazeSeed,
  extra: Pick<Parameters<typeof characterSeed>[0], "resources"> & {
    readonly classLevels?: Parameters<typeof characterSeed>[0]["classLevels"];
    /** Others in the battle, after the Goblin and the Fighter. */
    readonly others?: Parameters<
      typeof startBattleSessionRight
    >[0]["combatants"];
  } = {},
): BattleRuntimeSession {
  const { others = [], ...character } = extra;
  const unit = unitLibrary.requireUnit("barbarian_retaliation");
  const profiles = battleUnitSupportProfilesForUnit({ unit });
  if (Result.isFailure(profiles)) throw new Error(profiles.failure.message);
  return startBattleSessionRight({
    battleId: battleId("reaction-graze"),
    combatants: [
      statBlockCreatureInit({ initiative: 20 }),
      characterSeed({
        ...seed,
        ...character,
        initiative: 10,
        classLevels: [
          { className: "barbarian", level: 10 },
          ...(character.classLevels ?? []),
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "barbarian", level: classLevel(10) },
          ]),
        ],
        characterUnitRefs: [
          ...seed.characterUnitRefs,
          { unit, supportProfiles: profiles.success },
        ],
      }),
      ...others,
    ],
  });
}

export const retaliationBattle = (
  ...input: Parameters<typeof retaliationSession>
): BattleState => retaliationSession(...input).state;

/** The Fighter ends its turn, failing a save that the turn's end asks for. */
function fighterEndsTurn(state: BattleState): BattleState {
  const ended = endTurn({ state, actorId: fighterId });
  if (ended.tag !== "needsHoles") return requireResolved(ended).state;
  const save = requireHole(ended, "savingThrowOutcome");
  return requireResolved(
    endTurn({
      state,
      actorId: fighterId,
      fills: [
        savingThrowOutcomeFill(save, [
          { targetId: fighterId, succeeded: false, withoutRoll: true },
        ]),
      ],
    }),
  ).state;
}

export type ReactionAttackKind =
  | "opportunityAttack"
  | "releaseReadiedAttack"
  | "retaliationAttack";

/** The Goblin's Scimitar hits the Fighter beside it, with a 4 on its die. */
function goblinHitsFighter(state: BattleState) {
  const subject = goblinAttackSubject(state, "Scimitar");
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const targeted = targetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    [
      attackTargetDistanceSpatialFact(
        goblinId,
        fighterId,
        attackExecutionSelectionForSubjectForTest(subject),
        movementFeet(5),
      ),
    ],
  );
  const rolled = [
    targeted,
    attackRollFill(requireHole(resolve([targeted]), "attackRoll"), HIT),
  ];
  return resolve([
    ...rolled,
    damageRollFill(requireHole(resolve(rolled), "rolledDice"), 4),
  ]);
}

/** The mover, on its turn, provokes an Opportunity Attack of the reactor's. */
function leavesReach(
  state: BattleState,
  actorId: typeof goblinId,
  reactorId: typeof goblinId,
  selection: ReturnType<typeof attackExecutionSelectionForSubjectForTest>,
) {
  const subject = { tag: "runtimeCommand", actorId, command: "move" } as const;
  const movement = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movement",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          { reactorId, distanceFeet: movementFeet(5), ...selection },
        ],
      }),
    ],
  });
}

export function beginReaction(
  kind: ReactionAttackKind,
  targetState?: (state: BattleState) => BattleState,
  retaliationWitness = false,
  weapon: string = GRAZE_WEAPON,
  /** The battle, when not the usual one of the kind. */
  battle?: BattleState,
) {
  const initial =
    battle ??
    (kind === "retaliationAttack"
      ? retaliationBattle()
      : fighterVsGoblinBattle(grazeSeed));
  const state = targetState === undefined ? initial : targetState(initial);
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(state, weapon),
  );
  const facts: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        fighterId,
        goblinId,
        selection,
        movementFeet(5),
      ),
      ...(retaliationWitness
        ? [
            retaliationDamageSourceFactForTest(state, {
              reactorId: goblinId,
              damageSourceId: fighterId,
              // The Stat Block goblin that a Retaliation attack answers has no
              // Retaliation of its own, so its reported fact matches nothing.
              sourceProcedureRef:
                kind === "retaliationAttack"
                  ? battleProcedureExecutionRefForTest(
                      "goblin-without-retaliation",
                    )
                  : undefined,
            }),
          ]
        : []),
    ],
  };
  const awaiting = ((): ReturnType<typeof resolveBattleSubject> => {
    if (kind === "retaliationAttack") {
      return goblinHitsFighter(state);
    } else if (kind === "releaseReadiedAttack") {
      const subject = {
        tag: "action",
        actorId: fighterId,
        action: "ready",
      } as const;
      const hole = requireHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "readyDeclaration",
      );
      const response = hole.responseChoices.find(
        (r) =>
          r.kind === "attack" &&
          r.selection.procedureRef === selection.procedureRef,
      );
      if (response === undefined)
        throw new Error("Expected Graze weapon Ready response.");
      const readied = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            readyDeclarationFillForTest(
              hole,
              "the goblin comes within reach",
              response,
            ),
          ],
        }),
      );
      const next = fighterEndsTurn(readied.state);
      return resolveBattleSubject({
        state: next,
        subject: {
          tag: "runtimeCommand",
          actorId: goblinId,
          command: "reportReadyTrigger",
          readiedActorId: fighterId,
        },
        fills: [],
      });
    } else {
      return leavesReach(
        fighterEndsTurn(state),
        goblinId,
        fighterId,
        selection,
      );
    }
  })();
  return { ...reactionTaken(kind, awaiting, facts, selection), initial: state };
}

/** The Fighter takes the Reaction that `awaiting` offers it on the Goblin. */
function reactionTaken(
  kind: ReactionAttackKind,
  awaiting: ReturnType<typeof resolveBattleSubject>,
  facts: BattleFill,
  selection: ReturnType<typeof attackExecutionSelectionForSubjectForTest>,
) {
  if (awaiting.tag !== "needsHoles")
    throw new Error("Expected reaction interrupt.");
  const pending = battleFrontierInterruptDecisionForState(awaiting.state);
  // A readied attack offers a choice for each creature it can be released on.
  const choice = pending?.choices.find(
    (c) =>
      c.kind === "nestedProcedure" &&
      c.subject.command === kind &&
      c.subject.targetId === goblinId,
  );
  if (pending == null || choice?.kind !== "nestedProcedure")
    throw new Error("Expected reaction choice.");
  const selected =
    kind === "opportunityAttack"
      ? opportunityAttackProcedureSelectionForTest(choice, [facts])
      : kind === "retaliationAttack"
        ? { kind: "retaliationAttack" as const, selection, fills: [facts] }
        : {
            kind: "releaseReadiedAttack" as const,
            targetId: goblinId,
            procedureRef: selection.procedureRef,
            fills: [facts],
          };
  const started = resolveBattleInterrupt({
    state: awaiting.state,
    fill: interruptDecisionFill(pending.decisionHole, {
      kind: "resolve",
      responderId: fighterId,
      choice: selected,
    }),
  });
  if (started.tag !== "needsHoles")
    throw new Error("Expected reaction attack roll.");
  return { started, subject: choice.subject, facts };
}
