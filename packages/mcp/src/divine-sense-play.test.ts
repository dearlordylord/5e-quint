// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-divine-sense
// RAW: .references/srd-5.2.1/classes.md:5676, Divine Sense: "As a Bonus Action,
// you can open your awareness to detect Celestials, Fiends, and Undead. For the
// next 10 minutes or until you have the Incapacitated condition, you know the
// location of any creature of those types within 60 feet of yourself, and you
// know its creature type."
import { combatantId } from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  declines,
  failsSave,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  SURFACES,
  Table,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const PALADIN = "paladin";
const WIZARD = "wizard";
const GOBLIN = "goblin";
const GHOUL = "ghoul";
const LEMURE = "lemure";
const COUATL = "couatl";

function paladinBuild() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:divine-sense-play-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), 3),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "class_subclass_choice") {
        return [creationChoiceOptionId("subclass_paladin_oath_of_devotion")];
      }
      if (
        source.choiceKey === "class_equipment_choice" ||
        source.choiceKey === "background_equipment_choice"
      ) {
        return [creationChoiceOptionId("option_b")];
      }
      if (source.choiceKey === "equipment_purchase") {
        return [creationChoiceOptionId("weapon_longsword")];
      }
      return undefined;
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Paladin: ${result.tag}`);
  return result.build;
}

const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

const monster = (id: string, block: string, initiative: number) =>
  monsterBattleInput(
    combatantId(id),
    initiative,
    srdStatBlock(statBlockId(block)),
  );

/** A Paladin 3, a Wizard 5 with Shield, a Goblin, a Ghoul, a Lemure and a Couatl. */
function divineSenseBattle(): Battle {
  const characters = [
    characterSheet({
      characterIdText: "character:paladin",
      combatantId: combatantId(PALADIN),
      build: paladinBuild(),
      initiative: 20,
    }),
    characterSheet({
      characterIdText: "character:wizard",
      combatantId: combatantId(WIZARD),
      build: levelFiveWizardBuild({ preparedSpells: [unitId("shield")] }),
      initiative: 15,
    }),
  ];
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:divine-sense-play",
      characters,
      monsters: [
        monster(GOBLIN, "stat_block_goblin_warrior", 14),
        monster(GHOUL, "stat_block_ghoul", 13),
        monster(LEMURE, "stat_block_lemure", 12),
        monster(COUATL, "stat_block_couatl", 11),
      ],
    }),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

type Act = Awaited<ReturnType<Table["acts"]>>[number];
type Surface = (typeof SURFACES)[number];

const isDivineSense = ({ label, summary }: Act) =>
  label === "Divine Sense" && summary === "Use Divine Sense.";

const DivineSenseReplySchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("resolved"),
        divineSense: Schema.Struct({
          radiusFeet: Schema.Number,
          creatures: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              creatureType: Schema.String,
            }),
          ),
          tableDecides: Schema.String,
        }),
      }),
    }),
  }),
});

/** Takes Divine Sense as this surface does, and reads what it senses. */
async function senses(table: Table, surface: Surface) {
  const act = (await table.acts()).find(isDivineSense);
  if (act === undefined) throw new Error("Divine Sense isn't offered.");
  const [ready] = act.readyCalls ?? [];
  if (surface === "chatgpt" && ready === undefined)
    throw new Error("Divine Sense has no call.");
  const { refused, text, json } =
    surface === "chatgpt" && ready !== undefined
      ? await table.call(ready.tool, ready.arguments)
      : await table.call("resolve_battle_act", { subject: act.subject ?? {} });
  if (refused) throw new Error(text);
  return Schema.decodeUnknownSync(DivineSenseReplySchema)(json).operation.result
    .result.divineSense;
}

/** Each label and summary the table is offered more than once. */
async function repeatedActs(table: Table): Promise<readonly string[]> {
  const seen = (await table.acts()).map(
    ({ label, summary }) => `${label} | ${summary}`,
  );
  return [...new Set(seen.filter((act, index) => seen.indexOf(act) !== index))];
}

/** Whether the battle state still lists a Divine Sense effect. */
async function divineSenseLasts(table: Table): Promise<boolean> {
  return (await table.call("read_battle_state", {})).text.includes(
    '"activeEffectKind":"paladinDivineSense"',
  );
}

const rollsTotal =
  (total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? { value: { total, d20TestRoll: { tag: "single", naturalD20: 8 } } }
      : undefined;

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      characters: Schema.Array(
        Schema.Struct({
          characterId: Schema.String,
          session: Schema.Record(Schema.String, Schema.Unknown),
        }),
      ),
    }),
  }),
});

const NOT_OFFERED = {
  regular: "BATTLE_ACT_NOT_AVAILABLE",
  chatgpt: "BATTLE_ACT_KEY_NOT_AVAILABLE",
} as const;

describe.each(SURFACES)("Divine Sense on the %s surface", (surface) => {
  it("names the Celestials, Fiends and Undead, lasts through Shield and ends when the Paladin is Paralyzed", async () => {
    await Table.play(surface, divineSenseBattle(), async (table) => {
      const before = await table.acts();
      const offered = before.filter(isDivineSense);
      expect(offered).toHaveLength(1);
      expect(
        (await repeatedActs(table)).filter((act) =>
          act.includes("Divine Sense"),
        ),
      ).toEqual([]);

      const sensed = await senses(table, surface);
      // The Goblin is a Fey, and the Wizard is a Humanoid.
      expect(sensed.creatures).toEqual([
        { combatantId: GHOUL, creatureType: "undead" },
        { combatantId: LEMURE, creatureType: "fiend" },
        { combatantId: COUATL, creatureType: "celestial" },
      ]);
      expect(sensed.radiusFeet).toBe(60);
      expect(sensed.tableDecides).toContain("within 60 feet");
      expect(sensed.tableDecides).toContain("consecrated or desecrated");
      expect(sensed.tableDecides).toContain(
        "comes within 60 feet later, such as one that joins the battle there",
      );
      expect(await divineSenseLasts(table)).toBe(true);

      // The Bonus Action is spent: it isn't offered again, and taking it again
      // is refused.
      expect((await table.acts()).filter(isDivineSense)).toEqual([]);
      const [first] = offered;
      if (first === undefined) throw new Error("Divine Sense was offered.");
      const [ready] = first.readyCalls ?? [];
      const retaken =
        surface === "chatgpt" && ready !== undefined
          ? await table.call(ready.tool, ready.arguments)
          : await table.call("resolve_battle_act", {
              subject: first.subject ?? {},
            });
      expect(retaken.text).toContain(NOT_OFFERED[surface]);
      await table.endTurn();
      await table.endTurn();

      // The Goblin's 14 hits the Wizard; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Scimitar"),
        [attacksFrom(WIZARD, 5), rollsTotal(14), declines],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      await table.endTurn();
      expect(await divineSenseLasts(table)).toBe(true);

      // The Ghoul's Claw Paralyzes the Paladin, and Divine Sense ends.
      await table.act(
        ({ summary }) => summary.includes("with Claw"),
        [
          attacksFrom(PALADIN, 5),
          rollsTotal(25),
          rollsTwos,
          failsSave(PALADIN),
          declines,
        ],
      );
      expect(await divineSenseLasts(table)).toBe(false);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();

      // The Paralyzed Paladin can't take a Bonus Action, so Divine Sense isn't
      // offered, though a Channel Divinity use is left.
      expect((await table.acts()).filter(isDivineSense)).toEqual([]);
      await table.endTurn();
      // The Wizard's turn: Shield has ended. The battle ends.
      await table.endTurn();
      const ended = await table.call("end_battle", {});
      expect(ended.refused).toBe(false);
      const paladin = Schema.decodeUnknownSync(EndedSchema)(
        ended.json,
      ).operation.result.characters.find(
        ({ characterId }) => characterId === "character:paladin",
      );
      // The sheet keeps the spent use, and no condition.
      expect(paladin?.session).toEqual(
        expect.objectContaining({
          conditions: [],
          resourceExpenditures: [
            {
              tag: "useCountResource",
              unitId: "paladin_channel_divinity",
              expended: 1,
            },
          ],
        }),
      );
    });
  });
});
