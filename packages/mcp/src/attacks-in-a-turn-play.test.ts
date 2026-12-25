// How many attacks a creature makes in its turn, however it opens the Attack
// action and whatever limits it. None is gained and none is lost.
import { combatantId } from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  equipmentItemIdForTest,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { unitLibrary as creationUnitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  misses,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const HERO = "hero";
const CASTER = "caster";
const SKELETON = "skeleton";

/** An Oath of Devotion Paladin 5 / Fighter 2 with a Longsword. */
function paladinFiveFighterTwo() {
  const paladin = testProgression(unitLibrary, unitId("class_paladin"), 5);
  const fighter = testProgression(unitLibrary, unitId("class_fighter"), 1);
  const fighterLevel = {
    classUnitId: fighter.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" as const },
  };
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:attacks-in-a-turn",
    unitLibrary,
    progression: {
      ...paladin,
      advancements: [...paladin.advancements, fighterLevel, fighterLevel],
    },
    fixtureOptionIds: (source) => {
      const chosen = {
        class_subclass_choice: "subclass_paladin_oath_of_devotion",
        class_equipment_choice: "option_b",
        background_equipment_choice: "option_b",
        equipment_purchase: "weapon_longsword",
      }[String(source.choiceKey)];
      if (chosen !== undefined) return [creationChoiceOptionId(chosen)];
      return source.unitId === "paladin_fighting_style" &&
        source.choiceKey === "class_feature_feat_choice"
        ? [creationChoiceOptionId("defense")]
        : undefined;
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Creation: ${result.tag}`);
  return result.build;
}

/** A Fighter 5 with a Shortsword and, in the other hand, a Scimitar (Nick). */
function fighterWithNick() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:attacks-in-a-turn-nick",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_fighter"), 5),
    fixtureOptionIds: (source) =>
      source.choiceKey === "weapon_mastery_options"
        ? [
            "weapon_scimitar",
            "weapon_shortsword",
            "weapon_longsword",
            "weapon_spear",
          ].map(creationChoiceOptionId)
        : undefined,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Creation: ${result.tag}`);
  const main = equipmentItemIdForTest("main", "weapon_shortsword");
  const off = equipmentItemIdForTest("off", "weapon_scimitar");
  return {
    ...result.build,
    equipment: {
      ...result.build.equipment,
      owned: [main, off].map((itemId) => ({
        kind: "catalogItem" as const,
        itemId,
        quantity: PositiveInteger(1),
      })),
      loadout: {
        weapon: { itemId: main, grip: "one_handed" as const },
        offHandWeapon: { itemId: off },
      },
    },
  };
}

const HEROES = {
  "Fighter 5": { build: () => legalFighterBuild(5), unitLibrary },
  "Fighter 5 with Nick": { build: fighterWithNick, unitLibrary },
  "Paladin 5 / Fighter 2": { build: paladinFiveFighterTwo, unitLibrary },
  "Monk 9": {
    build: () =>
      createClassLevelPathBuild(monkLevelPathScenario, creationUnitLibrary, 9),
    unitLibrary: creationUnitLibrary,
  },
};

/** The caster fails the hero's save for them, seen and near as asked. */
const heroFails =
  (area?: object): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            ...(area === undefined ? {} : { area }),
            outcomes: [{ targetId: HERO, succeeded: false, withoutRoll: true }],
          },
          ...(hole.targetSpatialFactRequest === undefined
            ? {}
            : {
                spatialFacts: [
                  {
                    ...Schema.decodeUnknownSync(JsonSchema)(
                      hole.targetSpatialFactRequest,
                    ),
                    targetId: HERO,
                  },
                ],
              }),
        }
      : undefined;

const SpellTargetSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    sourceProcedureRef: Schema.String,
  }),
});

/** The caster's spell on the hero, who is willing. */
const heroIsWilling: Answer = (hole) =>
  hole.kind === "targetChoice" && hole.attack === undefined
    ? {
        value: HERO,
        spatialFacts: ["spellTarget", "spellTargetKnownWilling"].map(
          (kind) => ({
            kind,
            casterId: CASTER,
            targetId: HERO,
            sourceProcedureRef:
              Schema.decodeUnknownSync(SpellTargetSchema)(hole)
                .spellTargetSpatialFactRequest.sourceProcedureRef,
          }),
        ),
      }
    : undefined;

const wizardWith = (spell: string) => () =>
  levelFiveWizardBuild({ preparedSpells: [unitId(spell)] });

/** Who does what to the hero before the hero's turn. */
const BEFORE = {
  nothing: undefined,
  "Abjure Foes": {
    build: () =>
      createClassLevelPathBuild(
        paladinLevelPathScenario,
        creationUnitLibrary,
        9,
      ),
    unitLibrary: creationUnitLibrary,
    answers: [heroFails()],
  },
  Slow: {
    build: wizardWith("slow"),
    unitLibrary,
    answers: [
      heroFails({
        kind: "saveGatedTurnConstraintBundleArea",
        originAnchorId: CASTER,
        affectedTargetIds: [HERO],
        cubeSideFeet: 40,
        affectedCreatureWitnesses: [
          { targetId: HERO, inCube: true, chosenByCaster: true },
        ],
      }),
    ],
  },
  Haste: {
    build: wizardWith("haste"),
    unitLibrary,
    answers: [heroIsWilling],
  },
} as const;
type Before = keyof typeof BEFORE;

function battle(hero: keyof typeof HEROES, before: Before): Battle {
  const caster = BEFORE[before];
  return battleOf({
    battleIdText: "battle:attacks-in-a-turn",
    characters: [
      ...(caster === undefined
        ? []
        : [
            characterSheet({
              characterIdText: "character:caster",
              combatantId: combatantId(CASTER),
              build: caster.build(),
              initiative: 20,
              unitLibrary: caster.unitLibrary,
            }),
          ]),
      characterSheet({
        characterIdText: "character:hero",
        combatantId: combatantId(HERO),
        build: HEROES[hero].build(),
        initiative: 15,
        unitLibrary: HEROES[hero].unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(SKELETON),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

/** The caster is behind a wall, so the Frightened hero rolls normally. */
const casterIsOutOfSight: Answer = (hole) =>
  hole.kind === "frightenedSourceSight"
    ? {
        value: {
          sourceFacts: [
            {
              sourceId: CASTER,
              spatial: {
                distanceFeet: 30,
                cover: "total",
                hasSightLine: false,
                illumination: "brightLight",
              },
            },
          ],
        },
      }
    : undefined;

/** The Skeleton is in reach of a Grapple or Shove. */
const reaches: Answer = (hole) => {
  if (hole.kind !== "targetChoice" || hole.attack !== undefined)
    return undefined;
  const fact =
    hole.label === "Grapple target"
      ? { kind: "grappleTargetWithinReach", grapplerId: HERO }
      : { kind: "shoveTargetWithinReach", shoverId: HERO };
  return {
    value: SKELETON,
    spatialFacts: [{ ...fact, targetId: SKELETON }],
  };
};

/** The Skeleton succeeds on its save against a Grapple or Shove. */
const resists: Answer = (hole) =>
  hole.kind === "grappleOutcome" || hole.kind === "shoveOutcome"
    ? {
        value: { succeeded: true, withoutRoll: true },
        ...(hole.relationshipFactRequest === undefined
          ? {}
          : {
              relationshipFacts: [
                {
                  kind: "savingThrowTargetIsEnemy",
                  actorId: HERO,
                  targetId: SKELETON,
                  targetIsEnemy: true,
                },
              ],
            }),
      }
    : undefined;

const strikes: readonly Answer[] = [attacksFrom(SKELETON, 5), misses];

type Act = Awaited<ReturnType<Table["acts"]>>[number];
const labelled =
  (label: string) =>
  (act: Act): boolean =>
    act.label === label;
const attackWith =
  (weapon: string) =>
  ({ summary }: Act): boolean =>
    summary === `Take the Attack action with ${weapon}.`;
const isSacredWeapon = ({ summary }: Act): boolean =>
  summary === "Start the Attack action with Sacred Weapon.";

/** What the hero does in a turn, by one word each. */
const DEEDS = {
  grapple: {
    match: labelled("Unarmed Strike (Grapple)"),
    answers: [reaches, resists],
    attacks: 1,
  },
  shove: {
    match: labelled("Unarmed Strike (Shove)"),
    answers: [reaches, resists],
    attacks: 1,
  },
  longsword: { match: attackWith("Longsword"), answers: strikes, attacks: 1 },
  shortsword: { match: attackWith("Shortsword"), answers: strikes, attacks: 1 },
  nick: { match: labelled("Nick Extra Attack"), answers: strikes, attacks: 1 },
  unarmed: {
    match: attackWith("Unarmed Strike"),
    answers: strikes,
    attacks: 1,
  },
  stow: {
    match: labelled("Equip or Unequip Weapon"),
    answers: [],
    attacks: 0,
  },
  flurry: {
    match: labelled("Monk's Focus: Flurry of Blows"),
    answers: [],
    attacks: 0,
  },
  flurryStrike: {
    match: ({ label }) => label.startsWith("Flurry of Blows"),
    answers: strikes,
    attacks: 1,
  },
  surge: { match: labelled("Action Surge"), answers: [], attacks: 0 },
  sacred: { match: isSacredWeapon, answers: [], attacks: 0 },
} as const satisfies Record<
  string,
  {
    readonly match: (act: Act) => boolean;
    readonly answers: readonly Answer[];
    readonly attacks: number;
  }
>;
type Deed = keyof typeof DEEDS;

/** Abjure Foes frightens the hero, so its attack rolls turn on the caster's sight. */
const does = (table: Table, deed: Deed, before: Before) => {
  const { match, answers } = DEEDS[deed];
  return table.act(
    match,
    before === "Abjure Foes" && answers === strikes
      ? [casterIsOutOfSight, ...answers]
      : answers,
  );
};
const offers = async (table: Table, deed: Deed) =>
  (await table.acts()).some(DEEDS[deed].match);

/** Plays the hero's turn, then every attack still offered; the attacks made. */
async function attacksMade(
  table: Table,
  before: Before,
  deeds: readonly Deed[],
) {
  let made = 0;
  for (const deed of deeds) {
    await does(table, deed, before);
    made += DEEDS[deed].attacks;
  }
  for (const deed of [
    "nick",
    "flurryStrike",
    "longsword",
    "unarmed",
    "grapple",
    "shove",
  ] as const) {
    while (await offers(table, deed)) {
      await does(table, deed, before);
      made += DEEDS[deed].attacks;
      if (made > 9) throw new Error("The attacks never end.");
    }
  }
  return made;
}

/** The hero's turn comes after what the caster does to the hero. */
async function reachesHeroTurn(table: Table, before: Before) {
  const caster = BEFORE[before];
  if (caster === undefined) return;
  await table.act(casts(before), caster.answers);
  await table.endTurn();
}

/** The hero's turn ends, still under Slow if it was, and then the battle. */
async function endsBattle(table: Table, before: Before) {
  await table.act(labelled("End Turn"), before === "Slow" ? [heroFails()] : []);
  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
}

// classes.md, Extra Attack: "You can attack twice instead of once whenever you
// take the Attack action on your turn." Action Surge: "you can take one
// additional action". Sacred Weapon is used "When you take the Attack action"
// (ASSUMPTIONS A186). Abjure Foes: "a target can do only one of the following on
// its turns: move, take an action, or take a Bonus Action." spells.md, Slow: "it
// can take either an action or a Bonus Action, not both, and it can make only
// one attack if it takes the Attack action." Haste: an additional action, for
// "Attack (one attack only)". Flurry of Blows: two strikes as a Bonus Action.
// equipment.md, Nick: the Light property's extra attack "as part of the Attack
// action", so Slow's one attack leaves none.
const TURNS: readonly (readonly [
  keyof typeof HEROES,
  Before,
  number,
  readonly Deed[],
])[] = [
  ["Fighter 5", "nothing", 2, ["grapple", "longsword"]],
  ["Fighter 5", "nothing", 2, ["longsword", "stow", "longsword"]],
  ["Fighter 5", "nothing", 4, ["surge", "grapple", "longsword", "shove"]],
  ["Fighter 5", "Abjure Foes", 2, ["grapple", "longsword"]],
  ["Fighter 5", "Abjure Foes", 2, ["longsword", "stow", "longsword"]],
  ["Fighter 5", "Abjure Foes", 2, ["surge", "shove"]],
  ["Fighter 5", "Slow", 1, ["grapple"]],
  ["Fighter 5 with Nick", "nothing", 3, ["shortsword", "nick"]],
  ["Fighter 5 with Nick", "Abjure Foes", 3, ["shortsword", "nick"]],
  ["Fighter 5 with Nick", "Slow", 1, ["shortsword"]],
  ["Paladin 5 / Fighter 2", "nothing", 2, ["sacred", "grapple"]],
  [
    "Paladin 5 / Fighter 2",
    "nothing",
    2,
    ["sacred", "longsword", "stow", "longsword"],
  ],
  [
    "Paladin 5 / Fighter 2",
    "nothing",
    4,
    ["sacred", "shove", "surge", "longsword", "sacred", "grapple"],
  ],
  ["Paladin 5 / Fighter 2", "Abjure Foes", 2, ["sacred", "grapple"]],
  ["Paladin 5 / Fighter 2", "Abjure Foes", 2, ["surge", "sacred", "shove"]],
  [
    "Paladin 5 / Fighter 2",
    "Abjure Foes",
    2,
    ["sacred", "longsword", "stow", "longsword"],
  ],
  ["Paladin 5 / Fighter 2", "Slow", 1, ["sacred"]],
  ["Paladin 5 / Fighter 2", "Slow", 1, ["surge", "sacred", "grapple"]],
  ["Paladin 5 / Fighter 2", "Haste", 5, ["surge", "sacred", "grapple"]],
  ["Monk 9", "Slow", 2, ["flurry", "grapple"]],
  ["Monk 9", "Abjure Foes", 2, ["flurry", "shove"]],
];

describe.each(SURFACES)("a turn on the %s surface", (surface) => {
  it.each(TURNS)(
    "%s after %s makes %i attacks: %j",
    { timeout: 120_000 },
    async (hero, before, expected, deeds) => {
      await Table.play(surface, battle(hero, before), async (table) => {
        await reachesHeroTurn(table, before);
        expect(await attacksMade(table, before, deeds)).toBe(expected);
        await endsBattle(table, before);
      });
    },
  );

  it("under Abjure Foes leaves the other attack and nothing else", async () => {
    await Table.play(
      surface,
      battle("Fighter 5", "Abjure Foes"),
      async (table) => {
        await reachesHeroTurn(table, "Abjure Foes");
        await does(table, "longsword", "Abjure Foes");
        const labels = (await table.acts()).map(({ label }) => label);
        for (const other of ["Move", "Second Wind", "Dodge", "Dash"])
          expect(labels).not.toContain(other);
        expect(labels).toContain("Attack");
        await endsBattle(table, "Abjure Foes");
      },
    );
  });

  // rules-glossary.md (Attack [Action], Equipping and Unequipping Weapons):
  // "You can either equip or unequip one weapon when you make an attack as
  // part of this action. You do so either before or after the attack."
  it("draws the stowed Longsword for the second attack, which hits", async () => {
    await Table.play(surface, battle("Fighter 5", "nothing"), async (table) => {
      await does(table, "longsword", "nothing");
      await does(table, "stow", "nothing");
      const struck = await table.act(DEEDS.longsword.match, [
        attacksFrom(SKELETON, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(hitPointsOf(struck, SKELETON)).toBeLessThan(13);
      await endsBattle(table, "nothing");
    });
  });

  // ASSUMPTIONS A186: Sacred Weapon comes before the first attack of an action.
  it("offers Sacred Weapon for Action Surge's action once the attack still left is made", async () => {
    await Table.play(
      surface,
      battle("Paladin 5 / Fighter 2", "nothing"),
      async (table) => {
        await does(table, "grapple", "nothing");
        await does(table, "surge", "nothing");
        expect(await offers(table, "sacred")).toBe(false);
        await does(table, "longsword", "nothing");
        expect(await offers(table, "sacred")).toBe(true);
        await endsBattle(table, "nothing");
      },
    );
  });
});
