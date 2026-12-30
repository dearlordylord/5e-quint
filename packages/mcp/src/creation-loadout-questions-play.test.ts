// .references/srd-5.2.1/equipment.md, Weapon Properties: "Two-Handed. A
// Two-Handed weapon requires two hands when you attack with it." "Versatile. A
// Versatile weapon can be used with one or two hands." One at a Time: "A
// creature can wear only one suit of armor at a time and wield only one Shield
// at a time." Creation asks one question for each loadout slot.
// Each owned item that fits the slot is an option, a weapon once for each grip
// it allows, and "none" leaves the slot empty. A Shield beside a weapon held
// two-handed is refused. The character enters a battle as created, with no
// setEquipmentLoadout.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const SKELETON = "skeleton";
const SKELETON_HIT_POINTS = 13;
const ABILITY_SCORES = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

const QuestionsSchema = Schema.Struct({
  holes: Schema.Array(
    Schema.Struct({
      holeId: Schema.String,
      options: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({ optionId: Schema.String, label: Schema.String }),
        ),
      ),
    }),
  ),
});

const RejectedSchema = Schema.Struct({
  result: Schema.Struct({
    tag: Schema.Literal("rejected"),
    issues: Schema.Array(
      Schema.Struct({ code: Schema.String, message: Schema.String }),
    ),
  }),
});

const LoadoutSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      equipment: Schema.Struct({ loadout: Schema.Unknown }),
    }),
  }),
});

const CombatantsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              armorClass: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});

const CancellationSchema = Schema.fromJsonString(
  Schema.Struct({ expectedSelectionId: Schema.String }),
);

const loadoutHoleId = (slot: string) => `cc:loadout-source:s:${slot}`;

/** The loadout questions that are open, as slot to options. */
async function loadoutQuestions(table: Table, draftId: string) {
  const { holes } = Schema.decodeUnknownSync(QuestionsSchema)(
    await accepted(table, "get_character_creation_choices", { draftId }),
  );
  return Object.fromEntries(
    holes.flatMap(({ holeId, options = [] }) =>
      holeId.startsWith("cc:loadout-source:s:")
        ? [[holeId.slice("cc:loadout-source:s:".length), options]]
        : [],
    ),
  );
}

/** Sends answers that the tools refuse, and gives what they say. */
async function refusedAnswers(
  table: Table,
  draftId: string,
  revision: number,
  answers: Readonly<Record<string, string>>,
) {
  const { result } = Schema.decodeUnknownSync(RejectedSchema)(
    await accepted(table, "apply_character_creation_choices", {
      draftId,
      expectedRevision: revision,
      fills: Object.entries(answers).map(([slot, optionId]) => ({
        kind: "choice",
        holeId: loadoutHoleId(slot),
        optionIds: [optionId],
      })),
    }),
  );
  return result.issues;
}

async function entersBattle(
  table: Table,
  surface: string,
  characterId: string,
  combatantId: string,
) {
  const { refused, text } = await table.call("start_battle", {
    battleId: `battle:${surface}-${combatantId}-created-loadout`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_skeleton",
        combatantId: SKELETON,
        initiative: 10,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(CombatantsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    (combatant) => combatant.combatantId === combatantId,
  )?.armorClass;
}

async function cancels(table: Table): Promise<void> {
  const { text } = await table.call("read_battle_state", {});
  const [found] = /\{"expectedSelectionId":"[^"]+"\}/u.exec(text) ?? [];
  const cancelled = await table.call(
    "cancel_battle_action",
    Schema.decodeUnknownSync(CancellationSchema)(found),
  );
  expect(cancelled.text).toContain("battleActionCancelled");
}

const withGreatsword = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action with Greatsword.";

/**
 * The Fighter's package A, classes.md: "(A) Chain Mail, Greatsword, Flail, 8
 * Javelins, Dungeoneer's Pack, and 4 GP". With the Acolyte's 50 GP it buys a
 * Shield.
 */
async function fighterHoldsTheGreatswordTwoHanded(
  table: Table,
  surface: string,
) {
  const characterId = await createsCharacter(table, {
    name: `${surface}-fighter-loadout`,
    classPath: ["class_fighter"],
    abilityScores: ABILITY_SCORES,
    options: ["background_acolyte", "species_human"],
    byQuestion: {
      "class_fighter:c:class_equipment_choice": ["option_a"],
      "background_acolyte:c:background_equipment_choice": ["option_b"],
      "class_fighter:c:equipment_purchase": ["equipment_shield"],
      "s:armor": ["armor_chain_mail"],
      "s:shield": ["none"],
      "s:weapon": ["weapon_greatsword:two_handed"],
    },
    beforeLoadout: async (draftId, revision) => {
      expect(await loadoutQuestions(table, draftId)).toEqual({
        armor: [
          { optionId: "armor_chain_mail", label: "Chain Mail" },
          { optionId: "none", label: "No armor" },
        ],
        shield: [
          { optionId: "equipment_shield", label: "Shield" },
          { optionId: "none", label: "No Shield" },
        ],
        weapon: [
          { optionId: "weapon_greatsword:two_handed", label: "Greatsword" },
          { optionId: "weapon_flail:one_handed", label: "Flail" },
          { optionId: "weapon_javelin:one_handed", label: "Javelin" },
          { optionId: "none", label: "Empty hands" },
        ],
      });
      // A Greatsword is Two-Handed, so it has no one-handed option.
      expect(
        await refusedAnswers(table, draftId, revision, {
          weapon: "weapon_greatsword:one_handed",
        }),
      ).toMatchObject([{ code: "invalidChoice" }]);
      // The Shield and the Greatsword held two-handed, in either order: the
      // answer that comes second is refused, and told how to go on.
      for (const [answers, message] of [
        [
          {
            shield: "equipment_shield",
            weapon: "weapon_greatsword:two_handed",
          },
          'A two-handed grip leaves no hand for the Shield. Answer the weapon question with a one-handed option or "none".',
        ],
        [
          {
            weapon: "weapon_greatsword:two_handed",
            shield: "equipment_shield",
          },
          'A weapon held two-handed leaves no hand for a Shield. Answer the Shield question with "none".',
        ],
      ] as const)
        expect(await refusedAnswers(table, draftId, revision, answers)).toEqual(
          [{ code: "invalidChoice", message }],
        );
    },
  });
  const { loadout } = Schema.decodeUnknownSync(LoadoutSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  ).detail.build.equipment;
  expect(loadout).toEqual({
    armor: "armor:armor_chain_mail",
    weapon: { itemId: "main:weapon_greatsword", grip: "two_handed" },
  });

  // Chain Mail is AC 16, with no Dexterity; the Shield is not held.
  expect(await entersBattle(table, surface, characterId, "fighter")).toBe(16);
  // A target that isn't in the battle is refused; then the attack is cancelled.
  await expect(
    table.act(withGreatsword, [attacksFrom("nobody", 5)]),
  ).rejects.toThrow();
  await cancels(table);
  const hit = await table.act(withGreatsword, [
    attacksFrom(SKELETON, 5),
    rolls(15),
    rollsTwos,
  ]);
  expect(hitPointsOf(hit, SKELETON)).toBeLessThan(SKELETON_HIT_POINTS);
  await table.endTurn();
  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
}

/**
 * The Rogue's package A, classes.md: "(A) Leather Armor, 2 Daggers,
 * Shortsword, Shortbow, 20 Arrows, Quiver, Thieves' Tools, Burglar's Pack, and
 * 8 GP". Leather Armor is AC 11 plus the Dexterity modifier.
 */
async function rogueWearsLeather(table: Table, surface: string) {
  const characterId = await createsCharacter(table, {
    name: `${surface}-rogue-loadout`,
    classPath: ["class_rogue"],
    abilityScores: ABILITY_SCORES,
    options: ["background_acolyte", "species_human", "option_a"],
    byQuestion: { "s:armor": ["armor_leather"] },
  });
  expect(await entersBattle(table, surface, characterId, "rogue")).toBe(13);
  await table.endTurn();
  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
}

describe.each(SURFACES)(
  "One loadout question for each slot, on the %s surface",
  (surface) => {
    it("a Fighter holds its Greatsword two-handed, and a Shield beside it is refused", () =>
      Table.open(surface, (table) =>
        fighterHoldsTheGreatswordTwoHanded(table, surface),
      ));
    it("a Rogue wears its Leather Armor from creation", () =>
      Table.open(surface, (table) => rogueWearsLeather(table, surface)));
  },
);
