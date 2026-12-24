// A Reaction to a hit resumes the attack from its answers, and Tactical Master's
// choice is one of them. SRD 5.2.1 classes.md, "Tactical Master": "When you
// attack with a weapon whose mastery property you can use, you can replace that
// property with the Push, Sap, or Slow property for that attack."
import { expect, test } from "vitest";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFill,
  fighterAttackSubject,
  interruptDecisionFill,
  longswordWeaponMasterySelections,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  simultaneousEffectOrderFill,
  snapshotBattle,
  startBattleSessionRight,
  tacticalMasterReplacementUnitRefs,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** A Fighter with Tactical Master and a Longsword (Sap), and a caster of Shield. */
function fighterAndShieldCaster(): BattleState {
  return startBattleSessionRight({
    battleId: battleId("tactical-master-before-shield"),
    combatants: [
      characterSeed({
        initiative: 20,
        weaponMasteries: longswordWeaponMasterySelections(),
        characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      }),
      characterCreature({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 10,
        currentHp: 100,
        maxHp: 100,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("shield")],
        }),
      }),
    ],
  }).state;
}

function answerToHit(hole: BattleHole): BattleFill {
  if (hole.kind === "simultaneousEffectOrder") {
    return simultaneousEffectOrderFill(hole);
  }
  if (hole.kind === "triggeredUseDecision") {
    return triggeredUseDecisionFill(hole, "use");
  }
  return damageRollFill(hole, 1);
}

function wizardIn(state: BattleState) {
  const wizard = snapshotBattle(state).combatants.find(
    ({ combatantId }) => combatantId === wizardId,
  );
  if (wizard === undefined) throw new Error("Expected the Wizard.");
  return { hp: Number(wizard.hp), speed: Number(wizard.movement.speedFeet) };
}

test.each([
  { mastery: "slow", shield: "declined", slowed: true },
  { mastery: "slow", shield: "cast", slowed: true },
  { mastery: "decline", shield: "declined", slowed: false },
  { mastery: "decline", shield: "cast", slowed: false },
] as const)(
  "Tactical Master answered with $mastery stands when Shield is $shield after the hit",
  ({ mastery, shield, slowed }) => {
    const opening = fighterAndShieldCaster();
    const subject = fighterAttackSubject(opening);
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: opening, subject, fills });
    const target = attackTargetFill(
      attackInitialTargetHole(opening, subject),
      subject.actorId,
      wizardId,
    );
    const choice = unitFeatureDecisionFill(
      requireHole(resolve([target]), "unitFeatureDecision"),
      mastery,
    );
    const roll = attackRollFill(
      requireHole(resolve([target, choice]), "attackRoll"),
      { total: 30, naturalD20: 15 },
    );
    const hit = resolve([target, choice, roll]);
    if (hit.tag !== "needsHoles" || hit.frontier.kind !== "interruptDecision") {
      throw new Error("Expected the Reaction to the hit.");
    }
    const [offered] = hit.frontier.choices;
    if (
      offered?.kind !== "nestedProcedure" ||
      offered.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected Shield.");
    }

    let result = resolveBattleInterrupt({
      state: hit.state,
      fill: interruptDecisionFill(
        hit.frontier.decisionHole,
        shield === "declined"
          ? { kind: "decline", responderId: wizardId }
          : {
              kind: "resolve",
              responderId: wizardId,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: offered.subject.procedureRef,
                fills: [],
              },
            },
      ),
    });
    const fills: BattleFill[] = [];
    while (result.tag === "needsHoles" && result.frontier.kind === "holes") {
      const { state } = result;
      const { replaySubject, holes } = result.frontier;
      fills.push(answerToHit(holes[0]));
      result = resolveBattleSubject({ state, subject: replaySubject, fills });
    }

    const [before, after] = [
      wizardIn(opening),
      wizardIn(requireResolved(result).state),
    ];
    expect(after.hp).toBeLessThan(before.hp);
    expect(before.speed - after.speed).toBe(slowed ? 10 : 0);
  },
);
