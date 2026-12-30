// The characters and stat blocks of the 36 frozen fights as ordinary battle
// participants. Every number comes from the sheets in
// docs/design/battle-execution/experiments/rule-contract/expectations.
import {
  abilityModifier as armorClassAbilityModifier,
  armorClassDelta,
  defaultArmorClassState,
  loadoutHandUses,
  zeroAbilityModifiers,
} from "@dnd/shared-algebras/armor-class-algebra";
import { statBlockId, unitId as parseUnitId } from "@dnd/shared/game-facts";
import {
  abilityModifier,
  attackBonus,
  characterLevel,
  classLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import type { WeaponProficiency } from "@dnd/surface/surface/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import type { CreatureId } from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/types.ts";
import {
  admittedWeaponMasteryUnitRef,
  battleUnitSupportProfilesForUnit,
  characterSeed,
  combatantId,
  huntersPreyUnitRef,
  requireNonSwarmStatBlockRecordForTest,
  spellRecord,
  statBlockCatalog,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  testLibraryWeaponAttack,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { infernalTiefling } from "./infernal-tiefling.test-support.ts";
import { magicInitiateShieldForTest } from "./magic-initiate-shield.test-support.ts";
import { parseSupportedUnitFeatureProfile } from "./unit-feature-support.ts";

type Seed = Parameters<typeof characterSeed>[0];
type Scores = Parameters<typeof testCharacterD20Statistics>[0];
type ClassName = NonNullable<Seed["classLevels"]>[number]["className"];
type Spellcasting = NonNullable<Seed["spellcasting"]>;
type Slots = Spellcasting["spellSlots"];
export type Participant =
  | ReturnType<typeof characterSeed>
  | ReturnType<typeof statBlockCreatureInit>;

/** What a scene's `start` says of a creature, and how its lists are ordered. */
export type SheetInput = {
  /** Without it, the maximum. */
  readonly hp: number | undefined;
  readonly tempHp: number;
  readonly initiative: number;
  /** Every list on the sheet in the opposite order. */
  readonly reversed: boolean;
};
/** What the scene needs of one creature beyond its sheet. */
export type Loadout = {
  readonly weapon?: "greatsword" | "warhammer" | "longsword";
  /** Spells to cast before the scene, with exactly the slots they take. */
  readonly spells?: readonly string[];
  readonly cantrips?: readonly string[];
  readonly slots?: Slots;
};

const PROFICIENCIES = [
  { kind: "weapon_category", category: "simple" },
  { kind: "weapon_category", category: "martial" },
] satisfies readonly WeaponProficiency[];

type Armor = {
  readonly category: "light" | "medium" | "none";
  readonly base: number;
  /** The Dexterity modifier. */
  readonly dex: number;
  readonly shield?: true;
  /** The Defense fighting style. */
  readonly defense?: true;
};

type Character = {
  readonly className: ClassName;
  readonly level: number;
  readonly maxHp: number;
  readonly scores: Scores;
  readonly armor: Armor;
  readonly weapon?: Wielded;
  readonly offHand?: Wielded;
  readonly masteries?: readonly {
    readonly weapon: string;
    readonly mastery: string;
  }[];
  /** Units on the sheet that Battle admits. */
  readonly units?: readonly string[];
  readonly horde?: true;
  readonly spellcasting?: Spellcasting;
  readonly resources?: Seed["resources"];
  readonly refs?: Seed["characterUnitRefs"];
};
type Wielded = {
  readonly unit: string;
  readonly toHit: number;
  readonly modifier: number;
  readonly ability: "str" | "dex";
};

const inOrder = <Item>(
  items: readonly Item[],
  { reversed }: SheetInput,
): readonly Item[] => (reversed ? [...items].reverse() : items);

function armorClassOf({ category, base, dex, shield, defense }: Armor) {
  const state = defaultArmorClassState();
  return {
    ...state,
    abilityModifiers: {
      ...zeroAbilityModifiers(),
      dex: armorClassAbilityModifier(dex),
    },
    ...(category === "none"
      ? {}
      : {
          base: {
            kind: "armor" as const,
            category,
            formula:
              category === "light"
                ? { kind: "light_dex" as const, base }
                : { kind: "medium_dex_max_2" as const, base },
          },
        }),
    bonuses: [
      ...(shield === undefined
        ? []
        : [
            {
              kind: "shield" as const,
              bonus: armorClassDelta(2),
              handUse: "shield" as const,
              trainingRequired: "shield" as const,
            },
          ]),
      ...(defense === undefined
        ? []
        : [
            {
              kind: "wearing_armor" as const,
              bonus: armorClassDelta(1),
              categories: ["light", "medium", "heavy"] as const,
              sourceUnitId: "feat_defense",
            },
          ]),
    ],
    armorTraining: new Set(["light", "medium", "shield"] as const),
  };
}

const wield = ({ unit, toHit, modifier, ability }: Wielded) => ({
  ...testLibraryWeaponAttack(unit, abilityModifier(modifier)),
  ability,
  attackBonus: attackBonus(toHit),
});

function character(id: CreatureId, input: SheetInput, sheet: Character) {
  const levels = [
    { className: sheet.className, level: classLevel(sheet.level) },
  ] as const;
  const weapon = sheet.weapon === undefined ? null : wield(sheet.weapon);
  const offHand =
    sheet.offHand === undefined
      ? undefined
      : {
          ...wield(sheet.offHand),
          weaponObjectId: battleObjectId(`off:${sheet.offHand.unit}`),
        };
  const units = (sheet.units ?? []).map((unit) =>
    unitLibrary.requireUnit(unit),
  );
  const twoHanded = weapon?.weapon.properties.some(
    ({ kind }) => kind === "two_handed",
  );
  const shield =
    sheet.armor.shield === true
      ? {
          shield: {
            itemId: battleObjectId(`${id}:shield`),
            unitId: parseUnitId("equipment_shield"),
          },
        }
      : {};
  const seed = characterSeed({
    combatantId: combatantId(id),
    displayName: id,
    initiative: input.initiative,
    currentHp: input.hp ?? sheet.maxHp,
    maxHp: sheet.maxHp,
    tempHp: input.tempHp,
    classLevels: levels,
    d20Statistics: testCharacterD20Statistics(sheet.scores),
    armorClass: {
      ...armorClassOf(sheet.armor),
      ...loadoutHandUses({
        holdsShield: sheet.armor.shield === true,
        holdsOffHandWeapon: offHand !== undefined,
        mainWeaponGrip:
          weapon === null
            ? undefined
            : twoHanded === true
              ? "two_handed"
              : "one_handed",
      }),
    },
    attack: weapon,
    ...(weapon === null ? { selectedLoadout: shield } : {}),
    ...(weapon === null || offHand === undefined
      ? {}
      : {
          offHandAttack: offHand,
          selectedLoadout: {
            weapon: {
              itemId: weapon.weaponObjectId,
              unitId: weapon.weapon.weaponUnitId,
              grip: "one_handed" as const,
            },
            offHandWeapon: {
              itemId: offHand.weaponObjectId,
              unitId: offHand.weapon.weaponUnitId,
            },
          },
        }),
    weaponMasteries: inOrder(sheet.masteries ?? [], input).map((mastery) => ({
      weaponUnitId: parseUnitId(mastery.weapon),
    })),
    characterUnitRefs: inOrder(
      [
        ...(sheet.masteries ?? []).map(({ mastery }) =>
          admittedWeaponMasteryUnitRef(mastery),
        ),
        ...units.map((unit) => ({
          unit,
          supportProfiles: Result.getOrThrow(
            battleUnitSupportProfilesForUnit({ unit, classLevels: levels }),
          ),
        })),
        ...(sheet.horde === true ? [huntersPreyUnitRef("hordeBreaker")] : []),
        ...(sheet.refs ?? []),
      ],
      input,
    ),
    unitFeatures: inOrder(
      units.flatMap((unit) => {
        // A character's sheet gives a feat as a Unit only.
        if (unit.kind === "feat") return [];
        const feature = parseSupportedUnitFeatureProfile(unit, levels);
        return feature === null ? [] : [feature];
      }),
      input,
    ),
    ...(sheet.resources === undefined
      ? {}
      : { resources: inOrder(sheet.resources, input) }),
    ...(sheet.spellcasting === undefined
      ? {}
      : {
          spellcasting: {
            ...sheet.spellcasting,
            preparedSpells: inOrder(sheet.spellcasting.preparedSpells, input),
          },
        }),
  });
  return {
    ...seed,
    creatureInit: { ...seed.creatureInit, weaponProficiencies: PROFICIENCIES },
  };
}

function casterOf(
  className: ClassName,
  level: number,
  modifier: number,
  { spells = [], cantrips = [], slots = [] }: Loadout,
): Spellcasting {
  return {
    ...wizardSpellcasting({
      className,
      cantrips: cantrips.map((id) => spellRecord(id)),
      preparedSpells: spells.map((id) => spellRecord(id)),
      spellSlots: slots,
    }),
    spellcastingSource: {
      tag: "classSpellcasting",
      className,
      abilityModifier: abilityModifier(modifier),
    },
    proficiencyBonus: proficiencyBonusForCharacterLevel(characterLevel(level)),
  };
}

function statBlock(
  id: CreatureId,
  block: "tough" | "goblin_boss",
  { hp, tempHp, initiative }: SheetInput,
) {
  const record = requireNonSwarmStatBlockRecordForTest(
    assertStatBlockForTest(
      statBlockCatalog,
      statBlockId(`stat_block_${block}`),
    ),
  );
  const { size } = record.statBlock;
  return statBlockCreatureInit({
    combatantId: combatantId(id),
    // A Tough is "Medium or Small". The GM picks Medium.
    statBlock:
      typeof size === "object"
        ? { ...record, statBlock: { ...record.statBlock, size: "medium" } }
        : record,
    initiative,
    ...(hp === undefined ? {} : { currentHp: hp }),
    tempHp,
  });
}

const clericSheet = {
  className: "cleric",
  level: 5,
  maxHp: 38,
  scores: { str: 14, dex: 10, con: 14, int: 8, wis: 18, cha: 13 },
  armor: { category: "medium", base: 14, dex: 0, shield: true },
} as const satisfies Character;

const wizardSheet = {
  className: "wizard",
  level: 5,
  maxHp: 32,
  scores: { str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
  armor: { category: "none", base: 10, dex: 2 },
} as const satisfies Character;

/** Class features and feats that Battle admits and that a scene could meet. */
const thiefUnits = [
  "rogue_uncanny_dodge",
  "rogue_sneak_attack",
  "rogue_cunning_action",
  "rogue_steady_aim",
  "rogue_fast_hands",
] as const;

const attackerWeapons = {
  greatsword: { unit: "weapon_greatsword", mastery: "mastery_graze" },
  warhammer: { unit: "weapon_warhammer", mastery: "mastery_push" },
} as const;

function rogue(input: SheetInput, nick: boolean) {
  const shield = magicInitiateShieldForTest();
  const finesse = { toHit: 7, modifier: 4, ability: "dex" } as const;
  return character("rogue", input, {
    className: "rogue",
    level: 5,
    maxHp: 43,
    scores: { str: 8, dex: 18, con: 16, int: 13, wis: 12, cha: 10 },
    armor: { category: "light", base: 12, dex: 4 },
    ...(nick
      ? {
          weapon: { unit: "weapon_scimitar", ...finesse },
          offHand: { unit: "weapon_dagger", ...finesse },
          masteries: [
            { weapon: "weapon_scimitar", mastery: "mastery_nick" },
            { weapon: "weapon_dagger", mastery: "mastery_nick" },
          ],
        }
      : { weapon: { unit: "weapon_shortsword", ...finesse } }),
    units: thiefUnits,
    resources: shield.resources,
    refs: shield.characterUnitRefs,
    spellcasting: shield.spellcasting,
  });
}

function attacker(input: SheetInput, { weapon = "greatsword" }: Loadout) {
  if (weapon === "longsword")
    throw new Error("The Ranger has no Longsword in any scene.");
  const wielded = attackerWeapons[weapon];
  return character("attacker", input, {
    className: "ranger",
    level: 5,
    maxHp: 54,
    scores: { str: 17, dex: 14, con: 16, int: 10, wis: 12, cha: 8 },
    armor: { category: "medium", base: 14, dex: 2, defense: true },
    weapon: { unit: wielded.unit, toHit: 6, modifier: 3, ability: "str" },
    masteries: Object.values(attackerWeapons).map(({ unit, mastery }) => ({
      weapon: unit,
      mastery,
    })),
    units: ["ranger_extra_attack"],
    horde: true,
  });
}

function tieflingCleric(input: SheetInput, loadout: Loadout) {
  // The legacy also gives Darkness at level 5. No scene casts it.
  const legacy = infernalTiefling([]);
  const darkness = spellRecord("darkness");
  const own = casterOf("cleric", 5, 4, loadout);
  return character("tieflingCleric", input, {
    ...clericSheet,
    spellcasting: {
      ...own,
      spellAccesses: legacy.spellcasting.spellAccesses.map((access) =>
        "alwaysPreparedSpells" in access
          ? {
              ...access,
              spellcastingAbilityModifier: 4,
              alwaysPreparedSpells: [...access.alwaysPreparedSpells, darkness],
            }
          : access,
      ),
    },
    resources: (legacy.characterUnitRefs ?? []).flatMap(({ unit }) =>
      [spellRecord("hellish_rebuke"), darkness].map((spell) => ({
        unit,
        spellAccessFreeCast: { spellId: spell.id, count: 1 as const },
        usesRemaining: 1,
      })),
    ),
    refs: legacy.characterUnitRefs,
  });
}

/** The participant that a frozen sheet describes. */
export function participant(
  id: CreatureId,
  input: SheetInput,
  loadout: Loadout,
  sceneId: string,
): Participant {
  const wizard = (creature: CreatureId, level = 5, maxHp = 32) =>
    character(creature, input, {
      ...wizardSheet,
      level,
      maxHp,
      spellcasting: casterOf("wizard", level, 4, loadout),
    });
  const cleric = (creature: CreatureId, more: Partial<Character> = {}) =>
    character(creature, input, {
      ...clericSheet,
      spellcasting: casterOf("cleric", 5, 4, loadout),
      ...more,
    });
  switch (id) {
    case "rogue":
      return rogue(input, sceneId === "nick-keeps-the-bonus-action");
    case "attacker":
      return attacker(input, loadout);
    case "tough":
      return statBlock(id, "tough", input);
    case "goblinBoss":
      return statBlock(id, "goblin_boss", input);
    case "cleric":
    case "blesser":
      return cleric(id);
    case "orcCleric":
      return cleric(id, {
        resources: [
          { unit: unitLibrary.requireUnit("orc_relentless_endurance") },
        ],
      });
    case "tieflingCleric":
      return tieflingCleric(input, loadout);
    case "wizard":
      return sceneId === "fire-shield-outlives-its-caster"
        ? wizard(id, 7, 44)
        : wizard(id);
    case "enemyWizard":
    case "rescuer":
    case "holder":
      return wizard(id);
    case "warlock":
      return character(id, input, {
        className: "warlock",
        level: 2,
        maxHp: 17,
        scores: { str: 8, dex: 14, con: 14, int: 10, wis: 12, cha: 16 },
        armor: { category: "light", base: 11, dex: 2 },
        spellcasting: casterOf("warlock", 2, 3, loadout),
      });
    case "fighter":
      return character(id, input, {
        className: "fighter",
        level: 1,
        maxHp: 12,
        scores: { str: 17, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
        armor: { category: "medium", base: 14, dex: 1 },
        weapon: {
          unit: `weapon_${loadout.weapon ?? "greatsword"}`,
          toHit: 5,
          modifier: 3,
          ability: "str",
        },
        units: ["feat_savage_attacker", "feat_great_weapon_fighting"],
      });
    case "allyOne":
    case "allyTwo":
      return character(id, input, {
        className: "fighter",
        level: 2,
        maxHp: 20,
        scores: { str: 16, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
        armor: { category: "medium", base: 14, dex: 1 },
      });
  }
}
