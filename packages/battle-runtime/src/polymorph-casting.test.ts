// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// Who can answer a casting of Polymorph, and how far it reaches.
// RAW: .references/srd-5.2.1/spells.md, "Polymorph" ("a creature that you can
// see within range", "**Range:** 60 feet") and "Counterspell".
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  askedHole,
  begun,
  openedPlay,
  tryAnswer,
} from "./battle-play.test-support.ts";
import { battleFrontierInterruptDecisionForState } from "./battle-session-execution.ts";
import {
  findHole,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import type { BattleFill } from "./index.ts";
import {
  formOf,
  POLYMORPH,
  polymorphBattle,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  endCasterTurnAndReadyTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const DIRE_WOLF = "stat_block_dire_wolf";

describe("Polymorph's target", () => {
  const session = polymorphBattle();
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: POLYMORPH }),
  );
  const chosen = spellTargetFill(
    askedHole(asked, "targetChoice"),
    POLYMORPH,
    spellCasterId,
    spellTargetId,
  );

  test("is one the table reports within 60 feet, seen, and not behind Total Cover", () => {
    const [seen] = chosen.spatialFacts ?? [];
    expect(tryAnswer(asked, chosen).tag).toBe("accepted");
    for (const spatialFacts of [
      [],
      [{ ...seen, distanceFeet: movementFeet(61) }],
      [{ ...seen, cover: "total" }],
      [{ ...seen, targetId: spellCasterId }],
    ])
      expect(
        tryAnswer(asked, { ...chosen, spatialFacts } as BattleFill).tag,
      ).toBe("refused");
  });
});

test("each Reaction is asked for once: to the casting, then to the failed save, and then the form", () => {
  const readied = endCasterTurnAndReadyTargetRayOfFrost({
    session: polymorphBattle({
      targetClassLevels: [{ className: "wizard", level: 5 }],
      targetSpellcasting: {
        ...counterspellTargetSpellcasting(),
        cantrips: [spellRecord("ray_of_frost")],
      },
    }),
    casterId: spellCasterId,
  });
  const session = untilTurnOf(readied, spellCasterId);
  const table = battleTable(session);
  const { subject, initialHoles } = spellAct({ session, spellId: POLYMORPH });
  const target = findHole(initialHoles, "targetChoice");
  const declines = () => {
    const decision = battleFrontierInterruptDecisionForState(table.state());
    if (decision === null) throw new Error("Expected a Reaction to be asked.");
    return {
      trigger: decision.trigger,
      next: table.decide(
        interruptDecisionFill(decision.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      ),
    };
  };

  table.answer(
    subject,
    spellTargetFill(target, POLYMORPH, spellCasterId, spellTargetId),
    {
      kind: "targetSpatialFacts",
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [counterspellSeesCasterFact(session)],
    },
  );
  const casting = declines();
  expect(casting.trigger).toBe("spellCast");
  table.answer(
    subject,
    savingThrowOutcomeFill(table.hole(casting.next, "savingThrowOutcome"), [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true },
    ]),
  );
  const failed = declines();
  expect(failed.trigger).toBe("saveFailed");
  const { kind, holeId, choices } = table.hole(
    failed.next,
    "spellShapeShiftFormChoice",
  );
  const form = choices.find(({ statBlockId }) => statBlockId === DIRE_WOLF);
  if (form === undefined) throw new Error("Expected the Dire Wolf.");
  const done = table.tryAnswer(subject, {
    kind,
    holeId,
    value: form.statBlockId,
  });
  if (done.tag !== "settled") throw new Error("Expected the form.");
  expect(formOf(done.resolution.session)).toBe(DIRE_WOLF);
});
