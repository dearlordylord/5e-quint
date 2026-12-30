import { expect, test } from "vitest";
import {
  battleOf,
  A,
  B,
  longsword,
  person,
  spells,
} from "../../battle-runtime/src/hunt-reactions-table.test-support.ts";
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

const roll: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? {
        value: {
          total: 14,
          d20TestRoll: { tag: "single", naturalD20: 9 },
        },
      }
    : undefined;
const damage: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [4] }] } : undefined;
const hp = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === B,
  )?.hp;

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
            const initial = battleOf(
              false,
              person(A, 40, 30, longsword),
              person(B, 30, 30, spells(["shield"], 1)),
            );
            await table.deal({ session: initial.session(), sheets: [] });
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
            let finished: Played;
            if (shield) {
              finished = await table.react(
                restored,
                "castTriggeredReactionSpell",
                [],
              );
            } else {
              await expect(table.passesOnce(restored, [])).rejects.toThrow(
                "Nobody answers",
              );
              await table.reopen();
              const question = await openQuestion(table);
              expect(question.kind).toBe("rolledDice");
              expect(
                await refusal(table, { value: [{ results: [9] }] }),
              ).not.toBe("");
              finished = await table.settle(
                await table.played("read_battle_state", {}),
                [damage],
              );
            }
            expect(hp(finished)).toBe(shield ? 30 : 23);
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
