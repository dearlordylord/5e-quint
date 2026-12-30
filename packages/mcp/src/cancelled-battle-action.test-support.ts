// Battles of casters whose act can turn out to be impossible, and what the
// table answers to their questions.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { expect } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { CANCEL_IMPOSSIBLE_ACTION } from "./battle-action-cancellation-guidance.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import { stateOf } from "./open-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  OGRE,
  SATYR,
  type Table,
} from "./damage-reaction-table.test-support.ts";

export const SECOND_CASTER = "second-caster";
export const THIRD_CASTER = "third-caster";
export const BALOR = "balor";

const CASTERS = {
  class_sorcerer: {
    cantrips: [
      "sorcerous_burst",
      "fire_bolt",
      "light",
      "mage_hand",
      "prestidigitation",
    ],
    prepared: [
      "chromatic_orb",
      "scorching_ray",
      "blindness_deafness",
      "levitate",
      "counterspell",
      "magic_missile",
      "shield",
      "fireball",
      "misty_step",
    ],
  },
  class_warlock: {
    cantrips: ["eldritch_blast", "chill_touch", "poison_spray"],
    prepared: [
      "hex",
      "charm_person",
      "hellish_rebuke",
      "misty_step",
      "hold_person",
      "counterspell",
      "fly",
    ],
  },
  class_cleric: {
    cantrips: ["guidance", "sacred_flame", "light", "thaumaturgy"],
    prepared: [
      "spiritual_weapon",
      "bless",
      "command",
      "cure_wounds",
      "guiding_bolt",
      "healing_word",
      "sanctuary",
      "hold_person",
      "revivify",
    ],
  },
  class_druid: {
    cantrips: ["guidance", "produce_flame", "shillelagh"],
    prepared: [
      "flaming_sphere",
      "moonbeam",
      "entangle",
      "cure_wounds",
      "faerie_fire",
      "hold_person",
      "heat_metal",
      "call_lightning",
      "healing_word",
    ],
  },
} as const;
type CasterClass = keyof typeof CASTERS;

/** A caster of level 5 with these cantrips and prepared spells. */
export function casterSheet(
  className: CasterClass,
  id: typeof CASTER | typeof SECOND_CASTER | typeof THIRD_CASTER,
  initiative: number,
  prepared: readonly string[] = CASTERS[className].prepared,
) {
  const classId = classUnitId(unitId(className));
  const { cantrips } = CASTERS[className];
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:${id}`,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, classId, 5),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(classId, CLASS_CANTRIP_CHOICE_KEY)]:
          cantrips.map(creationChoiceOptionId),
        [testUnitChoiceSourceKey(classId, CLASS_PREPARED_SPELL_CHOICE_KEY)]:
          prepared.map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal caster.");
  return characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: finalized.build,
    initiative,
    unitLibrary,
    ...(className === "class_druid" ? DRUID_CHOICES : {}),
  });
}

const DRUID_CHOICES = {
  druidCircleLand: { land: "arid" },
  druidWildShapeKnownFormStatBlockIds: [
    "stat_block_cat",
    "stat_block_rat",
    "stat_block_wolf",
    "stat_block_spider",
    "stat_block_lizard",
    "stat_block_riding_horse",
  ].map(statBlockId),
} as const;

const casterAnd = (
  className: CasterClass,
  ...monsterIds: readonly (typeof OGRE | typeof SATYR | typeof BALOR)[]
): Battle =>
  battleOf({
    battleIdText: "battle:cancelled",
    characters: [casterSheet(className, CASTER, 20)],
    monsters: monsterIds.map((monsterId, index) =>
      monsterBattleInput(
        combatantId(monsterId),
        10 - index,
        srdStatBlock(statBlockId(`stat_block_${monsterId}`)),
      ),
    ),
  });

/** A caster of level 5 on its turn, before that of an Ogre. */
export const casterAndOgre = (className: CasterClass) =>
  casterAnd(className, OGRE);

/** A Sorcerer of level 5 on its turn, before that of a Satyr. */
export const sorcererAndSatyr = () => casterAnd("class_sorcerer", SATYR);

/** A Druid of level 5 on its turn, before that of a Satyr. */
export const druidAndSatyr = () => casterAnd("class_druid", SATYR);

/** A Sorcerer of level 5, then an Ogre, and a Balor with Legendary Resistance. */
export const sorcererOgreAndBalor = () =>
  casterAnd("class_sorcerer", OGRE, BALOR);

/** Two Sorcerers of level 5, each with Counterspell. */
export const twoSorcerers = (): Battle =>
  battleOf({
    battleIdText: "battle:cancelled",
    characters: [
      casterSheet("class_sorcerer", CASTER, 20),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [],
  });

/** An Ogre on its turn, before two Sorcerers with Shield and Counterspell. */
export const ogreAndTwoSorcerers = (): Battle =>
  battleOf({
    battleIdText: "battle:countered-shield",
    characters: [
      casterSheet("class_sorcerer", CASTER, 20),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 30)],
  });

export const PALADIN = "paladin";
/** A Paladin 9 on its turn, a Sorcerer with Counterspell, and an Ogre. */
export const paladinSorcererAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:countered-smite",
    characters: [
      characterSheet({
        characterIdText: "character:paladin",
        combatantId: combatantId(PALADIN),
        build: createClassLevelPathBuild(
          paladinLevelPathScenario,
          unitLibrary,
          9,
        ),
        initiative: 25,
        unitLibrary,
      }),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 5)],
  });

/** A Cleric of level 5, and then a Sorcerer with Counterspell. */
export const clericAndSorcerer = (): Battle =>
  battleOf({
    battleIdText: "battle:cancelled",
    characters: [
      casterSheet("class_cleric", CASTER, 20),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [],
  });

/** A Cleric of level 5 with Warding Bond on its turn, then a Druid. */
export const clericWithWardingBond = (): Battle =>
  battleOf({
    battleIdText: "battle:warding-bond",
    characters: [
      casterSheet("class_cleric", CASTER, 20, [
        "warding_bond",
        ...CASTERS.class_cleric.prepared.slice(1),
      ]),
      casterSheet("class_druid", SECOND_CASTER, 10),
    ],
    monsters: [],
  });

/** A Paladin of level 9 as the caster, a Sorcerer with Counterspell, and an Ogre. */
export const casterPaladinSorcererAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:unarmed-smite",
    characters: [
      characterSheet({
        characterIdText: `character:${CASTER}`,
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(
          paladinLevelPathScenario,
          unitLibrary,
          9,
        ),
        initiative: 20,
        unitLibrary,
      }),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 5)],
  });

/** A Druid of level 5, then a Sorcerer with Shield, and an Ogre. */
export const druidSorcererAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:heat-metal",
    characters: [
      casterSheet("class_druid", CASTER, 20),
      casterSheet("class_sorcerer", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 1)],
  });

export const RAKSHASA = "rakshasa";

/** A Cleric of level 5, then a Sorcerer with Shield, and a Rakshasa. */
export const clericSorcererAndRakshasa = (): Battle =>
  battleOf({
    battleIdText: "battle:chosen-save-failure",
    characters: [
      casterSheet("class_cleric", CASTER, 20),
      casterSheet("class_sorcerer", SECOND_CASTER, 15),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(RAKSHASA),
        10,
        srdStatBlock(statBlockId("stat_block_rakshasa")),
      ),
    ],
  });

const TargetListSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** The caster names itself as the spell's one target, as for Sanctuary. */
export const targetsItself: Answer = (hole) => {
  if (hole.kind !== "spellTargetList") return undefined;
  const { casterId, sourceProcedureRef } =
    Schema.decodeUnknownSync(TargetListSchema)(
      hole,
    ).spellTargetSpatialFactRequest;
  return {
    value: { targetIds: [casterId] },
    spatialFacts: [
      { kind: "spellTarget", casterId, targetId: casterId, sourceProcedureRef },
    ],
  };
};

const WardedAttackSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Record(Schema.String, Schema.Unknown),
  }),
});

/**
 * The attacker chooses to fail its save against the ward without rolling, and
 * turns its attack on this creature, 5 feet from it.
 */
export const failsWardAndTurnsOn =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "targetingSaveInterdictionOutcome") return undefined;
    const { attack } = Schema.decodeUnknownSync(WardedAttackSchema)(hole);
    return {
      value: {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId,
          replacementTargetKind: "attackRoll",
          spatialFacts: [
            {
              kind: "attackTargetDistance",
              actorId: attack.actorId,
              targetId,
              distanceFeet: 5,
              ...attack.selection,
            },
          ],
        },
      },
    };
  };

/** A Rat, which any damage drops. */
export const RAT = "rat";

/** A caster of level 5, a Fiend Warlock of level 5, an Ogre and a Rat. */
export const casterWarlockAndRat = (className: CasterClass): Battle =>
  battleOf({
    battleIdText: "battle:dark-ones-blessing",
    characters: [
      casterSheet(className, CASTER, 20),
      casterSheet("class_warlock", SECOND_CASTER, 10),
    ],
    monsters: [
      ogre(OGRE, 5),
      monsterBattleInput(
        combatantId(RAT),
        1,
        srdStatBlock(statBlockId("stat_block_rat")),
      ),
    ],
  });

const CastReactionsSchema = Schema.Struct({
  spellCastReactionRequests: Schema.NonEmptyArray(
    Schema.StructWithRest(
      Schema.Struct({ requiresVisibleCaster: Schema.Boolean }),
      [JsonSchema],
    ),
  ),
});

/** Whoever could react to the casting is near enough, and sees it or not. */
const isNearTheCasting =
  (reactorCanSeeCaster: boolean): Answer =>
  (hole) =>
    Schema.is(CastReactionsSchema)(hole)
      ? {
          spatialFacts: hole.spellCastReactionRequests.map(
            ({ requiresVisibleCaster: _asked, ...fact }) => ({
              ...fact,
              reactorCanSeeCaster,
            }),
          ),
        }
      : undefined;
export const seesTheCasting = isNearTheCasting(true);
export const doesNotSeeTheCasting = isNearTheCasting(false);

/** Answers a question of this kind with the value and its facts. */
export const says =
  (
    kind: string,
    value: unknown,
    more: Readonly<Record<string, unknown>> = {},
  ): Answer =>
  (hole) =>
    hole.kind === kind ? { value, ...more } : undefined;

export const AvailableSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  tool: Schema.Literal("cancel_battle_action"),
  arguments: JsonSchema,
  instruction: Schema.Literal(CANCEL_IMPOSSIBLE_ACTION),
});
const ReadSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: JsonSchema }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ cancellation: Schema.optionalKey(JsonSchema) }),
  ),
});

export const cancellationOf = async (table: Table) => {
  const { operation, chatGptBattleOperations: chatGpt } =
    Schema.decodeUnknownSync(ReadSchema)(await stateOf(table));
  return chatGpt?.cancellation ?? operation.result.actionCancellation;
};

export const offeredCancellation = async (table: Table) =>
  Schema.decodeUnknownSync(AvailableSchema)(await cancellationOf(table));

/** The act is offered to be cancelled, and the battle is as it was before it. */
export async function cancels(table: Table, before: unknown) {
  const { tool, arguments: args } = await offeredCancellation(table);
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
  expect(await stateOf(table)).toEqual(before);
}

const BondSchema = Schema.Struct({
  linkedEffectFactRequests: Schema.Tuple([
    JsonSchema,
    Schema.StructWithRest(Schema.Struct({ maxDistanceFeet: Schema.Number }), [
      JsonSchema,
    ]),
  ]),
});
/** The two wear the rings and stand side by side. */
export const bonds =
  (targetId: string): Answer =>
  (hole) =>
    castsAt(targetId, () => {
      const [worn, { maxDistanceFeet: _limit, ...apart }] =
        Schema.decodeUnknownSync(BondSchema)(hole).linkedEffectFactRequests;
      return [
        { ...worn, targetId },
        { ...apart, targetId, distanceFeet: 5 },
      ];
    })(hole);

const SeparationSchema = Schema.Struct({
  linkedEffectSeparation: Schema.StructWithRest(
    Schema.Struct({ maxDistanceFeet: Schema.Number }),
    [JsonSchema],
  ),
});
/** How far two linked creatures (Warding Bond, Life Bond) are apart, said when it is asked. */
export const standsApart =
  (distanceFeet: number): Answer =>
  (hole) => {
    if (!Schema.is(SeparationSchema)(hole)) return undefined;
    const { maxDistanceFeet: _limit, ...apart } = hole.linkedEffectSeparation;
    return { spatialFacts: [{ ...apart, distanceFeet }] };
  };

/** Two Clerics of level 5, and an Ogre. */
export const twoClericsAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:warded-cleric",
    characters: [
      casterSheet("class_cleric", CASTER, 20),
      casterSheet("class_cleric", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 1)],
  });
