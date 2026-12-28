// .references/srd-5.2.1/spells.md, "Dispel Magic" on a creature that "Gaseous
// Form" turned to mist: "Any ongoing spell of level 3 or lower on the target
// ends. For each ongoing spell of level 4 or higher on the target, make an
// ability check using your spellcasting ability (DC 10 plus that spell's
// level). On a successful check, the spell ends."
import { describe, expect, test } from "vitest";

import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  abilityCheckFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
} from "./battle-play.test-support.ts";
import {
  GASEOUS_FORM_EFFECTS,
  castGaseousForm,
  effectKinds,
  fallsPending,
  gaseousAllyId as allyId,
  gaseousBattle,
  settledSession,
  turnEnded,
} from "./gaseous-form.test-support.ts";
import type { BattleState, CombatantId } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** Gaseous Form is on these creatures, and the target can dispel it. */
function mistBeforeDispeller(
  targetIds: readonly CombatantId[],
  { cast, dispel }: { readonly cast: 3 | 4; readonly dispel: 3 | 4 },
): BattleRuntimeSession {
  return turnEnded(
    castGaseousForm(
      gaseousBattle({
        targetSpellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("dispel_magic")],
          spellSlots: [{ spellLevel: dispel, count: 1 }],
        }),
      }),
      targetIds,
      cast,
    ),
  );
}

/** The target's Dispel Magic, asked what it is cast on. */
function dispelling(session: BattleRuntimeSession) {
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: "dispel_magic" }),
  );
  const hole = askedHole(asked, "ongoingSpellTargetChoice");
  return {
    hole,
    at: (target: (typeof hole.choices)[number]) =>
      answered(asked, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: target,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
      }),
  };
}

const creature = (id: CombatantId) =>
  ({ kind: "combatant", combatantId: id }) as const;

const concentration = (state: BattleState) =>
  requireCombatant(state, spellCasterId).concentration;

describe("Dispel Magic on Gaseous Form", () => {
  test("offers the form beside the creatures, and either choice ends all of the casting and leads to the fall", () => {
    const session = mistBeforeDispeller([allyId], { cast: 3, dispel: 3 });
    const { hole, at } = dispelling(session);
    const form = requireCombatant(session.state, allyId).activeEffects[0];
    if (form?.kind !== "mistCloudForm") throw new Error("Expected the form.");
    const magicalEffect = {
      kind: "magicalEffect",
      effect: {
        kind: "spellActiveEffect",
        activeEffectKind: "mistCloudForm",
        effectRef: form.effectRef,
      },
    } as const;
    expect(hole.choices).toEqual([
      creature(spellCasterId),
      creature(spellTargetId),
      creature(allyId),
      magicalEffect,
    ]);
    for (const target of [creature(allyId), magicalEffect]) {
      const ended = settledSession(at(target)).state;
      expect(effectKinds(ended, allyId)).toEqual([]);
      expect(fallsPending(ended)).toEqual([allyId]);
      expect(concentration(ended)).toBeNull();
    }
  });

  test("ends the form of the creature it targets, and no other", () => {
    const session = mistBeforeDispeller([spellCasterId, allyId], {
      cast: 4,
      dispel: 4,
    });
    const ended = settledSession(
      dispelling(session).at(creature(allyId)),
    ).state;
    expect(effectKinds(ended, allyId)).toEqual([]);
    expect(fallsPending(ended)).toEqual([allyId]);
    expect(effectKinds(ended, spellCasterId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(concentration(ended)).toEqual(concentration(session.state));
  });

  test("does nothing to it on a creature that isn't misty", () => {
    const session = mistBeforeDispeller([allyId], { cast: 3, dispel: 3 });
    const after = settledSession(
      dispelling(session).at(creature(spellTargetId)),
    ).state;
    expect(effectKinds(after, allyId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(fallsPending(after)).toEqual([]);
  });

  test.each([
    { total: 14, left: [] },
    { total: 13, left: GASEOUS_FORM_EFFECTS },
  ])(
    "from a level 3 slot needs a check of 14 against a level 4 casting: $total",
    ({ total, left }) => {
      const aimed = dispelling(
        mistBeforeDispeller([allyId], { cast: 4, dispel: 3 }),
      ).at(creature(allyId));
      const check = askedHole(aimed, "spellcastingAbilityCheck");
      expect(check).toMatchObject({
        dc: 14,
        spellcastingAbilityCheck: { contestedSpellLevel: 4 },
      });
      const after = settledSession(
        answered(aimed, abilityCheckFill(check, { total, naturalD20: 10 })),
      ).state;
      expect(effectKinds(after, allyId)).toEqual(left);
    },
  );
});
