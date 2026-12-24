// SRD 5.2.1 classes.md, "Rage", Strength Advantage: "You have Advantage on
// Strength checks and Strength saving throws."
import { describe, expect, it } from "vitest";
import {
  goblinId,
  wizardId,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  barbarianId,
  endTurns,
  grappled,
  rageBattle,
  raging,
} from "../../battle-runtime/src/rage-strength-advantage.test-support.ts";
import {
  castOver,
  SURFACES,
  type Surface,
} from "./battle-surface-client.test-support.ts";

const ADVANTAGE = [{ targetId: barbarianId, rollMode: "advantage" }];
const rolledWithAdvantage = {
  succeeded: true,
  d20TestRoll: {
    tag: "multiple",
    first: 3,
    second: 15,
    rollMode: "advantage",
  },
};

/** A Goblin's Grapple of the Barbarian on the surface, up to the save. */
async function grappledOn(surface: Surface, rages: boolean) {
  const opening = rages ? raging(rageBattle()) : rageBattle();
  const act = await castOver(
    surface,
    endTurns(opening, barbarianId, wizardId),
    "Unarmed Strike (Grapple)",
  );
  await act.answer("targetChoice", barbarianId, [
    {
      kind: "grappleTargetWithinReach",
      grapplerId: goblinId,
      targetId: barbarianId,
    },
  ]);
  return act;
}

describe.each(SURFACES)("a raging Barbarian on the %s surface", (surface) => {
  it("has Advantage on a Grapple's Strength save, and its roll is taken", async () => {
    const act = await grappledOn(surface, true);
    try {
      expect(act.question("grappleOutcome")).toMatchObject({
        targetSavingThrowChoices: [
          { ability: "str", targetRollModes: ADVANTAGE },
          { ability: "dex", targetRollModes: [] },
        ],
      });
      expect(
        await act.answer("grappleOutcome", rolledWithAdvantage),
      ).toMatchObject({ tag: "resolved" });
    } finally {
      await act.close();
    }
  });

  it("has none on that save without Rage", async () => {
    const act = await grappledOn(surface, false);
    try {
      expect(act.question("grappleOutcome")).toMatchObject({
        targetSavingThrowChoices: [
          { ability: "str", targetRollModes: [] },
          { ability: "dex", targetRollModes: [] },
        ],
      });
    } finally {
      await act.close();
    }
  });

  it("has Advantage on the Strength check that escapes the Grapple, and not on the Dexterity one", async () => {
    const held = grappled(
      endTurns(raging(rageBattle()), barbarianId, wizardId),
    );
    const byStrength = await castOver(
      surface,
      held,
      "Escape Grapple (Athletics)",
    );
    try {
      expect(byStrength.question("grappleOutcome")).toMatchObject({
        rollMode: "advantage",
      });
      expect(
        await byStrength.answer("grappleOutcome", { succeeded: true }),
      ).toMatchObject({ tag: "resolved" });
    } finally {
      await byStrength.close();
    }
    const byDexterity = await castOver(
      surface,
      held,
      "Escape Grapple (Acrobatics)",
    );
    try {
      expect(byDexterity.question("grappleOutcome")).not.toHaveProperty(
        "rollMode",
      );
    } finally {
      await byDexterity.close();
    }
  });
});
