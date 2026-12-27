import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  battleGroundObjectState,
  battleObjectIsOnGround,
} from "./battle-reducer/object-custody-queries.ts";
import { objectInteractionRulingHole } from "./battle-reducer/object-interaction.ts";
import { stateWithOwnedWeaponChange } from "./battle-reducer/owned-weapon-custody.ts";
import { loadoutWeaponIsStowed } from "./battle-reducer/character-effective-loadout.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.THROWN_WEAPON_ATTACK
// SRD 5.2.1 "Thrown": a Melee weapon with the Thrown property can be thrown to
// make a ranged attack with the ability modifier of its melee attack, and the
// thrown weapon lands where the table says, out of its owner's hand.
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { movementDeltaFeet, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  attackActionOptionsForActor,
  offHandAttackActionOptionsForActor,
} from "./battle-reducer/attack-damage-apply.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { attackOutcomeFilterMatches } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { MELEE_WEAPON_OR_UNARMED_STRIKE } from "./battle-reducer/spell-procedure-profiles/after-hit-mechanics-admission.ts";
import { attackOutcomeFactsForAttack } from "./battle-reducer/statblock-attacks.ts";
import {
  type BattleAttackProcedureExecutionRef,
  battleObjectId,
  battleTablePositionId,
  type CombatantId,
} from "./identity.ts";
import {
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type BattleTargetSpatialFact,
} from "./index.ts";
import {
  admitCharacterWeaponAttackExecutionWeapon,
  admittedWeaponMasteryUnitRef,
  attackRollFill,
  attackTargetSpatialFact,
  battleAbilityModifier,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  combatantId,
  findHole,
  interruptDecisionFill,
  attackExecutionSelectionForSubjectForTest,
  movementFill,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  rolledDiceGroup,
  savingThrowOutcomeFill,
  reactionModifierChoice,
  reactionModifierUnitRef,
  resolveBattleInterrupt,
  uncannyDodgeUnit,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFill,
  difficultyClass,
  fighterId,
  goblinId,
  requireAttackDamageDice,
  requireHole,
  readyTriggerDescriptionForTest,
  requireResolved,
  resolveBattleSubject,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testDaggerAttack,
  testShortswordAttack,
  THROWN_WEAPON_LANDING_POSITION_FOR_TEST,
  thrownWeaponLandingFactsForTest,
  triggeredUseDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackTargetFill,
  damageRollFillWithGroups,
  requireHole as requireFixtureHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  classLevel,
  proficiencyBonus,
} from "./unit-profile-admission.test-support.ts";

const mainDaggerId = battleObjectId("main:weapon_dagger");
const offHandDaggerId = battleObjectId("off:weapon_dagger");

function offHandDaggerAttack() {
  return { ...testDaggerAttack(), weaponObjectId: offHandDaggerId };
}

type DaggerBattleInput = {
  readonly mainHand: "dagger" | "shortsword";
  /** The Goblin acts first, so the fighter can react on the Goblin's turn. */
  readonly goblinActsFirst?: true;
};

function battleWithDaggers(input: DaggerBattleInput): BattleState {
  return sessionWithDaggers(input).state;
}

function sessionWithDaggers(input: DaggerBattleInput) {
  return startBattleSessionRight({
    battleId: battleId("battle-thrown-weapons"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack:
          input.mainHand === "dagger"
            ? testDaggerAttack()
            : testShortswordAttack(),
        offHandAttack: offHandDaggerAttack(),
        selectedLoadout: {
          weapon:
            input.mainHand === "dagger"
              ? {
                  itemId: mainDaggerId,
                  unitId: parseSharedUnitId("weapon_dagger"),
                  grip: "one_handed",
                }
              : {
                  itemId: battleObjectId("main:weapon_shortsword"),
                  unitId: parseSharedUnitId("weapon_shortsword"),
                  grip: "one_handed",
                },
          offHandWeapon: {
            itemId: offHandDaggerId,
            unitId: parseSharedUnitId("weapon_dagger"),
          },
        },
      }),
      statBlockCreatureInit({
        initiative: input.goblinActsFirst === true ? 30 : 10,
      }),
    ],
  });
}

const spearId = battleObjectId("main:weapon_spear");

/**
 * Battle admits the Spear directly from its published weapon Unit.
 */
function battleWithSpear(
  grip: "one_handed" | "two_handed" = "one_handed",
): BattleState {
  const spear = unitLibrary.requireUnit("weapon_spear");
  if (spear.kind !== "weapon") {
    throw new Error("Expected Spear weapon Unit.");
  }
  return startBattleSessionRight({
    battleId: battleId("battle-thrown-spear"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: {
          kind: "weapon",
          ...admitCharacterWeaponAttackExecutionWeapon(spear, spearId),
          ability: "str",
          abilityModifier: battleAbilityModifier(3),
        },
        selectedLoadout: {
          weapon: {
            itemId: spearId,
            unitId: parseSharedUnitId("weapon_spear"),
            grip,
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  }).state;
}

function attackSubjectFor(
  state: BattleState,
  weaponDelivery: "thrown" | undefined,
): Extract<
  BattleSubject,
  { readonly action: "attack"; readonly attackAbility: unknown }
> {
  const option = attackActionOptionsForActor(state, fighterId).find(
    (attack) =>
      attack.kind === "weapon" &&
      attack.weaponDelivery?.kind === weaponDelivery,
  );
  if (option === undefined || option.kind !== "weapon") {
    throw new Error("Expected the fighter's weapon attack option.");
  }
  return {
    tag: "action",
    actorId: fighterId,
    action: "attack",
    procedureRef: option.procedureRef,
    attackAbility: option.ability,
    attackDamageType: option.weapon.damage.damageType,
    ...(weaponDelivery === undefined ? {} : { weaponDelivery }),
  };
}

function thrownOffHandSubject(
  state: BattleState,
): Extract<BattleSubject, { readonly action: "offHandAttack" }> {
  const option = offHandAttackActionOptionsForActor(state, fighterId).find(
    (attack) => attack.weaponDelivery?.kind === "thrown",
  );
  if (option === undefined) {
    throw new Error("Expected a thrown off-hand Dagger option.");
  }
  return {
    tag: "bonusAction",
    actorId: fighterId,
    action: "offHandAttack",
    procedureRef: option.procedureRef,
    attackAbility: option.ability,
    attackDamageType: option.weapon.damage.damageType,
    weaponDelivery: "thrown",
  };
}

function thrownTargetFill(
  state: BattleState,
  subject: BattleSubject,
  extraFacts: readonly BattleTargetSpatialFact[] = [],
  distanceFeet = movementFeet(15),
): BattleFill {
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  if (hole.attack === undefined) {
    throw new Error("Expected an attack target hole.");
  }
  return targetFill(hole, goblinId, [
    attackTargetSpatialFact(
      fighterId,
      goblinId,
      hole.attack.selection,
      distanceFeet,
    ),
    ...extraFacts,
  ]);
}

type ProximityEnemies = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "rangedAttackEnemyProximity" }
>["enemies"];

function landingFact(
  subject: { readonly procedureRef: BattleAttackProcedureExecutionRef },
  positionId = battleTablePositionId("goblin-space"),
): Extract<BattleTargetSpatialFact, { readonly kind: "thrownWeaponLanding" }> {
  return {
    kind: "thrownWeaponLanding",
    attackerId: fighterId,
    procedureRef: subject.procedureRef,
    positionId,
  };
}

function noEnemyNear(
  subject: { readonly procedureRef: BattleAttackProcedureExecutionRef },
  enemies: ProximityEnemies = [],
): BattleTargetSpatialFact {
  return {
    kind: "rangedAttackEnemyProximity",
    attackerId: fighterId,
    procedureRef: subject.procedureRef,
    enemies,
  };
}

function throwToCompletion(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly attackTotal: number;
}) {
  const target = thrownTargetFill(input.state, input.subject, input.facts);
  const roll = requireHole(
    resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills: [target],
    }),
    "attackRoll",
  );
  const rolled = resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: [
      target,
      attackRollFill(roll, { total: input.attackTotal, naturalD20: 10 }),
    ],
  });
  if (rolled.tag !== "needsHoles") return rolled;
  const damage = requireHole(rolled, "rolledDice");
  return resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: [
      target,
      attackRollFill(roll, { total: input.attackTotal, naturalD20: 10 }),
      damageRollFill(damage, 3),
    ],
  });
}

function thrownDaggerDrop(subject: {
  readonly procedureRef: BattleAttackProcedureExecutionRef;
}) {
  return {
    kind: "objectDropped",
    actorId: fighterId,
    objectId: mainDaggerId,
    source: {
      kind: "thrownWeaponAttack",
      procedureRef: subject.procedureRef,
    },
  } as const;
}

function withConcentratingGoblin(state: BattleState): BattleState {
  const goblin = state.combatants.get(goblinId);
  if (goblin === undefined) {
    throw new Error("Expected the Goblin target.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(goblinId, {
      ...goblin,
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-thrown-target-concentration",
        ),
        effectKind: "spellEffect",
      },
    }),
  };
}

function withReadiedThrownDagger(
  state: BattleState,
  targetId: CombatantId = goblinId,
) {
  const subject = attackSubjectFor(state, "thrown");
  const readied: BattleState = {
    ...state,
    readiedResponses: new Map(state.readiedResponses).set(fighterId, {
      trigger: readyTriggerDescriptionForTest("the target moves"),
      response: {
        kind: "attack",
        selection: {
          procedureRef: subject.procedureRef,
          attackAbility: subject.attackAbility,
          attackDamageType: subject.attackDamageType,
          weaponDelivery: "thrown",
        },
      },
      expiresAt: { kind: "startOfTurn", combatantId: fighterId },
    }),
  };
  const awaiting = resolveBattleSubject({
    state: readied,
    subject: {
      tag: "runtimeCommand",
      actorId: targetId,
      command: "reportReadyTrigger",
      readiedActorId: fighterId,
    },
    fills: [],
  });
  if (awaiting.tag !== "needsHoles") {
    throw new Error("Expected the readied attack trigger checkpoint.");
  }
  const pending = battleFrontierInterruptDecisionForState(awaiting.state);
  const choice = pending?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "releaseReadiedAttack" &&
      candidate.subject.targetId === targetId,
  );
  if (
    pending === null ||
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "releaseReadiedAttack"
  ) {
    throw new Error("Expected the offered readied attack.");
  }
  const release = choice.subject;
  // The trigger checkpoint admits the release with its first fill; later
  // fills continue the active release from the state it left.
  const releaseWith = (
    fills: readonly BattleFill[],
  ): BattleResolutionResult => {
    const begun = resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId,
          procedureRef: release.procedureRef,
          fills: fills.slice(0, 1),
        },
      }),
    });
    return fills.length <= 1 || begun.tag !== "needsHoles"
      ? begun
      : resolveBattleSubject({ state: begun.state, subject: release, fills });
  };
  return { state: awaiting.state, attack: subject, release, releaseWith };
}

describe("battle runtime: thrown weapon attacks", () => {
  test("a held Dagger offers a thrown ranged attack beside its melee attack, with the same ability", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const daggerOptions = attackActionOptionsForActor(state, fighterId).filter(
      (attack) => attack.kind === "weapon",
    );

    expect(daggerOptions.map((attack) => attack.weaponDelivery?.kind)).toEqual([
      undefined,
      "thrown",
    ]);
    const [melee, thrown] = daggerOptions;
    expect(thrown?.ability).toBe(melee?.ability);
    expect(thrown?.abilityModifier).toBe(melee?.abilityModifier);

    const hole = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubjectFor(state, "thrown"),
        fills: [],
      }),
      "targetChoice",
    );
    expect(hole.attack).toMatchObject({
      selection: { weaponDelivery: "thrown" },
      targetConstraint: {
        kind: "rangedRange",
        normalFeet: movementFeet(20),
        longFeet: movementFeet(60),
      },
      requiresThrownWeaponLanding: true,
    });
    const meleeHole = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubjectFor(state, undefined),
        fills: [],
      }),
      "targetChoice",
    );
    expect(meleeHole.attack?.targetConstraint.kind).toBe("meleeReach");
    expect(meleeHole.attack?.requiresThrownWeaponLanding).toBeUndefined();
  });

  test("the thrown Dagger act names the throw beside the melee Dagger act", () => {
    const acts = discoverBattleActs(sessionWithDaggers({ mainHand: "dagger" }));
    const summaries = acts.flatMap((act) =>
      act.subject.tag === "bonusAction" ||
      (act.subject.tag === "action" && act.subject.action === "attack")
        ? [act.summary]
        : [],
    );

    expect(summaries).toEqual(
      expect.arrayContaining([
        "Take the Attack action with Dagger.",
        "Take the Attack action by throwing Dagger.",
      ]),
    );
  });

  test("dropping the Dagger first offers no throw of it", () => {
    // A dropped weapon lies on the ground, where it is picked up, not drawn
    // (SRD 5.2.1 equipment.md "Thrown"), so it makes no attack after the drop,
    // unlike a stowed one.
    const acts = discoverBattleActs(sessionWithDaggers({ mainHand: "dagger" }));
    const summariesAfter = (kind: "drop" | "stow") =>
      acts.flatMap((act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        "weaponChange" in act.subject &&
        act.subject.weaponChange?.kind === kind &&
        act.subject.weaponChange.objectId === mainDaggerId
          ? [act.summary]
          : [],
      );

    expect(summariesAfter("stow")).toEqual([
      "Take the Attack action by throwing Dagger. Stow Dagger held in the main hand before the attack.",
      "Take the Attack action with Unarmed Strike. Stow Dagger held in the main hand before the attack.",
    ]);
    expect(summariesAfter("drop")).toEqual([
      "Take the Attack action with Unarmed Strike. Drop Dagger held in the main hand before the attack.",
    ]);
    expect(
      acts.filter(
        ({ subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          "weaponChange" in subject &&
          subject.weaponChange?.kind === "drop" &&
          subject.weaponChange.objectId === mainDaggerId &&
          "weaponDelivery" in subject &&
          subject.weaponDelivery === "thrown",
      ),
    ).toHaveLength(0);
  });

  test("a thrown Dagger lands at the table's position on a hit, out of the hand, and its owner can pick it up", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const landingPosition = battleTablePositionId("goblin-space");
    const completed = requireResolved(
      throwToCompletion({
        state,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject, landingPosition)],
        attackTotal: 20,
      }),
    );

    expect(completed.droppedObjects).toEqual([
      {
        kind: "objectDropped",
        actorId: fighterId,
        objectId: mainDaggerId,
        source: {
          kind: "thrownWeaponAttack",
          procedureRef: subject.procedureRef,
        },
      },
    ]);
    expect(
      battleGroundObjectState(completed.state, fighterId, mainDaggerId),
    ).toEqual({
      positionId: landingPosition,
      source: {
        kind: "thrownWeaponAttack",
        procedureRef: subject.procedureRef,
      },
    });
    expect(
      attackActionOptionsForActor(completed.state, fighterId).map(
        (attack) => attack.kind,
      ),
    ).toEqual(["unarmedStrike"]);

    const rulingHole = objectInteractionRulingHole(completed.state, fighterId);
    const pickedUp = requireResolved(
      resolveBattleSubject({
        state: completed.state,
        subject: {
          tag: "runtimeCommand",
          command: "pickUpHeldWeapon",
          actorId: fighterId,
          objectId: mainDaggerId,
        },
        fills: [
          {
            kind: "objectInteractionRuling",
            holeId: rulingHole.holeId,
            value: { requiresUtilize: false },
          },
        ],
      }),
    );
    expect(pickedUp.state.currentTurnResources.objectInteraction).toBe("spent");
    expect(
      attackActionOptionsForActor(pickedUp.state, fighterId)
        .filter((attack) => attack.kind === "weapon")
        .map((attack) => attack.weaponDelivery?.kind),
    ).toEqual([undefined, "thrown"]);
  });

  test("a Spear admitted without a synthetic mastery is thrown at 20/60 and lands out of the hand", () => {
    const state = battleWithSpear();
    const subject = attackSubjectFor(state, "thrown");
    const hole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    expect(hole.attack).toMatchObject({
      targetConstraint: {
        kind: "rangedRange",
        normalFeet: movementFeet(20),
        longFeet: movementFeet(60),
      },
      requiresThrownWeaponLanding: true,
    });

    const landingPosition = battleTablePositionId("goblin-space");
    const completed = requireResolved(
      throwToCompletion({
        state,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject, landingPosition)],
        attackTotal: 20,
      }),
    );
    expect(
      battleGroundObjectState(completed.state, fighterId, spearId)?.positionId,
    ).toBe(landingPosition);
    expect(
      attackActionOptionsForActor(completed.state, fighterId).map(
        (attack) => attack.kind,
      ),
    ).not.toContain("weapon");
  });

  test.each([
    { grip: "one_handed", delivery: undefined, dieSize: 8 },
    { grip: "two_handed", delivery: undefined, dieSize: 10 },
    { grip: "two_handed", delivery: "thrown", dieSize: 8 },
  ] as const)(
    "admits the published Trident with $grip grip and $delivery delivery (d$dieSize) and applies its Topple",
    ({ grip, delivery, dieSize }) => {
      const weapon = unitLibrary.requireUnit("weapon_trident");
      if (weapon.kind !== "weapon") {
        throw new Error("Expected the Trident Unit.");
      }
      const itemId = battleObjectId("main:weapon_trident");
      const { state } = startBattleSessionRight({
        battleId: battleId("battle-trident-attack"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: {
              kind: "weapon",
              ...admitCharacterWeaponAttackExecutionWeapon(weapon, itemId),
              ability: "str",
              abilityModifier: battleAbilityModifier(3),
            },
            weaponMasteries: [{ weaponUnitId: weapon.id }],
            characterUnitRefs: [
              admittedWeaponMasteryUnitRef(weapon.masteryUnitId),
            ],
            selectedLoadout: { weapon: { itemId, unitId: weapon.id, grip } },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const subject = attackSubjectFor(state, delivery);
      const targetHole = requireHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "targetChoice",
      );
      if (delivery === "thrown") {
        expect(targetHole.attack).toMatchObject({
          targetConstraint: {
            kind: "rangedRange",
            normalFeet: movementFeet(20),
            longFeet: movementFeet(60),
          },
          requiresThrownWeaponLanding: true,
        });
      }
      const target =
        delivery === "thrown"
          ? thrownTargetFill(state, subject, [
              noEnemyNear(subject),
              landingFact(subject),
            ])
          : targetFill(targetHole, goblinId);
      const rollHole = requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      );
      const roll = attackRollFill(rollHole, { total: 20, naturalD20: 10 });
      const order = requireHole(
        resolveBattleSubject({ state, subject, fills: [target, roll] }),
        "simultaneousEffectOrder",
      );
      const hitFills = [
        target,
        roll,
        simultaneousEffectOrderFill(order, [
          "Use Topple",
          "The attack's damage",
        ]),
      ];
      const topple = requireHole(
        resolveBattleSubject({ state, subject, fills: hitFills }),
        "triggeredUseDecision",
      );
      expect(topple).toMatchObject({
        label: "Use Topple",
        point: { attackRollHoleId: rollHole.holeId, outcome: "attackHit" },
      });
      const use = triggeredUseDecisionFill(topple, "use");
      const save = requireHole(
        resolveBattleSubject({ state, subject, fills: [...hitFills, use] }),
        "savingThrowOutcome",
      );
      expect(save).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: difficultyClass(13) },
        targetIds: [goblinId],
      });
      const failed = savingThrowOutcomeFill(save, [
        { targetId: goblinId, succeeded: false, naturalD20: 5 },
      ]);
      const fills = [...hitFills, use, failed];
      const damage = requireHole(
        resolveBattleSubject({ state, subject, fills }),
        "rolledDice",
      );
      expect(requireAttackDamageDice(damage)).toEqual([{ dice: 1, dieSize }]);
      const hit = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [...fills, damageRollFill(damage, 1)],
        }),
      );
      expect(hit.snapshot.combatants).toContainEqual(
        expect.objectContaining({
          combatantId: goblinId,
          conditions: expect.arrayContaining(["prone"]),
        }),
      );
      expect(battleObjectIsOnGround(hit.state, fighterId, itemId)).toBe(
        delivery === "thrown",
      );
    },
  );

  test("the published Javelin has a 30/120 throw and offers Slow after dealing damage", () => {
    const weapon = unitLibrary.requireUnit("weapon_javelin");
    if (weapon.kind !== "weapon") throw new Error("Expected the Javelin Unit.");
    const itemId = battleObjectId("main:weapon_javelin");
    const { state } = startBattleSessionRight({
      battleId: battleId("battle-thrown-javelin"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: {
            kind: "weapon",
            ...admitCharacterWeaponAttackExecutionWeapon(weapon, itemId),
            ability: "str",
            abilityModifier: battleAbilityModifier(3),
          },
          weaponMasteries: [{ weaponUnitId: weapon.id }],
          characterUnitRefs: [
            admittedWeaponMasteryUnitRef(weapon.masteryUnitId),
          ],
          selectedLoadout: {
            weapon: { itemId, unitId: weapon.id, grip: "one_handed" },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = attackSubjectFor(state, "thrown");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    expect(targetHole.attack).toMatchObject({
      targetConstraint: {
        kind: "rangedRange",
        normalFeet: movementFeet(30),
        longFeet: movementFeet(120),
      },
      requiresThrownWeaponLanding: true,
    });
    const target = thrownTargetFill(state, subject, [
      noEnemyNear(subject),
      landingFact(subject),
    ]);
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 20, naturalD20: 10 });
    const damageHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, roll] }),
      "rolledDice",
    );
    const fills = [target, roll, damageRollFill(damageHole, 3)];
    const slow = requireHole(
      resolveBattleSubject({ state, subject, fills }),
      "triggeredUseDecision",
    );
    expect(slow).toMatchObject({
      label: "Use Slow",
      point: {
        attackRollHoleId: rollHole.holeId,
        outcome: "attackDamageDealt",
      },
    });
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...fills, triggeredUseDecisionFill(slow, "use")],
      }),
    );
    expect(battleObjectIsOnGround(hit.state, fighterId, itemId)).toBe(true);
    expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "speedModifier",
        change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      }),
    );
  });

  test("a thrown Dagger also leaves the hand on a miss", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const completed = requireResolved(
      throwToCompletion({
        state,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject)],
        attackTotal: 2,
      }),
    );

    expect(
      battleObjectIsOnGround(completed.state, fighterId, mainDaggerId),
    ).toBe(true);
  });

  test("a stowed Dagger is drawn as part of its throw, keeping the weapon change, and lands", () => {
    // SRD 5.2.1 equipment.md "Thrown": "you can draw that weapon as part of
    // the attack", so the draw isn't the Attack action's weapon change.
    const stowed = stateWithOwnedWeaponChange(
      battleWithDaggers({ mainHand: "dagger" }),
      fighterId,
      { kind: "stow", objectId: mainDaggerId },
    );
    if (stowed.tag !== "applied") throw new Error(stowed.message);
    const state = stowed.state;
    expect(
      attackActionOptionsForActor(state, fighterId).map((attack) =>
        attack.kind === "weapon" ? attack.weaponDelivery?.kind : attack.kind,
      ),
    ).toEqual(["thrown", "unarmedStrike"]);

    const subject = attackSubjectFor(state, "thrown");
    const completed = requireResolved(
      throwToCompletion({
        state,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject)],
        attackTotal: 2,
      }),
    );

    expect(
      battleObjectIsOnGround(completed.state, fighterId, mainDaggerId),
    ).toBe(true);
    expect(
      loadoutWeaponIsStowed(completed.state, fighterId, mainDaggerId),
    ).toBe(false);
    expect(completed.state.currentTurnResources.weaponChangeAfterAttack).toBe(
      "available",
    );
  });

  test("a stowed Dagger has no throw while no hand is free", () => {
    const stowed = stateWithOwnedWeaponChange(
      battleWithDaggers({ mainHand: "dagger" }),
      fighterId,
      { kind: "stow", objectId: mainDaggerId },
    );
    if (stowed.tag !== "applied") throw new Error(stowed.message);
    const fighter = stowed.state.combatants.get(fighterId);
    if (fighter === undefined) throw new Error("Expected the Fighter.");
    const grappling: BattleState = {
      ...stowed.state,
      grapples: [
        {
          grapplerId: fighterId,
          targetId: goblinId,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
          hand:
            fighter.armorClass.rightHandUse === "mainWeapon" ? "right" : "left",
        },
      ],
    };

    expect(
      attackActionOptionsForActor(grappling, fighterId).map(
        (attack) => attack.kind,
      ),
    ).toEqual(["unarmedStrike"]);
  });

  test("a stowed two-handed Spear is drawn for its throw into the one free hand", () => {
    // SRD 5.2.1 equipment.md "Versatile" asks for two hands only on a melee
    // attack; a throw draws the weapon into one hand.
    const spearBattle = battleWithSpear("two_handed");
    const stowed = stateWithOwnedWeaponChange(spearBattle, fighterId, {
      kind: "stow",
      objectId: spearId,
    });
    if (stowed.tag !== "applied") throw new Error(stowed.message);
    const grappling: BattleState = {
      ...stowed.state,
      grapples: [
        {
          grapplerId: fighterId,
          targetId: goblinId,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    };

    expect(
      attackActionOptionsForActor(grappling, fighterId).map((attack) =>
        attack.kind === "weapon" ? attack.weaponDelivery?.kind : attack.kind,
      ),
    ).toEqual(["thrown", "unarmedStrike"]);
  });

  test("a stowed off-hand Dagger is drawn for its Light extra throw after a Shortsword attack", () => {
    const stowed = stateWithOwnedWeaponChange(
      battleWithDaggers({ mainHand: "shortsword" }),
      fighterId,
      { kind: "stow", objectId: offHandDaggerId },
    );
    if (stowed.tag !== "applied") throw new Error(stowed.message);
    const state = stowed.state;
    const shortsword = attackSubjectFor(state, undefined);
    const target = requireHole(
      resolveBattleSubject({ state, subject: shortsword, fills: [] }),
      "targetChoice",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject: shortsword,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    const afterShortsword = requireResolved(
      resolveBattleSubject({
        state,
        subject: shortsword,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, { total: 2, naturalD20: 2 }),
        ],
      }),
    ).state;

    expect(
      offHandAttackActionOptionsForActor(afterShortsword, fighterId).map(
        (attack) => attack.weaponDelivery?.kind,
      ),
    ).toEqual(["thrown"]);
    const subject = thrownOffHandSubject(afterShortsword);
    const completed = requireResolved(
      throwToCompletion({
        state: afterShortsword,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject)],
        attackTotal: 2,
      }),
    );
    expect(
      battleObjectIsOnGround(completed.state, fighterId, offHandDaggerId),
    ).toBe(true);
    expect(
      loadoutWeaponIsStowed(completed.state, fighterId, offHandDaggerId),
    ).toBe(false);
  });

  test("a thrown Dagger leaves the hand once its hit is accepted, before its damage", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const target = thrownTargetFill(state, subject, [
      noEnemyNear(subject),
      landingFact(subject),
    ]);
    const roll = attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      { total: 20, naturalD20: 10 },
    );
    const awaitingDamage = resolveBattleSubject({
      state,
      subject,
      fills: [target, roll],
    });
    if (awaitingDamage.tag !== "needsHoles") {
      throw new Error("Expected the thrown Dagger's damage hole.");
    }
    expect(
      battleGroundObjectState(awaitingDamage.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(landingFact(subject).positionId);

    const completed = requireResolved(
      resolveBattleSubject({
        state: awaitingDamage.state,
        subject,
        fills: [
          target,
          roll,
          damageRollFill(requireHole(awaitingDamage, "rolledDice"), 3),
        ],
      }),
    );
    expect(completed.droppedObjects).toEqual([thrownDaggerDrop(subject)]);
    expect(
      battleGroundObjectState(completed.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(landingFact(subject).positionId);
  });

  test("a melee Dagger attack keeps the Dagger in hand", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, undefined);
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    const completed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, { total: 2, naturalD20: 2 }),
        ],
      }),
    );

    expect(completed.state.objectCustody.has(fighterId)).toBe(false);
    expect(completed.droppedObjects).toBeUndefined();
  });

  test("a thrown attack's target needs one landing fact scoped to its attack", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const melee = attackSubjectFor(state, undefined);
    const tryTarget = (facts: readonly BattleTargetSpatialFact[]) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          thrownTargetFill(state, subject, [noEnemyNear(subject), ...facts]),
        ],
      });

    expect(tryTarget([landingFact(melee), landingFact(melee)])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(
      tryTarget([
        {
          ...landingFact(subject),
          attackerId: goblinId,
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Thrown weapon attack target requires one thrown weapon landing fact scoped to the attacker and procedure.",
    });
    expect(
      resolveBattleSubject({
        state,
        subject: melee,
        fills: [
          targetFill(
            requireHole(
              resolveBattleSubject({ state, subject: melee, fills: [] }),
              "targetChoice",
            ),
            goblinId,
            [
              attackTargetSpatialFact(
                fighterId,
                goblinId,
                melee,
                movementFeet(5),
              ),
              landingFact(melee),
            ],
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Only a thrown weapon attack takes a thrown weapon landing fact.",
    });
  });

  test("a thrown attack is a ranged attack: long range and close combat give Disadvantage", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const rollModeAt = (distanceFeet: number, enemies: ProximityEnemies) =>
      requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            thrownTargetFill(
              state,
              subject,
              [noEnemyNear(subject, enemies), landingFact(subject)],
              movementFeet(distanceFeet),
            ),
          ],
        }),
        "attackRoll",
      ).rollMode;

    expect(rollModeAt(20, [])).toBeUndefined();
    expect(rollModeAt(40, [])).toBe("disadvantage");
    expect(
      rollModeAt(5, [
        {
          enemyId: goblinId,
          distanceFeet: movementFeet(5),
          enemyCanSeeAttacker: true,
        },
      ]),
    ).toBe("disadvantage");
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          thrownTargetFill(
            state,
            subject,
            [noEnemyNear(subject), landingFact(subject)],
            movementFeet(65),
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a thrown off-hand Dagger makes the Light extra attack after a Shortsword attack", () => {
    const state = battleWithDaggers({ mainHand: "shortsword" });
    const shortsword = attackSubjectFor(state, undefined);
    const shortswordTarget = requireHole(
      resolveBattleSubject({ state, subject: shortsword, fills: [] }),
      "targetChoice",
    );
    const shortswordRoll = requireHole(
      resolveBattleSubject({
        state,
        subject: shortsword,
        fills: [targetFill(shortswordTarget, goblinId)],
      }),
      "attackRoll",
    );
    const afterShortsword = requireResolved(
      resolveBattleSubject({
        state,
        subject: shortsword,
        fills: [
          targetFill(shortswordTarget, goblinId),
          attackRollFill(shortswordRoll, { total: 2, naturalD20: 2 }),
        ],
      }),
    ).state;
    const subject = thrownOffHandSubject(afterShortsword);

    const offHandTarget = requireHole(
      resolveBattleSubject({ state: afterShortsword, subject, fills: [] }),
      "targetChoice",
    );
    expect(
      resolveBattleSubject({
        state: afterShortsword,
        subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: offHandTarget.holeId,
            value: goblinId,
            spatialFacts: [
              attackTargetSpatialFact(
                fighterId,
                goblinId,
                subject,
                movementFeet(15),
              ),
              landingFact(subject),
            ],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Ranged attack target requires one scoped enemy proximity qualification; supply enemies: [] only after checking no enemies qualify.",
    });
    const completed = requireResolved(
      throwToCompletion({
        state: afterShortsword,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject)],
        attackTotal: 20,
      }),
    );
    expect(
      battleGroundObjectState(completed.state, fighterId, offHandDaggerId)
        ?.source,
    ).toEqual({
      kind: "thrownWeaponAttack",
      procedureRef: subject.procedureRef,
    });
    expect(completed.droppedObjects).toEqual([
      {
        kind: "objectDropped",
        actorId: fighterId,
        objectId: offHandDaggerId,
        source: {
          kind: "thrownWeaponAttack",
          procedureRef: subject.procedureRef,
        },
      },
    ]);
    expect(completed.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  });

  test("after throwing the main-hand Dagger, the off-hand Dagger can still make the Light extra attack", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const afterThrow = requireResolved(
      throwToCompletion({
        state,
        subject,
        facts: [noEnemyNear(subject), landingFact(subject)],
        attackTotal: 2,
      }),
    ).state;

    expect(
      offHandAttackActionOptionsForActor(afterThrow, fighterId).map(
        (attack) => [attack.weaponObjectId, attack.weaponDelivery?.kind],
      ),
    ).toEqual([
      [offHandDaggerId, undefined],
      [offHandDaggerId, "thrown"],
    ]);
  });

  test("a thrown Dagger hit counts as a Melee weapon hit for after-hit triggers", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const thrown = attackActionOptionsForActor(state, fighterId).find(
      (attack) =>
        attack.kind === "weapon" && attack.weaponDelivery?.kind === "thrown",
    );
    if (thrown === undefined) {
      throw new Error("Expected the thrown Dagger option.");
    }

    const facts = attackOutcomeFactsForAttack(
      state,
      fighterId,
      thrown,
      "creature",
      "attackAction",
    );

    expect(facts).toMatchObject({
      attackSource: "weapon",
      attackRange: "ranged",
      weapon: { usage: "melee" },
    });
    expect(
      attackOutcomeFilterMatches(
        { anyOf: MELEE_WEAPON_OR_UNARMED_STRIKE },
        facts,
      ),
    ).toBe(true);
  });

  test("a thrown Dagger that waits on its target's Concentration save lands once and is reported once", () => {
    const state = withConcentratingGoblin(
      battleWithDaggers({ mainHand: "dagger" }),
    );
    const subject = attackSubjectFor(state, "thrown");
    const target = thrownTargetFill(state, subject, [
      noEnemyNear(subject),
      landingFact(subject),
    ]);
    const roll = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "attackRoll",
    );
    const hit = attackRollFill(roll, { total: 20, naturalD20: 10 });
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, hit] }),
      "rolledDice",
    );
    const attackFills = [target, hit, damageRollFill(damage, 3)];
    const awaitingSave = resolveBattleSubject({
      state,
      subject,
      fills: attackFills,
    });
    const save = requireHole(awaitingSave, "concentrationSavingThrow");
    if (awaitingSave.tag !== "needsHoles") {
      throw new Error("Expected the Concentration save.");
    }

    const resumed = requireResolved(
      resolveBattleSubject({
        state: awaitingSave.state,
        subject,
        fills: [concentrationSavingThrowFill(save, true)],
      }),
    );
    expect(resumed.droppedObjects).toEqual([thrownDaggerDrop(subject)]);
    expect(
      battleGroundObjectState(resumed.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(battleTablePositionId("goblin-space"));

    const replayed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...attackFills, concentrationSavingThrowFill(save, true)],
      }),
    );
    expect(replayed.droppedObjects).toEqual([thrownDaggerDrop(subject)]);
  });

  test("Ready offers the thrown Dagger as its own response beside the melee Dagger", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const thrown = attackSubjectFor(state, "thrown");
    const hole = requireHole(
      resolveBattleSubject({
        state,
        subject: { tag: "action", actorId: fighterId, action: "ready" },
        fills: [],
      }),
      "readyDeclaration",
    );

    expect(
      hole.responseChoices.filter(
        (response) =>
          response.kind === "attack" &&
          response.selection.procedureRef === thrown.procedureRef,
      ),
    ).toEqual([
      {
        kind: "attack",
        selection: {
          procedureRef: thrown.procedureRef,
          attackAbility: thrown.attackAbility,
          attackDamageType: thrown.attackDamageType,
        },
      },
      {
        kind: "attack",
        selection: {
          procedureRef: thrown.procedureRef,
          attackAbility: thrown.attackAbility,
          attackDamageType: thrown.attackDamageType,
          weaponDelivery: "thrown",
        },
      },
    ]);
  });

  test("a readied thrown Dagger needs a landing fact, leaves the hand once its hit is accepted, and is reported when its damage ends the attack", () => {
    const { attack, release, releaseWith } = withReadiedThrownDagger(
      battleWithDaggers({ mainHand: "dagger", goblinActsFirst: true }),
    );
    const targetFacts = (facts: readonly BattleTargetSpatialFact[]) => ({
      kind: "targetSpatialFacts" as const,
      holeId: ATTACK_TARGET_HOLE_ID,
      spatialFacts: [
        attackTargetSpatialFact(fighterId, goblinId, attack, movementFeet(15)),
        noEnemyNear(attack),
        ...facts,
      ],
    });

    expect(releaseWith([targetFacts([])])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Thrown weapon attack target requires one thrown weapon landing fact scoped to the attacker and procedure.",
    });

    const target = targetFacts([landingFact(attack)]);
    const roll = requireHole(releaseWith([target]), "attackRoll");
    const hit = attackRollFill(roll, { total: 20, naturalD20: 15 });
    const awaitingDamage = releaseWith([target, hit]);
    const damage = requireHole(awaitingDamage, "rolledDice");
    if (awaitingDamage.tag !== "needsHoles") {
      throw new Error("Expected the readied attack's damage hole.");
    }
    expect(
      battleGroundObjectState(awaitingDamage.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(landingFact(attack).positionId);
    expect(
      attackActionOptionsForActor(awaitingDamage.state, fighterId).map(
        (option) => option.kind,
      ),
    ).toEqual(["unarmedStrike"]);

    const resolved = requireResolved(
      resolveBattleSubject({
        state: awaitingDamage.state,
        subject: release,
        fills: [target, hit, damageRollFill(damage, 3)],
      }),
    );
    expect(resolved.droppedObjects).toEqual([thrownDaggerDrop(attack)]);
    expect(
      battleGroundObjectState(resolved.state, fighterId, mainDaggerId)?.source,
    ).toEqual({
      kind: "thrownWeaponAttack",
      procedureRef: attack.procedureRef,
    });
  });

  test("a readied thrown Dagger also lands on a miss", () => {
    const { attack, releaseWith } = withReadiedThrownDagger(
      battleWithDaggers({ mainHand: "dagger", goblinActsFirst: true }),
    );
    const target = {
      kind: "targetSpatialFacts" as const,
      holeId: ATTACK_TARGET_HOLE_ID,
      spatialFacts: [
        attackTargetSpatialFact(fighterId, goblinId, attack, movementFeet(15)),
        noEnemyNear(attack),
        landingFact(attack),
      ],
    };
    const roll = requireHole(releaseWith([target]), "attackRoll");
    const missed = requireResolved(
      releaseWith([target, attackRollFill(roll, { total: 2, naturalD20: 2 })]),
    );

    expect(missed.droppedObjects).toEqual([thrownDaggerDrop(attack)]);
  });

  test("a released readied throw with no input asks for its fixed target's facts", () => {
    const { attack, releaseWith } = withReadiedThrownDagger(
      battleWithDaggers({ mainHand: "dagger", goblinActsFirst: true }),
    );
    const hole = requireHole(releaseWith([]), "targetChoice");
    expect(hole).toMatchObject({
      holeId: ATTACK_TARGET_HOLE_ID,
      choices: [goblinId],
      requiresTableSpatialFact: true,
      attack: {
        actorId: fighterId,
        selection: { procedureRef: attack.procedureRef },
        targetConstraint: { kind: "rangedRange" },
        requiresThrownWeaponLanding: true,
      },
    });
    if (hole.attack === undefined) {
      throw new Error("Expected the readied attack's target hole.");
    }
    const target = targetFill(hole, goblinId, [
      attackTargetSpatialFact(
        fighterId,
        goblinId,
        hole.attack.selection,
        movementFeet(15),
      ),
      noEnemyNear(attack),
      landingFact(attack),
    ]);
    requireHole(releaseWith([target]), "attackRoll");

    const otherTargetId = combatantId("thrown-release-other-target");
    expect(releaseWith([{ ...target, value: otherTargetId }])).toMatchObject({
      tag: "invalid",
      message: "Readied target is fixed by the reaction trigger.",
    });
    expect(
      releaseWith([targetFill(hole, goblinId, [landingFact(attack)])]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Fixed-target reaction attacks require an exact attack target distance fact.",
    });
  });

  test("a thrown Dagger whose hit opens a Reaction window is reported by the attack's end", () => {
    const state = battleWithUncannyDodgeTarget();
    const subject = attackSubjectFor(state, "thrown");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const target = targetFill(targetHole, rogueId);
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 20, naturalD20: 10 });
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [target, roll],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the thrown Dagger hit's Reaction window.");
    }
    // The hit is accepted, so the Dagger has left the hand while the window
    // is open; the result that ends the attack reports it.
    expect(
      battleObjectIsOnGround(awaitingReaction.state, fighterId, mainDaggerId),
    ).toBe(true);
    const pending = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    );
    if (pending === null) {
      throw new Error("Expected a pending Reaction decision.");
    }
    const uncannyDodge = reactionModifierChoice(
      pending.choices,
      "rogue_uncanny_dodge",
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: rogueId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: uncannyDodge.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected the damage roll after Uncanny Dodge.");
    }
    expect(
      battleObjectIsOnGround(afterReaction.state, fighterId, mainDaggerId),
    ).toBe(true);
    const completed = requireResolved(
      resolveBattleSubject({
        state: afterReaction.state,
        subject,
        fills: [
          target,
          roll,
          damageRollFill(requireHole(afterReaction, "rolledDice"), 4),
        ],
      }),
    );

    expect(completed.droppedObjects).toEqual([thrownDaggerDrop(subject)]);
    expect(
      battleGroundObjectState(completed.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(THROWN_WEAPON_LANDING_POSITION_FOR_TEST);
  });

  test("a thrown Dagger isn't offered against objects, though the melee Dagger is", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const targetHole = (weaponDelivery: "thrown" | undefined) =>
      requireHole(
        resolveBattleSubject({
          state,
          subject: attackSubjectFor(state, weaponDelivery),
          fills: [],
        }),
        "targetChoice",
      );

    expect(targetHole(undefined).attack?.acceptsObjectTarget).toBe(true);
    expect(targetHole("thrown").attack?.acceptsObjectTarget).toBeUndefined();
  });

  test("a thrown Dagger can't make an Opportunity Attack, but the melee Dagger can", () => {
    const state = battleWithDaggers({
      mainHand: "dagger",
      goblinActsFirst: true,
    });
    const move = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "move",
    } as const satisfies BattleSubject;
    const moveHole = requireHole(
      resolveBattleSubject({ state, subject: move, fills: [] }),
      "movement",
    );
    const provokedBy = (weaponDelivery: "thrown" | undefined) =>
      resolveBattleSubject({
        state,
        subject: move,
        fills: [
          movementFill(moveHole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: fighterId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  attackSubjectFor(state, weaponDelivery),
                ),
              },
            ],
          }),
        ],
      });

    expect(provokedBy("thrown")).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movement Opportunity Attack threat must name a melee attack option.",
    });
    expect(provokedBy(undefined).tag).toBe("needsHoles");
  });

  test("a readied thrown Dagger whose damage roll opens a Reaction window lands by the attack's end", () => {
    const { attack, releaseWith } = withReadiedThrownDagger(
      battleWithCuttingWordsTarget(),
      bardId,
    );
    const target = {
      kind: "targetSpatialFacts" as const,
      holeId: ATTACK_TARGET_HOLE_ID,
      spatialFacts: [
        attackTargetSpatialFact(fighterId, bardId, attack, movementFeet(15)),
        noEnemyNear(attack),
        landingFact(attack),
      ],
    };
    const roll = requireHole(releaseWith([target]), "attackRoll");
    const hit = attackRollFill(roll, { total: 20, naturalD20: 10 });
    const damage = requireHole(releaseWith([target, hit]), "rolledDice");
    const awaitingReaction = releaseWith([
      target,
      hit,
      damageRollFill(damage, 4),
    ]);
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the readied damage roll's Reaction window.");
    }
    expect(awaitingReaction.frontier).toMatchObject({
      kind: "interruptDecision",
      trigger: "attackDamage",
    });
    expect(
      battleObjectIsOnGround(awaitingReaction.state, fighterId, mainDaggerId),
    ).toBe(true);
    const pending = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    );
    if (pending === null) {
      throw new Error("Expected a pending Reaction decision.");
    }
    const cuttingWords = reactionModifierChoice(
      pending.choices,
      cuttingWordsDamageOnlyUnit().id,
      "damageRollReduction",
    );
    const reductionHole = cuttingWords.initialHoles[0];
    if (reductionHole === undefined) {
      throw new Error("Expected the Cutting Words roll.");
    }
    const completed = requireResolved(
      resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          findHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: bardId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: cuttingWords.modifier.procedureRef,
              modifierKind: "damageRollReduction",
              fills: [
                {
                  kind: "rolledDice",
                  holeId: reductionHole.holeId,
                  value: [rolledDiceGroup([3])],
                },
              ],
            },
          },
        ),
      }),
    );

    expect(completed.droppedObjects).toEqual([thrownDaggerDrop(attack)]);
    expect(
      battleGroundObjectState(completed.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(battleTablePositionId("goblin-space"));
  });

  test("a thrown Dagger whose damage opens an after-damage Reaction window is reported once, when the window closes", () => {
    const session = battleWithHellishRebukeTarget();
    const state = session.state;
    const subject = attackSubjectFor(state, "thrown");
    const question = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const defaultTarget = targetFill(question, rebukerId);
    const target: BattleFill = {
      ...defaultTarget,
      spatialFacts: [
        ...(defaultTarget.spatialFacts ?? []),
        ...damageSourceFactsAsAsked(question, {
          nearSourceId: fighterId,
          reactorIds: [rebukerId],
          reactorSeesSource: true,
        }),
      ],
    };
    const roll = attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      { total: 20, naturalD20: 10 },
    );
    const damage = damageRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target, roll] }),
        "rolledDice",
      ),
      3,
    );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [target, roll, damage],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the Hellish Rebuke after-damage window.");
    }

    const declined = requireResolved(
      resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          findHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          { kind: "decline", responderId: rebukerId },
        ),
      }),
    );

    expect(declined.droppedObjects).toEqual([thrownDaggerDrop(subject)]);
    expect(
      battleGroundObjectState(declined.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(THROWN_WEAPON_LANDING_POSITION_FOR_TEST);
  });

  test("the test helper's default landing fact lands at its default position", () => {
    const state = battleWithDaggers({ mainHand: "dagger" });
    const subject = attackSubjectFor(state, "thrown");
    const completed = requireResolved(
      throwToCompletion({ state, subject, facts: [], attackTotal: 2 }),
    );

    expect(
      battleGroundObjectState(completed.state, fighterId, mainDaggerId)
        ?.positionId,
    ).toBe(THROWN_WEAPON_LANDING_POSITION_FOR_TEST);
  });
});

const rogueId = combatantId("thrown-dagger-rogue-target");

/** A fighter with a Dagger, and a Rogue target who can use Uncanny Dodge. */
function battleWithUncannyDodgeTarget(): BattleState {
  return startBattleSessionRight({
    battleId: battleId("battle-thrown-dagger-uncanny-dodge"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: testDaggerAttack(),
        selectedLoadout: {
          weapon: {
            itemId: mainDaggerId,
            unitId: parseSharedUnitId("weapon_dagger"),
            grip: "one_handed",
          },
        },
      }),
      statBlockCreatureInit({ initiative: 15 }),
      characterSeed({
        combatantId: rogueId,
        displayName: "Rogue Target",
        initiative: 10,
        classLevels: [{ className: "rogue", level: 5 }],
        attack: null,
        unitFeatures: [
          characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
            { className: "rogue", level: classLevel(5) },
          ]),
        ],
        characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
      }),
    ],
  }).state;
}

const bardId = combatantId("thrown-dagger-cutting-words-target");

/** A fighter with a Dagger, and a Bard target who acts first and can use Cutting Words on damage. */
function battleWithCuttingWordsTarget(): BattleState {
  const cuttingWords = cuttingWordsDamageOnlyUnit();
  return startBattleSessionRight({
    battleId: battleId("battle-thrown-dagger-cutting-words"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: testDaggerAttack(),
        selectedLoadout: {
          weapon: {
            itemId: mainDaggerId,
            unitId: parseSharedUnitId("weapon_dagger"),
            grip: "one_handed",
          },
        },
      }),
      statBlockCreatureInit({ initiative: 15 }),
      characterSeed({
        combatantId: bardId,
        displayName: "Bard Target",
        initiative: 25,
        classLevels: [{ className: "bard", level: 3 }],
        attack: null,
        resources: [cuttingWordsResource({ unit: cuttingWords })],
        characterUnitRefs: [
          {
            unit: cuttingWords,
            supportProfiles: ["reactionRollOrDamageReduction"],
          },
        ],
      }),
    ],
  }).state;
}

const rebukerId = combatantId("thrown-dagger-hellish-rebuke-target");

/** A fighter with a Dagger, and a target who can cast Hellish Rebuke. */
function battleWithHellishRebukeTarget(): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-thrown-dagger-hellish-rebuke"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: testDaggerAttack(),
        selectedLoadout: {
          weapon: {
            itemId: mainDaggerId,
            unitId: parseSharedUnitId("weapon_dagger"),
            grip: "one_handed",
          },
        },
      }),
      statBlockCreatureInit({ initiative: 15 }),
      characterSeed({
        combatantId: rebukerId,
        displayName: "Hellish Rebuke caster",
        initiative: 10,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("hellish_rebuke")],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      }),
    ],
  });
}

const dartId = battleObjectId("main:weapon_dart");

/** A Wizard holding a Dart, who knows True Strike. */
function dartBattle(
  target: Pick<Parameters<typeof spellBattle>[0], "targetSpellcasting"> = {},
) {
  return spellBattle({
    ...target,
    cantrips: [spellRecord(trueStrikeUnitId)],
    spellSlots: [],
    attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_dart"),
    selectedLoadout: {
      weapon: {
        itemId: dartId,
        unitId: parseSharedUnitId("weapon_dart"),
        grip: "one_handed",
      },
    },
    casterClassLevels: [{ className: "wizard", level: classLevel(5) }],
    casterProficiencyBonus: proficiencyBonus(3),
    casterWeaponProficiencies: [
      { kind: "weapon_category", category: "simple" },
    ],
    targetHp: 20,
    targetMaxHp: 20,
  });
}

function dartTargetFill(holes: readonly BattleHole[]) {
  const hole = requireFixtureHole(holes, "targetChoice");
  expect(hole.attack?.requiresThrownWeaponLanding).toBe(true);
  return attackTargetFill(hole, spellCasterId, spellTargetId, [
    ...thrownWeaponLandingFactsForTest(hole),
  ]);
}

/** The open holes of a Dart attack that still waits on input. */
function dartHoles(result: BattleResolutionResult): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected the Dart attack to need input, got ${result.tag}.`,
    );
  }
  return battleResolutionHolesForTest(result);
}

/** The Dart on the ground, and the result's one report of it. */
function expectDartLandedAndReported(result: BattleResolutionResult) {
  const resolved = requireResolved(result);
  const landed = battleGroundObjectState(resolved.state, spellCasterId, dartId);
  expect(landed?.positionId).toBe(THROWN_WEAPON_LANDING_POSITION_FOR_TEST);
  expect(resolved.droppedObjects).toEqual([
    {
      kind: "objectDropped",
      actorId: spellCasterId,
      objectId: dartId,
      source: landed?.source,
    },
  ]);
}

// SRD 5.2.1 Dart: a Ranged weapon with the Thrown property and no Ammunition,
// so its every attack is a throw.
describe("battle runtime: a thrown Dart", () => {
  test("an Attack action with a Dart needs a landing fact and lands the Dart", () => {
    const session = dartBattle();
    const subject = weaponAttackSubject(session, "Dart");
    const target = dartTargetFill(
      dartHoles(
        resolveBattleSubject({ state: session.state, subject, fills: [] }),
      ),
    );
    const roll = requireFixtureHole(
      dartHoles(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [target],
        }),
      ),
      "attackRoll",
    );
    expectDartLandedAndReported(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [target, attackRollFill(roll, { total: 2, naturalD20: 2 })],
      }),
    );
  });

  test("a True Strike attack with a Dart lands the Dart and reports it", () => {
    const session = dartBattle();
    const act = spellAct({ session, spellId: trueStrikeUnitId });
    const damageType: BattleFill = {
      kind: "damageTypeChoice",
      holeId: requireFixtureHole(act.initialHoles, "damageTypeChoice").holeId,
      value: "radiant",
    };
    const state = session.state;
    const target = dartTargetFill(
      dartHoles(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [damageType],
        }),
      ),
    );
    const roll = attackRollFill(
      requireFixtureHole(
        dartHoles(
          resolveBattleSubject({
            state,
            subject: act.subject,
            fills: [damageType, target],
          }),
        ),
        "attackRoll",
      ),
      { total: 20, naturalD20: 12 },
    );
    const damage = damageRollFillWithGroups(
      requireFixtureHole(
        dartHoles(
          resolveBattleSubject({
            state,
            subject: act.subject,
            fills: [damageType, target, roll],
          }),
        ),
        "rolledDice",
      ),
      [[2], [3]],
    );
    expectDartLandedAndReported(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageType, target, roll, damage],
      }),
    );
  });

  test("a True Strike Dart whose damage opens an after-damage Reaction window is reported once, when the window closes", () => {
    const session = dartBattle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("hellish_rebuke")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const act = spellAct({ session, spellId: trueStrikeUnitId });
    const damageType: BattleFill = {
      kind: "damageTypeChoice",
      holeId: requireFixtureHole(act.initialHoles, "damageTypeChoice").holeId,
      value: "radiant",
    };
    const state = session.state;
    const questions = dartHoles(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageType],
      }),
    );
    const landingTarget = dartTargetFill(questions);
    const target: BattleFill = {
      ...landingTarget,
      spatialFacts: [
        ...(landingTarget.spatialFacts ?? []),
        ...damageSourceFactsAsAsked(
          requireFixtureHole(questions, "targetChoice"),
          {
            nearSourceId: spellCasterId,
            reactorIds: [spellTargetId],
            reactorSeesSource: true,
          },
        ),
      ],
    };
    const roll = attackRollFill(
      requireFixtureHole(
        dartHoles(
          resolveBattleSubject({
            state,
            subject: act.subject,
            fills: [damageType, target],
          }),
        ),
        "attackRoll",
      ),
      { total: 20, naturalD20: 12 },
    );
    const damage = damageRollFillWithGroups(
      requireFixtureHole(
        dartHoles(
          resolveBattleSubject({
            state,
            subject: act.subject,
            fills: [damageType, target, roll],
          }),
        ),
        "rolledDice",
      ),
      [[2], [3]],
    );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [damageType, target, roll, damage],
    });
    expect(
      requireFixtureHole(dartHoles(awaitingReaction), "interruptDecision"),
    ).toBeDefined();
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the Hellish Rebuke after-damage window.");
    }

    expectDartLandedAndReported(
      resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          findHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          { kind: "decline", responderId: spellTargetId },
        ),
      }),
    );
  });
});
