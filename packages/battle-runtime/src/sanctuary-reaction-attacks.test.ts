// spells.md:4709, Sanctuary: "any creature who targets the warded creature
// with an attack roll or a damaging spell must succeed on a Wisdom saving
// throw or either choose a new target or lose the attack or spell."
// A Fighter's Opportunity Attack and released readied attack on a Goblin
// that a Cleric's Sanctuary wards.
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE } from "./battle-reducer/targeting-save-interdiction.ts";
import { beginReaction, HIT } from "./reaction-attack.test-support.ts";
import {
  sanctuaryClericId,
  wardSaveFill,
  wardedGoblinBattle,
} from "./sanctuary-reaction-attacks.test-support.ts";

// A Retaliation attack answers damage that the warded creature dealt, and
// dealing damage ends Sanctuary, so no ward is left to save against.
const KINDS = ["opportunityAttack", "releaseReadiedAttack"] as const;

function wardedReaction(kind: (typeof KINDS)[number]) {
  const { started, subject, facts } = beginReaction(
    kind,
    undefined,
    false,
    undefined,
    wardedGoblinBattle(),
  );
  const ward = requireHole(started, "targetingSaveInterdictionOutcome");
  // The release takes its target from the trigger.
  const replayed =
    started.frontier.kind === "holes"
      ? (started.frontier.replaySubject ?? subject)
      : subject;
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) =>
    resolveBattleSubject({
      state: started.state,
      subject: replayed,
      fills: [facts, ...fills],
    });
  return { started, ward, resolve };
}

const hp = (state: {
  readonly combatants: ReadonlyMap<string, { readonly hp: unknown }>;
}) => Number(state.combatants.get(goblinId)?.hp);

describe("Sanctuary against a reaction attack", () => {
  test.each(KINDS)(
    "%s asks the attacker's Wisdom save before the roll",
    (kind) => {
      const { ward } = wardedReaction(kind);
      expect(ward).toMatchObject({
        replacementTargetKind: "attackRoll",
        choices: [],
      });
      // No answer to it leaves the Reaction unspent.
      expect(ward).not.toHaveProperty("attack.endsReactionIfImpossible");
    },
  );

  test.each(KINDS)(
    "%s is lost on a failed save, and its Reaction is spent",
    (kind) => {
      const { started, ward, resolve } = wardedReaction(kind);
      const lost = requireResolved(
        resolve([wardSaveFill(ward, "losesTheAttack")]),
      );
      expect(hp(lost.state)).toBe(hp(started.state));
      expect(
        lost.snapshot.combatants.find((c) => c.combatantId === fighterId)
          ?.reactionAvailable,
      ).toBe(false);
      if (kind === "releaseReadiedAttack") {
        expect(lost.state.readiedResponses.has(fighterId)).toBe(false);
      }
    },
  );

  test.each(KINDS)(
    "%s can't move to the Cleric, and a failed save without an outcome must lose it",
    (kind) => {
      const { ward, resolve } = wardedReaction(kind);
      expect(
        resolve([wardSaveFill(ward, { newTargetId: sanctuaryClericId })]),
      ).toMatchObject({ tag: "invalid" });
      expect(resolve([wardSaveFill(ward, "failsWithoutOutcome")])).toEqual(
        expect.objectContaining({
          tag: "invalid",
          message: TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE,
        }),
      );
    },
  );

  test.each(KINDS)("%s goes on to its roll after a passed save", (kind) => {
    const { ward, resolve } = wardedReaction(kind);
    const passed = wardSaveFill(ward, "passes");
    const roll = requireHole(resolve([passed]), "attackRoll");
    // The hit asks for its damage next.
    requireHole(resolve([passed, attackRollFill(roll, HIT)]), "rolledDice");
  });
});
