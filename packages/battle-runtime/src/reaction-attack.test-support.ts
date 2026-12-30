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
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  testGrazeWeaponAttack,
  testGrazeWeaponUnitRef,
  unitLibrary,
  retaliationDamageSourceFactForTest,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";

const WEAPON = String(testGrazeWeaponUnitRef().unit.id);
export const MISS = { total: 10, naturalD20: 8 } as const;
export const HIT = { total: 18, naturalD20: 15 } as const;
export const grazeSeed = {
  characterUnitRefs: [...masteryGrazeUnitRefs(), testGrazeWeaponUnitRef()],
  weaponMasteries: grazeWeaponMasterySelections(),
  attack: testGrazeWeaponAttack(battleAbilityModifier(3)),
};

export function retaliationBattle(
  seed: Required<
    Pick<
      Parameters<typeof characterSeed>[0],
      "characterUnitRefs" | "weaponMasteries" | "attack"
    >
  > = grazeSeed,
  extra: Pick<Parameters<typeof characterSeed>[0], "resources"> & {
    readonly classLevels?: Parameters<typeof characterSeed>[0]["classLevels"];
    /** Others in the battle, after the Goblin and the Fighter. */
    readonly others?: Parameters<typeof startBattleRight>[0]["combatants"];
  } = {},
): BattleState {
  const { others = [], ...character } = extra;
  const unit = unitLibrary.requireUnit("barbarian_retaliation");
  const profiles = battleUnitSupportProfilesForUnit({ unit });
  if (Result.isFailure(profiles)) throw new Error(profiles.failure.message);
  return startBattleRight({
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

export function beginReaction(
  kind: "opportunityAttack" | "releaseReadiedAttack" | "retaliationAttack",
  targetState?: (state: BattleState) => BattleState,
  retaliationWitness = false,
  weapon: string = WEAPON,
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
      const subject = goblinAttackSubject(state, "Scimitar");
      const target = requireHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "targetChoice",
      );
      const targeted = targetFill(target, fighterId, [
        attackTargetDistanceSpatialFact(
          goblinId,
          fighterId,
          attackExecutionSelectionForSubjectForTest(subject),
          movementFeet(5),
        ),
      ]);
      const roll = requireHole(
        resolveBattleSubject({ state, subject, fills: [targeted] }),
        "attackRoll",
      );
      const rolled = attackRollFill(roll, HIT);
      const damage = requireHole(
        resolveBattleSubject({ state, subject, fills: [targeted, rolled] }),
        "rolledDice",
      );
      return resolveBattleSubject({
        state,
        subject,
        fills: [targeted, rolled, damageRollFill(damage, 4)],
      });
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
      const next = fighterEndsTurn(state);
      const subject = {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "move",
      } as const;
      const movement = requireHole(
        resolveBattleSubject({ state: next, subject, fills: [] }),
        "movement",
      );
      return resolveBattleSubject({
        state: next,
        subject,
        fills: [
          movementFill(movement, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: fighterId,
                distanceFeet: movementFeet(5),
                ...selection,
              },
            ],
          }),
        ],
      });
    }
  })();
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
  return { started, subject: choice.subject, facts, initial: state };
}
