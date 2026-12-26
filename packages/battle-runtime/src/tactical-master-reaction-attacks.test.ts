// classes.md:4842, Tactical Master: "When you attack with a weapon whose
// mastery property you can use, you can replace that property with the Push,
// Sap, or Slow property for that attack." equipment.md:92: "Each weapon has a
// mastery property". Nothing limits either to the Attack action, so a
// Reaction attack offers the replacement too.
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  damageRollFill,
  fighterVsGoblinBattle,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  simultaneousEffectOrderFill,
  snapshotBattle,
  tacticalMasterReplacementUnitRefs,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import {
  HIT,
  MISS,
  beginReaction,
  grazeSeed,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";
import {
  sanctuaryCleric,
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

const KINDS = [
  "opportunityAttack",
  "releaseReadiedAttack",
  "retaliationAttack",
] as const;

/** The Fighter's Greatsword (Graze), with Tactical Master. */
const tacticalSeed = {
  ...grazeSeed,
  characterUnitRefs: [
    ...grazeSeed.characterUnitRefs,
    ...tacticalMasterReplacementUnitRefs(),
  ],
};

function tacticalReaction(kind: (typeof KINDS)[number]) {
  return kind === "retaliationAttack"
    ? beginReaction(
        kind,
        undefined,
        true,
        undefined,
        retaliationBattle(tacticalSeed),
      )
    : beginReaction(
        kind,
        undefined,
        false,
        undefined,
        fighterVsGoblinBattle(tacticalSeed),
      );
}

function answerAfterHit(hole: BattleHole): BattleFill {
  if (hole.kind === "simultaneousEffectOrder") {
    return simultaneousEffectOrderFill(hole);
  }
  if (hole.kind === "triggeredUseDecision") {
    return triggeredUseDecisionFill(hole, "use");
  }
  return damageRollFill(hole, 1);
}

const goblinOf = (state: BattleState) =>
  snapshotBattle(state).combatants.find(
    ({ combatantId }) => combatantId === goblinId,
  );

/** The Reaction attack with this replacement and roll, its questions answered. */
function attacksWith(
  kind: (typeof KINDS)[number],
  mastery: "slow" | "decline",
  roll: typeof HIT | typeof MISS,
) {
  const { started, subject, facts } = tacticalReaction(kind);
  const choice = unitFeatureDecisionFill(
    requireHole(started, "unitFeatureDecision"),
    mastery,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: started.state, subject, fills });
  const fills: BattleFill[] = [facts, choice];
  fills.push(attackRollFill(requireHole(resolve(fills), "attackRoll"), roll));
  let result = resolve(fills);
  while (result.tag === "needsHoles" && result.frontier.kind === "holes") {
    const [hole] = result.frontier.holes;
    if (hole === undefined) break;
    fills.push(answerAfterHit(hole));
    result = resolve(fills);
  }
  return { before: started.state, after: requireResolved(result).state };
}

const goblinSpeed = (state: BattleState) =>
  Number(goblinOf(state)?.movement.speedFeet);

describe("Tactical Master in a Reaction attack", () => {
  test.each(KINDS)("%s asks it before the roll", (kind) => {
    const { started } = tacticalReaction(kind);
    expect(requireHole(started, "unitFeatureDecision")).toMatchObject({
      label: "Tactical Master mastery replacement",
    });
  });

  test.each(
    KINDS.flatMap(
      (kind) =>
        [
          { kind, mastery: "slow", slowed: true },
          { kind, mastery: "decline", slowed: false },
        ] as const,
    ),
  )(
    "$kind answered with $mastery slows the Goblin: $slowed",
    ({ kind, mastery, slowed }) => {
      const { before, after } = attacksWith(kind, mastery, HIT);
      expect(goblinSpeed(before) - goblinSpeed(after)).toBe(slowed ? 10 : 0);
    },
  );

  // equipment.md, Graze: "If your attack roll with this weapon misses a
  // creature, you can deal damage to that creature".
  test.each(
    KINDS.flatMap(
      (kind) =>
        [
          { kind, mastery: "decline", grazes: true },
          { kind, mastery: "slow", grazes: false },
        ] as const,
    ),
  )(
    "$kind that misses with $mastery keeps Graze: $grazes",
    ({ kind, mastery, grazes }) => {
      const { before, after } = attacksWith(kind, mastery, MISS);
      expect(
        Number(goblinOf(before)?.hp) - Number(goblinOf(after)?.hp) > 0,
      ).toBe(grazes);
    },
  );

  test.each(KINDS)(
    "%s refuses an attack roll before the replacement",
    (kind) => {
      const { started, subject, facts } = tacticalReaction(kind);
      const choice = unitFeatureDecisionFill(
        requireHole(started, "unitFeatureDecision"),
        "decline",
      );
      const roll = attackRollFill(
        requireHole(
          resolveBattleSubject({
            state: started.state,
            subject,
            fills: [facts, choice],
          }),
          "attackRoll",
        ),
        HIT,
      );
      expect(
        resolveBattleSubject({
          state: started.state,
          subject,
          fills: [facts, roll],
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "Tactical Master replacement must be filled before the attack roll.",
      });
    },
  );

  // spells.md, Sanctuary: the attacker saves, or loses the attack, before it
  // attacks. A Retaliation attack never meets a ward: dealing damage ended it.
  test.each(["opportunityAttack", "releaseReadiedAttack"] as const)(
    "%s at a warded creature asks it after the ward's save, and not of a lost attack",
    (kind) => {
      const { started, subject, facts } = beginReaction(
        kind,
        undefined,
        false,
        undefined,
        withSanctuaryOn(
          fighterVsGoblinBattle({
            ...tacticalSeed,
            others: [sanctuaryCleric()],
          }),
        ),
      );
      const ward = requireHole(started, "targetingSaveInterdictionOutcome");
      // The release takes its target from the trigger.
      const replayed =
        started.frontier.kind === "holes"
          ? (started.frontier.replaySubject ?? subject)
          : subject;
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: started.state,
          subject: replayed,
          fills: [facts, ...fills],
        });
      requireResolved(resolve([wardSaveFill(ward, "losesTheAttack")]));
      const passed = wardSaveFill(ward, "passes");
      const choice = requireHole(resolve([passed]), "unitFeatureDecision");
      expect(choice.label).toBe("Tactical Master mastery replacement");
      requireHole(
        resolve([passed, unitFeatureDecisionFill(choice, "push")]),
        "attackRoll",
      );
    },
  );
});
