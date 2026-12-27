// A creature that takes damage can answer it with Hellish Rebuke only if the
// table says how near its attacker is and whether it sees it. Each question that
// can bring the damage asks for that, also where the first target isn't the one
// that is hit, and where no target is asked for otherwise.
//
// .references/srd-5.2.1/spells.md:3129, "Hellish Rebuke": "taking damage from a
// creature that you can see within 60 feet of yourself".
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import { collectedArmorClass } from "../../battle-runtime/src/battle-reducer/armor-class-collector.ts";
import {
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacks,
  attacksSecond,
  FactsSchema,
} from "./attack-facts-answers.test-support.ts";
import {
  greataxeBarbarian,
  hordeBreakerRanger,
} from "./attack-sequence-battle.test-support.ts";
import {
  casterAndOgre,
  casterSheet,
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  misses,
  noting,
  reportsAsAsked,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  casts,
  hitPointsOf,
  ifAsked,
  type Json,
  OGRE,
  offeredCommands,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { choosesFire } from "./impossible-spell-battle.test-support.ts";
import { SORCERER, sorcerer } from "./lasting-effects-battle.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";
import { Schema } from "effect";

const REBUKE = "castTriggeredReactionSpell";
const REBUKE_DAMAGE = 8;
const HALF_COVER = 2;
const WOLF = "wolf";
const rollsRebuke = rollsSpellDamage(2, 2, 2, 2);

/** The Warlock takes the Hellish Rebuke that it is offered, and this creature is burned. */
async function rebukes(
  table: Table,
  offered: Played,
  attackerId: string,
  save: Answer = failsSave(attackerId),
): Promise<Played> {
  expect(offeredCommands(offered)).toContain(REBUKE);
  const burned = await table.react(offered, REBUKE, [save, rollsRebuke]);
  expect(hitPointsOf(burned, attackerId)).toBe(
    (hitPointsOf(offered, attackerId) ?? 0) - REBUKE_DAMAGE,
  );
  return burned;
}

/** The ward holds, and what was aimed at the warded creature hits this one. */
const wardTurnsTo =
  (targetId: string, kind: "attackRoll" | "nonAttack", aim: Answer): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? {
          value: {
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
            failedOutcome: {
              kind: "newTarget",
              replacementTargetKind: kind,
              targetId,
              spatialFacts: Schema.decodeUnknownSync(FactsSchema)(
                aim({ ...hole, kind: "targetChoice" }),
              ).spatialFacts,
            },
          },
        }
      : undefined;

/** The save fails, and the creature that rolled it could answer the damage. */
const failsSaveNear =
  (targetId: string): Answer =>
  (hole) => {
    const fill = failsSave(targetId)(hole);
    return fill && { ...fill, spatialFacts: reportsAsAsked(hole) };
  };

/** The second creature is hit from near, and could answer the damage. */
const hitsSecondNear =
  (targetId: string): Answer =>
  (hole) => {
    const fill = attacksSecond(targetId)(hole);
    return (
      fill && {
        ...fill,
        spatialFacts: [
          ...Schema.decodeUnknownSync(FactsSchema)(fill).spatialFacts,
          ...reportsAsAsked(hole),
        ],
      }
    );
  };

const club = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action with Greatclub (roll damage).";
const punch = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action with Unarmed Strike.";
const isMove = ({ label }: { readonly label: string }) => label === "Move";

const battleIdText = "battle:damage-reaction-questions";
const clericOgreAndWarlock = (): Battle =>
  battleOf({
    battleIdText,
    characters: [
      casterSheet("class_cleric", CASTER, 20),
      casterSheet("class_warlock", SECOND_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 15)],
  });
const twoClericsAndWarlock = (): Battle =>
  battleOf({
    battleIdText,
    characters: [
      casterSheet("class_cleric", CASTER, 20),
      casterSheet("class_cleric", SECOND_CASTER, 15),
      casterSheet("class_warlock", THIRD_CASTER, 10),
    ],
    monsters: [ogre(OGRE, 1)],
  });
const twoWarlocks = (): Battle =>
  battleOf({
    battleIdText,
    characters: [
      casterSheet("class_warlock", CASTER, 20),
      casterSheet("class_warlock", SECOND_CASTER, 10),
    ],
    monsters: [],
  });
const warlockWolfAndOgre = (): Battle =>
  battleOf({
    battleIdText,
    characters: [casterSheet("class_warlock", CASTER, 20)],
    monsters: [
      monsterBattleInput(
        combatantId(WOLF),
        10,
        srdStatBlock(statBlockId("stat_block_wolf")),
      ),
      ogre(OGRE, 5),
    ],
  });
const ogreAndWarlockAgainst = (
  attacker: Parameters<typeof battleOf>[0]["characters"][number],
): Battle =>
  battleOf({
    battleIdText,
    characters: [attacker, casterSheet("class_warlock", SECOND_CASTER, 5)],
    monsters: [ogre(OGRE, 10)],
  });
const sorcererAndWarlock = (): Battle =>
  battleOf({
    battleIdText,
    characters: [sorcerer(), casterSheet("class_warlock", SECOND_CASTER, 10)],
    monsters: [],
  });

function armorClassIn({ session: { state } }: Battle, id: string): number {
  const creature = state.combatants.get(combatantId(id));
  if (creature === undefined) throw new Error(`${id} isn't in the battle.`);
  return Number(collectedArmorClass(state, creature));
}

/** Ends turns until it is the Cleric's, whose own spell at an enemy ends the ward. */
async function endsWard(table: Table): Promise<void> {
  for (;;) {
    const { currentActorId } = (await table.played("read_battle_state", {}))
      .operation.result.envelope.checkpoint;
    if (currentActorId === CASTER) break;
    await table.endTurn();
  }
  await table.act(casts("Sacred Flame"), [
    castsAt(OGRE),
    failsSave(OGRE),
    rollsSpellDamage(2, 2),
  ]);
}

describe.each(SURFACES)("on the %s surface", (surface) => {
  // spells.md:4709 (Sanctuary): "either choose a new target or lose the attack
  // or spell."
  it("an attack that Sanctuary turns on a Warlock can be answered by it", async () => {
    await Table.play(surface, clericOgreAndWarlock(), async (table) => {
      await table.act(casts("Sanctuary"), [touches(CASTER)]);
      await table.endTurn();
      const struck = await table.act(club, [
        attacksFrom(CASTER, 5),
        wardTurnsTo(
          SECOND_CASTER,
          "attackRoll",
          attacksFrom(SECOND_CASTER, 5, reportsAsAsked),
        ),
        hits,
        rollsTwos,
      ]);
      await rebukes(table, struck, OGRE);
      await endsWard(table);
      await table.goesOn();
    });
  });

  it("Sacred Flame that Sanctuary turns on a Warlock can be answered by it", async () => {
    await Table.play(surface, twoClericsAndWarlock(), async (table) => {
      await table.act(casts("Sanctuary"), [touches(CASTER)]);
      await table.endTurn();
      const burned = await table.act(casts("Sacred Flame"), [
        castsAt(CASTER),
        wardTurnsTo(
          THIRD_CASTER,
          "nonAttack",
          castsAt(THIRD_CASTER, reportsAsAsked),
        ),
        failsSave(THIRD_CASTER),
        rollsSpellDamage(2, 2),
      ]);
      await rebukes(table, burned, SECOND_CASTER);
      await endsWard(table);
      await table.goesOn();
    });
  });

  it("a Warlock that an Opportunity Attack hits can answer it, and then walks on", async () => {
    await Table.play(surface, casterAndOgre("class_warlock"), async (table) => {
      const left = await table.act(isMove, [walksAwayFrom(OGRE)]);
      const struck = await table.react(left, "opportunityAttack", [
        attacksFrom(CASTER, 5, reportsAsAsked),
        hits,
        rollsTwos,
      ]);
      await rebukes(table, struck, OGRE);
      await table.goesOn();
    });
  });

  // playing-the-game.md, "Cover": Half Cover gives a "+2 bonus to AC".
  it.each([
    { bonus: HALF_COVER - 1, hit: false },
    { bonus: HALF_COVER, hit: true },
  ])(
    "an Opportunity Attack counts the cover that the walk reported, and isn't told it again: AC + $bonus",
    async ({ bonus, hit }) => {
      const battle = casterAndOgre("class_warlock");
      const total = armorClassIn(battle, CASTER) + bonus;
      await Table.play(surface, battle, async (table) => {
        await table.act(isMove, [walksAwayFrom(OGRE, { cover: "half" })]);
        const place = { distanceFeet: 5, cover: "half" };
        await expect(
          takesWith(table, surface, "Greatclub", [
            attacksFrom(CASTER, place, reportsAsAsked),
          ]),
        ).rejects.toThrow("doesn't ask for attackTargetDistance.cover");
        const done = await table.settle(
          await table.played("read_battle_state", {}),
          [
            attacksFrom(CASTER, 5, reportsAsAsked),
            rolls(total),
            ...(hit ? [rollsTwos] : []),
          ],
        );
        expect(offeredCommands(done)).toEqual(hit ? [REBUKE] : []);
        if (hit) await rebukes(table, done, OGRE);
        expect(reactionIsAvailable(done, OGRE)).toBe(false);
        await table.goesOn();
      });
    },
  );

  // The walk gave the distance, so an answer without it is whole.
  it("a wrong copy in an Opportunity Attack's answer without a distance is refused as that", async () => {
    await Table.play(surface, casterAndOgre("class_warlock"), async (table) => {
      const isHit =
        (rangeFeet: number): Answer =>
        (hole) =>
          hole.kind === "targetChoice"
            ? {
                value: CASTER,
                spatialFacts: reportsAsAsked(hole).map((fact) => ({
                  ...fact,
                  rangeFeet,
                })),
              }
            : undefined;
      const left = await table.act(isMove, [walksAwayFrom(OGRE)]);
      await expect(
        table.react(left, "opportunityAttack", [isHit(30)]),
      ).rejects.toThrow("copies none of the entries");
      const struck = await table.settle(
        await table.played("read_battle_state", {}),
        [isHit(60), hits, rollsTwos],
      );
      await rebukes(table, struck, OGRE);
      await table.goesOn();
    });
  });

  it("an Opportunity Attack by an unseen Ogre can't be answered", async () => {
    await Table.play(surface, casterAndOgre("class_warlock"), async (table) => {
      const left = await table.act(isMove, [walksAwayFrom(OGRE)]);
      const struck = await table.react(left, "opportunityAttack", [
        attacksFrom(CASTER, 5),
        hits,
        rollsTwos,
      ]);
      expect(offeredCommands(struck)).toEqual([]);
      await table.goesOn();
    });
  });

  it("Hellish Rebuke can be answered by Hellish Rebuke", async () => {
    await Table.play(surface, twoWarlocks(), async (table) => {
      const struck = await table.act(punch, [
        attacksFrom(SECOND_CASTER, 5, reportsAsAsked),
        hits,
      ]);
      const answered = await rebukes(
        table,
        struck,
        CASTER,
        failsSaveNear(CASTER),
      );
      await rebukes(table, answered, SECOND_CASTER);
      await table.goesOn();
    });
  });

  // equipment.md:98 (Cleave): "a second creature within 5 feet of the first".
  // classes.md:6823 (Horde Breaker): "a different creature that is within 5 feet
  // of the original target".
  it.each([
    { use: "Cleave", weapon: "Greataxe", attacker: greataxeBarbarian },
    { use: "Horde Breaker", weapon: "Longsword", attacker: hordeBreakerRanger },
  ])(
    "a Warlock that $use hits second can answer it",
    async ({ use, weapon, attacker }) => {
      const sheet = attacker();
      await Table.play(surface, ogreAndWarlockAgainst(sheet), async (table) => {
        const struck = await table.act(
          ({ summary }) => summary.includes(`with ${weapon}`),
          [
            (hole) =>
              hole.label === `Use ${use}` ? { value: "use" } : undefined,
            hitsSecondNear(SECOND_CASTER),
            attacksFrom(OGRE, 5),
            hits,
            rollsTwos,
            ifAsked(keepsListedOrder),
            ifAsked(declines),
          ],
        );
        const answered = await rebukes(table, struck, sheet.combatantId);
        // The Barbarian could answer that with Retaliation.
        await table.passes(answered, []);
        await table.goesOn();
      });
    },
  );

  // spells.md:2472 (Fire Shield): "whenever a creature within 5 feet of you hits
  // you with a melee attack roll". spells.md:964: Chill Touch is a melee spell
  // attack.
  it("a Warlock whose Chill Touch meets Fire Shield can answer its damage", async () => {
    await Table.play(surface, sorcererAndWarlock(), async (table) => {
      await table.act(casts("Fire Shield"), [choosesFire]);
      await table.endTurn();
      const reports: Json[] = [];
      await table.act(casts("Chill Touch"), [
        castsAt(
          SORCERER,
          (hole) => {
            reports.push(...reportsAsAsked(hole));
            return reports;
          },
          { distanceFeet: 5 },
        ),
        hits,
        rollsSpellDamage(2, 2),
      ]);
      expect(reports).toMatchObject([
        { reactorId: SECOND_CASTER, damageSourceId: SORCERER },
      ]);
      const [owed] = (await table.acts()).filter(({ summary }) =>
        /back|retaliat/iu.test(summary),
      );
      if (owed === undefined) throw new Error("The shield deals no damage.");
      const burned = await table.act(
        ({ summary }) => summary === owed.summary,
        [rollsSpellDamage(2, 2)],
      );
      await rebukes(table, burned, SORCERER);
      await table.goesOn();
    });
  });
});

// animals.md:1287 (Pack Tactics): "at least one of the wolf's allies is within 5
// feet of the creature". ChatGPT sends no facts with the decision.
it("an ally that came with the decision to attack counts on the regular surface, though the later answer leaves it out", async () => {
  await Table.play("regular", warlockWolfAndOgre(), async (table) => {
    const questions: Json[] = [];
    const bites = async (sentAhead: readonly Json[]) => {
      await table.act(isMove, [walksAwayFrom(WOLF)]);
      const answers = [
        noting(questions),
        attacksFrom(CASTER, 5, reportsAsAsked),
        misses,
      ];
      await takesWith(table, "regular", "Bite", answers, sentAhead);
    };
    await bites([]);
    const [target = {}] = questions;
    // The Warlock's turn, the Wolf's and the Ogre's.
    await table.endTurn();
    await table.endTurn();
    await table.endTurn();
    const { spatialFacts } = Schema.decodeUnknownSync(FactsSchema)(
      attacks(CASTER, { allies: [OGRE] })(target),
    );
    const { holeId } = target;
    await bites([
      {
        kind: "targetSpatialFacts",
        holeId,
        spatialFacts: spatialFacts.filter(({ allyId }) => allyId === OGRE),
      },
    ]);
    expect(questions).toMatchObject([
      { kind: "targetChoice" },
      { kind: "attackRoll" },
      { kind: "targetChoice" },
      { kind: "attackRoll", rollMode: "advantage" },
    ]);
    expect(questions[1]).not.toHaveProperty("rollMode", "advantage");
    await table.goesOn();
  });
});
