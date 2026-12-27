// RAW: .references/srd-5.2.1/classes.md:6008, Oath of Devotion Spells: "when
// you reach a Paladin level specified in the Oath of Devotion Spells table, you
// thereafter always have the listed spells prepared" (table at :6010-6041).
// classes.md:2970, Life Domain Spells: "When you reach a Cleric level specified
// in the Life Domain Spells table, you thereafter always have the listed spells
// prepared" (table at :2972-2999). Draconic Spells (:8641) and Fiend Spells
// (:9751) state the same rule.
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { spellBattleSupport } from "@dnd/battle-runtime/consumer-protocol";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import { spellTargetFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { characterBuildClassSpellBattleSupport } from "./character-build-class-spell-battle-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireHoleFromList,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladin = unitId("class_paladin");
const cleric = unitId("class_cleric");

const PALADIN_SPELLS_OUTSIDE_DEVOTION_OATH = [
  "bless",
  "command",
  "cure_wounds",
  "divine_favor",
  "heroism",
  "searing_smite",
  "compelled_duel",
  "wrathful_smite",
  "thunderous_smite",
  "detect_magic",
  "magic_weapon",
  "warding_bond",
  "lesser_restoration",
  "prayer_of_healing",
  "shining_smite",
  "protection_from_poison",
  "gentle_repose",
  "locate_object",
];

const CLERIC_SPELLS_OUTSIDE_LIFE_DOMAIN = [
  "guiding_bolt",
  "healing_word",
  "command",
  "shield_of_faith",
  "sanctuary",
  "inflict_wounds",
  "spiritual_weapon",
  "hold_person",
  "silence",
  "prayer_of_healing",
  "spirit_guardians",
  "dispel_magic",
  "beacon_of_hope",
  "banishment",
  "freedom_of_movement",
  "guardian_of_faith",
  "detect_magic",
  "augury",
  "calm_emotions",
  "warding_bond",
];

function createdBuild(input: {
  readonly classUnitId: typeof paladin;
  readonly subclassId: string;
  readonly level: number;
  readonly chosenSpellIds?: readonly string[];
  readonly library?: UnitCatalog;
  readonly multiclass?: {
    readonly classUnitId: typeof paladin;
    readonly subclassId: string;
    readonly level: number;
  };
}) {
  const library = input.library ?? unitLibrary;
  const spellcastingAbility = input.classUnitId === cleric ? "wis" : "cha";
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:${input.subclassId}-${input.level}`,
      unitLibrary: library,
      progression: createdProgression(library, input),
      ...(input.multiclass === undefined
        ? {
            standardArrayAssignment: {
              str: 14,
              dex: 10,
              con: 13,
              int: 8,
              wis: 12,
              cha: 12,
              [spellcastingAbility]: 15,
            },
          }
        : {}),
      preferredOptionIdsBySource: {
        ...(input.multiclass === undefined
          ? {}
          : {
              [testUnitChoiceSourceKey(
                input.multiclass.classUnitId,
                "class_subclass_choice",
              )]: [creationChoiceOptionId(input.multiclass.subclassId)],
            }),
        [testUnitChoiceSourceKey(input.classUnitId, "class_subclass_choice")]: [
          creationChoiceOptionId(input.subclassId),
        ],
        ...(input.chosenSpellIds === undefined
          ? {}
          : {
              [testUnitChoiceSourceKey(
                input.classUnitId,
                "class_prepared_spell_choices",
              )]: input.chosenSpellIds.map(creationChoiceOptionId),
            }),
      },
    }),
    unitLibrary: library,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

function createdProgression(
  library: UnitCatalog,
  input: Parameters<typeof createdBuild>[0],
) {
  const first = testProgression(library, input.classUnitId, input.level);
  if (input.multiclass === undefined) return first;
  const { classUnitId, level } = input.multiclass;
  return {
    ...first,
    advancements: [
      ...first.advancements,
      ...testProgression(library, classUnitId, level + 1).advancements,
    ],
  };
}

function chosenSpellIds(build: ReturnType<typeof createdBuild>) {
  return build.spellcasting?.sources.flatMap((source) => source.preparedSpells);
}

function enterBattle(
  id: CombatantId,
  build: ReturnType<typeof createdBuild>,
  library?: UnitCatalog,
) {
  const hero = characterSheet({
    characterIdText: `character:${id}`,
    combatantId: id,
    build,
    initiative: 20,
    ...(library === undefined ? {} : { unitLibrary: library }),
  });
  const session = battleSessionFromSheets({
    battleIdText: `battle:${id}`,
    characters: [hero],
    monsters: [
      monsterBattleInput(
        combatantId(`ogre:${id}`),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  return { hero, session };
}

function spellOffers(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return invocation === undefined ? [] : [{ act, invocation }];
  });
}

function slotOfferSpellIds(session: BattleRuntimeSession) {
  return new Set(
    spellOffers(session).flatMap(({ invocation }) =>
      invocation.tag === "spellSlot" ? [invocation.spellId] : [],
    ),
  );
}

function preparedInBattle(session: BattleRuntimeSession, id: CombatantId) {
  return (
    session.context.characters.get(id)?.spellcastingPresentationSource
      ?.preparedSpells ?? []
  );
}

function castOnSelf(
  session: BattleRuntimeSession,
  act: ReturnType<typeof discoverBattleActs>[number],
  casterId: CombatantId,
  spellId: string,
) {
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const first = submit([]);
  if (first.tag !== "needsHoles" || first.envelope.frontier.kind !== "holes")
    throw new Error(`Expected ${spellId} to ask its target, got ${first.tag}.`);
  const cast = submit([
    spellTargetFill(
      requireHoleFromList(first.envelope.frontier.holes, "targetChoice"),
      spellId,
      casterId,
      casterId,
    ),
  ]);
  if (cast.tag !== "resolved")
    throw new Error(`Expected ${spellId} resolved, got ${cast.tag}.`);
  return cast.session;
}

function endConcentration(session: BattleRuntimeSession, id: CombatantId) {
  const end = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endConcentration" &&
      subject.actorId === id,
  );
  if (end === undefined) throw new Error("Expected to end Concentration.");
  const ended = resolveBattleRuntimeSubject({
    session,
    subject: end.subject,
    fills: [],
  });
  if (ended.tag !== "resolved")
    throw new Error(`Expected Concentration to end, got ${ended.tag}.`);
  return ended.session;
}

test("an Oath of Devotion Paladin 8 casts Shield of Faith from its Oath with a Spell Slot", () => {
  const id = combatantId("paladin:devotion-8");
  const build = createdBuild({
    classUnitId: paladin,
    subclassId: "subclass_paladin_oath_of_devotion",
    level: 8,
    chosenSpellIds: PALADIN_SPELLS_OUTSIDE_DEVOTION_OATH,
  });
  expect(chosenSpellIds(build)).not.toContain("shield_of_faith");
  const { hero, session } = enterBattle(id, build);

  const shieldOfFaith = spellOffers(session).filter(
    ({ invocation }) => invocation.spellId === "shield_of_faith",
  );
  expect(shieldOfFaith.map(({ invocation }) => invocation.tag)).toEqual(
    shieldOfFaith.map(() => "spellSlot"),
  );
  const levelOne = shieldOfFaith.find(
    ({ invocation }) =>
      invocation.tag === "spellSlot" && invocation.slotLevel === 1,
  );
  if (levelOne === undefined)
    throw new Error("Expected Shield of Faith with a level 1 Spell Slot.");

  const cast = castOnSelf(session, levelOne.act, id, "shield_of_faith");
  const settled = Result.getOrThrow(
    settleCharacterSheetFromBattle({
      sheet: hero.sheet,
      battleSession: endConcentration(cast, id),
      combatantId: id,
      unitLibrary,
      statBlockCatalog: srdStatBlockCatalog,
    }),
  );
  expect(settled.spellSlotExpenditures).toContainEqual(
    expect.objectContaining({ spellLevel: 1, expended: 1 }),
  );
});

test("an Oath of Devotion Paladin 8 keeps Divine Smite and Find Steed free, and its Oath spells take Spell Slots", () => {
  const id = combatantId("paladin:devotion-free-casts");
  const { session } = enterBattle(
    id,
    createdBuild({
      classUnitId: paladin,
      subclassId: "subclass_paladin_oath_of_devotion",
      level: 8,
      chosenSpellIds: PALADIN_SPELLS_OUTSIDE_DEVOTION_OATH,
    }),
  );
  const freeCastPools = new Map<string, number>(
    preparedInBattle(session, id).map(
      ({ spell, spellAccessFreeCastResourcePoolRefs }) => [
        spell.id,
        spellAccessFreeCastResourcePoolRefs.length,
      ],
    ),
  );
  const spellIds = preparedInBattle(session, id).map(({ spell }) => spell.id);
  for (const spellId of ["divine_smite", "find_steed"]) {
    expect(spellIds.filter((candidate) => candidate === spellId)).toHaveLength(
      1,
    );
    expect(freeCastPools.get(spellId)).toBe(1);
  }
  for (const spellId of [
    "protection_from_evil_and_good",
    "shield_of_faith",
    "aid",
    "zone_of_truth",
  ]) {
    expect(freeCastPools.get(spellId)).toBe(0);
  }
  // Divine Smite isn't on offer until a hit.
  expect(
    spellOffers(session)
      .filter(({ invocation }) => invocation.tag === "spellAccessFreeCast")
      .map(({ invocation }) => invocation.spellId),
  ).toEqual(["find_steed"]);
});

test("a Life Domain Cleric 8 is offered its domain spells with Spell Slots", () => {
  const id = combatantId("cleric:life-8");
  const build = createdBuild({
    classUnitId: cleric,
    subclassId: "subclass_cleric_life_domain",
    level: 8,
    chosenSpellIds: CLERIC_SPELLS_OUTSIDE_LIFE_DOMAIN,
  });
  expect(chosenSpellIds(build)).not.toContain("bless");
  expect(chosenSpellIds(build)).not.toContain("cure_wounds");
  const offered = spellOffers(enterBattle(id, build).session);
  for (const spellId of ["bless", "cure_wounds"]) {
    expect(offered).toContainEqual(
      expect.objectContaining({
        invocation: expect.objectContaining({
          tag: "spellSlot",
          spellId,
          slotLevel: 1,
        }),
      }),
    );
  }
});

test("a Life Domain spell the Cleric also chose is prepared and offered once", () => {
  const id = combatantId("cleric:life-chosen-bless");
  const build = createdBuild({
    classUnitId: cleric,
    subclassId: "subclass_cleric_life_domain",
    level: 8,
    chosenSpellIds: ["bless", ...CLERIC_SPELLS_OUTSIDE_LIFE_DOMAIN],
  });
  expect(chosenSpellIds(build)).toContain("bless");
  const { session } = enterBattle(id, build);
  expect(
    preparedInBattle(session, id).filter(({ spell }) => spell.id === "bless"),
  ).toHaveLength(1);
  expect(
    spellOffers(session).filter(
      ({ invocation }) =>
        invocation.tag === "spellSlot" &&
        invocation.spellId === "bless" &&
        invocation.slotLevel === 1,
    ),
  ).toHaveLength(1);
});

test("an Oath of Devotion Paladin 9 is offered Beacon of Hope and Dispel Magic with level 3 Spell Slots", () => {
  const id = combatantId("paladin:devotion-9");
  const build = createdBuild({
    classUnitId: paladin,
    subclassId: "subclass_paladin_oath_of_devotion",
    level: 9,
    chosenSpellIds: PALADIN_SPELLS_OUTSIDE_DEVOTION_OATH,
  });
  const offers = spellOffers(enterBattle(id, build).session);
  for (const spellId of ["beacon_of_hope", "dispel_magic"]) {
    expect(chosenSpellIds(build)).not.toContain(spellId);
    expect(offers).toContainEqual(
      expect.objectContaining({
        invocation: expect.objectContaining({
          tag: "spellSlot",
          spellId,
          slotLevel: 3,
        }),
      }),
    );
  }
});

test("a Life Domain Cleric 9 casts Mass Cure Wounds with a level 5 Spell Slot, and is told Greater Restoration has no battle procedure", () => {
  const id = combatantId("cleric:life-9");
  const build = createdBuild({
    classUnitId: cleric,
    subclassId: "subclass_cleric_life_domain",
    level: 9,
  });
  expect(spellOffers(enterBattle(id, build).session)).toContainEqual(
    expect.objectContaining({
      invocation: expect.objectContaining({
        tag: "spellSlot",
        spellId: "mass_cure_wounds",
        slotLevel: 5,
      }),
    }),
  );
  expect(
    characterBuildClassSpellBattleSupport({ build, unitLibrary }),
  ).toContainEqual({
    spellId: "greater_restoration",
    admission: expect.objectContaining({ tag: "notBattleOwned" }),
  });
});

test("a Life Domain Cleric 5 and Oath of Devotion Paladin 3 is offered each subclass list by that class's level", () => {
  const id = combatantId("cleric-paladin:5-3");
  const build = createdBuild({
    classUnitId: cleric,
    subclassId: "subclass_cleric_life_domain",
    level: 5,
    multiclass: {
      classUnitId: paladin,
      subclassId: "subclass_paladin_oath_of_devotion",
      level: 3,
    },
  });
  const offered = slotOfferSpellIds(enterBattle(id, build).session);
  for (const spellId of ["mass_healing_word", "shield_of_faith"]) {
    expect(offered).toContain(spellId);
  }
  // Paladin level 5 and Cleric level 7 spells, at character level 8.
  for (const spellId of ["zone_of_truth", "death_ward"]) {
    expect(offered).not.toContain(spellId);
  }
});

test.each([
  {
    classUnitId: unitId("class_warlock"),
    subclassId: "subclass_warlock_fiend_patron",
    spellIds: ["burning_hands", "fireball"],
  },
  {
    classUnitId: unitId("class_sorcerer"),
    subclassId: "subclass_sorcerer_draconic_sorcery",
    spellIds: ["dragons_breath", "fly"],
  },
])(
  "a created $subclassId 8 is offered its always-prepared $spellIds",
  ({ classUnitId, subclassId, spellIds }) => {
    const id = combatantId(`${subclassId}:8`);
    const build = createdBuild({ classUnitId, subclassId, level: 8 });
    const offered = slotOfferSpellIds(enterBattle(id, build).session);
    for (const spellId of spellIds) {
      expect(chosenSpellIds(build)).not.toContain(spellId);
      expect(offered).toContain(spellId);
    }
  },
);

test("a subclass spell battle rejects stays out of battle, and the Cleric still enters with its other domain spells", () => {
  const rejected = unitLibrary.requireUnit("chain_lightning");
  if (rejected.kind !== "spell") throw new Error("Expected Chain Lightning.");
  expect(spellBattleSupport(rejected.mechanics).tag).toBe("rejected");
  const library = catalogWithLifeDomainLevel3Spell(rejected.id);
  const id = combatantId("cleric:life-with-rejected-spell");
  const { session } = enterBattle(
    id,
    createdBuild({
      classUnitId: cleric,
      subclassId: "subclass_cleric_life_domain",
      level: 8,
      chosenSpellIds: CLERIC_SPELLS_OUTSIDE_LIFE_DOMAIN,
      library,
    }),
    library,
  );
  expect(
    preparedInBattle(session, id).map(({ spell }) => spell.id),
  ).not.toContain(rejected.id);
  expect(slotOfferSpellIds(session)).toContain("bless");
});

function catalogWithLifeDomainLevel3Spell(spellId: string): UnitCatalog {
  const feature = unitLibrary.requireUnit("cleric_life_domain_spells");
  if (
    feature.kind !== "class_feature" ||
    feature.mechanics.family !== "passive"
  )
    throw new Error("Expected passive Life Domain Spells.");
  const extended = decodeUnitRecordSync({
    ...feature,
    provenance: { kind: "synthetic-test", section: "rejected domain spell" },
    mechanics: {
      ...feature.mechanics,
      grants: feature.mechanics.grants.map((grant) =>
        grant.kind === "grant_class_level_prepared_spell_access"
          ? {
              ...grant,
              tiers: grant.tiers.map((tier) =>
                tier.minimumClassLevel === 3
                  ? { ...tier, spellIds: [...tier.spellIds, spellId] }
                  : tier,
              ),
            }
          : grant,
      ),
    },
  });
  const swap = (unit: typeof extended) =>
    unit.id === extended.id ? extended : unit;
  return {
    getUnit: (unitIdValue) =>
      Option.map(unitLibrary.getUnit(unitIdValue), swap),
    requireUnit: (unitIdValue) => swap(unitLibrary.requireUnit(unitIdValue)),
    listUnits: () => unitLibrary.listUnits().map(swap),
  };
}
