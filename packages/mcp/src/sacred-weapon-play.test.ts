// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-sacred-weapon
// RAW: .references/srd-5.2.1/classes.md:6045, Level 3: Sacred Weapon.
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
  misses,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  SURFACES,
  Table,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const PALADIN = "paladin";
const WIZARD = "wizard";
const OGRE = "ogre";

/** An Oath of Devotion Paladin 5 with a Longsword. */
function paladinBuild() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:sacred-weapon-play-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), 5),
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

/** A Paladin 5, a Wizard 5 with Shield, and an Ogre. */
function sacredWeaponBattle(): Battle {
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
      battleIdText: "battle:sacred-weapon-play",
      characters,
      monsters: [
        monsterBattleInput(
          combatantId(OGRE),
          10,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ],
    }),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

type Act = Awaited<ReturnType<Table["acts"]>>[number];

const isSacredWeapon = ({ summary }: Act) =>
  summary === "Start the Attack action with Sacred Weapon.";
const isDismissal = ({ label, summary }: Act) =>
  label === "Sacred Weapon" && summary === "Use Sacred Weapon.";
const isLongsword = ({ summary }: Act) =>
  summary === "Take the Attack action with Longsword.";
const isDodge = ({ label }: Act) => label === "Dodge";
const NON_ATTACK_ACTIONS =
  /^(Dash|Disengage|Dodge|Help|Hide|Influence|Magic|Ready|Search|Study|Utilize)$/u;

const AttackRollSchema = Schema.Struct({ attackBonus: Schema.Number });

/** The bonus of each attack roll the Paladin was asked for. */
const attackBonuses = (questions: readonly Json[]) =>
  questions
    .filter((hole) => hole.kind === "attackRoll")
    .map(
      (hole) => Schema.decodeUnknownSync(AttackRollSchema)(hole).attackBonus,
    );

/** Each label and summary the table is offered more than once. */
async function repeatedActs(table: Table): Promise<readonly string[]> {
  const seen = (await table.acts()).map(
    ({ label, summary }) => `${label} | ${summary}`,
  );
  return [...new Set(seen.filter((act, index) => seen.indexOf(act) !== index))];
}

/** The Paladin's Longsword attack, which misses the Ogre 5 feet away. */
async function swings(table: Table, questions: Json[]): Promise<void> {
  const swung = await table.act(isLongsword, [
    noting(questions),
    attacksFrom(OGRE, 5),
    misses,
    declines,
  ]);
  expect(swung.operation.result.result?.tag).toBe("resolved");
}

/** The reason a call is refused, or "" when it is accepted. */
async function refusal(answered: Promise<unknown>): Promise<string> {
  try {
    const played = await answered;
    const { result } =
      Schema.decodeUnknownSync(ResultSchema)(played).operation.result;
    return result?.tag === "invalid" ? (result.message ?? "invalid") : "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const ResultSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
});

/** Takes the act again as this surface does, after the table offered it. */
function retakes(
  table: Table,
  surface: (typeof SURFACES)[number],
  act: Act,
): Promise<unknown> {
  const [ready] = act.readyCalls ?? [];
  if (surface === "chatgpt") {
    if (ready === undefined) throw new Error(`${act.label} has no call.`);
    return table.played(ready.tool, ready.arguments);
  }
  return table.played("resolve_battle_act", { subject: act.subject ?? {} });
}

/** Why each surface refuses an act it doesn't offer now. */
const NOT_OFFERED = {
  regular: "BATTLE_ACT_NOT_AVAILABLE",
  chatgpt: "BATTLE_ACT_KEY_NOT_AVAILABLE",
} as const;

const ogreAttacksWizard: readonly Answer[] = [
  attacksFrom(WIZARD, 5),
  (hole) =>
    hole.kind === "attackRoll"
      ? { value: { total: 14, d20TestRoll: { tag: "single", naturalD20: 8 } } }
      : undefined,
  declines,
];

/** The Paladin's turn after Sacred Weapon: the acts that can follow. */
async function expectsOnlyAttacks(table: Table): Promise<void> {
  const acts = await table.acts();
  expect(acts.filter(isSacredWeapon)).toEqual([]);
  expect(acts.filter(isLongsword)).toHaveLength(1);
  expect(acts.filter(({ label }) => NON_ATTACK_ACTIONS.test(label))).toEqual(
    [],
  );
}

// classes.md:6045: "When you take the Attack action, you can expend one use of
// your Channel Divinity to imbue one Melee weapon that you are holding ...
// you add your Charisma modifier to attack rolls you make with that weapon".
// classes.md:5688, Extra Attack: "You can attack twice instead of once".
describe.each(SURFACES)("Sacred Weapon on the %s surface", (surface) => {
  it("leaves both attacks of the Attack action, with the bonus, through Shield until the battle ends", async () => {
    await Table.play(surface, sacredWeaponBattle(), async (table) => {
      // On the ChatGPT surface, an attack's first question can be cancelled.
      // A regular host has nothing pending before its first answer.
      if (surface === "chatgpt") {
        await opens(table, isLongsword);
        const pending = await cancellationOf(table);
        if (pending.kind !== "available") throw new Error(pending.reason);
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: pending.expectedSelectionId,
        });
        expect(cancelled.text).toContain("battleActionCancelled");
      }
      expect((await table.acts()).filter(isSacredWeapon)).toHaveLength(1);

      const activated = await table.act(isSacredWeapon, []);
      expect(activated.operation.result.result?.tag).toBe("resolved");
      await expectsOnlyAttacks(table);
      const imbued: Json[] = [];
      await swings(table, imbued);
      await expectsOnlyAttacks(table);
      await swings(table, imbued);
      expect((await table.acts()).filter(isLongsword)).toEqual([]);
      await table.endTurn();
      await table.endTurn();

      // The Ogre's 14 hits the Wizard; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Greatclub"),
        ogreAttacksWizard,
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      await table.endTurn();

      // A new turn: Sacred Weapon can start this Attack action too, and can
      // end. Ended, the Longsword attacks without the bonus.
      const acts = await table.acts();
      expect(acts.filter(isSacredWeapon)).toHaveLength(1);
      expect(acts.filter(isDismissal)).toHaveLength(1);
      expect(
        (await repeatedActs(table)).filter((act) =>
          act.includes("Sacred Weapon"),
        ),
      ).toEqual([]);
      await table.act(isDismissal, []);
      const plain: Json[] = [];
      await swings(table, plain);
      const [first, second] = attackBonuses(imbued);
      const [plainBonus] = attackBonuses(plain);
      if (first === undefined || plainBonus === undefined)
        throw new Error("No attack roll was asked.");
      expect(second).toBe(first);
      expect(first).toBeGreaterThanOrEqual(plainBonus + 1);
      await table.goesOn();
    });
  });

  it("refuses Sacred Weapon again, another action and a third attack, and the battle still ends", async () => {
    await Table.play(surface, sacredWeaponBattle(), async (table) => {
      const before = await table.acts();
      const sacredWeapon = before.find(isSacredWeapon);
      const dodge = before.find(isDodge);
      const longsword = before.find(isLongsword);
      if (
        sacredWeapon === undefined ||
        dodge === undefined ||
        longsword === undefined
      ) {
        throw new Error("Sacred Weapon, Dodge and the Longsword are offered.");
      }
      await table.act(isSacredWeapon, []);

      expect(await refusal(retakes(table, surface, sacredWeapon))).toContain(
        NOT_OFFERED[surface],
      );
      expect(await refusal(retakes(table, surface, dodge))).toContain(
        NOT_OFFERED[surface],
      );
      await expectsOnlyAttacks(table);
      await swings(table, []);
      expect(await refusal(retakes(table, surface, sacredWeapon))).toContain(
        NOT_OFFERED[surface],
      );
      await swings(table, []);
      expect(await refusal(retakes(table, surface, longsword))).toContain(
        NOT_OFFERED[surface],
      );
      expect(await refusal(retakes(table, surface, dodge))).toContain(
        NOT_OFFERED[surface],
      );
      await table.act(isDismissal, []);
      await table.goesOn();
    });
  });
});

/** Starts the act through its ready call and leaves its first question open. */
async function opens(table: Table, match: (act: Act) => boolean) {
  const act = (await table.acts()).find(match);
  const [ready] = act?.readyCalls ?? [];
  if (ready === undefined) throw new Error("The act has no ready call.");
  const opened = await table.played(ready.tool, ready.arguments);
  expect(opened.operation.result.envelope.frontier.kind).toBe("holes");
}

/**
 * What the session says about cancelling the pending action: the selection
 * cancel_battle_action names, or why it can't be cancelled.
 */
async function cancellationOf(
  table: Table,
): Promise<
  | { readonly kind: "available"; readonly expectedSelectionId: string }
  | { readonly kind: "unavailable"; readonly reason: string }
> {
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  const available = /"expectedSelectionId":"([^"]+)"/u.exec(text)?.[1];
  if (available !== undefined)
    return { kind: "available", expectedSelectionId: available };
  const reason = /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
  if (reason === undefined) throw new Error(`No cancellation in ${text}`);
  return { kind: "unavailable", reason };
}
