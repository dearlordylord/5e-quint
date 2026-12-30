// SRD 5.2.1 spells.md, "Find Steed": "You summon an otherworldly being that
// appears as a loyal steed in an unoccupied space of your choice within range.
// [...] If you already have a steed from this spell, the steed is replaced by
// the new one. [...] In combat, it shares your Initiative count [...]. The steed
// disappears if it drops to 0 Hit Points or if you die."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  castsSpell,
  confirmsEachRelationship,
  withLevelTwoSlot,
} from "./impossible-spell-battle.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import {
  accepted,
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  failsSave,
  inTurn,
  noting,
  reportsAsAsked,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  type Json,
  offeredCommands,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const PALADIN = "paladin";
const SORCERER = "sorcerer";
const WARLOCK = "warlock";
const MONSTER = "monster";
const STEED = "steed";
const SECOND_STEED = "second-steed";
const CAST_REACTION_SPELL = "castTriggeredReactionSpell";
const OGRES_HIT_POINTS = 68;

const COMMON = ["background_soldier", "species_human", "option_b"];
const PALADIN_WISHES: CharacterWishes = {
  name: PALADIN,
  classPath: [
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
  ],
  abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  options: [...COMMON, "two_and_one:str:con"],
};
const SORCERER_WISHES: CharacterWishes = {
  name: SORCERER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  options: [
    ...COMMON,
    "two_and_one:cha:con",
    "shield",
    "ice_knife",
    "scorching_ray",
  ],
};

const WARLOCK_WISHES: CharacterWishes = {
  name: WARLOCK,
  classPath: [
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
  ],
  abilityScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  options: [...COMMON, "two_and_one:cha:con", "hellish_rebuke"],
};

/** The tools make the Paladin and an ally, who act before the monster. */
async function startsBattle(
  table: Table,
  statBlockId: string,
  ally: CharacterWishes,
): Promise<void> {
  const joins = async (wishes: CharacterWishes, initiative: number) => ({
    kind: "characterSession",
    characterId: await createsCharacter(table, wishes),
    combatantId: wishes.name,
    initiative,
    ammunitionStocks: [],
  });
  await table.played("start_battle", {
    battleId: "battle:steed",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      await joins(PALADIN_WISHES, 18),
      await joins(ally, 12),
      {
        kind: "statBlock",
        statBlockId,
        combatantId: MONSTER,
        initiative: 7,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const plays =
  (
    surface: (typeof SURFACES)[number],
    play: (table: Table) => Promise<void>,
    { statBlockId = "stat_block_ogre", ally = SORCERER_WISHES } = {},
  ) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table, statBlockId, ally);
      await play(table);
    });

const FormsSchema = Schema.Struct({
  forms: Schema.Array(
    Schema.Struct({
      formOrdinal: Schema.Number,
      creatureType: Schema.String,
    }),
  ),
});
const FEY = { creatureType: "fey" };
const FIEND = { creatureType: "fiend" };

/** The steed appears beside its caster, unless `value` says otherwise. */
const appears =
  ({ creatureType }: typeof FEY, value: Json = {}): Answer =>
  (hole) =>
    hole.kind === "summonedCreaturePlacement"
      ? {
          value: {
            combatantId: STEED,
            formOrdinal: Schema.decodeUnknownSync(FormsSchema)(hole).forms.find(
              (form) => form.creatureType === creatureType,
            )?.formOrdinal,
            positionId: "beside-the-paladin",
            distanceFeet: 5,
            occupancy: "unoccupied",
            ...value,
          },
        }
      : undefined;

type Act = Parameters<Parameters<Table["act"]>[0]>[0];
/** The casting with a Spell Slot is listed first, before Faithful Steed's. */
function findSteed(casting: "spellSlot" | "faithfulSteed") {
  let earlier = casting === "spellSlot" ? 0 : -1;
  return ({ label }: Act) => label === "Find Steed" && ++earlier === 1;
}

/** Ends the turn, and gives the battle at the start of the next one. */
const nextTurn = (table: Table): Promise<Played> =>
  table.act(({ label }) => label === "End Turn", []);

const slams = (table: Table, answers: readonly Answer[]) =>
  table.act(
    ({ summary }) => summary.includes("Slam"),
    [attacksFrom(SORCERER, 5), ...answers],
  );

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});
const hitsCritically: Answer = ({ kind }) =>
  kind === "attackRoll"
    ? { value: { total: 30, d20TestRoll: { tag: "single", naturalD20: 20 } } }
    : undefined;
/** The monster's Critical Hit, with the highest roll on each of its dice. */
const rollsHighest: readonly Answer[] = [
  hitsCritically,
  (hole) =>
    hole.kind === "rolledDice"
      ? {
          value: Schema.decodeUnknownSync(DiceSchema)(
            hole,
          ).damageDice.groups.map(({ dice, dieSize }) => ({
            results: Array<number>(dice).fill(dieSize),
          })),
        }
      : undefined,
];
/** The same for a hit that brings its target to 0 Hit Points. */
const hitsHardest = [...rollsHighest, dealsOrdinaryDamage];
const monsterAttacks = (
  table: Table,
  attack: string,
  targetId: string,
  answers: readonly Answer[],
) =>
  table.act(
    ({ summary }) => summary.includes(attack),
    [attacksFrom(targetId, 5), ...answers],
  );

const walksAwayFrom =
  (reactorId: string): Answer =>
  ({ kind }) =>
    kind === "movement"
      ? { value: tenFeet("walk", [{ reactorId, distanceFeet: 5 }]) }
      : undefined;

/** From the Paladin's turn to the Sorcerer's, with a steed at 17 Hit Points. */
async function sorcerersTurnWithAWoundedSteed(table: Table): Promise<void> {
  await table.act(findSteed("spellSlot"), [appears(FEY)]);
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
  const wounded = await monsterAttacks(table, "Greatclub", STEED, [
    rolls(25),
    rollsTwos,
  ]);
  expect(hitPointsOf(wounded, STEED)).toBe(17);
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
}

const checkpointOf = (played: Played) =>
  played.operation.result.envelope.checkpoint;
const creatureOf = (played: Played, id: string) =>
  checkpointOf(played).combatants.find(({ combatantId }) => combatantId === id);

const CancellationSchema = Schema.Struct({
  actionCancellation: Schema.Struct({ arguments: JsonSchema }),
});

const CharactersSchema = Schema.Struct({
  characters: Schema.Array(JsonSchema),
});
async function paladinsSpellSlots(table: Table): Promise<unknown> {
  const { characters } = Schema.decodeUnknownSync(CharactersSchema)(
    await accepted(table, "list_characters", {}),
  );
  return characters[0]?.spellSlots;
}

describe.each(SURFACES)("Find Steed played on the %s surface", (surface) => {
  it(
    "brings a steed that fights, is replaced, drops, and comes back",
    plays(surface, async (table) => {
      const cast = await table.act(findSteed("spellSlot"), [appears(FEY)]);
      expect(creatureOf(cast, STEED)).toMatchObject({
        summonerId: PALADIN,
        hp: 25,
      });

      // Its first Slam hits, until the Sorcerer casts Shield.
      const steedsTurn = await nextTurn(table);
      expect(checkpointOf(steedsTurn).currentActorId).toBe(STEED);
      const hit = await slams(table, [rolls(15)]);
      expect(offeredCommands(hit)).toContain(CAST_REACTION_SPELL);
      const shielded = await table.react(hit, CAST_REACTION_SPELL, []);
      expect(hitPointsOf(shielded, SORCERER)).toBe(hitPointsOf(cast, SORCERER));
      await table.endTurn();
      await table.endTurn();
      // 2d8 (2 and 2) plus 4.
      const wounded = await monsterAttacks(table, "Greatclub", STEED, [
        rolls(25),
        rollsTwos,
      ]);
      expect(hitPointsOf(wounded, STEED)).toBe(17);
      await table.endTurn();

      const recast = await table.act(findSteed("faithfulSteed"), [
        appears(FIEND, { combatantId: SECOND_STEED }),
      ]);
      expect(creatureOf(recast, STEED)).toBeUndefined();
      expect(hitPointsOf(recast, SECOND_STEED)).toBe(25);
      await table.endTurn();
      const second = await slams(table, [rolls(25)]);
      const struck = await table.passes(second, [rollsTwos]);
      // 1d8 (2) plus the level of the spell.
      expect(hitPointsOf(struck, SORCERER)).toBe(
        (hitPointsOf(cast, SORCERER) ?? 0) - 4,
      );
      await table.endTurn();
      await table.endTurn();
      const dropped = await monsterAttacks(
        table,
        "Greatclub",
        SECOND_STEED,
        hitsHardest,
      );
      expect(creatureOf(dropped, SECOND_STEED)).toBeUndefined();
      const next = await nextTurn(table);
      expect(checkpointOf(next).currentActorId).toBe(PALADIN);

      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await table.goesOn();
      // The free casting of Faithful Steed took no slot.
      expect(await paladinsSpellSlots(table)).toContainEqual({
        spellLevel: 2,
        count: 2,
        expended: 2,
      });
    }),
  );

  // ASSUMPTIONS.md A180: later rays aimed at a creature that has disappeared
  // are lost, and Ice Knife still explodes where it was.
  it(
    "is gone for the rest of the spell that drops it",
    plays(surface, async (table) => {
      const atTheSteed = castsAt(STEED, undefined, { distanceFeet: 30 });
      const atTheOgre = castsAt(MONSTER, undefined, { distanceFeet: 30 });

      await sorcerersTurnWithAWoundedSteed(table);
      const rays = await table.act(castsSpell("Scorching Ray"), [
        inTurn(atTheSteed, atTheSteed, atTheOgre),
        hitsCritically,
        rollsSpellDamage(6, 6, 6, 6),
      ]);
      expect(creatureOf(rays, STEED)).toBeUndefined();
      expect(hitPointsOf(rays, MONSTER)).toBe(OGRES_HIT_POINTS - 24);
      await table.endTurn();
      await table.endTurn();

      await sorcerersTurnWithAWoundedSteed(table);
      const burst = await table.act(castsSpell("Ice Knife"), [
        atTheSteed,
        hitsCritically,
        inTurn(rollsSpellDamage(10, 10), rollsSpellDamage(3, 4)),
        failsSave(MONSTER, {
          originAnchorId: STEED,
          affectedTargetIds: [MONSTER],
        }),
      ]);
      expect(creatureOf(burst, STEED)).toBeUndefined();
      expect(hitPointsOf(burst, MONSTER)).toBe(OGRES_HIT_POINTS - 24 - 7);
      await table.goesOn();
    }),
  );

  // The same assumption, for a hit whose target a Reaction takes away.
  it(
    "is gone before the hit on it is dealt, in a game opened again",
    plays(surface, async (table) => {
      const questions: Json[] = [];
      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await table.endTurn();
      await table.endTurn();
      await table.act(
        ({ summary }) =>
          summary.startsWith("Ready Scorching Ray for an attack hit."),
        [],
      );
      await table.endTurn();
      const hit = await monsterAttacks(table, "Greatclub", STEED, [rolls(25)]);
      expect(hitPointsOf(hit, STEED)).toBe(25);
      await table.reopen();
      const dropped = await table.react(hit, "releaseReadiedSpell", [
        noting(questions),
        castsAt(STEED, undefined, { distanceFeet: 30 }),
        hitsCritically,
        rollsSpellDamage(6, 6, 6, 6),
      ]);

      // The second ray drops the steed, which has 25 Hit Points. The third ray
      // and the Greatclub have nobody left to strike, and roll nothing.
      expect(
        questions.filter(({ kind }) => kind === "rolledDice"),
      ).toHaveLength(2);
      expect(creatureOf(dropped, STEED)).toBeUndefined();
      expect(checkpointOf(dropped).currentActorId).toBe(MONSTER);
      expect((await table.acts()).map(({ label }) => label)).not.toContain(
        "Dash",
      );
      const next = await nextTurn(table);
      expect(checkpointOf(next).currentActorId).toBe(PALADIN);
      await table.goesOn();
    }),
  );

  it(
    "is gone, and its turn over, when an Opportunity Attack drops it",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(MONSTER)],
      );
      const dropped = await table.react(
        provoked,
        "opportunityAttack",
        hitsHardest,
      );
      expect(checkpointOf(dropped).currentActorId).toBe(SORCERER);
      expect(creatureOf(dropped, STEED)).toBeUndefined();
      await table.act(({ summary }) => summary === "Use Start Turn.", []);
      await table.goesOn();
    }),
  );

  it(
    "is gone in the middle of another creature's move, which goes on",
    plays(
      surface,
      async (table) => {
        await table.act(findSteed("spellSlot"), [appears(FEY)]);
        await table.endTurn();
        await table.endTurn();
        const provoked = await table.act(
          ({ label }) => label === "Move",
          [walksAwayFrom(STEED)],
        );
        const hit = await table.react(provoked, "opportunityAttack", [
          attacksFrom(WARLOCK, 5, reportsAsAsked),
          rolls(25),
          rollsTwos,
        ]);
        const rebuked = await table.react(hit, CAST_REACTION_SPELL, [
          failsSave(STEED),
          rollsSpellDamage(10, 10, 10, 10),
          // Dark One's Blessing: the steed is an enemy.
          confirmsEachRelationship,
        ]);
        expect(creatureOf(rebuked, STEED)).toBeUndefined();
        expect(checkpointOf(rebuked).currentActorId).toBe(WARLOCK);
        expect(creatureOf(rebuked, WARLOCK)?.movement.spentFeet).toBe(10);
        await table.goesOn();
      },
      { ally: WARLOCK_WISHES },
    ),
  );

  it(
    "takes the steed away when its caster dies, and the battle ends",
    plays(
      surface,
      async (table) => {
        await table.act(findSteed("spellSlot"), [appears(FEY)]);
        await table.endTurn();
        await table.endTurn();
        await table.endTurn();
        const killed = await monsterAttacks(
          table,
          "Flame Sword",
          PALADIN,
          hitsHardest,
        );
        expect(hitPointsOf(killed, PALADIN)).toBe(0);
        expect(creatureOf(killed, STEED)).toBeUndefined();
        await table.goesOn();
      },
      { statBlockId: "stat_block_fire_giant" },
    ),
  );

  // The same assumption, for a steed that goes because its caster died.
  it(
    "is gone for the rest of the spell that kills its caster",
    plays(surface, async (table) => {
      const atThePaladin = castsAt(PALADIN, undefined, { distanceFeet: 30 });
      const atTheSteed = castsAt(STEED, undefined, { distanceFeet: 30 });
      let attackRolls = 0;

      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const wounded = await monsterAttacks(
        table,
        "Greatclub",
        PALADIN,
        rollsHighest,
      );
      expect(hitPointsOf(wounded, PALADIN)).toBe(8);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      // A level 3 slot makes four rays. The first drops the Paladin, and the
      // next two are each two failed Death Saving Throws.
      const rays = await table.act(withLevelTwoSlot("Scorching Ray"), [
        inTurn(atThePaladin, atThePaladin, atThePaladin, atTheSteed),
        (hole) => {
          const roll = hitsCritically(hole);
          if (roll !== undefined) attackRolls += 1;
          return roll;
        },
        rollsSpellDamage(2, 2, 2, 2),
      ]);
      expect(attackRolls).toBe(3);
      expect(creatureOf(rays, STEED)).toBeUndefined();
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong answer, and the battle goes on without the steed",
    plays(surface, async (table) => {
      await expect(
        table.act(findSteed("spellSlot"), [appears(FEY, { formOrdinal: 4 })]),
      ).rejects.toThrow("must be one of the spell's forms");
      // The question stays open for another answer.
      const open = await table.played("read_battle_state", {});
      for (const [value, reason] of [
        [{ distanceFeet: 35 }, "must appear within 30 feet of the caster"],
        [{ combatantId: SORCERER }, "has the summoned creature's id"],
        [{ combatantId: PALADIN }, "has the summoned creature's id"],
        [{ distanceFeet: -5 }, "distanceFeet"],
        [{ occupancy: "occupied" }, "occupancy"],
      ] as const) {
        await expect(table.settle(open, [appears(FEY, value)])).rejects.toThrow(
          reason,
        );
      }

      await accepted(
        table,
        "cancel_battle_action",
        Schema.decodeUnknownSync(CancellationSchema)(
          await accepted(table, "read_battle_state", {}),
        ).actionCancellation.arguments,
      );
      const next = await nextTurn(table);
      expect(checkpointOf(next).currentActorId).toBe(SORCERER);
      expect(creatureOf(next, STEED)).toBeUndefined();
      await table.goesOn();
      expect(await paladinsSpellSlots(table)).toContainEqual({
        spellLevel: 2,
        count: 2,
        expended: 0,
      });
    }),
  );
});

playsGoOnRecord(import.meta.filename);
