// SRD 5.2.1, Spells, One Spell with a Spell Slot per Turn.
import { test, expect, assert } from "vitest";
import { movementFeet } from "@dnd/shared/types";
import { type BattleFill } from "./index.ts";
import {
  battleFrontierInterruptDecisionForState,
  attackRollFill,
  findHole,
  battleResolutionHolesForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

test.each([
  ["scorching_ray", 2, 3],
  ["acid_arrow", 2, 1],
  ["ice_knife", 1, 1],
  ["fire_bolt", 0, 1],
  ["ray_of_frost", 0, 1],
] as const)(
  "Shield availability on a self-hit with %s",
  (spellId, level, targetCount) => {
    const session = spellBattle({
      casterClassLevels: [{ className: "wizard", level: 5 }],
      cantrips: level > 0 ? [] : [spellRecord(spellId)],
      preparedSpells: [
        spellRecord("shield"),
        ...(level > 0 ? [spellRecord(spellId)] : []),
      ],
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 3 },
      ],
    });
    const { subject, initialHoles } = spellAct({
      session,
      spellId,
      ...(level > 0 ? { slotLevel: level } : {}),
    });
    const id = subject.actorId;
    function resolve(fills: readonly BattleFill[]) {
      const result = resolveBattleSubject({
        state: session.state,
        subject,
        fills,
      });
      assert(result.tag === "needsHoles");
      return result;
    }
    const aims: BattleFill[] = [];
    for (let i = 0; i < targetCount; i++) {
      const holes =
        i === 0 ? initialHoles : battleResolutionHolesForTest(resolve(aims));
      const target = findHole(holes, "targetChoice");
      expect(target.choices).toContain(id);
      const self = spellTargetFill(target, spellId, id, id);
      aims.push({
        ...self,
        spatialFacts:
          self.spatialFacts?.map((fact) =>
            fact.kind === "spellTarget"
              ? { ...fact, distanceFeet: movementFeet(0) }
              : fact,
          ) ?? [],
      });
    }
    const roll = findHole(
      battleResolutionHolesForTest(resolve(aims)),
      "attackRoll",
    );
    const hit = resolve([
      ...aims,
      attackRollFill(roll, {
        naturalD20: 20,
        total: 20 + Number(roll.attackBonus),
      }),
    ]);
    const questions = battleResolutionHolesForTest(hit);
    if (level === 0) {
      const decision = findHole(questions, "interruptDecision");
      expect(decision.eligibleResponders).toEqual([id]);
      expect(
        battleFrontierInterruptDecisionForState(hit.state)?.choices,
      ).toContainEqual(
        expect.objectContaining({
          kind: "nestedProcedure",
          subject: expect.objectContaining({
            command: "castTriggeredReactionSpell",
          }),
        }),
      );
    } else {
      expect(questions.map((h) => h.kind)).toEqual(["rolledDice"]);
    }
  },
);
