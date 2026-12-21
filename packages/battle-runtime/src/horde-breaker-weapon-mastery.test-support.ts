import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleFill,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import { battleTablePositionId, type CharacterId } from "./identity.ts";
import {
  admittedWeaponMasteryUnitRef,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterSeed,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  fighterAttackSubject,
  fighterId,
  goblinId,
  huntersPreyUnitRef,
  requireHole,
  resolveBattleSubject,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  tacticalMasterReplacementUnitRefs,
  targetFill,
  testCharacterWeaponAttackForUnit,
  unitFeatureDecisionFill,
  wizardId,
} from "./battle-runtime.test-support.ts";

export const HORDE_HIT = { total: 18, naturalD20: 15 } as const;
const HORDE_MISS = { total: 1, naturalD20: 1 } as const;

type HordeBreakerWeaponAttackInput = {
  readonly weaponId: string;
  readonly masteryId: string;
  readonly tactical?: true;
  readonly primaryReplacement?: "slow";
  readonly reaction?: true;
  readonly push?: true;
  /** Deal flat damage, like the SRD Blowgun's "1 Piercing", not dice. */
  readonly flatDamage?: true;
  readonly characterIds?: {
    readonly ranger: CharacterId;
    readonly bard: CharacterId;
  };
};

export function primaryWeaponAttackWithHordeBreaker(
  input: HordeBreakerWeaponAttackInput,
) {
  const weapon = unitId(input.weaponId);
  const cuttingWords = cuttingWordsDamageOnlyUnit();
  const combatants: Parameters<
    typeof startBattleSessionRight
  >[0]["combatants"] = [
    characterSeed({
      initiative: 20,
      classLevels: input.tactical
        ? [
            { className: "fighter", level: 9 },
            { className: "ranger", level: 3 },
          ]
        : [{ className: "ranger", level: 3 }],
      characterUnitRefs: [
        huntersPreyUnitRef("hordeBreaker"),
        ...(input.tactical
          ? [
              ...tacticalMasterReplacementUnitRefs(),
              ...(input.masteryId === "mastery_cleave"
                ? [admittedWeaponMasteryUnitRef(input.masteryId)]
                : []),
            ]
          : [admittedWeaponMasteryUnitRef(input.masteryId)]),
      ],
      weaponMasteries: [{ weaponUnitId: weapon }],
      attack: hordeBreakerTestAttack(weapon, input.flatDamage === true),
    }),
    statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
    characterSeed(
      input.reaction
        ? {
            combatantId: wizardId,
            initiative: 5,
            classLevels: [{ className: "bard", level: 3 }],
            resources: [cuttingWordsResource({ unit: cuttingWords })],
            characterUnitRefs: [
              {
                unit: cuttingWords,
                supportProfiles: ["reactionRollOrDamageReduction"],
              },
            ],
          }
        : { combatantId: wizardId, initiative: 5 },
    ),
  ];
  const session = startBattleSessionRight({
    battleId: battleId("horde-breaker-weapon-mastery"),
    combatants: combatants.map((combatant) => {
      const characterId =
        combatant.combatantId === fighterId
          ? input.characterIds?.ranger
          : combatant.combatantId === wizardId
            ? input.characterIds?.bard
            : undefined;
      return characterId !== undefined &&
        !("statBlock" in combatant) &&
        combatant.creatureInit?.kind === "character"
        ? {
            ...combatant,
            creatureInit: { ...combatant.creatureInit, characterId },
          }
        : combatant;
    }),
  });
  const { state } = session;
  const subject = fighterAttackSubject(state, input.weaponId);
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const primaryTarget = attackTargetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    goblinId,
    selection,
  );
  const primarySetup = [primaryTarget];
  const beforePrimary = input.tactical
    ? [
        ...primarySetup,
        unitFeatureDecisionFill(
          requireHole(resolve(primarySetup), "unitFeatureDecision"),
          input.primaryReplacement ?? "push",
        ),
      ]
    : primarySetup;
  const primaryRoll = requireHole(resolve(beforePrimary), "attackRoll");
  return { session, subject, selection, resolve, beforePrimary, primaryRoll };
}

function hordeBreakerTestAttack(
  weapon: ReturnType<typeof unitId>,
  flatDamage: boolean,
): ReturnType<typeof testCharacterWeaponAttackForUnit> {
  const attack = testCharacterWeaponAttackForUnit(weapon);
  return flatDamage
    ? {
        ...attack,
        weapon: {
          ...attack.weapon,
          damage: {
            kind: "flat",
            amount: 1,
            damageType: attack.weapon.damage.damageType,
          },
        },
      }
    : attack;
}

export function hordeBreakerWeaponAttack(input: HordeBreakerWeaponAttackInput) {
  const { session, subject, selection, resolve, beforePrimary, primaryRoll } =
    primaryWeaponAttackWithHordeBreaker(input);
  const afterPrimary = [
    ...beforePrimary,
    attackRollFill(primaryRoll, HORDE_MISS),
  ];
  const horde = requireHole(resolve(afterPrimary), "unitFeatureDecision");
  if (horde.label !== "Use Horde Breaker") {
    throw new Error(
      `Expected Horde Breaker after the primary miss, got ${horde.label}.`,
    );
  }
  const hordeStart = [...afterPrimary, unitFeatureDecisionFill(horde, "use")];
  const target = requireHole(resolve(hordeStart), "targetChoice");
  const pushDisposition = {
    kind: "pushed" as const,
    distanceFeet: movementFeet(10),
    destinationId: battleTablePositionId("horde-breaker-push"),
    provokesOpportunityAttacks: false as const,
  };
  const targetFacts: BattleTargetSpatialFact[] = [
    attackTargetSpatialFact(fighterId, skeletonId, selection),
    {
      kind: "hordeBreakerSecondTargetEligible",
      attackerId: fighterId,
      sourceProcedureRef:
        battleProcedureExecutionRefForSpellHoleForTest(target),
      originalTargetId: goblinId,
      secondTargetId: skeletonId,
    },
  ];
  if (input.push) {
    targetFacts.push({
      kind: "weaponMasteryPushDisposition",
      attackerId: fighterId,
      targetId: skeletonId,
      ...selection,
      disposition: pushDisposition,
    });
  }
  const targetedHorde = [
    ...hordeStart,
    targetFill(target, skeletonId, targetFacts),
  ];
  return {
    session,
    subject,
    resolve,
    beforePrimary,
    primaryRoll,
    hordeStart,
    targetedHorde,
    pushDisposition,
  };
}
