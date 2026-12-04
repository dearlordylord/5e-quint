import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import {
  battleObjectId,
  battleTablePositionId,
  type CharacterId,
} from "./identity.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  admittedWeaponMasteryUnitRef,
  attackRollFill,
  attackTargetFill,
  battleId,
  cantripSpellInvocationRef,
  characterBonusAttackSubjectForTest,
  characterSeed,
  combatantId,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  startBattleSessionRight,
  statBlockCreatureInit,
  tacticalMasterReplacementUnitRefs,
  targetFill,
  testCharacterWeaponAttackForUnit,
  testShortswordAttack,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

export function masteredLightAttack(
  mastery: "selected" | "unselected" | "tactical",
  replacement?: "push" | "sap",
  reaction?: "attackDamage" | "afterDamage",
  characterIds?: { readonly fighter: CharacterId; readonly bard: CharacterId },
) {
  const club = unitId("weapon_club");
  const sword = unitId("weapon_shortsword");
  const bardId = combatantId("bard:light-club");
  const cuttingWords = cuttingWordsDamageOnlyUnit();
  const combatants: Parameters<
    typeof startBattleSessionRight
  >[0]["combatants"] = [
    characterSeed({
      initiative: 20,
      classLevel: mastery === "tactical" ? 9 : 1,
      attack: testShortswordAttack(),
      offHandAttack: testCharacterWeaponAttackForUnit(club),
      selectedLoadout: {
        weapon: {
          itemId: battleObjectId(`main:${sword}`),
          unitId: sword,
          grip: "one_handed",
        },
        offHandWeapon: {
          itemId: battleObjectId(`off:${club}`),
          unitId: club,
        },
      },
      weaponMasteries: mastery === "unselected" ? [] : [{ weaponUnitId: club }],
      characterUnitRefs:
        mastery === "tactical"
          ? tacticalMasterReplacementUnitRefs()
          : mastery === "selected"
            ? [admittedWeaponMasteryUnitRef("mastery_slow")]
            : [],
    }),
    statBlockCreatureInit({ initiative: 10 }),
    ...(reaction === "attackDamage"
      ? [
          characterSeed({
            combatantId: bardId,
            initiative: 5,
            classLevels: [{ className: "bard", level: 3 }],
            resources: [cuttingWordsResource({ unit: cuttingWords })],
            characterUnitRefs: [
              {
                unit: cuttingWords,
                supportProfiles: ["reactionRollOrDamageReduction"],
              },
            ],
          }),
        ]
      : []),
    ...(reaction === "afterDamage"
      ? [
          characterSeed({
            combatantId: wizardId,
            initiative: 30,
            attack: null,
            spellcasting: wizardSpellcasting(),
          }),
        ]
      : []),
  ];
  const session = startBattleSessionRight({
    battleId: battleId("battle-light-club-mastery"),
    combatants: combatants.map((combatant) => {
      const characterId =
        combatant.combatantId === fighterId
          ? characterIds?.fighter
          : combatant.combatantId === bardId
            ? characterIds?.bard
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
  const state =
    reaction === "afterDamage"
      ? requireResolved(
          endTurn({
            state: requireResolved(
              resolveReadySpellForTest({
                state: session.state,
                actorId: wizardId,
                procedureRef: requireCharacterSpellProcedureRefForTest(
                  session,
                  wizardId,
                  cantripSpellInvocationRef(
                    "ray_of_frost",
                    "spellAttackDamage",
                  ),
                ),
                trigger: "afterDamage",
              }),
            ).state,
            actorId: wizardId,
          }),
        ).state
      : session.state;
  const main = fighterAttackSubject(state, "Shortsword");
  const mainTarget = targetFill(
    requireHole(
      resolveBattleSubject({ state, subject: main, fills: [] }),
      "targetChoice",
    ),
    goblinId,
  );
  const mainRoll = requireHole(
    resolveBattleSubject({ state, subject: main, fills: [mainTarget] }),
    "attackRoll",
  );
  const qualified = requireResolved(
    resolveBattleSubject({
      state,
      subject: main,
      fills: [
        mainTarget,
        attackRollFill(mainRoll, { total: 1, naturalD20: 1 }),
      ],
    }),
  ).state;
  const subject = characterBonusAttackSubjectForTest(
    qualified,
    fighterId,
    "offHandAttack",
  );
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: qualified, subject, fills });
  const targetHole = requireHole(resolve([]), "targetChoice");
  const pushDisposition = {
    kind: "pushed" as const,
    distanceFeet: movementFeet(10),
    destinationId: battleTablePositionId("light-club-push"),
    provokesOpportunityAttacks: false as const,
  };
  const target = attackTargetFill(
    targetHole,
    fighterId,
    goblinId,
    undefined,
    replacement === "push"
      ? [
          {
            kind: "weaponMasteryPushDisposition",
            attackerId: fighterId,
            targetId: goblinId,
            procedureRef: subject.procedureRef,
            attackAbility: subject.attackAbility,
            attackDamageType: subject.attackDamageType,
            disposition: pushDisposition,
          },
        ]
      : [],
  );
  const beforeRoll =
    replacement === undefined
      ? [target]
      : [
          target,
          unitFeatureDecisionFill(
            requireHole(resolve([target]), "unitFeatureDecision"),
            replacement,
          ),
        ];
  const attackRoll = requireHole(resolve(beforeRoll), "attackRoll");
  const roll = attackRollFill(attackRoll, { total: 18, naturalD20: 15 });
  return {
    resolve,
    beforeRoll,
    roll,
    pushDisposition,
    bardId,
    subject,
    session: battleRuntimeSessionForTest({
      context: session.context,
      state: qualified,
    }),
  };
}
