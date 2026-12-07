import { Option } from "effect";
import { expect, test } from "vitest";
import {
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  snapshotBattle,
  type BattleFill,
} from "@dnd/battle-runtime";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  progressionClassPath,
  type CreationHole,
} from "@dnd/character-creation-runtime";
import {
  DEFAULT_MAX_FILL_PASSES,
  manifestFixtureOptionIds,
  requireAcceptedBatch,
  supportedFillForHole,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId, type UnitId } from "@dnd/shared/game-facts";
import {
  decodeMasteryRecordSync,
  decodeWeaponRecordSync,
} from "@dnd/surface/surface/schema";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import {
  attackDamageUsesDecided,
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  ordinaryAttackDamageFills,
  requireCombatant,
  requireHole,
  requireResolved,
  requireSuccess,
  srdStatBlock,
  unitFeatureDecisionFill,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const bladeId = unitId("synthetic_weapon_sweep_blade");
const twinId = unitId("synthetic_weapon_sweep_twin");
const sweepId = unitId("synthetic_mastery_sweep");
const fighterId = combatantId("synthetic-cleave-fighter");
const primaryId = combatantId("synthetic-cleave-primary");
const secondId = combatantId("synthetic-cleave-second");

function sweepCatalog(): UnitCatalog {
  const weapon = unitLibrary.requireUnit("weapon_longsword");
  const mastery = unitLibrary.requireUnit("mastery_cleave");
  if (weapon.kind !== "weapon" || mastery.kind !== "mastery") {
    throw new Error("Expected the SRD weapon and mastery fixture shapes.");
  }

  const provenance = {
    kind: "synthetic-test",
    section: "synthetic Cleave SDK witness",
  };
  const sweep = decodeMasteryRecordSync({
    ...mastery,
    id: sweepId,
    name: "Synthetic Sweep",
    provenance,
  });
  const weapons = [
    { id: bladeId, name: "Synthetic Sweep Blade" },
    { id: twinId, name: "Synthetic Sweep Twin" },
  ].map((identity) =>
    decodeWeaponRecordSync({
      ...weapon,
      ...identity,
      properties: [],
      masteryUnitId: sweep.id,
      provenance,
    }),
  );
  const units = [sweep, ...weapons];
  const findFixtureUnit = (id: string) => units.find((unit) => unit.id === id);

  return {
    getUnit: (id) =>
      Option.orElse(Option.fromNullishOr(findFixtureUnit(id)), () =>
        unitLibrary.getUnit(id),
      ),
    listUnits: () => [...unitLibrary.listUnits(), ...units],
    requireUnit: (id) => findFixtureUnit(id) ?? unitLibrary.requireUnit(id),
  };
}

function fighterBuild(catalog: UnitCatalog): FixtureBuild {
  const profile = CHARACTER_CREATION_SUPPORT_PROFILE;
  const supportProfile = {
    ...profile,
    unitOptionIdsByChoiceKey: {
      ...profile.unitOptionIdsByChoiceKey,
      weapon_mastery_options: [
        ...(profile.unitOptionIdsByChoiceKey.weapon_mastery_options ?? []),
        creationChoiceOptionId(bladeId),
      ],
    },
    purchasableEquipmentUnitIds: [
      ...profile.purchasableEquipmentUnitIds,
      bladeId,
      twinId,
    ],
  };
  const classPath = progressionClassPath(
    testProgression(catalog, unitId("class_fighter"), 1),
  );
  const context = { unitLibrary: catalog, supportProfile };
  const fillForHole = (hole: CreationHole) => {
    if (hole.kind === "choice" && hole.source.tag === "unitChoice") {
      const { choiceKey } = hole.source;
      const selection =
        choiceKey === "weapon_mastery_options"
          ? [bladeId, "weapon_longsword", "weapon_spear"]
          : choiceKey === "equipment_purchase"
            ? [bladeId, twinId]
            : undefined;
      if (selection !== undefined) {
        const optionIds = selection.map(creationChoiceOptionId);
        expect(hole.options.map(({ optionId }) => optionId)).toEqual(
          expect.arrayContaining(optionIds),
        );
        return { kind: "choice" as const, holeId: hole.holeId, optionIds };
      }
    }
    return supportedFillForHole({
      hole,
      classPath,
      fixtureOptionIds: (source) =>
        source.unitId === "fighter_fighting_style"
          ? [creationChoiceOptionId("defense")]
          : manifestFixtureOptionIds(source),
    });
  };

  let draft = createCharacterDraft(context);
  for (let pass = 0; pass < DEFAULT_MAX_FILL_PASSES; pass += 1) {
    const holes = discoverCreationHoles({ ...context, draft });
    if (holes.length === 0) break;

    const fills = holes.map(fillForHole);
    draft = requireAcceptedBatch(
      fillCreationHoles({
        ...context,
        draft,
        expectedRevision: draft.revision,
        fills,
      }),
    );
  }
  const result = finalizeCharacterDraft({ ...context, draft });
  if (result.tag !== "ready") {
    throw new Error(`Expected a finalized Fighter: ${JSON.stringify(result)}`);
  }
  return result.build;
}

function mainHandItemId(weaponId: UnitId) {
  return characterEquipmentItemId({
    slot: "main",
    unitId: requireSuccess(characterEquipmentItemUnitId(weaponId)),
  });
}

function primaryAttack(
  build: FixtureBuild,
  catalog: UnitCatalog,
  weaponId: UnitId,
) {
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: {
        weapon: { itemId: mainHandItemId(weaponId), grip: "one_handed" },
      },
      unitLibrary: catalog,
    }),
  );
  const fighter = characterSheet({
    characterIdText: "synthetic-cleave-fighter",
    combatantId: fighterId,
    build: { ...build, equipment: { ...build.equipment, loadout } },
    initiative: 20,
    unitLibrary: catalog,
  });
  const goblin = srdStatBlock(statBlockId("stat_block_goblin_warrior"));
  const session = battleSessionFromSheets({
    battleIdText: `battle:${weaponId}`,
    characters: [fighter],
    monsters: [
      monsterBattleInput(primaryId, 10, goblin),
      monsterBattleInput(secondId, 9, goblin),
    ],
  });
  const { state } = session;
  const actor = snapshotBattle(state).combatants.find(
    ({ combatantId }) => combatantId === fighterId,
  );
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected the Fighter's admitted attack execution.");
  }
  const { attackProcedureRef } = actor.origin.attackExecution;
  const attacks = discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "action" &&
    subject.action === "attack" &&
    subject.attackAbility !== undefined &&
    subject.actorId === fighterId &&
    subject.procedureRef === attackProcedureRef &&
    subject.weaponChange === undefined &&
    subject.weaponDelivery === undefined
      ? [subject]
      : [],
  );
  expect(attacks).toHaveLength(1);
  const [subject] = attacks;
  if (subject === undefined) {
    throw new Error("Expected an ordinary attack with the equipped weapon.");
  }
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = requireHole(resolve([]), "targetChoice");
  const selection = target.attack?.selection;
  if (selection === undefined) {
    throw new Error("Expected a discovered weapon attack selection.");
  }
  const targetFill = attackTargetFill(target, fighterId, primaryId, selection);
  const roll = requireHole(resolve([targetFill]), "attackRoll");
  if (!("attack" in roll)) {
    throw new Error("Expected an ordinary weapon attack roll.");
  }
  const hit = { naturalD20: 15, total: 15 + roll.attackBonus };
  const { fills: prefixFills, damage } = attackDamageUsesDecided({
    state,
    subject,
    prefixFills: [targetFill, attackRollFill(roll, hit)],
  });
  const fills = ordinaryAttackDamageFills({
    state,
    subject,
    prefixFills,
    damage,
    damageDice: [[1]],
  });
  return { state, resolve, fills, selection, roll };
}

test("a Fighter's synthetic Cleave uses the selected weapon and an eligible second creature", () => {
  const catalog = sweepCatalog();
  const build = fighterBuild(catalog);
  expect(build.equipment.owned).toEqual(
    expect.arrayContaining(
      [bladeId, twinId].map((id) => ({
        kind: "catalogItem",
        itemId: mainHandItemId(id),
        quantity: 1,
      })),
    ),
  );
  expect(
    build.features.filter(
      (feature) =>
        feature.kind === "selectedClassChoice" &&
        (feature.unitId === bladeId || feature.unitId === twinId),
    ),
  ).toEqual([
    expect.objectContaining({
      kind: "selectedClassChoice",
      selectedFromUnitId: "fighter_weapon_mastery",
      unitId: bladeId,
    }),
  ]);

  const blade = primaryAttack(build, catalog, bladeId);
  const twin = primaryAttack(build, catalog, twinId);
  expect(blade.roll.attack).toMatchObject({
    kind: "weapon",
    weapon: { weaponUnitId: bladeId, masteryProperty: "cleave" },
  });
  expect(twin.roll.attack).toMatchObject({
    kind: "weapon",
    weapon: { weaponUnitId: twinId },
  });
  expect(twin.roll.attack).not.toHaveProperty("weapon.masteryProperty");
  expect(twin.selection.procedureRef).not.toBe(blade.selection.procedureRef);
  const twinResult = requireResolved(twin.resolve(twin.fills));
  const twinPrimaryHp = requireCombatant(twin.state, primaryId).hp;
  const twinSecondaryHp = requireCombatant(twin.state, secondId).hp;
  expect(requireCombatant(twinResult.state, primaryId).hp).toBe(
    twinPrimaryHp - 4,
  );
  expect(requireCombatant(twinResult.state, secondId).hp).toBe(twinSecondaryHp);
  expect(
    twinResult.state.currentTurnResources
      .weaponMasteryCleaveAttackersUsedThisTurn,
  ).toEqual([]);

  const decision = requireHole(
    blade.resolve(blade.fills),
    "unitFeatureDecision",
  );
  expect(decision).toMatchObject({
    label: "Use Cleave",
    choices: ["use", "decline"],
  });
  const bladePrimaryHp = requireCombatant(blade.state, primaryId).hp;
  const bladeSecondaryHp = requireCombatant(blade.state, secondId).hp;
  const declined = requireResolved(
    blade.resolve([
      ...blade.fills,
      unitFeatureDecisionFill(decision, "decline"),
    ]),
  );
  expect(requireCombatant(declined.state, primaryId).hp).toBe(
    bladePrimaryHp - 4,
  );
  expect(requireCombatant(declined.state, secondId).hp).toBe(bladeSecondaryHp);

  const useFills = [...blade.fills, unitFeatureDecisionFill(decision, "use")];
  const target = requireHole(blade.resolve(useFills), "targetChoice");
  expect(target.choices).toEqual([secondId]);
  const adjacency = {
    kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
    attackerId: fighterId,
    firstTargetId: primaryId,
    secondTargetId: secondId,
  } as const;

  expect(
    blade.resolve([
      ...useFills,
      attackTargetFill(target, fighterId, secondId, twin.selection, [
        adjacency,
      ]),
    ]),
  ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  expect(
    blade.resolve([
      ...useFills,
      attackTargetFill(target, fighterId, secondId, blade.selection),
    ]),
  ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

  const targetFills = [
    ...useFills,
    attackTargetFill(target, fighterId, secondId, blade.selection, [adjacency]),
  ];
  const roll = requireHole(blade.resolve(targetFills), "attackRoll");
  expect(roll).toMatchObject({
    label: "Cleave attack roll",
    attack: {
      kind: "weapon",
      weapon: { weaponUnitId: bladeId },
    },
  });
  const hitFills = [
    ...targetFills,
    attackRollFill(roll, { naturalD20: 15, total: 15 + roll.attackBonus }),
  ];
  const damage = requireHole(blade.resolve(hitFills), "rolledDice");
  const result = requireResolved(
    blade.resolve([...hitFills, damageRollFillWithGroups(damage, [[4]])]),
  );
  expect(requireCombatant(result.state, primaryId).hp).toBe(bladePrimaryHp - 4);
  expect(requireCombatant(result.state, secondId).hp).toBe(
    bladeSecondaryHp - 4,
  );
  expect(
    result.state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
  ).toEqual([fighterId]);
});
