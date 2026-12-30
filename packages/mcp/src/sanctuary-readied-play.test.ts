// .references/srd-5.2.1/spells.md:4709 (Sanctuary): "any creature who targets
// the warded creature with an attack roll or a damaging spell must succeed on a
// Wisdom saving throw or either choose a new target or lose the attack or
// spell."
// A Cleric made with the creation tools wards itself. Then a readied attack or
// a readied Fire Bolt is released at it, and the attacker saves first.
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  doesNotSeeTheCasting,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { respondersOffered } from "./reaction-pass.test-support.ts";
import {
  REACTION_SPELL,
  castingOf,
} from "./reaction-spell-casting.test-support.ts";
import {
  FAILS_WITHOUT_OUTCOME,
  cannotCancel,
  createsSanctuaryCleric,
  losesTheAttack,
  newSpellTarget,
  newTarget,
  openQuestion,
  passesTheSave,
  readiesAttack,
  refusal,
  sanctuaryQuestion,
  turnsSpellTo,
  turnsTo,
  wards,
} from "./sanctuary-answers.test-support.ts";

const CLERIC = "cleric";
const OGRE = "ogre";
const WIZARD = "wizard";

const COUNTERER = "counterer";

const createsWizard = (table: Table) =>
  createsCharacter(table, {
    name: WIZARD,
    classPath: ["class_wizard"],
    // Enough Hit Points to stay up after the Ogre's hit.
    abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:con:str",
      "option_b",
      "fire_bolt",
      "shield",
    ],
  });

/** A Sorcerer who can cast Counterspell. */
const createsCounterer = (table: Table) =>
  createsCharacter(table, {
    name: COUNTERER,
    classPath: [
      "class_sorcerer",
      "class_sorcerer",
      "class_sorcerer",
      "class_sorcerer",
      "class_sorcerer",
    ],
    abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:con:str",
      "option_b",
      "fire_bolt",
      "counterspell",
    ],
  });

async function startsBattle(
  table: Table,
  combatants: readonly { readonly id: string; readonly initiative: number }[],
) {
  const characters = new Map([
    [CLERIC, await createsSanctuaryCleric(table, CLERIC)],
    ...(combatants.some(({ id }) => id === WIZARD)
      ? [[WIZARD, await createsWizard(table)] as const]
      : []),
    ...(combatants.some(({ id }) => id === COUNTERER)
      ? [[COUNTERER, await createsCounterer(table)] as const]
      : []),
  ]);
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:sanctuary-readied",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: combatants.map(({ id, initiative }) => {
      const characterId = characters.get(id);
      return characterId === undefined
        ? {
            kind: "statBlock",
            statBlockId: "stat_block_ogre",
            combatantId: id,
            initiative,
            ammunitionStocks: [],
            admissionSource: { kind: "encounterParticipant" },
          }
        : {
            kind: "characterSession",
            characterId,
            combatantId: id,
            initiative,
            ammunitionStocks: [],
          };
    }),
  });
  if (refused) throw new Error(text);
}

const hp = (played: Played, id: string) => Number(hitPointsOf(played, id));

/**
 * The Ogre readies an attack, and the Cleric wards itself and reports the
 * trigger. The Ogre releases the attack at the Cleric and saves first. The
 * tools offer the Wizard, which the Ogre can also attack (ASSUMPTIONS.md
 * A226).
 */
async function readiedAttackAtWarded(table: Table) {
  await startsBattle(table, [
    { id: OGRE, initiative: 20 },
    { id: CLERIC, initiative: 10 },
    { id: WIZARD, initiative: 5 },
  ]);
  await table.act(({ label }) => label === "Ready", [readiesAttack]);
  await table.endTurn();
  await table.act(casts("Sanctuary"), [wards(CLERIC)]);
  const offered = await table.act(
    ({ label }) => label === "Report Ready Trigger",
    [],
  );
  await expect(
    table.react(offered, "releaseReadiedAttack", [attacksFrom(CLERIC, 5)]),
  ).rejects.toThrow("Nobody answers");
  const ward = await openQuestion(table);
  expect(sanctuaryQuestion(ward).choices).toEqual([WIZARD]);
  for (const targetId of [OGRE, CLERIC]) {
    expect(await refusal(table, newTarget(ward, targetId, 5))).toContain(
      "isn't one of the creatures",
    );
  }
  expect(await refusal(table, newTarget(ward, WIZARD, 30))).toContain(
    "can't be made against wizard as its new target",
  );
  expect(await refusal(table, FAILS_WITHOUT_OUTCOME)).toContain(
    "needs failedOutcome: a new target",
  );
  await cannotCancel(table);
  return table.played("read_battle_state", {});
}

/**
 * The Wizard readies Fire Bolt for a hit, and the Cleric wards itself. The
 * Ogre hits the Wizard with an Unarmed Strike, and the Wizard releases Fire
 * Bolt at the Cleric and saves first. The tools offer the other creatures in
 * range.
 */
async function readiedFireBoltAtWarded(table: Table) {
  await startsBattle(table, [
    { id: WIZARD, initiative: 20 },
    { id: CLERIC, initiative: 15 },
    { id: OGRE, initiative: 10 },
  ]);
  await table.act(
    ({ summary }) => summary === "Ready Fire Bolt for an attack hit.",
    [],
  );
  await table.endTurn();
  await table.act(casts("Sanctuary"), [wards(CLERIC)]);
  await table.endTurn();
  const hit = await table.act(
    ({ summary }) => summary.includes("with Unarmed Strike"),
    [attacksFrom(WIZARD, 5), hits],
  );
  await expect(
    table.react(hit, "releaseReadiedSpell", [
      castsAt(CLERIC, () => [], { distanceFeet: 10, cover: "none" }),
    ]),
  ).rejects.toThrow("Nobody answers");
  const ward = await openQuestion(table);
  expect(sanctuaryQuestion(ward).choices).toContain(OGRE);
  expect(sanctuaryQuestion(ward).choices).not.toContain(CLERIC);
  expect(await refusal(table, newSpellTarget(ward, CLERIC, 10))).toContain(
    "isn't one of the creatures",
  );
  expect(await refusal(table, newSpellTarget(ward, OGRE, 130))).toContain(
    "can't reach ogre as its new target",
  );
  expect(await refusal(table, FAILS_WITHOUT_OUTCOME)).toContain(
    "needs failedOutcome: a new target",
  );
  await cannotCancel(table);
  return table.played("read_battle_state", {});
}

describe.each(SURFACES)(
  "Sanctuary against a released readied attack on the %s surface",
  (surface) => {
    it(
      "a failed save loses the Ogre's readied attack",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const before = await readiedAttackAtWarded(table);
          const after = await table.settle(before, [losesTheAttack]);
          expect(hp(after, CLERIC)).toBe(hp(before, CLERIC));
          expect(reactionIsAvailable(after, OGRE)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it(
      "a passed save lets the Ogre's readied attack hit",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const before = await readiedAttackAtWarded(table);
          const after = await table.settle(before, [
            passesTheSave,
            hits,
            rollsTwos,
          ]);
          expect(hp(after, CLERIC)).toBeLessThan(hp(before, CLERIC));
          expect(reactionIsAvailable(after, OGRE)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it(
      "a failed save turns the Ogre's readied attack to the Wizard, whose Shield turns the hit",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const before = await readiedAttackAtWarded(table);
          // 14 hits the Wizard's Armor Class of 11, and misses 16 with Shield.
          const hit = await table.settle(before, [
            turnsTo(WIZARD, 5),
            rolls(14),
          ]);
          expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
          const shielded = await table.react(
            hit,
            "castTriggeredReactionSpell",
            [],
          );
          for (const id of [CLERIC, WIZARD]) {
            expect(hp(shielded, id)).toBe(hp(before, id));
          }
          expect(reactionIsAvailable(shielded, OGRE)).toBe(false);
          expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it(
      "a failed save turns the Ogre's readied attack to the Wizard, and it hits",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const before = await readiedAttackAtWarded(table);
          const hit = await table.settle(before, [turnsTo(WIZARD, 5), hits]);
          const after = await table.passesOnce(hit, [rollsTwos]);
          expect(hp(after, WIZARD)).toBeLessThan(hp(before, WIZARD));
          expect(hp(after, CLERIC)).toBe(hp(before, CLERIC));
          expect(reactionIsAvailable(after, OGRE)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);

// spells.md:4709: "The spell ends if the warded creature [...] casts a spell".
// Only the regular surface: a ChatGPT host takes a Reaction without answers, and
// isn't asked who could counter it.
describe("a ward that ends after it turned the readied attack", () => {
  it(
    "leaves the hit on the Wizard, whose Shield the warded Sorcerer counters",
    { timeout: 300_000 },
    async () => {
      await Table.open("regular", async (table) => {
        await startsBattle(table, [
          { id: OGRE, initiative: 20 },
          { id: COUNTERER, initiative: 10 },
          { id: CLERIC, initiative: 9 },
          { id: WIZARD, initiative: 8 },
        ]);
        await table.act(({ label }) => label === "Ready", [readiesAttack]);
        await table.endTurn();
        await table.endTurn();
        await table.act(casts("Sanctuary"), [
          wards(COUNTERER),
          ifAsked(doesNotSeeTheCasting),
        ]);
        const offered = await table.act(
          ({ label }) => label === "Report Ready Trigger",
          [],
        );
        await expect(
          table.react(offered, "releaseReadiedAttack", [
            attacksFrom(COUNTERER, 5),
          ]),
        ).rejects.toThrow("Nobody answers");
        const before = await table.played("read_battle_state", {});
        const hit = await table.settle(before, [turnsTo(WIZARD, 5), rolls(14)]);
        const shield = await table.answer(
          undefined,
          castingOf(hit, WIZARD, [seesTheCasting]),
        );
        expect(respondersOffered(shield)).toEqual([COUNTERER]);
        const after = await table.react(shield, REACTION_SPELL, [
          failsSave(WIZARD),
          rollsTwos,
        ]);
        expect(hp(after, COUNTERER)).toBe(hp(before, COUNTERER));
        expect(hp(after, WIZARD)).toBeLessThan(hp(before, WIZARD));
        expect(reactionIsAvailable(after, OGRE)).toBe(false);
        await table.goesOn();
      });
    },
  );
});

describe.each(SURFACES)(
  "Sanctuary against a released readied Fire Bolt on the %s surface",
  (surface) => {
    it.each<[string, readonly Answer[], Json]>([
      ["a failed save loses it", [losesTheAttack], { cleric: 0, ogre: 0 }],
      [
        "a passed save lets it hit the Cleric",
        [passesTheSave, hits, rollsSpellDamage(5)],
        { cleric: -1, ogre: 0 },
      ],
      [
        "a failed save turns it to the Ogre",
        [turnsSpellTo(OGRE, 5), hits, rollsSpellDamage(5)],
        { cleric: 0, ogre: -1 },
      ],
    ])("%s", { timeout: 300_000 }, async (_what, answers, change) => {
      await Table.open(surface, async (table) => {
        const before = await readiedFireBoltAtWarded(table);
        const after = await table.settle(before, answers);
        for (const id of [CLERIC, OGRE]) {
          expect(Math.sign(hp(after, id) - hp(before, id))).toBe(change[id]);
        }
        expect(reactionIsAvailable(after, WIZARD)).toBe(false);
        await table.goesOn();
      });
    });
  },
);
