// SRD spells.md: One Spell with a Spell Slot per Turn, Grease, Chromatic Orb,
// Shield; rules-glossary.md: Ready. A pending cast still owes its slot.
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  castsAt,
  failsSave,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  choosesFire,
} from "./impossible-spell-battle.test-support.ts";

const A = "grease-caster";
const B = "orb-ready-caster";
const C = "other-shield-caster";
const sheetId = (id: string) => characterIdOf(`draft:${id}`);
const SHIELD = "castTriggeredReactionSpell";

async function starts(table: Table) {
  for (const name of [A, B, C]) {
    await createsCaster(table, "wizard9", {
      name,
      alsoPrefers: ["grease", "chromatic_orb", "shield"],
    });
  }
  await table.played("start_battle", {
    battleId: "battle:suspended-grease-shield",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [A, B, C].map((id, i) => ({
      kind: "characterSession",
      characterId: sheetId(id),
      combatantId: id,
      initiative: 20 - i,
      ammunitionStocks: [],
    })),
  });
  await table.endTurn();
  await table.act(
    ({ summary }) =>
      summary === "Ready Chromatic Orb for a failed save. Level 1 Spell Slot.",
    [],
  );
  await table.endTurn();
  await table.endTurn();
}

async function sheet(table: Table, id: string, hp: number, spent: number) {
  const { refused, json } = await table.call("inspect_character_session", {
    characterId: sheetId(id),
  });
  expect(refused).toBe(false);
  expect(json).toMatchObject({
    operation: {
      result: {
        detail: {
          sheetProjection: {
            currentHp: hp,
            spellSlots: [4, 3, 3, 3, 1].map((count, i) => ({
              spellLevel: i + 1,
              count,
              expended: i === 0 ? spent : 0,
            })),
          },
        },
      },
    },
  });
}

describe.each(SURFACES)("a suspended Grease cast on %s", (surface) => {
  it.each([A, C])(
    "allows only an independent caster's slotted Shield against the Readied Orb targeting %s",
    { timeout: 300_000 },
    async (target) => {
      await Table.openSaved(surface, async (table) => {
        await starts(table);
        const before = await table.played("read_battle_state", {});
        const hp = hitPointsOf(before, target);
        if (hp === undefined || hp <= 21)
          throw new Error("Expected a surviving Wizard.");
        const failed = await table.act(castsSpell("Grease"), [
          failsSave(B, {
            kind: "persistentAreaSaveConditionArea",
            areaId: "grease",
            originAnchorId: A,
            affectedTargetIds: [B],
          }),
        ]);
        expect(
          failed.operation.result.envelope.frontier.decisionHole?.trigger,
        ).toBe("saveFailed");
        expect(offeredCommands(failed)).toContain("releaseReadiedSpell");
        await table.reopen();
        const restored = await table.played("read_battle_state", {});
        expect(restored.operation.result.envelope).toEqual(
          failed.operation.result.envelope,
        );
        await expect(
          table.react(restored, "releaseReadiedSpell", [
            castsAt(target, undefined, { distanceFeet: 30 }),
            choosesFire,
          ]),
        ).rejects.toThrow("Nobody answers");
        const rolling = await table.played("read_battle_state", {});
        const { holes, replaySubject } =
          rolling.operation.result.envelope.frontier;
        const attack = holes?.find((h) => h.kind === "attackRoll");
        if (typeof attack?.attackBonus !== "number")
          throw new Error("Expected the Readied Orb attack roll.");
        const hit = await table.answer(replaySubject, {
          kind: "attackRoll",
          holeId: attack.holeId,
          value: {
            total: 20 + attack.attackBonus,
            d20TestRoll: { tag: "single", naturalD20: 20 },
          },
        });
        expect(reactionIsAvailable(hit, B)).toBe(false);
        if (target === A) {
          expect(offeredCommands(hit)).not.toContain(SHIELD);
        } else {
          expect(offeredCommands(hit)).toContain(SHIELD);
          expect(
            hit.operation.result.envelope.frontier.decisionHole
              ?.eligibleResponders,
          ).toEqual([C]);
          await expect(table.react(hit, SHIELD, [])).rejects.toThrow(
            "Nobody answers",
          );
        }
        const damage = await table.played("read_battle_state", {});
        expect(damage.operation.result.envelope.frontier.holes).toMatchObject([
          {
            kind: "rolledDice",
            critical: true,
            label: expect.stringContaining("6d8"),
          },
        ]);
        expect(hitPointsOf(damage, target)).toBe(hp);
        await table.reopen();
        const reloaded = await table.played("read_battle_state", {});
        expect(reloaded.operation.result.envelope).toEqual(
          damage.operation.result.envelope,
        );
        const done = await table.settle(reloaded, [
          rollsSpellDamage(1, 2, 3, 4, 5, 6),
        ]);
        expect(done.operation.result.result?.tag).toBe("resolved");
        expect(hitPointsOf(done, target)).toBe(hp - 21);
        expect(reactionIsAvailable(done, A)).toBe(true);
        expect(reactionIsAvailable(done, C)).toBe(target === A);
        expect(
          (await table.acts()).some(({ label }) => label === "Dodge"),
        ).toBe(false);
        await table.goesOn();
        await sheet(table, A, target === A ? hp - 21 : hp, 1);
        await sheet(table, B, hp, 1);
        await sheet(
          table,
          C,
          target === C ? hp - 21 : hp,
          target === C ? 1 : 0,
        );
      });
    },
  );
});
