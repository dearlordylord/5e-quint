// Battles of spellcasters whose spells can run out of targets.
import {
  admitCompanionToBattleRuntime,
  combatantId,
  initiativeScore,
} from "@dnd/battle-runtime";
import {
  type CharacterSheetCompanion,
  parseCharacterSheetRetainedCompanionCurrentHitPoints,
  parseCharacterSheetRetainedCompanionId,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { pactOfTheChainSpawnedCompanionFormEligibilityForSpell } from "@dnd/surface/surface/find-familiar-forms";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import { spawnedCompanionCurrentHitPoints } from "../../battle-runtime/src/companion-lifecycle-execution.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import {
  characterSheet,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  castsAt,
  hits,
  inTurn,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  type Table,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";

export const FAMILIAR = "familiar";
export const WIZARD = "wizard";

const optionIds = (ids: readonly string[]) => ids.map(creationChoiceOptionId);

function levelFiveCaster(
  className: "class_sorcerer" | "class_warlock",
  choices: {
    readonly cantrips: readonly string[];
    readonly prepared: readonly string[];
    readonly metamagic?: readonly string[];
  },
) {
  const casterClass = classUnitId(unitId(className));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:impossible-spell-${className}`,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, casterClass, 5),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(casterClass, CLASS_CANTRIP_CHOICE_KEY)]:
          optionIds(choices.cantrips),
        [testUnitChoiceSourceKey(casterClass, CLASS_PREPARED_SPELL_CHOICE_KEY)]:
          optionIds(choices.prepared),
        [testUnitChoiceSourceKey(
          unitId("sorcerer_metamagic"),
          SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
        )]: optionIds(choices.metamagic ?? []),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(`No legal ${className}.`);
  return finalized.build;
}

/** Knows Chromatic Orb, Scorching Ray and Quickened Spell, or this Metamagic and these spells too. */
export const sorcerer = (
  metamagic: readonly string[] = [
    "sorcerer_quickened_spell",
    "sorcerer_careful_spell",
  ],
  alsoPrepared: readonly string[] = [],
) =>
  levelFiveCaster("class_sorcerer", {
    metamagic,
    cantrips: [
      "fire_bolt",
      "light",
      "ray_of_frost",
      "acid_splash",
      "shocking_grasp",
      "minor_illusion",
      "mage_hand",
      "poison_spray",
    ],
    prepared: [
      ...alsoPrepared,
      "chromatic_orb",
      "scorching_ray",
      "magic_missile",
      "ice_knife",
      "mage_armor",
      "thunderwave",
      "sleep",
      "misty_step",
      "phantasmal_force",
      "fireball",
      "haste",
      "false_life",
      "feather_fall",
    ],
  });

/** Knows Eldritch Blast and Hellish Rebuke. */
export const warlock = () =>
  levelFiveCaster("class_warlock", {
    cantrips: [
      "eldritch_blast",
      "chill_touch",
      "mage_hand",
      "minor_illusion",
      "poison_spray",
      "prestidigitation",
    ],
    prepared: [
      "hellish_rebuke",
      "hex",
      "charm_person",
      "misty_step",
      "hold_person",
      "invisibility",
      "counterspell",
      "fly",
      "darkness",
      "bane",
    ],
  });

const CASTERS = { sorcerer, warlock };

/** The Sorcerer's or Warlock's turn, before those of its foes. */
export function casterAgainst(
  caster: keyof typeof CASTERS,
  foes: readonly (
    | typeof OGRE
    | typeof SECOND_OGRE
    | typeof WARLOCK
    | typeof WIZARD
  )[],
): Battle {
  const character = (
    id: string,
    initiative: number,
    build: Parameters<typeof characterSheet>[0]["build"],
  ) =>
    characterSheet({
      characterIdText: `character:${id}`,
      combatantId: combatantId(id),
      build,
      initiative,
      unitLibrary,
    });
  const characters = [
    character(CASTER, 20, CASTERS[caster]()),
    ...(foes.includes(WARLOCK) ? [character(WARLOCK, 8, warlock())] : []),
    ...(foes.includes(WIZARD)
      ? [
          character(
            WIZARD,
            7,
            levelFiveWizardBuild({
              preparedSpells: ["shield", "counterspell", "mage_armor"].map(
                unitId,
              ),
            }),
          ),
        ]
      : []),
  ];
  return battleOf({
    battleIdText: "battle:impossible-spell",
    characters,
    monsters: foes
      .filter((foe) => foe === OGRE || foe === SECOND_OGRE)
      .map((foe, index) =>
        monsterBattleInput(
          combatantId(foe),
          10 - index,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ),
  });
}

/** A Cat, or an Imp from Pact of the Chain. */
const FAMILIARS = {
  cat: {
    statBlock: "stat_block_cat",
    protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
    form: {
      formAccess: "spawnedCompanion",
      formSelection: { tag: "normalNamedForm", formId: "cat" },
    },
  },
  imp: {
    statBlock: "stat_block_imp",
    protocol: { tag: "attackExceptionFamiliarLikeOneAtATime" },
    form: {
      formAccess: "pactOfTheChain",
      formSelection: { tag: "pactOfTheChainSpecialForm", formId: "imp" },
    },
  },
} as const;

/** The battle once this familiar of the creature, with 2 Hit Points, is there. */
export function withFamiliarOf(
  ownerId: string,
  { session, sheets }: Battle,
  familiar: keyof typeof FAMILIARS = "cat",
): Battle {
  const eligibility = pactOfTheChainSpawnedCompanionFormEligibilityForSpell(
    spellRecord("find_familiar"),
  );
  const statBlocks = buildStatBlockCatalog({
    collections: [srdStatBlockCollection],
  });
  const battleHitPoints = spawnedCompanionCurrentHitPoints(Hp(2));
  if (
    eligibility === null ||
    statBlocks.tag !== "ok" ||
    typeof battleHitPoints === "string"
  )
    throw new Error(`Expected this familiar: ${familiar}.`);
  const { statBlock, protocol, form } = FAMILIARS[familiar];
  const resolvedStatBlockId = statBlockId(statBlock);
  const companionId = Result.getOrThrow(
    parseCharacterSheetRetainedCompanionId(`durable:${familiar}`),
  );
  const admitted = admitCompanionToBattleRuntime({
    session,
    ownerId: combatantId(ownerId),
    companionId: combatantId(FAMILIAR),
    identity: {
      tag: "retainedBetweenBattles",
      durableCompanionId: companionId,
    },
    protocol,
    catalog: statBlocks.catalog,
    formEligibility: { formAccess: form.formAccess, eligibility },
    manifestation: {
      tag: "embodiedOutsideBattle",
      storedForm: { ...form, resolvedStatBlockId },
      creatureTypeOverride: "fey",
      hitPoints: { currentHp: battleHitPoints, tempHp: Hp(0) },
      ammunitionStocks: [],
      initiative: initiativeScore(1),
      placement: { kind: "unoccupiedSpaceWithinSpellRange" },
    },
  });
  const companion: CharacterSheetCompanion = {
    tag: "retainedOneAtATime",
    companion: {
      companionId,
      protocol,
      manifestation: {
        tag: "embodiedOutsideBattle",
        selectedForm: form.formSelection,
        creatureTypeOverride: "fey",
        resolvedStatBlockId,
        hitPoints: {
          currentHp: Result.getOrThrow(
            parseCharacterSheetRetainedCompanionCurrentHitPoints(Hp(2)),
          ),
          tempHp: Hp(0),
        },
      },
    },
  };
  return {
    session: Result.getOrThrow(admitted),
    sheets: sheets.map((sheet) =>
      sheet.characterId === `character:${ownerId}`
        ? { ...sheet, companion }
        : sheet,
    ),
  };
}

/** Whether an act casts the spell. The lowest slot comes first. */
export const castsSpell =
  (spell: string) =>
  ({ summary }: { readonly summary: string }) =>
    summary.startsWith(`Use ${spell}.`);

/** The spell's second act: a level 5 caster has slots of levels 1 to 3. */
export const withLevelTwoSlot = (spell: string) => {
  let slotLevel = 0;
  return (act: { readonly summary: string }) =>
    castsSpell(spell)(act) && ++slotLevel === 2;
};

export const choosesFire: Answer = (hole) =>
  hole.kind === "damageTypeChoice" ? { value: "fire" } : undefined;

const RelationshipHoleSchema = Schema.Struct({
  kind: Schema.Literal("damageRelationshipDecisions"),
  questions: Schema.Array(Schema.Struct({ questionId: Schema.String })),
});

/**
 * Everything the damage asks about its source and target holds, such as a source
 * as near, and seen, as Hellish Rebuke asks.
 */
export const confirmsEachRelationship: Answer = (hole) =>
  Schema.is(RelationshipHoleSchema)(hole)
    ? {
        answers: hole.questions.map(({ questionId }) => ({
          questionId,
          answer: true,
        })),
      }
    : undefined;

/** Hits for 15 with two equal dice, so that the orb leaps. */
export const orbHits = (
  targetId: string,
  reports?: (hole: Json) => readonly Json[],
): readonly Answer[] => [
  choosesFire,
  inTurn(castsAt(targetId, reports, { distanceFeet: 60 })),
  hits,
  inTurn(rollsSpellDamage(4, 4, 7)),
];

/** The answer is refused, and the question it answered is still open. */
export async function refuses(
  table: Table,
  played: Promise<unknown>,
  message: string,
  holeKind = "targetChoice",
) {
  await expect(played).rejects.toThrow(message);
  const open = await table.played("read_battle_state", {});
  expect(
    open.operation.result.envelope.frontier.holes?.map(({ kind }) => kind),
  ).toContain(holeKind);
  return open;
}
