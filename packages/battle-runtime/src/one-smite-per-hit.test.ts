// SRD 5.2.1 playing-the-game.md:687: "You can take only one Bonus Action on
// your turn, so you must choose which Bonus Action to use if you have more than
// one available." Divine Smite, Searing Smite and Ensnaring Strike are each
// "Bonus Action, which you take immediately after hitting" (spells.md). Savage
// Attacker takes none (feats.md).
import { describe, expect, test } from "vitest";
import { triggeredUseDecisionFill } from "./battle-runtime.test-support.ts";
import { PLAYS } from "./hunt-reactions-table.test-support.ts";
import { smiteHit } from "./smite-hit.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";

const SAVAGE = "feat_savage_attacker";
const ONE =
  "A hit can take only one spell cast with the attacker's one Bonus Action.";

describe.each(PLAYS)(
  "a Longsword hit with three spells to cast, %s",
  (_play, saved) => {
    const hit = (spellFirst: boolean) => {
      const t = smiteHit({ saved, bonusActionLeft: true });
      expect(t.asks()).toEqual(["simultaneousEffectOrder"]);
      t.order(spellFirst);
      return t;
    };
    const cost = (t: ReturnType<typeof hit>) => ({
      bonusActionLeft: t.bonusActionLeft(),
      slots: t.slotsSpent(),
    });

    test("asks about no other spell once a smite is taken", () => {
      const t = hit(false);
      expect(t.asks()).toEqual(["divine_smite", SAVAGE, "searing_smite"]);
      const searing = t.questionOf("searing_smite");
      t.decide("divine_smite", "use");
      expect(t.asks()).toEqual([SAVAGE]);
      expect(
        t.table.refusal({
          kind: "ordinarySubject",
          subject: t.table.holes().replaySubject,
          fills: [triggeredUseDecisionFill(searing, "use")],
        }),
      ).toBe(ONE);
      t.decide(SAVAGE, "decline");
      t.damage();
      // Ensnaring Strike would come after the damage.
      expect(t.asks()).toEqual([]);
      expect([t.table.hp(spellTargetId), cost(t)]).toEqual([
        60 - 3,
        { bonusActionLeft: false, slots: 1 },
      ]);
    });

    test("still asks about the other spells while each is declined", () => {
      const t = hit(false);
      t.decide(SAVAGE, "decline");
      t.decide("divine_smite", "decline");
      expect(t.asks()).toEqual(["searing_smite"]);
      t.decide("searing_smite", "decline");
      t.damage();
      expect(t.asks()).toEqual(["ensnaring_strike"]);
      t.decide("ensnaring_strike", "use");
      t.failsSave();
      expect([t.asks(), cost(t)]).toEqual([
        [],
        { bonusActionLeft: false, slots: 1 },
      ]);
    });

    test("asks about no smite after a spell cast before the damage", () => {
      const t = hit(true);
      expect(t.asks()).toEqual(["ensnaring_strike"]);
      t.decide("ensnaring_strike", "use");
      t.failsSave();
      expect(t.asks()).toEqual([SAVAGE]);
      t.decide(SAVAGE, "decline");
      t.damage();
      expect([t.asks(), cost(t)]).toEqual([
        [],
        { bonusActionLeft: false, slots: 1 },
      ]);
    });

    test("asks only about Savage Attacker once the Bonus Action is spent", () => {
      const t = smiteHit({ saved, bonusActionLeft: false });
      expect(t.asks()).toEqual([SAVAGE]);
    });
  },
);
