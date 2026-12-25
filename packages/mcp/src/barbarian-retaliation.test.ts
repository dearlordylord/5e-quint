import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  FIREBALL_AREA,
  attacksFrom,
  castsAt,
  choosesHamstringBlow,
  declines,
  failsSave,
  hits,
  hitsRecklessly,
  keepsListedOrder,
  misses,
  noting,
  protectsNobody,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
  usesBrutalStrike,
} from "./damage-reaction-answers.test-support.ts";
import {
  berserkerAndCaster,
  berserkerAndOgre,
  hellishRebukeBattle,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

// .references/srd-5.2.1/classes.md:365 (Retaliation): "When you take damage
// from a creature that is within 5 feet of you, you can take a Reaction to make
// one melee attack against that creature, using a weapon or an Unarmed Strike."
describe.each(SURFACES)("Retaliation on the %s surface", (surface) => {
  const ogreAttacks = (table: Table, weapon: string, distanceFeet: number) =>
    table.act(
      ({ summary }) => summary.includes(weapon),
      [attacksFrom(BARBARIAN, distanceFeet), hits, rollsTwos, declines],
    );

  it("is offered to a Barbarian 10, not 9, after a hit the table reports from 5 feet, and strikes back", async () => {
    let offeredAtNine: readonly unknown[] | undefined;
    await Table.play(surface, berserkerAndOgre("ogre", 9), async (table) => {
      offeredAtNine = offeredCommands(
        await ogreAttacks(table, "with Greatclub", 5),
      );
      expect(offeredAtNine).toEqual([]);
    });
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const offered = await ogreAttacks(table, "with Greatclub", 5);
      expect(offeredCommands(offered)).toContain("retaliationAttack");
      const struck = await table.react(offered, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const [before, after] = [offered, struck].map(
        (played) =>
          played.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId: id }) => id === OGRE,
          )?.hp,
      );
      expect(Number(after)).toBeLessThan(Number(before));
      table.shows({
        unitId: "barbarian_retaliation",
        place: "battle",
        withRecord: offeredCommands(offered),
        withoutRecord: offeredAtNine,
      });
      await table.goesOn();
    });
  });

  it("is not offered after a hit the table reports from 10 feet", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const thrown = await ogreAttacks(
        table,
        "with Javelin as a ranged attack",
        10,
      );
      expect(offeredCommands(thrown)).toEqual([]);
      expect(thrown.operation.result.result).toEqual({ tag: "resolved" });
    });
  });

  it("is offered after an Opportunity Attack hits the Barbarian", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      expect(offeredCommands(provoked)).toContain("opportunityAttack");
      const hit = await table.react(provoked, "opportunityAttack", [
        attacksFrom(BARBARIAN, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(offeredCommands(hit)).toContain("retaliationAttack");
    });
  });

  // .references/srd-5.2.1/classes.md:274 (Reckless Attack): "When you make your
  // first attack roll on your turn, you can decide to attack recklessly."
  // classes.md:308 (Brutal Strike): "If you use Reckless Attack, you can forgo
  // any Advantage on one Strength-based attack roll of your choice on your turn."
  it("takes Reckless Attack and Brutal Strike on the Barbarian's own turn", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      const hit = await table.react(provoked, "opportunityAttack", [
        attacksFrom(BARBARIAN, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const retaliated = await table.react(hit, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        usesBrutalStrike,
        hitsRecklessly("normal"),
        keepsListedOrder,
        choosesHamstringBlow,
        rollsTwos,
        declines,
      ]);
      expect(retaliated.operation.result.result?.tag).toBe("resolved");
      const speeds =
        retaliated.operation.result.envelope.checkpoint.combatants.map(
          ({ combatantId: id, movement }) => [id, movement.speedFeet],
        );
      expect(speeds).toContainEqual([OGRE, 25]);

      // Reckless Attack lasts, and Brutal Strike's one roll of the turn is used.
      const questions: Json[] = [];
      await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [noting(questions), attacksFrom(OGRE, 5), misses, declines],
      );
      expect(questions).toContainEqual(
        expect.objectContaining({ kind: "attackRoll", rollMode: "advantage" }),
      );
      expect(questions.map(({ label }) => label)).not.toContain(
        "Use Brutal Strike",
      );
    });
  });

  it("leaves no Reckless Attack for the turn's later attacks when that first roll went without it", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      const plainly = [attacksFrom(BARBARIAN, 5), hits, rollsTwos, declines];
      const hit = await table.react(provoked, "opportunityAttack", plainly);
      await table.react(hit, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const questions: Json[] = [];
      await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [noting(questions), attacksFrom(OGRE, 5), misses, declines],
      );
      const roll = questions.find(({ kind }) => kind === "attackRoll");
      expect(roll).not.toHaveProperty("ongoingFeatureActivations");
      expect(roll).not.toHaveProperty("rollMode");
    });
  });

  it("does not take Reckless Attack off the Barbarian's turn", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const offered = await ogreAttacks(table, "with Greatclub", 5);
      const questions: Json[] = [];
      await table.react(offered, "retaliationAttack", [
        noting(questions),
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(questions.map(({ label }) => label)).not.toContain(
        "Use Brutal Strike",
      );
      const roll = questions.find(({ kind }) => kind === "attackRoll");
      expect(roll).not.toHaveProperty("ongoingFeatureActivations");
    });
  });

  it.each([
    ["is offered", "near", reportsAsAsked, ["retaliationAttack"]],
    ["is not offered", "nowhere near", () => [], []],
  ] as const)(
    "%s after Vicious Mockery from a caster the table reports %s",
    async (_offer, _where, reports, commands) => {
      const battle = berserkerAndCaster(bardLevelPathScenario);
      await Table.play(surface, battle, async (table) => {
        const mocked = await table.act(casts("Vicious Mockery"), [
          castsAt(BARBARIAN, reports),
          failsSave(BARBARIAN),
          rollsSpellDamage(2, 2),
        ]);
        expect([...new Set(offeredCommands(mocked))]).toEqual(commands);
      });
    },
  );

  it("is offered after a Fireball when the table answers the area question", async () => {
    const battle = berserkerAndCaster(wizardLevelPathScenario);
    await Table.play(surface, battle, async (table) => {
      const burns: Answer = (hole) => {
        const answer = failsSave(BARBARIAN, FIREBALL_AREA)(hole);
        return answer && { ...answer, spatialFacts: reportsAsAsked(hole) };
      };
      const offered = await table.act(casts("Fireball"), [
        protectsNobody,
        burns,
        rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
      ]);
      expect(offeredCommands(offered)).toContain("retaliationAttack");
    });
  });

  it("refuses a source within 5 feet that the attack reports 10 feet away, and stays open", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const near = (hole: Json): readonly Json[] => [
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: BARBARIAN,
          damageSourceId: OGRE,
          sourceProcedureRef: Schema.decodeUnknownSync(
            Schema.Struct({
              attack: Schema.Struct({
                selection: Schema.Struct({ procedureRef: Schema.String }),
              }),
            }),
          )(hole).attack.selection.procedureRef,
          rangeFeet: 5,
          reactorCanSeeSource: true,
        },
      ];
      const throwsFromTenFeet = (reports: (hole: Json) => readonly Json[]) => [
        attacksFrom(BARBARIAN, 10, reports),
        hits,
        rollsTwos,
        declines,
      ];
      await expect(
        table.act(
          ({ summary }) => summary.includes("with Javelin as a ranged attack"),
          throwsFromTenFeet(near),
        ),
      ).rejects.toThrow(
        "ogre is reported 10 feet from barbarian, so it can't be within 5 feet",
      );
      const thrown = await table.settle(
        await table.played("read_battle_state", {}),
        throwsFromTenFeet(() => []),
      );
      expect(thrown.operation.result.result?.tag).toBe("resolved");
    });
  });
});

// .references/srd-5.2.1/spells.md (Hellish Rebuke): a Reaction "which you take in
// response to taking damage from a creature that you can see within 60 feet of
// yourself". An attack's distance doesn't say whether the caster sees it.
describe.each(SURFACES)("Hellish Rebuke on the %s surface", (surface) => {
  const ogreHits = async (
    table: Table,
    reports: (hole: Json) => readonly Json[],
  ) =>
    table.act(
      ({ summary }) => summary.includes("with Greatclub"),
      [attacksFrom(WARLOCK, 5, reports), hits, rollsTwos, declines],
    );

  it("is offered after an attack whose question asked for sight of the attacker", async () => {
    await Table.play(surface, hellishRebukeBattle(), async (table) => {
      const offered = await ogreHits(table, reportsAsAsked);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    });
  });

  it("is not offered when the table says nothing", async () => {
    await Table.play(surface, hellishRebukeBattle(), async (table) => {
      expect(offeredCommands(await ogreHits(table, () => []))).toEqual([]);
    });
  });

  // rules-glossary.md:877 (Hide): "You stop being hidden immediately after any of
  // the following occurs: [...] you make an attack roll". The attacker unseen for
  // its attack is seen when the damage lands.
  it("answers an attacker that was unseen until it struck", async () => {
    await Table.play(surface, hellishRebukeBattle(), async (table) => {
      const offered = await ogreHits(table, (hole) => [
        ...reportsAsAsked(hole),
        {
          kind: "attackTargetCannotSeeAttacker",
          attackerId: OGRE,
          targetId: WARLOCK,
        },
      ]);
      const rebuked = await table.react(offered, "castTriggeredReactionSpell", [
        failsSave(OGRE),
        rollsSpellDamage(5, 5),
      ]);
      const [before, after] = [offered, rebuked].map(
        (played) =>
          played.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId: id }) => id === OGRE,
          )?.hp,
      );
      expect(Number(before) - Number(after)).toBe(10);
      await table.endTurn();
    });
  });
});

playsGoOnRecord(import.meta.filename);
