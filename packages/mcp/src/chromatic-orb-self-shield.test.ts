// SRD spells.md:165-167,975-981,4905-4915 and playing-the-game.md:391,1160-1162.
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  castsAt,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  choosesFire,
} from "./impossible-spell-battle.test-support.ts";

const CASTER = "orb-wizard";
const DEFENDER = "other-wizard";
const SHIELD = "castTriggeredReactionSpell";
const sheetId = (id: string) => characterIdOf(`draft:${id}`);

async function startsBattle(table: Table) {
  for (const name of [CASTER, DEFENDER]) {
    await createsCaster(table, "wizard9", {
      name,
      alsoPrefers: ["chromatic_orb", "shield"],
    });
  }
  return table.played("start_battle", {
    battleId: "battle:orb-self-shield",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [CASTER, DEFENDER].map((id, index) => ({
      kind: "characterSession",
      characterId: sheetId(id),
      combatantId: id,
      initiative: 20 - index,
      ammunitionStocks: [],
    })),
  });
}

async function expectSheet(
  table: Table,
  id: string,
  hp: number,
  spent: number,
) {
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
            classSpellBattleSupport: expect.arrayContaining(
              ["shield", "chromatic_orb"].map((spellId) =>
                expect.objectContaining({ spellId, tag: "admitted" }),
              ),
            ),
            spellSlots: [4, 3, 3, 3, 1].map((count, index) => ({
              spellLevel: index + 1,
              count,
              expended: index === 0 ? spent : 0,
            })),
          },
        },
      },
    },
  });
}

const dodge = ({ label }: { label: string }) => label === "Dodge";
describe.each(SURFACES)("Chromatic Orb and Shield on %s", (surface) => {
  it.each([CASTER, DEFENDER])(
    "offers slotted Shield only to a different Wizard when hitting %s",
    { timeout: 300_000 },
    async (target) => {
      await Table.openSaved(surface, async (table) => {
        const self = target === CASTER;
        const before = await startsBattle(table);
        const hp = hitPointsOf(before, target);
        if (hp === undefined || hp <= 21)
          throw new Error("Expected both Wizards to survive the critical hit.");
        expect((await table.acts()).some(dodge)).toBe(true);
        await expect(
          table.act(castsSpell("Chromatic Orb"), [
            castsAt(target, undefined, { distanceFeet: self ? 0 : 30 }),
            choosesFire,
          ]),
        ).rejects.toThrow("Nobody answers");
        const pending = await table.played("read_battle_state", {});
        const { holes, replaySubject } =
          pending.operation.result.envelope.frontier;
        const attack = holes?.find((h) => h.kind === "attackRoll");
        if (typeof attack?.attackBonus !== "number")
          throw new Error("Expected the Orb's attack bonus.");
        await table.reopen();
        const hit = await table.answer(replaySubject, {
          kind: "attackRoll",
          holeId: attack.holeId,
          value: {
            total: 20 + attack.attackBonus,
            d20TestRoll: { tag: "single", naturalD20: 20 },
          },
        });
        if (self) {
          expect(offeredCommands(hit)).not.toContain(SHIELD);
        } else {
          expect(offeredCommands(hit)).toContain(SHIELD);
          expect(
            hit.operation.result.envelope.frontier.decisionHole
              ?.eligibleResponders,
          ).toEqual([DEFENDER]);
          await expect(table.react(hit, SHIELD, [])).rejects.toThrow(
            "Nobody answers",
          );
        }
        const waiting = await table.played("read_battle_state", {});
        const { frontier } = waiting.operation.result.envelope;
        expect(frontier.holes).toMatchObject([
          {
            kind: "rolledDice",
            critical: true,
            label: expect.stringContaining("6d8"),
          },
        ]);
        expect(hitPointsOf(waiting, target)).toBe(hp);
        await table.reopen();
        const reopened = await table.played("read_battle_state", {});
        expect(reopened.operation.result.envelope).toEqual(
          waiting.operation.result.envelope,
        );
        // Six different faces cannot earn a leap.
        const done = await table.settle(reopened, [
          rollsSpellDamage(1, 2, 3, 4, 5, 6),
        ]);
        expect(done.operation.result.result?.tag).toBe("resolved");
        expect(hitPointsOf(done, target)).toBe(hp - 21);
        expect(reactionIsAvailable(done, CASTER)).toBe(true);
        expect(reactionIsAvailable(done, DEFENDER)).toBe(self);
        expect((await table.acts()).some(dodge)).toBe(false);
        await table.goesOn();
        await expectSheet(table, CASTER, self ? hp - 21 : hp, 1);
        await expectSheet(table, DEFENDER, self ? hp : hp - 21, self ? 0 : 1);
      });
    },
  );
});
