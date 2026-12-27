// RAW: .references/srd-5.2.1/classes.md:1737-1742.
import { Result } from "effect";
import { classLevel, proficiencyBonus } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog-core";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  grantedFeaturePreparedSpellsByClass,
  characterSpellcastingState,
  type CharacterBattleFeaturePreparedSpellInit,
  type CharacterBattleSpellcastingInit,
} from "./character-battle-resources.ts";
import {
  parseCharacterBattleClassLevels,
  type CharacterBattleClassLevelInits,
} from "./character-class-level.ts";
import {
  spellRecord,
  unitLibrary,
  wizardSpellcasting,
  startBattleSessionRight,
  spellSaveDcForCaster,
  fighterId,
  battleId,
} from "./battle-runtime.test-support.ts";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
} from "./identity.ts";
import {
  casterClass,
  castsOf,
  twoClassCaster,
} from "./two-class-spellcasting.test-support.ts";

const feature = unitLibrary.requireUnit("bard_magical_discoveries");
const bard = unitLibrary.requireUnit("class_bard");
const fireball = spellRecord("fireball");
const flame = spellRecord("sacred_flame");
const grant = {
  sourceUnitId: feature.id,
  chosen: {
    spellIds: [fireball.id, flame.id],
    spellLists: ["cleric", "druid", "wizard"].map((className) => {
      const list = classSpellListForClassName({ unitLibrary, className });
      if (list === undefined) throw new Error("Expected canonical spell list");
      return { className: className as "cleric" | "druid" | "wizard", ...list };
    }),
  },
  spells: [fireball, flame],
} satisfies CharacterBattleFeaturePreparedSpellInit;

function admit(
  entries: readonly CharacterBattleFeaturePreparedSpellInit[],
  sources: readonly UnitRecord[] = [feature, bard],
  levels: CharacterBattleClassLevelInits = [{ className: "bard", level: 6 }],
  casting: CharacterBattleSpellcastingInit = {
    ...wizardSpellcasting({}),
    spellcastingSource: {
      tag: "classSpellcasting",
      className: "bard",
      abilityModifier: 4,
    },
  },
) {
  return grantedFeaturePreparedSpellsByClass(
    { ...casting, featurePreparedSpells: entries },
    [],
    sources,
    Result.getOrThrow(parseCharacterBattleClassLevels(levels)),
  );
}

describe("chosen class prepared-spell grant admission", () => {
  test("validates the complete pair separately from zero, one or two admitted records", () => {
    for (const spells of [[], [fireball], [fireball, flame]]) {
      expect(Result.getOrThrow(admit([{ ...grant, spells }]))).toEqual(
        spells.map((spell) => ({ className: "bard", spell })),
      );
    }
  });

  test("rejects missing, wrong-family, missing-owner, unearned and repeated sources even for an empty subset", () => {
    const empty = { ...grant, spells: [] };
    for (const entries of [
      [
        {
          ...empty,
          sourceUnitId: unitLibrary.requireUnit("fighter_second_wind").id,
        },
      ],
      [{ ...empty, sourceUnitId: bard.id }],
      [empty, empty],
      [{ sourceUnitId: feature.id, spell: fireball }],
    ])
      expect(Result.isFailure(admit(entries))).toBe(true);
    expect(Result.isFailure(admit([empty], [bard]))).toBe(true);
    expect(Result.isFailure(admit([empty], [feature]))).toBe(true);
    expect(
      Result.isFailure(
        admit([empty], [feature, bard], [{ className: "bard", level: 5 }]),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        admit([empty], [feature, bard], [{ className: "wizard", level: 6 }]),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        admit([empty], [feature, bard], undefined, wizardSpellcasting({})),
      ),
    ).toBe(true);
  });

  test("rejects duplicate, off-list, over-level, conflicting and unrelated list evidence", () => {
    const chosen = grant.chosen;
    for (const changed of [
      { ...chosen, spellIds: [fireball.id, fireball.id] as const },
      {
        ...chosen,
        spellIds: [fireball.id, spellRecord("eldritch_blast").id] as const,
      },
      {
        ...chosen,
        spellIds: [fireball.id, spellRecord("cone_of_cold").id] as const,
      },
      {
        ...chosen,
        spellLists: [
          {
            className: "bard" as const,
            cantrips: [flame.id],
            leveled: [{ spellId: fireball.id, spellLevel: 3 }],
          },
        ],
      },
      { ...chosen, spellLists: [...chosen.spellLists, ...chosen.spellLists] },
      {
        ...chosen,
        spellLists: [
          {
            className: "cleric" as const,
            cantrips: [flame.id],
            leveled: [{ spellId: fireball.id, spellLevel: 3 }],
          },
          {
            className: "wizard" as const,
            cantrips: [],
            leveled: [{ spellId: fireball.id, spellLevel: 2 }],
          },
        ],
      },
    ])
      expect(
        Result.isFailure(admit([{ ...grant, chosen: changed, spells: [] }])),
      ).toBe(true);
  });

  test("rejects duplicate, unselected or wrong-level admitted records", () => {
    for (const spells of [
      [fireball, fireball],
      [spellRecord("aid")],
      [
        {
          ...fireball,
          mechanics: { ...fireball.mechanics, level: 2 as const },
        },
      ],
    ]) {
      expect(Result.isFailure(admit([{ ...grant, spells }]))).toBe(true);
    }
  });

  test("pooled higher slots do not expand the owning class's selection ceiling", () => {
    const cold = spellRecord("cone_of_cold");
    expect(
      Result.isFailure(
        admit(
          [
            {
              ...grant,
              chosen: { ...grant.chosen, spellIds: [fireball.id, cold.id] },
              spells: [],
            },
          ],
          [feature, bard],
          [
            { className: "bard", level: 6 },
            { className: "wizard", level: 4 },
          ],
          {
            ...wizardSpellcasting({
              spellSlots: [{ spellLevel: 5, count: 2 }],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "bard",
              abilityModifier: 4,
            },
          },
        ),
      ),
    ).toBe(true);
  });

  test("a secondary Bard retains its own ability and deduplicates only within that class", () => {
    const known = { cantrips: [flame], preparedSpells: [fireball] };
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("wizard", -1, known),
        casterClass("bard", 4, known),
        {
          classLevels: [
            { className: "wizard", level: classLevel(1) },
            { className: "bard", level: classLevel(6) },
          ],
          characterUnitRefs: [
            { unit: feature, supportProfiles: [] },
            { unit: bard, supportProfiles: [] },
          ],
        },
        {
          featurePreparedSpells: [grant],
          proficiencyBonus: proficiencyBonus(3),
          spellSlots: [{ spellLevel: 3, count: 3 }],
        },
      ),
    );
    const effective = characterSpellcastingState(
      {
        ...wizardSpellcasting(known),
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: -1,
          otherClasses: [casterClass("bard", 4, known)],
        },
        featurePreparedSpells: Result.getOrThrow(admit([grant])),
        bookOfShadowsSpellAccesses: [],
        invocationSpellAccesses: [],
      },
      Result.getOrThrow(
        parseCharacterBattleClassLevels([
          { className: "wizard", level: 1 },
          { className: "bard", level: 6 },
        ]),
      ),
      [],
      [],
      battleCharacterExecutionScopeRef(
        battleId("deduplicated-spells"),
        fighterId,
        battleExecutionScopeOrdinal(0),
      ),
    );
    expect(
      effective.cantrips.filter(({ spell }) => spell.id === flame.id),
    ).toHaveLength(2);
    expect(
      effective.preparedSpells.filter(({ spell }) => spell.id === fireball.id),
    ).toHaveLength(2);
    for (const spellId of ["fireball", "sacred_flame"]) {
      const offered = castsOf(session, spellId);
      const sourceDcs = offered.map(({ invocation, procedureRef }) => {
        if (invocation.tag !== "cantrip" && invocation.tag !== "spellSlot")
          throw new Error("Expected class casting");
        return {
          source: invocation.source,
          dc: spellSaveDcForCaster(session.state, fighterId, procedureRef),
        };
      });
      expect([
        ...new Map(
          sourceDcs.map((entry) => [JSON.stringify(entry.source), entry]),
        ).values(),
      ]).toMatchObject([
        { source: { tag: "classSpellcasting" }, dc: 10 },
        { source: { tag: "classSpellcasting", className: "bard" }, dc: 15 },
      ]);
    }
  });
});
