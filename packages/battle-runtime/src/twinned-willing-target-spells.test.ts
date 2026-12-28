// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-mist-cloud-form
//
// RAW: .references/srd-5.2.1/classes.md, "Twinned Spell": "When you
// cast a spell, such as Charm Person, that can be cast with a higher-level spell
// slot to target an additional creature, you can spend 1 Sorcery Point to
// increase the spell's effective level by 1."
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { TWINNED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  playedThrough,
} from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleId,
  characterSeed,
  fighterId,
  spellRecord,
  startBattleSessionRight,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  characterBattleResourceIsPointPool,
  discoverBattleActs,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { turnEnded } from "./gaseous-form.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  knownWillingSpellTargetListFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type SpellCase = {
  readonly spellId: string;
  readonly spellLevel: 1 | 3 | 4;
  readonly effectKind: string;
};

function sorcererBattle({
  spellId,
  spellLevel,
}: SpellCase): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:twinned-willing-target"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Sorcerer",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "sorcerer", level: 7 }],
        currentHp: 18,
        maxHp: 18,
        resources: [
          {
            unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
            pointsRemaining: resourceCount(4),
          },
        ],
        metamagic: {
          sorceryPointResourceUnitId: parseSharedUnitId(
            "sorcerer_font_of_magic",
          ),
          spellUseLimit: "one_per_spell_unless_option_allows_stacking",
          knownOptions: [
            {
              effectKind: TWINNED_METAMAGIC_EFFECT_KIND,
              stackingMode: "one_per_spell",
              sorceryPointCost: resourceCount(1),
            },
          ],
        },
        spellcasting: wizardSpellcasting({
          className: "sorcerer",
          preparedSpells: [spellRecord(spellId)],
          spellSlots: [{ spellLevel, count: 1 }],
        }),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Ally",
        initiative: 12,
        currentHp: 12,
        maxHp: 20,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("dispel_magic")],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
    ],
  });
}

function sorceryPoints(state: BattleState) {
  const { origin } = requireCombatant(state, wizardId);
  const pool =
    origin.kind === "character"
      ? origin.resources.find(characterBattleResourceIsPointPool)
      : undefined;
  return Number(pool?.pointsRemaining);
}

/** The battle after the Twinned cast on these creatures. */
function twinnedCast(
  session: BattleRuntimeSession,
  spellId: string,
  targetIds: readonly CombatantId[],
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.metamagic?.[0]?.effectKind ===
        TWINNED_METAMAGIC_EFFECT_KIND &&
      battleActSpellPresentation(candidate)?.invocation.spellId === spellId,
  );
  if (act === undefined) throw new Error("Expected the Twinned cast.");
  return playedThrough(openedPlay(session), act, (hole) => {
    if (hole.kind !== "spellTargetList")
      throw new Error(`Unexpected question: ${hole.kind}.`);
    return knownWillingSpellTargetListFill(hole, wizardId, spellId, targetIds);
  }).session;
}

const GASEOUS_FORM: SpellCase = {
  spellId: "gaseous_form",
  spellLevel: 3,
  effectKind: "mistCloudForm",
};

describe("Twinned Spell on a spell for one willing creature", () => {
  test.each<SpellCase>([
    GASEOUS_FORM,
    {
      spellId: "freedom_of_movement",
      spellLevel: 4,
      effectKind: "unhinderedMovement",
    },
    { spellId: "heroism", spellLevel: 1, effectKind: "conditionImmunity" },
  ])(
    "$spellId reaches a second creature for 1 Sorcery Point",
    (spell: SpellCase) => {
      const session = sorcererBattle(spell);
      const targetIds = [wizardId, fighterId];
      const { state } = twinnedCast(session, spell.spellId, targetIds);
      for (const targetId of targetIds)
        expect(
          requireCombatant(state, targetId).activeEffects.map(
            ({ kind }) => kind,
          ),
        ).toContain(spell.effectKind);
      expect(sorceryPoints(session.state)).toBe(4);
      expect(sorceryPoints(state)).toBe(3);
    },
  );

  // .references/srd-5.2.1/spells.md, "Dispel Magic": "For each ongoing spell of
  // level 4 or higher on the target, make an ability check using your
  // spellcasting ability (DC 10 plus that spell's level)."
  test("counts one level higher for Dispel Magic (ASSUMPTIONS A174)", () => {
    const session = turnEnded(
      twinnedCast(sorcererBattle(GASEOUS_FORM), GASEOUS_FORM.spellId, [
        wizardId,
      ]),
    );
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: "dispel_magic" }),
    );
    const hole = askedHole(asked, "ongoingSpellTargetChoice");
    const target = { kind: "combatant", combatantId: wizardId } as const;
    const aimed = answered(asked, {
      kind: hole.kind,
      holeId: hole.holeId,
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    });
    expect(askedHole(aimed, "spellcastingAbilityCheck")).toMatchObject({
      dc: 14,
      spellcastingAbilityCheck: { contestedSpellLevel: 4 },
    });
  });
});
