// RAW: .references/srd-5.2.1/classes.md:4412, "Level 3: Circle of the Land
// Spells": "Whenever you finish a Long Rest, choose one type of land: arid,
// polar, temperate, or tropical. Consult the table below that corresponds to the
// chosen type; you have the spells listed for your Druid level and lower
// prepared."
import { describe, expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { druidLevelPathScenario } from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { characterBuildClassSpellBattleSupport } from "./index.ts";
import { unitLibrary } from "./sdk-integration.test-support.ts";

const landDruidBuild = (level: 8 | 9) =>
  createClassLevelPathBuild(druidLevelPathScenario, unitLibrary, level);

const listedSpellIds = (
  build: ReturnType<typeof landDruidBuild>,
  land: keyof typeof LEVEL_NINE_CIRCLE_SPELLS | undefined,
) =>
  characterBuildClassSpellBattleSupport({
    build,
    unitLibrary,
    druidCircleLand: land === undefined ? undefined : { land },
  }).map(({ spellId }) => spellId);

// classes.md:4414-4527, the four Circle Spells tables.
const LEVEL_NINE_CIRCLE_SPELLS = {
  arid: [
    "blur",
    "burning_hands",
    "fire_bolt",
    "fireball",
    "blight",
    "wall_of_stone",
  ],
  polar: [
    "fog_cloud",
    "hold_person",
    "ray_of_frost",
    "sleet_storm",
    "ice_storm",
    "cone_of_cold",
  ],
  temperate: [
    "misty_step",
    "shocking_grasp",
    "sleep",
    "lightning_bolt",
    "freedom_of_movement",
    "tree_stride",
  ],
  tropical: [
    "acid_splash",
    "ray_of_sickness",
    "web",
    "stinking_cloud",
    "polymorph",
    "insect_plague",
  ],
} as const;

describe("Circle Spells on the sheet", () => {
  const build = landDruidBuild(9);

  test.each(["arid", "polar", "temperate", "tropical"] as const)(
    "a Druid 9 of the %s land has all its Circle Spells, and each is listed in classSpellBattleSupport",
    (land) => {
      const spellIds = LEVEL_NINE_CIRCLE_SPELLS[land];
      const listed = listedSpellIds(build, land);
      expect(listed).toEqual(expect.arrayContaining([...spellIds]));
    },
  );

  test("the spells the battle can't cast are listed as not run in battle", () => {
    const tagOf = (land: "arid" | "temperate" | "tropical", spell: string) =>
      characterBuildClassSpellBattleSupport({
        build,
        unitLibrary,
        druidCircleLand: { land },
      }).find(({ spellId }) => spellId === spell)?.admission.tag;
    expect(tagOf("arid", "wall_of_stone")).toBe("notBattleOwned");
    expect(tagOf("temperate", "tree_stride")).toBe("notBattleOwned");
    expect(tagOf("tropical", "polymorph")).toBe("notBattleOwned");
  });

  test("a Druid 8 has the rows up to level 8, and a build without a land has none", () => {
    const levelEight = landDruidBuild(8);
    const listed = listedSpellIds(levelEight, "arid");
    expect(listed).toEqual(
      expect.arrayContaining([
        "blur",
        "burning_hands",
        "fire_bolt",
        "fireball",
        "blight",
      ]),
    );
    expect(listed).not.toContain("wall_of_stone");
    expect(listedSpellIds(levelEight, undefined)).not.toContain("blur");
  });
});
