import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import { describe, expect, test } from "vitest";
import {
  discoverBattleActs,
  presentBattleActs,
} from "./battle-act-composition.ts";
import {
  battleId,
  characterSeed,
  goblinId,
  rangerFavoredEnemyResource,
  unitLibrary,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

import {
  casterClass,
  twoClassCaster,
} from "./two-class-spellcasting.test-support.ts";

function castingSession(
  spellSlots: NonNullable<
    NonNullable<Parameters<typeof wizardSpellcasting>[0]>["spellSlots"]
  >,
) {
  return startBattleSessionRight({
    battleId: battleId("shared-casting-summaries"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [spellRecord("magic_missile")],
          spellSlots,
        }),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
}

describe("shared casting summaries", () => {
  test("distinguishes offered slot choices before either tool surface projects them", () => {
    const session = castingSession([
      { spellLevel: 1, count: 2 },
      { spellLevel: 2, count: 1 },
    ]);
    const acts = discoverBattleActs(session);
    const castings = acts.filter(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "cast" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "magic_missile",
    );
    expect(castings).toHaveLength(2);
    expect(castings.map((act) => act.summary)).toEqual([
      "Use Magic Missile. Level 1 Spell Slot.",
      "Use Magic Missile. Level 2 Spell Slot.",
    ]);
    expect(
      new Set(castings.map((act) => JSON.stringify(act.subject))).size,
    ).toBe(2);

    const presentedAgain = presentBattleActs(session, acts);
    expect(presentedAgain).toEqual(acts);
    for (const [index, act] of presentedAgain.entries()) {
      expect(act.subject).toBe(acts[index]?.subject);
    }
    expect(discoverBattleActs(session)).toEqual(acts);
  });

  test("names the actual class when two classes offer the same slot casting", () => {
    const spells = { preparedSpells: [spellRecord("charm_person")] };
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("druid", 1, spells),
        casterClass("wizard", 3, spells),
      ),
    );
    const acts = discoverBattleActs(session);
    const casts = acts.filter(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "cast" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "charm_person",
    );
    expect(casts.map((act) => act.summary)).toEqual([
      "Use Charm Person. Druid spell. Level 1 Spell Slot.",
      "Use Charm Person. Wizard spell. Level 1 Spell Slot.",
    ]);
    expect(presentBattleActs(session, acts)).toEqual(acts);
  });

  test("distinguishes a class feature's free casting from its slot castings", () => {
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("wizard", 3, {
          preparedSpells: [spellRecord("hunters_mark")],
        }),
        casterClass("ranger", 1),
        { resources: [rangerFavoredEnemyResource()] },
        {
          featurePreparedSpells: [
            {
              sourceUnitId: unitLibrary.requireUnit("ranger_favored_enemy").id,
              spell: spellRecord("hunters_mark"),
            },
          ],
        },
      ),
    );
    const acts = discoverBattleActs(session);
    const casts = acts.filter(
      (act) =>
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "hunters_mark",
    );
    expect(
      casts.some((act) => act.summary.includes("Free casting, no Spell Slot.")),
    ).toBe(true);
    expect(
      casts.some((act) => act.summary.includes("Level 1 Spell Slot.")),
    ).toBe(true);
    expect(new Set(casts.map((act) => act.summary)).size).toBe(casts.length);
    expect(presentBattleActs(session, acts)).toEqual(acts);
  });

  test("uses the held item's actual charge casting level", () => {
    const wand = unitLibrary.requireUnit("magic_item_wand_of_magic_missiles");
    if (
      wand.kind !== "magic_item" ||
      !("mechanics" in wand) ||
      wand.mechanics.family !== "spellcasting_charge_pool"
    ) {
      throw new Error("Expected the Wand of Magic Missiles.");
    }
    const casting = { id: wand.id, mechanics: wand.mechanics };
    const character = characterSeed({
      initiative: 20,
      attack: null,
      selectedLoadout: {
        heldItem: {
          instanceId: OwnedItemInstanceIdSchema.make("wand:held"),
          hand: "left",
        },
      },
      spellcasting: {
        ...wizardSpellcasting({ cantrips: [], preparedSpells: [] }),
        spellSlots: [],
        spellAccesses: [
          {
            source: { tag: "heldItem", sourceUnit: casting },
            spellcastingAbilityModifier: 0,
            spells: [spellRecord("magic_missile")],
          },
        ],
      },
    });
    const session = startBattleSessionRight({
      battleId: battleId("shared-item-casting-summaries"),
      combatants: [
        {
          ...character,
          creatureInit: {
            ...character.creatureInit,
            heldItemChargePool: {
              definitionId: casting.id,
              mechanics: casting.mechanics,
              lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
              remaining: resourceCount(3),
            },
          },
        },
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const acts = discoverBattleActs(session);
    const casts = acts.filter(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "cast" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.tag === "heldItemCharges",
    );
    expect(casts.length).toBeGreaterThan(1);
    for (const act of casts) {
      if (
        act.presentation.kind !== "spell" ||
        act.presentation.invocation.tag !== "heldItemCharges"
      ) {
        throw new Error("Expected an item charge casting.");
      }
      expect(act.summary).toContain(
        `Level ${act.presentation.invocation.castLevel} from the item's charges.`,
      );
    }
    expect(presentBattleActs(session, acts)).toEqual(acts);
  });

  test("preserves the readied trigger while distinguishing its paid slots", () => {
    const session = castingSession([
      { spellLevel: 1, count: 2 },
      { spellLevel: 2, count: 1 },
    ]);
    const acts = discoverBattleActs(session);
    const readied = acts.filter(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "ready" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "magic_missile",
    );
    expect(readied.length).toBeGreaterThan(0);
    for (const act of readied) {
      expect(act.summary).toMatch(/^Ready Magic Missile for /);
      expect(act.summary.match(/Spell Slot/g)).toHaveLength(1);
    }
    expect(presentBattleActs(session, acts)).toEqual(acts);
  });

  test("leaves a unique casting and ordinary actions undecorated", () => {
    const session = castingSession([{ spellLevel: 1, count: 2 }]);
    const acts = discoverBattleActs(session);
    const casting = acts.find(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "cast" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "magic_missile",
    );
    expect(casting?.summary).toBe("Use Magic Missile.");
    const dash = acts.find(
      (act) => act.subject.tag === "action" && act.subject.action === "dash",
    );
    expect(dash).toBeDefined();
    expect(presentBattleActs(session, acts)).toEqual(acts);
    expect(dash?.summary).not.toContain("Spell Slot");
  });
});
