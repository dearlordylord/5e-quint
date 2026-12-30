import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createdBattle } from "./chosen-target-battle.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const SORCERER = "sorcerer";
const WIZARD = "wizard";

const SaveSchema = Schema.Struct({
  targetRollModes: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ targetId: Schema.String, rollMode: Schema.String }),
    ),
  ),
});

/** Careful Spell protects the Wizard, and Heightened Spell picks the Ogre. */
const protectsWizard: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? { value: { targetIds: [WIZARD] }, spatialFacts: [] }
    : undefined;
const heightensOgre: Answer = (hole) =>
  hole.kind === "targetChoice" ? { value: OGRE } : undefined;

/** The Cone catches the Wizard and the Ogre, who fails its save. */
const catchesBoth: Answer = (hole) => {
  if (hole.kind !== "savingThrowOutcome") return undefined;
  const { targetRollModes = [] } = Schema.decodeUnknownSync(SaveSchema)(hole);
  const hasDisadvantage = targetRollModes.some(
    ({ targetId, rollMode }) =>
      targetId === OGRE && rollMode === "disadvantage",
  );
  return {
    value: {
      area: { originAnchorId: SORCERER, affectedTargetIds: [WIZARD, OGRE] },
      outcomes: [
        { targetId: WIZARD, succeeded: true, withoutRoll: true },
        {
          targetId: OGRE,
          succeeded: false,
          d20TestRoll: hasDisadvantage
            ? { tag: "multiple", first: 9, second: 3, rollMode: "disadvantage" }
            : { tag: "single", naturalD20: 3 },
        },
      ],
    },
  };
};

/** Cone of Cold's 8d8 come to 24. */
const rollsThrees: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? { value: [{ results: Array<number>(8).fill(3) }] }
    : undefined;

// classes.md, Sorcerer table: one level 5 spell slot at 9 and two at 10; four
// Metamagic options at 10; and "Sorcery Incarnate", which lets a Sorcerer use up
// to two options on a spell while Innate Sorcery is active.
describe.each(SURFACES)(
  "a created Sorcerer's Cone of Cold on the %s surface",
  (surface) => {
    it.each([
      { level: 9, options: ["Careful Spell"], castsAgain: false },
      {
        level: 10,
        options: ["Careful Spell", "Heightened Spell"],
        castsAgain: true,
      },
    ] as const)(
      "level $level with $options spends a level 5 slot",
      async ({ level, options, castsAgain }) => {
        const battle = createdBattle([SORCERER, WIZARD], { level });
        await Table.play(surface, battle, async (table) => {
          await table.act(casts("Innate Sorcery"), []);
          const start = await table.played("read_battle_state", {});
          const cone = await table.act(
            ({ label }) =>
              label.startsWith("Cone of Cold — ") &&
              ["Careful Spell", "Heightened Spell"].every(
                (option) =>
                  label.includes(option) ===
                  options.some((chosen) => chosen === option),
              ),
            [
              protectsWizard,
              ...(options.some((option) => option === "Heightened Spell")
                ? [heightensOgre]
                : []),
              catchesBoth,
              rollsThrees,
            ],
          );
          expect(cone.operation.result.result?.tag).toBe("resolved");
          expect(hitPointsOf(cone, WIZARD)).toBe(hitPointsOf(start, WIZARD));
          expect(hitPointsOf(cone, OGRE)).toBe(
            Number(hitPointsOf(start, OGRE)) - 24,
          );
          await table.endTurn();
          await table.endTurn();
          await table.endTurn();
          const acts = await table.acts();
          expect(acts.some(casts("Cone of Cold"))).toBe(castsAgain);
          expect(acts.some(casts("Fireball"))).toBe(true);
          await table.goesOn();
        });
      },
    );
  },
);
