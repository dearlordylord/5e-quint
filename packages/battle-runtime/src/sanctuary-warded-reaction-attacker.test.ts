// spells.md:4709, Sanctuary: "The spell ends if the warded creature makes an
// attack roll, casts a spell, or deals damage." A Fighter warded by the
// Cleric's Sanctuary makes a Reaction attack on the Goblin and misses.
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  triggeredUseDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  beginReaction,
  grazeSeed,
  MISS,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";
import {
  sanctuaryCleric,
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";
import { sanctuaryWard } from "./sanctuary-ward.test-support.ts";

const KINDS = [
  "opportunityAttack",
  "releaseReadiedAttack",
  "retaliationAttack",
] as const;

const warded = (state: Parameters<typeof sanctuaryWard>[0]) =>
  sanctuaryWard(state, fighterId) !== undefined;

/**
 * The Fighter's Reaction attack up to its roll. A Retaliation answers the
 * Goblin's hit, so the ward is put on the Fighter after that hit.
 */
function wardedFighterReaction(kind: (typeof KINDS)[number]) {
  if (kind === "retaliationAttack") {
    const begun = beginReaction(
      kind,
      undefined,
      false,
      undefined,
      retaliationBattle(grazeSeed, { others: [sanctuaryCleric()] }),
    );
    const state = withSanctuaryOn(begun.started.state, fighterId);
    return { ...begun, started: { ...begun.started, state } };
  }
  return beginReaction(
    kind,
    undefined,
    false,
    undefined,
    withSanctuaryOn(
      fighterVsGoblinBattle({ ...grazeSeed, others: [sanctuaryCleric()] }),
      fighterId,
    ),
  );
}

describe("a warded creature's Reaction attack", () => {
  test.each(KINDS)(
    "%s that misses ends the attacker's Sanctuary at its roll",
    (kind) => {
      const { started, facts, ...begun } = wardedFighterReaction(kind);
      // The release takes its target from the trigger.
      const subject =
        started.frontier.kind === "holes"
          ? started.frontier.replaySubject
          : begun.subject;
      // Taking the Reaction is no attack roll yet.
      expect(warded(started.state)).toBe(true);
      const fills = [
        facts,
        attackRollFill(requireHole(started, "attackRoll"), MISS),
      ];
      const rolled = resolveBattleSubject({
        state: started.state,
        subject,
        fills,
      });
      const graze = requireHole(rolled, "triggeredUseDecision");
      // The roll is made only once its questions are answered.
      expect(rolled.tag === "needsHoles" && warded(rolled.state)).toBe(true);
      // Graze is declined, so the miss deals no damage.
      const done = requireResolved(
        resolveBattleSubject({
          state: started.state,
          subject,
          fills: [...fills, triggeredUseDecisionFill(graze, "decline")],
        }),
      );
      expect(done.state.combatants.get(goblinId)?.hp).toBe(
        started.state.combatants.get(goblinId)?.hp,
      );
      expect(warded(done.state)).toBe(false);
    },
  );

  test("that its target's ward makes it lose keeps the attacker's Sanctuary", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      undefined,
      false,
      undefined,
      withSanctuaryOn(
        withSanctuaryOn(
          fighterVsGoblinBattle({ ...grazeSeed, others: [sanctuaryCleric()] }),
        ),
        fighterId,
      ),
    );
    const ward = requireHole(started, "targetingSaveInterdictionOutcome");
    const lost = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [facts, wardSaveFill(ward, "losesTheAttack")],
      }),
    );
    expect(warded(lost.state)).toBe(true);
    expect(
      lost.snapshot.combatants.find((c) => c.combatantId === fighterId)
        ?.reactionAvailable,
    ).toBe(false);
  });
});
