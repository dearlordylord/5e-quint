// .references/srd-5.2.1/spells.md, "Find Familiar": "when you cast a spell
// with a range of touch, your familiar can deliver the touch." The familiar's
// question asks the table about the familiar, and still asks what the spell
// asks of its target.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { begun, openedPlay } from "./battle-play.test-support.ts";
import { BattleHoleSchema } from "./battle-reducer/battle-codecs.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import type { BattleHole } from "./battle-state-execution.ts";
import {
  COMPANION_TOUCH_DELIVERY_TARGET_LABEL,
  spawnedCompanionTouchDeliveryTargetHoles,
} from "./companion-subjects.ts";
import {
  curseRemovalBattle,
  removeCurseAct,
} from "./curse-removal.test-support.ts";
import { combatantId } from "./identity.ts";
import { MovementFeet } from "@dnd/shared/types";

const sourceProcedureRef = battleProcedureExecutionRefForTest("touch");
const caster = combatantId("caster");
const familiar = combatantId("familiar");

const spellTargetQuestion = (
  asks: Partial<
    Record<
      | "requiresKnownWillingTarget"
      | "asksWhetherTargetIsWilling"
      | "requiresSpiritDecision",
      true
    >
  >,
): BattleHole => ({
  kind: "targetChoice",
  holeId: holeId("battle:spell:target"),
  holeInstanceKey: holeInstanceKey("battle:spell:target"),
  label: "Spell target",
  choices: [caster, combatantId("ally")],
  spellTargetSpatialFactRequest: {
    casterId: caster,
    sourceProcedureRef,
    rangeFeet: MovementFeet.make(5),
    visibility: "notSpecifiedByProcedure",
    ...asks,
  },
});

/** The question as a saved game gives it back. */
const readBack = (hole: BattleHole) =>
  Schema.decodeUnknownSync(BattleHoleSchema)(
    JSON.parse(JSON.stringify(Schema.encodeSync(BattleHoleSchema)(hole))),
  );

describe("the target question of a familiar's touch", () => {
  it.each([
    ["Mage Armor", { requiresKnownWillingTarget: true }],
    [
      "a spell that saves only the unwilling",
      { asksWhetherTargetIsWilling: true },
    ],
    ["Revivify", { requiresSpiritDecision: true }],
  ] as const)(
    "names the familiar's fact and what %s asks of the target",
    (_spell, asks) => {
      const questions = spawnedCompanionTouchDeliveryTargetHoles(
        [spellTargetQuestion(asks)],
        familiar,
      );
      expect(questions.map(readBack)).toEqual(questions);
      expect(questions).toEqual([
        {
          kind: "targetChoice",
          holeId: "battle:spell:target",
          holeInstanceKey: "battle:spell:target",
          label: COMPANION_TOUCH_DELIVERY_TARGET_LABEL,
          choices: [caster, "ally"],
          requiresTableSpatialFact: true,
          targetSpatialFactRequest: {
            kind: "spawnedCompanionTouchSpellTarget",
            ownerId: caster,
            familiarId: familiar,
            sourceProcedureRef,
          },
          ...asks,
        },
      ]);
    },
  );

  it("leaves out the object that Remove Curse could touch instead", () => {
    const play = openedPlay(curseRemovalBattle());
    const { pending } = begun(play, removeCurseAct(play));
    const asked = pending?.holes ?? [];
    expect(asked.map(({ kind }) => kind)).toEqual([
      "targetChoice",
      "objectTargetChoice",
    ]);
    expect(
      spawnedCompanionTouchDeliveryTargetHoles(asked, familiar).map(
        ({ kind }) => kind,
      ),
    ).toEqual(["targetChoice"]);
  });
});
