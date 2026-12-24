// A Reaction to a hit resumes the attack from its answers. SRD 5.2.1 classes.md,
// "Brutal Strike": "If you use Reckless Attack, you can forgo any Advantage on
// one Strength-based attack roll of your choice on your turn".
import {
  combatantId,
  resolveBattleInterrupt,
  resolveBattleSubject,
  type BattleFill,
} from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attackDamageUsesDecided,
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  ordinaryAttackDamageFills,
  requireHole,
  requireResolved,
  unitFeatureDecisionFill,
} from "./sdk-integration.test-support.ts";

const barbarianId = combatantId("combatant:barbarian");
const wizardId = combatantId("combatant:wizard");

function barbarianAndWizard() {
  return battleSessionFromSheets({
    battleIdText: "battle:brutal-strike-and-shield",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: barbarianId,
        build: createClassLevelPathBuild(
          barbarianLevelPathScenario,
          unitLibrary,
          9,
        ),
        initiative: 20,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: "character:wizard",
        combatantId: wizardId,
        build: createClassLevelPathBuild(
          wizardLevelPathScenario,
          unitLibrary,
          9,
        ),
        initiative: 10,
        unitLibrary,
      }),
    ],
    monsters: [],
  });
}

test.each(["declines", "casts"] as const)(
  "a Reckless hit without Brutal Strike goes on to its damage when the target %s Shield",
  (shield) => {
    const session = barbarianAndWizard();
    const { state, context } = session;
    const subject = attackSubject(session, barbarianId, "Longsword");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const target = attackTargetFill(
      requireHole(resolve([]), "targetChoice"),
      barbarianId,
      wizardId,
      "Longsword",
    );
    const declined = unitFeatureDecisionFill(
      requireHole(resolve([target]), "unitFeatureDecision"),
      "decline",
    );
    const roll = attackRollFill(
      requireHole(resolve([target, declined]), "attackRoll"),
      { total: 30, naturalD20: 15, rollMode: "advantage" },
    );
    const recklessAttack = context.characters
      .get(barbarianId)
      ?.unitProcedureOwnership.find(
        (entry) => entry.unitId === unitId("barbarian_reckless_attack"),
      )?.procedureRef;
    if (recklessAttack === undefined) throw new Error("Expected the feature.");

    const hit = resolve([
      target,
      declined,
      {
        ...roll,
        value: {
          ...roll.value,
          activatedOngoingFeatureProcedureRef: recklessAttack,
        },
      },
    ]);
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
    const answered = resolveBattleInterrupt({
      state: hit.state,
      fill: {
        kind: "interruptDecision",
        holeId: hit.frontier.decisionHole.holeId,
        value:
          shield === "declines"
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
      },
    });

    if (answered.tag !== "needsHoles" || answered.frontier.kind !== "holes") {
      throw new Error(`The attack stopped: ${JSON.stringify(answered)}`);
    }
    const damaging = {
      state: answered.state,
      subject: answered.frontier.replaySubject,
    };
    const { fills, damage } = attackDamageUsesDecided({
      ...damaging,
      prefixFills: [],
    });
    const { state: after } = requireResolved(
      resolveBattleSubject({
        ...damaging,
        fills: ordinaryAttackDamageFills({
          ...damaging,
          prefixFills: fills,
          damage,
          damageDice: [[1]],
        }),
      }),
    );
    expect(after.combatants.get(wizardId)?.hp).toBeLessThan(
      Number(state.combatants.get(wizardId)?.hp),
    );
    expect(after.currentTurnResources.brutalStrike).toEqual({
      kind: "available",
    });
  },
);
