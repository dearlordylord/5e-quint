import { expect, test } from "vitest";
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  battleOf,
  longswordFighterScenario,
} from "./damage-reaction-battle.test-support.ts";
import { readiedWeaponDeployment } from "../../battle-runtime/src/lab1349-paid-owner/readied-weapon-deployment.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { attacksFrom } from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  Table,
  SURFACES,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import {
  openQuestion,
  readiesAttack,
  refusal,
} from "./sanctuary-answers.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";

const A = "fighter";
const B = "wizard";
const roll: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? {
        value: {
          total: 14,
          d20TestRoll: { tag: "single", naturalD20: 7 },
        },
      }
    : undefined;
const damage: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [4] }] } : undefined;
const hp = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === B,
  )?.hp;

async function declineAndDamage(
  table: Table,
  restored: Played,
): Promise<Played> {
  await expect(table.passesOnce(restored, [])).rejects.toThrow(
    "Nobody answers",
  );
  await table.reopen();
  const optional = await openQuestion(table);
  expect(optional.kind).toBe("triggeredUseDecision");
  expect(optional.label).toBe(
    "Use Savage Attacker with this hit's damage roll",
  );
  await expect(
    table.settle(await table.played("read_battle_state", {}), [
      (hole) =>
        hole.kind === "triggeredUseDecision" &&
        hole.label === "Use Savage Attacker with this hit's damage roll"
          ? { value: "decline" }
          : undefined,
    ]),
  ).rejects.toThrow("Nobody answers");
  const question = await openQuestion(table);
  expect(question.kind).toBe("rolledDice");
  expect(await refusal(table, { value: [{ results: [9] }] })).not.toBe("");
  return table.settle(await table.played("read_battle_state", {}), [damage]);
}

test.each(SURFACES)(
  "selected readied weapon returns through Shield and decline on %s",
  async (surface) => {
    for (const shield of [true, false]) {
      let selections = 0;
      const services = createMcpApplicationServices({
        selectOfferedInterruptProcedure: (subject) => {
          const selected =
            readiedWeaponDeployment.selectOfferedInterruptProcedure(subject);
          if (selected !== undefined) selections += 1;
          return selected;
        },
        battleProcedureDependencies: readiedWeaponDeployment.dependencies,
      });
      await inSavedPlayDirectory((path) =>
        Table.open(
          surface,
          async (table) => {
            const fighterBuild = createClassLevelPathBuild(
              longswordFighterScenario,
              unitLibrary,
              8,
            );
            // Standard15 + Soldier2 + level4 ASI2 = STR19, modifier4.
            expect(fighterBuild.abilityScores.str).toBe(19);
            const initial = battleOf({
              battleIdText: "battle:readied-weapon-core",
              characters: [
                characterSheet({
                  characterIdText: "character:weapon",
                  combatantId: combatantId(A),
                  initiative: 20,
                  build: fighterBuild,
                  unitLibrary,
                }),
                characterSheet({
                  characterIdText: "character:shield",
                  combatantId: combatantId(B),
                  initiative: 10,
                  build: levelFiveWizardBuild({
                    preparedSpells: [unitId("shield")],
                  }),
                  unitLibrary,
                }),
              ],
              monsters: [],
            });
            const originalHp = initial.session.state.combatants.get(
              combatantId(B),
            )?.hp;
            if (originalHp === undefined)
              throw new Error("Expected the Wizard's HP.");
            await table.deal(initial);
            await table.act(({ label }) => label === "Ready", [readiesAttack]);
            await table.endTurn();
            const offered = await table.act(
              ({ label }) => label === "Report Ready Trigger",
              [],
            );
            const hit = await table.react(offered, "releaseReadiedAttack", [
              attacksFrom(B, 5),
              roll,
            ]);
            expect(
              hit.operation.result.envelope.frontier.decisionHole?.trigger,
            ).toBe("attackHit");
            expect(selections).toBe(1);
            await table.reopen();
            const restored = await table.played("read_battle_state", {});
            expect(
              restored.operation.result.envelope.frontier.decisionHole?.trigger,
            ).toBe("attackHit");
            const finished = shield
              ? await table.react(restored, "castTriggeredReactionSpell", [])
              : await declineAndDamage(table, restored);
            expect(hp(finished)).toBe(
              shield ? originalHp : originalHp - (4 + 4),
            );
            expect(
              finished.operation.result.envelope.frontier.holes ?? [],
            ).toEqual([]);
            expect(selections).toBe(1);
            await table.goesOn();
          },
          path,
          services,
        ),
      );
    }
  },
  300_000,
);
