import { describe, expect, it } from "vitest";
import {
  castsAt,
  failsSave,
  hits,
  inTurn,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { castsAtDoor } from "./object-target-answers.test-support.ts";
import {
  CASTER,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  FAMILIAR,
  WIZARD,
  casterAgainst,
  castsSpell,
  refuses,
  withFamiliarOf,
} from "./impossible-spell-battle.test-support.ts";

// spells.md:4720 (Scorching Ray): "You can hurl them at one target within range
// or at several." spells.md:2055 (Eldritch Blast): "a creature or object within
// range." rules-glossary.md:505: a target with Total Cover "can't be targeted
// directly".
describe.each(SURFACES)(
  "a ray at an impossible target on the %s surface",
  (surface) => {
    it("is refused as it is named, for a creature and an object", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE, SECOND_OGRE]),
        async (table) => {
          const open = await refuses(
            table,
            table.act(castsSpell("Scorching Ray"), [
              inTurn(
                castsAt(OGRE, undefined, { distanceFeet: 30 }),
                castsAt(OGRE, undefined, { distanceFeet: 130 }),
              ),
            ]),
            "supported range",
          );
          await refuses(
            table,
            table.settle(open, [castsAtDoor({ cover: "total" })]),
            "range",
            "objectTargetChoice",
          );
          const cast = await table.settle(open, [
            inTurn(
              castsAt(SECOND_OGRE, undefined, { distanceFeet: 30 }),
              castsAtDoor(),
            ),
            hits,
            rollsSpellDamage(3, 3),
          ]);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 6);
          expect(hitPointsOf(cast, SECOND_OGRE)).toBe(68 - 6);
          await table.goesOn();
        },
      );
    });

    it("is refused in a cast with Quickened Spell too", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [OGRE]),
        async (table) => {
          const near = castsAt(OGRE, undefined, { distanceFeet: 30 });
          const open = await refuses(
            table,
            table.act(
              ({ summary }) =>
                summary.startsWith("Use Scorching Ray with Quickened Spell."),
              [inTurn(near, castsAt(OGRE, undefined, { distanceFeet: 125 }))],
            ),
            "supported range",
          );
          const cast = await table.settle(open, [
            near,
            hits,
            rollsSpellDamage(3, 3),
          ]);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 18);
          await table.goesOn();
        },
      );
    });

    it("of Eldritch Blast can go where the first beam goes", async () => {
      await Table.play(
        surface,
        casterAgainst("warlock", [OGRE, SECOND_OGRE]),
        async (table) => {
          const open = await refuses(
            table,
            table.act(castsSpell("Eldritch Blast"), [
              inTurn(
                castsAt(OGRE, undefined, { distanceFeet: 30 }),
                castsAt(SECOND_OGRE, undefined, {
                  distanceFeet: 30,
                  cover: "total",
                }),
              ),
            ]),
            "Total Cover",
          );
          const cast = await table.settle(open, [
            castsAt(OGRE, undefined, { distanceFeet: 30 }),
            hits,
            rollsSpellDamage(5),
          ]);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 10);
          await table.goesOn();
        },
      );
    });

    it("doesn't keep the other rays from a familiar that the first one drops", async () => {
      await Table.play(
        surface,
        withFamiliarOf(WIZARD, casterAgainst("sorcerer", [OGRE, WIZARD])),
        async (table) => {
          const cast = await table.act(castsSpell("Scorching Ray"), [
            inTurn(
              castsAt(FAMILIAR, undefined, { distanceFeet: 30 }),
              castsAt(FAMILIAR, undefined, { distanceFeet: 30 }),
              castsAt(OGRE, undefined, { distanceFeet: 30 }),
            ),
            hits,
            rollsSpellDamage(3, 3),
          ]);
          expect(hitPointsOf(cast, FAMILIAR)).toBeUndefined();
          expect(hitPointsOf(cast, OGRE)).toBe(68 - 6);
          await table.goesOn();
        },
      );
    });

    it("leaves the Reactions to a ray's hit and to its damage", async () => {
      await Table.play(
        surface,
        casterAgainst("sorcerer", [WARLOCK, WIZARD]),
        async (table) => {
          const at = (targetId: string, distanceFeet: number) =>
            castsAt(
              targetId,
              targetId === WARLOCK ? reportsAsAsked : undefined,
              { distanceFeet },
            );
          const open = await refuses(
            table,
            table.act(castsSpell("Scorching Ray"), [
              inTurn(at(WARLOCK, 30), at(WIZARD, 130)),
            ]),
            "supported range",
          );
          const rolls = [hits, rollsSpellDamage(3, 3)];
          const struck = await table.settle(open, [
            inTurn(at(WIZARD, 30), at(WARLOCK, 30)),
            ...rolls,
          ]);
          // The first ray's damage is answered before the second ray's hit.
          expect(offeredCommands(struck)).toEqual([
            "castTriggeredReactionSpell",
          ]);
          expect(hitPointsOf(struck, WARLOCK)).toBe(
            (hitPointsOf(open, WARLOCK) ?? 0) - 6,
          );
          const rebuked = await table.react(
            struck,
            "castTriggeredReactionSpell",
            [failsSave(CASTER), rollsSpellDamage(2, 2, 2, 2), hits],
          );
          expect(hitPointsOf(rebuked, CASTER)).toBe(
            (hitPointsOf(open, CASTER) ?? 0) - 8,
          );
          expect(offeredCommands(rebuked)).toContain(
            "castTriggeredReactionSpell",
          );
          const done = await table.react(
            rebuked,
            "castTriggeredReactionSpell",
            rolls,
          );
          // The Warlock has no Reaction left for the third ray.
          expect(offeredCommands(done)).toEqual([]);
          expect(hitPointsOf(done, WARLOCK)).toBe(
            (hitPointsOf(open, WARLOCK) ?? 0) - 12,
          );
          // Shield lasts until the Wizard's turn.
          await table.endTurn();
          await table.goesOn();
        },
      );
    });
  },
);
