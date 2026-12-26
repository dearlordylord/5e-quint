// The Mastery Property battles shared by the identity table and the route replay.
import {
  admittedWeaponMasterySupportProfile,
  battleResolutionHolesForTest,
} from "./battle-runtime.test-support.ts";
import {
  unitId as parseSharedUnitId,
  type UnitId,
} from "@dnd/shared/game-facts";
import { characterAttackSubjectForTest } from "./battle-runtime.test-support.ts";
import { admitResolvedCharacterWeaponAttackExecutionWeapon } from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { Result } from "effect";
import {
  defaultArmorClassState,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  abilityModifier,
  attackBonus,
  DieRollResult,
  Hp,
  movementFeet,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  resolveWeaponMasteryReference,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  startBattle,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

export const attackerId = combatantId("weapon-mastery-property-attacker");

export const primaryTargetId = combatantId(
  "weapon-mastery-property-primary-target",
);

export const secondTargetId = combatantId(
  "weapon-mastery-property-second-target",
);

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("Weapon Mastery selected identity Unit catalog must build.");
}

export const unitLibrary = unitCatalogResult.catalog;

export const weaponMasteryPropertyScenarios = {
  mastery_sap: {
    attackName: "Longsword",
    weaponUnitId: "weapon_longsword",
    grip: "one_handed",
  },
  mastery_topple: {
    attackName: "Quarterstaff",
    weaponUnitId: "weapon_quarterstaff",
    grip: "one_handed",
  },
  mastery_cleave: {
    attackName: "Greataxe",
    weaponUnitId: "weapon_greataxe",
    grip: "two_handed",
  },
} as const;

export type WeaponMasteryPropertyUnitId =
  keyof typeof weaponMasteryPropertyScenarios;

export function weaponMasteryBattle(
  unitId: WeaponMasteryPropertyUnitId,
): BattleState {
  return startBattleRight({
    battleId: battleId(`battle-runtime-mbt-${unitId}`),
    combatants: [
      weaponMasteryAttackerInit(unitId),
      targetCreatureInit(primaryTargetId, "Primary Target", 10),
      targetCreatureInit(secondTargetId, "Second Target", 9),
    ],
  });
}

function weaponMasteryAttackerInit(
  unitId: WeaponMasteryPropertyUnitId,
): BattleCreatureInit {
  const scenario = weaponMasteryPropertyScenarios[unitId];
  return {
    combatantId: attackerId,
    displayName: "Mastery Property Fighter",
    initiative: initiativeScore(20),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`character:${unitId}`),
      characterUnitRefs: [
        {
          unit: unitLibrary.requireUnit(scenario.weaponUnitId),
          supportProfiles: [],
        },
        {
          unit: unitLibrary.requireUnit(unitId),
          supportProfiles: [admittedWeaponMasterySupportProfile(unitId)],
        },
      ],
      weaponMasteries: [
        { weaponUnitId: parseSharedUnitId(scenario.weaponUnitId) },
      ],
      classLevels: [{ className: "fighter", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16 }),
      armorClass: {
        ...defaultArmorClassState(),
        ...loadoutHandUses({
          holdsShield: false,
          holdsOffHandWeapon: false,
          mainWeaponGrip: scenario.grip,
        }),
      },
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {
        weapon: {
          itemId: battleObjectId(`main:${scenario.weaponUnitId}`),
          unitId: parseSharedUnitId(scenario.weaponUnitId),
          grip: scenario.grip,
        },
      },
      attack: weaponAttack(scenario.weaponUnitId, [
        { weaponUnitId: parseSharedUnitId(scenario.weaponUnitId) },
      ]),
      unarmedStrike: baseUnarmedStrike(),
    },
  };
}

function targetCreatureInit(
  combatantIdValue: CombatantId,
  displayName: string,
  initiative: number,
): BattleCreatureInit {
  return {
    combatantId: combatantIdValue,
    displayName,
    initiative: initiativeScore(initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`character:${combatantIdValue}`),
      characterUnitRefs: [],
      classLevels: [{ className: "fighter", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16 }),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(13),
      maxHp: Hp(13),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: baseUnarmedStrike(),
    },
  };
}

function weaponAttack(
  weaponUnitId: (typeof weaponMasteryPropertyScenarios)[WeaponMasteryPropertyUnitId]["weaponUnitId"],
  weaponMasteries: readonly { readonly weaponUnitId: UnitId }[],
): NonNullable<
  Extract<CharacterBattleCreatureInit, { readonly kind: "character" }>["attack"]
> {
  const weapon = unitLibrary.requireUnit(weaponUnitId);
  if (weapon.kind !== "weapon") {
    throw new Error(`Expected ${weaponUnitId} weapon Unit.`);
  }
  const resolution = Result.getOrThrow(
    resolveWeaponMasteryReference(weapon, unitLibrary),
  );
  return {
    kind: "weapon",
    ...Result.getOrThrow(
      admitResolvedCharacterWeaponAttackExecutionWeapon(
        resolution,
        battleObjectId(`main:${weapon.id}`),
        weaponMasteries,
      ),
    ),
    ability: "str",
    abilityModifier: abilityModifier(3),
  };
}

function baseUnarmedStrike(): Extract<
  CharacterBattleCreatureInit,
  { readonly kind: "character" }
>["unarmedStrike"] {
  return {
    kind: "unarmedStrike",
    effect: {
      kind: "damage",
      damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
    },
    attackAbility: "str",
    attackAbilityModifier: abilityModifier(3),
    attackBonus: attackBonus(5),
    damageAbilityModifier: abilityModifier(3),
  };
}

export function attackSubject(
  state: BattleState,
  attackName: string,
): Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
> {
  return characterAttackSubjectForTest(state, attackerId, attackName);
}

export function attackAct(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
): ReturnType<typeof discoverBattleActCandidates>[number] {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === subject.actorId &&
      candidate.subject.procedureRef === subject.procedureRef,
  );
  if (act == null) {
    throw new Error("Expected attack act for admitted procedure reference.");
  }
  return act;
}

export function requireHole(
  resultOrHoles: BattleResolutionResult | readonly BattleHole[],
  kind: BattleHole["kind"],
): BattleHole {
  const holes: readonly BattleHole[] =
    "tag" in resultOrHoles
      ? resultOrHoles.tag === "needsHoles"
        ? battleResolutionHolesForTest(resultOrHoles)
        : []
      : resultOrHoles;
  const hole = holes.find((candidate) => candidate.kind === kind);
  if (hole == null) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function attackRollFill(
  hole: BattleHole,
  value: { readonly total: number; readonly naturalD20: number },
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  return {
    kind: "attackRoll",
    holeId: hole.holeId,
    value: {
      total: value.total,
      d20TestRoll: {
        tag: "single",
        naturalD20: DieRollResult(value.naturalD20),
      },
    },
  };
}

export function damageRollFill(
  hole: BattleHole,
  value: number,
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(value)] }],
  };
}

export function savingThrowOutcomeFill(
  hole: BattleHole,
  targetId: CombatantId,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes: [{ targetId, succeeded, withoutRoll: true as const }] },
  };
}

export function unitFeatureDecisionFill(
  hole: BattleHole,
  value: "use" | "decline",
): Extract<BattleFill, { readonly kind: "unitFeatureDecision" }> {
  return {
    kind: "unitFeatureDecision",
    holeId: hole.holeId,
    value,
  };
}

function startBattleRight(
  input: Parameters<typeof startBattle>[0],
): BattleState {
  const result = startBattle(input);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}
