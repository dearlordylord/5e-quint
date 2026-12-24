// An answer that can never lead to a finished cast is refused as it is given:
// the message says what is allowed, and the same question takes the next one.
import type { BattleRuntimeSession } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import {
  fighterId,
  secondSkeletonId,
  skeletonId,
  unitLibrary,
  wizardId,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { evokerBattle } from "../../battle-runtime/src/sculpt-spells.test-support.ts";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import {
  castOver,
  SURFACES,
  type Json,
} from "./battle-surface-client.test-support.ts";

/** A multiclass Sorcerer, an ally and two Skeletons. */
function sorcererBattle() {
  return evokerBattle({
    evoker: {
      characterUnitRefs: [],
      classLevels: [
        { className: "wizard", level: 6 },
        { className: "sorcerer", level: 3 },
      ],
      resources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(3),
        },
      ],
      metamagic: {
        sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: "saving_throw_protection",
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(1),
          },
        ],
      },
    },
  });
}

function hpAtStart(session: BattleRuntimeSession, id: typeof fighterId) {
  return Number(session.state.combatants.get(id)?.hp);
}

const burningHands = (
  outcomes: readonly (Json & { readonly targetId: string })[],
) => ({
  area: {
    originAnchorId: wizardId,
    affectedTargetIds: outcomes.map(({ targetId }) => targetId),
  },
  outcomes,
});

describe.each(SURFACES)("a wrong answer on the %s surface", (surface) => {
  it("Sculpt Spells names whom it can protect, and the cast finishes", async () => {
    const battle = evokerBattle();
    const cast = await castOver(surface, battle, "Burning Hands");
    try {
      for (const targetIds of [["ogre one"], [fighterId, fighterId]]) {
        expect(
          await cast.answer("spellTargetList", { targetIds }),
        ).toMatchObject({
          tag: "invalid",
          message: `Choose 0 to 2 different creatures from: ${fighterId}, ${skeletonId}, ${secondSkeletonId}.`,
        });
      }
      await cast.answer("spellTargetList", { targetIds: [fighterId] });
      await cast.answer(
        "savingThrowOutcome",
        burningHands([
          { targetId: fighterId, succeeded: true, withoutRoll: true },
          { targetId: skeletonId, succeeded: false, withoutRoll: true },
        ]),
      );
      const settled = await cast.answer("rolledDice", [{ results: [4, 3, 2] }]);
      expect(settled.tag).toBe("resolved");
      expect(settled.hp(fighterId)).toBe(hpAtStart(battle, fighterId));
      expect(settled.hp(skeletonId)).toBe(hpAtStart(battle, skeletonId) - 9);
    } finally {
      await cast.close();
    }
  });

  it("Careful Spell names whom it can protect, and the cast finishes", async () => {
    const battle = sorcererBattle();
    const cast = await castOver(
      surface,
      battle,
      "Burning Hands — Careful Spell",
    );
    try {
      for (const targetIds of [[], ["ogre one"], [fighterId, fighterId]]) {
        expect(
          await cast.answer("spellTargetList", { targetIds }),
        ).toMatchObject({
          tag: "invalid",
          message: `Choose 1 to 3 different creatures from: ${fighterId}, ${skeletonId}, ${secondSkeletonId}.`,
        });
      }
      await cast.answer("spellTargetList", { targetIds: [fighterId] });
      // The Cone then misses the protected ally.
      await cast.answer(
        "savingThrowOutcome",
        burningHands([
          { targetId: skeletonId, succeeded: false, withoutRoll: true },
        ]),
      );
      const settled = await cast.answer("rolledDice", [{ results: [4, 3, 2] }]);
      expect(settled.tag).toBe("resolved");
      expect(settled.hp(skeletonId)).toBe(hpAtStart(battle, skeletonId) - 9);
    } finally {
      await cast.close();
    }
  });

  it("Spirit Guardians names its area, and the cast finishes", async () => {
    const cast = await castOver(
      surface,
      spellBattle({
        preparedSpells: [spellRecord("spirit_guardians")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
      "Spirit Guardians",
    );
    try {
      expect(
        await cast.answer("spellAreaChoice", {
          kind: "selfEmanationArea",
          areaId: "guardians",
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "The spell's area is a casterDesignatedSelfEmanationArea: its areaId, and the unaffectedCreatureIds the caster designates.",
      });
      await cast.answer("spellAreaChoice", {
        kind: "casterDesignatedSelfEmanationArea",
        areaId: "guardians",
        unaffectedCreatureIds: [],
      });
      expect(await cast.answer("damageTypeChoice", "radiant")).toMatchObject({
        tag: "resolved",
      });
    } finally {
      await cast.close();
    }
  });
});
