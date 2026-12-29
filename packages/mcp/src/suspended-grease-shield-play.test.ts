// SRD spells.md:167, 977, 2902, 4909–4915, rules-glossary.md:1208, feats.md:39.
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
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

async function starts(table: Table, freeGrease: boolean) {
  for (const [name, spell] of [
    [A, "grease"],
    [B, "chromatic_orb"],
    [C, "shield"],
  ] as const) {
    await createsCaster(table, "wizard", {
      name,
      alsoPrefers: name === A && freeGrease ? [spell, "shield"] : [spell],
      answers: {
        origin_feat_magic_initiate_level_one_spell_choice: [
          name === A ? (freeGrease ? "grease" : "shield") : "magic_missile",
        ],
      },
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
    ({ summary }) => summary === "Ready Chromatic Orb for a failed save.",
    [],
  );
  await table.endTurn();
  await table.endTurn();
}

async function expectSheet(
  table: Table,
  id: string,
  hp: number,
  expended: number,
  featSpell: "shield" | "grease",
  freeUseExpended: number,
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
            spellSlots: [{ spellLevel: 1, count: 2, expended }],
            ...(id === A
              ? {
                  resources: expect.arrayContaining([
                    {
                      tag: "spellAccessFreeCast",
                      sourceUnitId: "feat_magic_initiate_wizard",
                      spellId: featSpell,
                      count: 1,
                      expended: freeUseExpended,
                    },
                  ]),
                }
              : {}),
          },
        },
      },
    },
  });
}

describe.each(SURFACES)(
  "Shield during a suspended Grease cast on %s",
  (surface) => {
    it.each([
      [A, "accept", "slotted"],
      [A, "decline", "slotted"],
      [C, "accept", "slotted"],
      [A, "accept", "free"],
    ] as const)(
      "lets %s %s Shield during %s Grease",
      async (target, reply, greasePayment) => {
        const freeGrease = greasePayment === "free";
        await Table.openSaved(surface, async (table) => {
          await starts(table, freeGrease);
          const before = await table.played("read_battle_state", {});
          const hp = hitPointsOf(before, target);
          if (hp === undefined || hp <= 6)
            throw new Error("Expected a surviving Wizard.");
          const freeCasting = "Free casting, no Spell Slot.";
          if (freeGrease) {
            const summaries = (await table.acts())
              .filter(castsSpell("Grease"))
              .map(({ summary }) => summary);
            expect(summaries).toEqual(
              expect.arrayContaining([
                expect.stringContaining(freeCasting),
                expect.stringContaining("Level 1 Spell Slot."),
              ]),
            );
          }
          const failed = await table.act(
            (act) =>
              castsSpell("Grease")(act) &&
              act.summary.includes(freeCasting) === freeGrease,
            [
              failsSave(B, {
                kind: "persistentAreaSaveConditionArea",
                areaId: "grease",
                originAnchorId: A,
                affectedTargetIds: [B],
              }),
            ],
          );
          expect(
            failed.operation.result.envelope.frontier.decisionHole?.trigger,
          ).toBe("saveFailed");
          expect(offeredCommands(failed)).toEqual(["releaseReadiedSpell"]);
          await expect(
            table.react(failed, "releaseReadiedSpell", [
              choosesFire,
              castsAt(target, undefined, { distanceFeet: 30 }),
            ]),
          ).rejects.toThrow("Nobody answers");
          const rolling = await table.played("read_battle_state", {});
          const { holes, replaySubject } =
            rolling.operation.result.envelope.frontier;
          const attack = holes?.find((h) => h.kind === "attackRoll");
          if (typeof attack?.attackBonus !== "number")
            throw new Error("Expected the Orb attack.");
          // The Wizards have AC 12. Shield raises it to 17 against this 13.
          const total = 13;
          const hit = await table.answer(replaySubject, {
            kind: attack.kind,
            holeId: attack.holeId,
            value: {
              total,
              d20TestRoll: {
                tag: "single",
                naturalD20: total - attack.attackBonus,
              },
            },
          });
          const { frontier } = hit.operation.result.envelope;
          expect(frontier.decisionHole?.eligibleResponders).toEqual([target]);
          expect(offeredCommands(hit)).toEqual([SHIELD]);
          expect(reactionIsAvailable(hit, B)).toBe(false);
          await table.reopen();
          const loaded = await table.played("read_battle_state", {});
          expect(loaded.operation.result.envelope).toEqual(
            hit.operation.result.envelope,
          );
          const done =
            reply === "accept"
              ? await table.react(loaded, SHIELD, [])
              : await table.passesOnce(loaded, [rollsSpellDamage(1, 2, 3)]);
          expect(done.operation.result.result?.tag).toBe("resolved");
          expect(hitPointsOf(done, target)).toBe(
            hp - (reply === "decline" ? 6 : 0),
          );
          expect(reactionIsAvailable(done, target)).toBe(reply === "decline");
          expect(reactionIsAvailable(done, B)).toBe(false);
          expect(
            done.operation.result.envelope.checkpoint.combatants.find(
              (creature) => creature.combatantId === B,
            )?.conditions,
          ).toContain("prone");
          await table.endTurn();
          expect(
            (await table.played("read_battle_state", {})).operation.result
              .envelope.checkpoint.currentActorId,
          ).toBe(B);
          expect((await table.call("end_battle", {})).refused).toBe(false);
          for (const id of [A, B, C]) {
            const openingHp = hitPointsOf(before, id);
            if (openingHp === undefined) throw new Error("Expected a Wizard.");
            await expectSheet(
              table,
              id,
              openingHp - (id === target && reply === "decline" ? 6 : 0),
              id === C && target !== C ? 0 : 1,
              freeGrease ? "grease" : "shield",
              Number(freeGrease || (target === A && reply === "accept")),
            );
          }
        });
      },
      SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
    );
  },
);
