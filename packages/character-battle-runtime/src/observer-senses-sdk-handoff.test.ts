// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// SRD 5.2.1 character-origins.md, "Elven Lineage": "The range of your
// Darkvision increases to 120 feet." classes.md, "Devil's Sight": "You can see
// normally in Dim Light and Darkness—both magical and nonmagical—within 120
// feet of yourself." Each character is created, saved to its sheet and brought
// into a battle through the public route.
import {
  combatantId,
  combatantPerceptionCommunicationProjection,
  combatantSightOfTarget,
  type ObserverSightSpatialFacts,
} from "@dnd/battle-runtime";
import {
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  ELVEN_LINEAGE_CHOICE_KEY,
  advanceCharacterBuildClassLevel,
  classUnitId,
  creationChoiceOptionId,
  eldritchInvocationId,
  finalizeCharacterDraft,
  warlockLevelGain,
  type CharacterBuild,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  assumeFirstKnownWildShapeForm,
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  requireCombatant,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const observerId = combatantId("observer");
const targetId = combatantId("target");

function createdBuild(input: {
  readonly species: "species_elf" | "species_human";
  readonly className: "class_druid" | "class_fighter" | "class_warlock";
  readonly level: number;
  readonly choice: {
    readonly key:
      | typeof ELVEN_LINEAGE_CHOICE_KEY
      | typeof ELDRITCH_INVOCATIONS_CHOICE_KEY;
    readonly optionId: string;
  };
}): CharacterBuild {
  const startingClass = classUnitId(unitId(input.className));
  const result = finalizeCharacterDraft({
    unitLibrary,
    draft: completeSupportedProgressionDraft({
      draftId: "draft:observer-senses",
      unitLibrary,
      speciesUnitId: unitId(input.species),
      progression: {
        startingClass,
        advancements: Array.from({ length: input.level - 1 }, () => ({
          classUnitId: startingClass,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      },
      fixtureOptionIds: (source) =>
        source.choiceKey === input.choice.key
          ? [creationChoiceOptionId(input.choice.optionId)]
          : undefined,
    }),
  });
  if (result.tag !== "ready")
    throw new Error(`Character creation: ${result.tag}`);
  return result.build;
}

function elfBuild(
  lineage: "drow" | "high_elf" | "wood_elf",
  className: "class_druid" | "class_fighter" = "class_fighter",
) {
  return createdBuild({
    species: "species_elf",
    className,
    level: className === "class_druid" ? 5 : 1,
    choice: { key: ELVEN_LINEAGE_CHOICE_KEY, optionId: lineage },
  });
}

/** A Warlock who reaches level 2 and gains these two invocations. */
function warlockBuild(gained: readonly [string, string]) {
  const gain = requireSuccess(
    warlockLevelGain({
      unitLibrary,
      classUnitId: classUnitId(unitId("class_warlock")),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      pactMagic: {
        gainedCantrips: [],
        gainedPreparedSpells: [unitId("hellish_rebuke")],
      },
      gainedInvocations: gained.map((invocationId) => ({
        kind: "nonRepeatable" as const,
        invocationId: eldritchInvocationId(invocationId),
      })),
    }),
  );
  return requireSuccess(
    advanceCharacterBuildClassLevel({
      build: createdBuild({
        species: "species_human",
        className: "class_warlock",
        level: 1,
        choice: {
          key: ELDRITCH_INVOCATIONS_CHOICE_KEY,
          optionId: "pact_of_the_blade",
        },
      }),
      unitLibrary,
      levelGain: gain,
    }),
  );
}

function observerSession(build: CharacterBuild) {
  return battleSessionFromSheets({
    battleIdText: "battle:observer-senses",
    characters: [
      characterSheet({
        characterIdText: "character:observer-senses",
        combatantId: observerId,
        build,
        initiative: 20,
        ...(build.progression.startingClass === "class_druid"
          ? {
              druidWildShapeKnownFormStatBlockIds:
                levelFiveDruidWildShapeKnownFormStatBlockIds,
              druidCircleLand: { land: "temperate" as const },
            }
          : {}),
      }),
    ],
    monsters: [
      monsterBattleInput(
        targetId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

type Session = ReturnType<typeof observerSession>;

function senses(session: Session) {
  return combatantPerceptionCommunicationProjection(
    session.state,
    requireCombatant(session.state, observerId),
    session.context,
  ).specialSenses;
}

function sightInDarkness(
  session: Session,
  distanceFeet: number,
  obscuredBy?: ObserverSightSpatialFacts["obscuredBy"],
) {
  return combatantSightOfTarget({
    session,
    observerId,
    targetId,
    spatial: {
      distanceFeet: movementFeet(distanceFeet),
      cover: "none",
      hasSightLine: true,
      illumination: "darkness",
      ...(obscuredBy === undefined ? {} : { obscuredBy }),
    },
  });
}

describe("Elven Lineage senses in Battle", () => {
  test("a Drow's lineage increases the range of its Darkvision", () => {
    const drow = observerSession(elfBuild("drow"));
    expect(senses(drow)).toEqual([{ kind: "darkvision", rangeFeet: 120 }]);
    const seen = { tag: "bySight", means: ["darkvision"] };
    expect(sightInDarkness(drow, 120)).toEqual(seen);
    expect(sightInDarkness(drow, 125)).toEqual({ tag: "notLocated" });
    expect(sightInDarkness(drow, 30, "magicalDarkness")).toEqual({
      tag: "notLocated",
    });
  });

  test.each(["high_elf", "wood_elf"] as const)(
    "a %s keeps the Elf's own Darkvision range",
    (lineage) => {
      const session = observerSession(elfBuild(lineage));
      expect(senses(session)).toEqual([{ kind: "darkvision", rangeFeet: 60 }]);
      expect(sightInDarkness(session, 60)).toEqual({
        tag: "bySight",
        means: ["darkvision"],
      });
      expect(sightInDarkness(session, 65)).toEqual({ tag: "notLocated" });
    },
  );

  test("a Wild Shape form sets the Drow's lineage Darkvision aside", () => {
    const druid = observerSession(elfBuild("drow", "class_druid"));
    expect(senses(druid)).toEqual([{ kind: "darkvision", rangeFeet: 120 }]);
    // The first known form is the Rat, whose own Darkvision reaches 30 feet.
    const rat = assumeFirstKnownWildShapeForm(druid);
    expect(senses(rat)).toEqual([{ kind: "darkvision", rangeFeet: 30 }]);
    expect(sightInDarkness(rat, 60)).toEqual({ tag: "notLocated" });
  });
});

describe("Devil's Sight in Battle", () => {
  test("a Warlock with the invocation sees normally in both kinds of Darkness", () => {
    const session = observerSession(
      warlockBuild(["devils_sight", "eldritch_mind"]),
    );
    expect(senses(session)).toEqual([
      { kind: "normalSightInTheDark", rangeFeet: 120 },
    ]);
    const seen = { tag: "bySight", means: ["normalSightInTheDark"] };
    expect(sightInDarkness(session, 120)).toEqual(seen);
    expect(sightInDarkness(session, 120, "magicalDarkness")).toEqual(seen);
    expect(sightInDarkness(session, 125)).toEqual({ tag: "notLocated" });
    expect(sightInDarkness(session, 30, "heavyObscurement")).toEqual({
      tag: "notLocated",
    });
  });

  test("a Warlock without the invocation doesn't", () => {
    const session = observerSession(
      warlockBuild(["armor_of_shadows", "eldritch_mind"]),
    );
    expect(senses(session)).toEqual([]);
    expect(sightInDarkness(session, 30)).toEqual({ tag: "notLocated" });
  });
});
