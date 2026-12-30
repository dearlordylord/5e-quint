// The tools refuse a fact that no question asked for, so a host can't hide that a
// question forgot to ask. CONTRIBUTING.md: a play "volunteers no fact that they
// don't ask for".
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  casterAndOgre,
  SECOND_CASTER,
  says,
  seesTheCasting,
  twoClericsAndOgre,
  twoSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import {
  castsAt,
  failsSave,
  misses,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";

describe.each(SURFACES)("on the %s surface", (surface) => {
  // Hex asks for the distance, since its caster must see the target, but it is no
  // attack that the caster's own cover could hide.
  it("Hex at a target with a fact that nobody asked for is refused, and so is one 95 feet away; the question takes its cover", async () => {
    await Table.play(surface, casterAndOgre("class_warlock"), async (table) => {
      const strength = says("abilityChoice", "str");
      await expect(
        table.act(casts("Hex"), [
          strength,
          castsAt(OGRE, undefined, { attackerCover: "half" }),
        ]),
      ).rejects.toThrow("doesn't ask for spellTarget.attackerCover");
      await expect(
        table.settle(await table.played("read_battle_state", {}), [
          castsAt(OGRE, undefined, { distanceFeet: 95 }),
        ]),
      ).rejects.toThrow("95 feet, past the spell's supported range of 90 feet");
      await table.settle(await table.played("read_battle_state", {}), [
        castsAt(OGRE, undefined, { cover: "half" }),
        strength,
      ]);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/spells.md:4709 (Sanctuary): "must succeed on a Wisdom
  // saving throw or either choose a new target or lose the attack or spell."
  it("Sacred Flame at a warded creature is asked where its new target stands", async () => {
    await Table.play(surface, twoClericsAndOgre(), async (table) => {
      await table.act(casts("Sanctuary"), [touches(CASTER)]);
      await table.endTurn();
      const burned = await table.act(casts("Sacred Flame"), [
        castsAt(CASTER),
        flameTurnsToOgre,
        failsSave(OGRE),
        rollsSpellDamage(2, 2),
      ]);
      expect(hitPointsOf(burned, OGRE)).toBeLessThan(68);
      await table.endTurn();
      await table.endTurn();
      // A spell of the Cleric's own ends the ward, which a battle can't end with.
      await table.act(casts("Sacred Flame"), [
        castsAt(OGRE),
        failsSave(OGRE),
        rollsSpellDamage(2, 2),
      ]);
      await table.goesOn();
    });
  });
});

/** The ward holds, and the flame descends on the Ogre: the same facts as for a target. */
const flameTurnsToOgre: Answer = (hole) =>
  hole.kind === "targetingSaveInterdictionOutcome"
    ? {
        value: {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: 2 },
          failedOutcome: {
            kind: "newTarget",
            replacementTargetKind: "nonAttack",
            targetId: OGRE,
            spatialFacts: castsAt(OGRE)({ ...hole, kind: "targetChoice" })
              ?.spatialFacts,
          },
        },
      }
    : undefined;

// ChatGPT asks the question about the casting only for Reaction spells.
it("a wrong copy of Counterspell's range is refused on the regular surface, and the right one is offered", async () => {
  await Table.play("regular", twoSorcerers(), async (table) => {
    const wrongRange: Answer = (hole) => {
      const { spatialFacts, ...fill } = seesTheCasting(hole) ?? {};
      return spatialFacts === undefined
        ? undefined
        : {
            ...fill,
            spatialFacts: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
              spatialFacts,
            ).map((fact) => ({ ...fact, rangeFeet: 90 })),
          };
    };
    const orb: Parameters<Table["act"]>[0] = ({ label, summary }) =>
      label === "Chromatic Orb" && !summary.startsWith("Ready");
    await expect(table.act(orb, [wrongRange])).rejects.toThrow(
      "copies none of the entries",
    );
    // The act isn't begun, and offers its questions again.
    const offered = await table.act(orb, [
      seesTheCasting,
      says("damageTypeChoice", "fire"),
      castsAt(SECOND_CASTER, undefined, { distanceFeet: 30 }),
    ]);
    expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    await table.passes(offered, [misses]);
    await table.goesOn();
  });
});
