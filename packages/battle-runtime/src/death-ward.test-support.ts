import { proficiencyBonus } from "@dnd/shared/types";

import {
  discoverBattleActCandidates,
  resolveBattleSubject,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  battleAbilityModifier,
  characterSeed,
  requireHole,
  requireResolved,
  spellRecord,
  targetFill,
  testCharacterD20Statistics,
} from "./battle-runtime.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

export function deathWardClericSeed(
  input: Parameters<typeof characterSeed>[0],
  preparedSpell = spellRecord("death_ward"),
  slots = 1,
): ReturnType<typeof characterSeed> {
  return characterSeed({
    classLevel: 7,
    attack: null,
    d20Statistics: testCharacterD20Statistics({ wis: 16 }),
    spellcasting: {
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "cleric",
        abilityModifier: battleAbilityModifier(3),
      },
      proficiencyBonus: proficiencyBonus(3),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [preparedSpell],
      featurePreparedSpells: [],
      spellAccesses: [],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [{ spellLevel: 4, count: slots }],
    },
    ...input,
  });
}

export function discoverDeathWardCast(
  state: BattleState,
  casterId: CombatantId,
) {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "actionSpell" && subject.actorId === casterId,
  );
  if (act === undefined) throw new Error("Expected a native Death Ward cast.");
  return act.subject;
}

export function castDeathWard(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
) {
  const subject = discoverDeathWardCast(state, casterId);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, targetId)],
    }),
  );
}

export function damageProtections(state: BattleState, targetId: CombatantId) {
  return requireCombatant(state, targetId).activeEffects.filter(
    (effect) => effect.kind === "spellDamageZeroHitPointProtection",
  );
}
