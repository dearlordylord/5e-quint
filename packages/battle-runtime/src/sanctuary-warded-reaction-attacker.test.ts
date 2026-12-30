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
import type { BattleState } from "./index.ts";
import {
  beginReaction,
  grazeSeed,
  MISS,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";
import {
  sanctuaryCleric,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

const KINDS = [
  "opportunityAttack",
  "releaseReadiedAttack",
  "retaliationAttack",
] as const;

const warded = (state: BattleState) =>
  state.combatants
    .get(fighterId)
    ?.activeEffects.some(({ kind }) => kind === "targetingSaveInterdiction");

/**
 * The Fighter's Reaction attack up to its roll. A Retaliation answers the
 * Goblin's hit, which first had to pass the Fighter's ward; the ward is put
 * on the Fighter once that hit is done.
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
      const graze = requireHole(
        resolveBattleSubject({ state: started.state, subject, fills }),
        "triggeredUseDecision",
      );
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
});
