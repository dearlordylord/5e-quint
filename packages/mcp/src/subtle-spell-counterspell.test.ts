import { describe, expect, it } from "vitest";
import { levelTenBattle } from "./chosen-target-battle.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

const SORCERER = "subtleSorcerer";
const WIZARD = "wizard";

const fliesWith =
  (metamagic: boolean) =>
  ({ summary }: { readonly summary: string }) =>
    summary.startsWith("Use Fly") && summary.includes("Subtle") === metamagic;

const choosesOnly =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return castsAt(targetId)(hole);
    const { casterId, sourceProcedureRef } =
      hole.spellTargetSpatialFactRequest as Record<string, unknown>;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

// classes.md, "Subtle Spell": "you can cast it without any Verbal, Somatic, or
// Material components", and spells.md, "Counterspell": a creature "casting a
// spell with Verbal, Somatic, or Material components".
describe.each(SURFACES)("a Subtle Fly on the %s surface", (surface) => {
  it("asks for no Counterspell and offers none", async () => {
    const battle = levelTenBattle([SORCERER, WIZARD]);
    await Table.play(surface, battle, async (table) => {
      const questions = async (metamagic: boolean) =>
        (await table.acts())
          .find(fliesWith(metamagic))
          ?.initialHoles?.map(({ kind }) => kind);
      if (surface === "regular") {
        expect(await questions(false)).toContain("targetSpatialFacts");
        expect(await questions(true)).not.toContain("targetSpatialFacts");
      }
      const cast = await table.act(fliesWith(true), [choosesOnly(SORCERER)]);
      const { envelope, result } = cast.operation.result;
      expect(result?.tag).toBe("resolved");
      expect(envelope.frontier.decisionHole).toBeUndefined();
      await table.goesOn();
    });
  });
});
