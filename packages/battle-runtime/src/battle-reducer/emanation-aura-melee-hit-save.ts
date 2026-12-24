// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
//
// The saving throw an attacker makes when it hits a member of a spell's aura
// with a melee attack roll. RAW: .references/srd-5.2.1/spells.md, "Holy
// Aura": "when a Fiend or an Undead hits an affected creature with a melee
// attack roll, the attacker must succeed on a Constitution saving throw or
// have the Blinded condition until the end of its next turn."
//
// It is a thing at the hit that just happens: nobody decides it, and it is
// ordered with the hit's other things (ASSUMPTIONS.md A88). The hit triggered
// it, so it happens wherever it is ordered, even after damage that ended the
// spell; only the attacker must still be in the battle (A102).
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleEmanationAuraMeleeHitSavingThrowOutcomeHole,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { hitSavingThrowEntry } from "./hit-saving-throw.ts";
import {
  emanationAuraMeleeHitAttackerSaves,
  type EmanationAuraMeleeHitAttackerSave,
} from "./emanation-aura-membership.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";
import type {
  TriggeredUseBodyEntry,
  TriggeredUseEntry,
} from "./triggered-use-stage.ts";

/** How a hit's order names a spell aura's saving throw for the attacker. */
export const EMANATION_AURA_MELEE_HIT_SAVE_LABEL =
  "Saving throw for hitting a creature in a spell's aura";

/** The hit of a melee attack roll on a creature, as a spell aura reads it. */
export type EmanationAuraMeleeHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly fills: TriggeredUseFills;
  /** The saving throws the hit called for, once it is past. */
  readonly auraSaves?: readonly EmanationAuraMeleeHitAttackerSave[] | undefined;
};

/** The spell auras' saving throws among a hit's things. */
export function auraSavesOf(
  entries: readonly TriggeredUseEntry[],
): readonly EmanationAuraMeleeHitAttackerSave[] {
  return entries.flatMap((entry) =>
    entry.kind === "body" && entry.auraSave !== undefined
      ? [entry.auraSave]
      : [],
  );
}

/**
 * The saving throws the attacker makes at the hit, one for each spell whose
 * aura the creature hit benefits from and whose grant names the attacker's
 * creature type.
 */
export function emanationAuraMeleeHitSaveEntries(
  hit: EmanationAuraMeleeHit,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  const attacker = hit.state.combatants.get(hit.attackerId);
  if (attacker === undefined) return [];
  const saves =
    hit.auraSaves ??
    emanationAuraMeleeHitAttackerSaves(
      hit.state,
      hit.targetId,
      battleCreatureType(attacker),
    );
  return saves.map((save) => ({
    auraSave: save,
    ...hitSavingThrowEntry(
      {
        useRef: save.aura.auraRef,
        label: EMANATION_AURA_MELEE_HIT_SAVE_LABEL,
        attackerId: hit.attackerId,
        sourceId: save.aura.originId,
        saverId: hit.attackerId,
        actsOn: [],
        fills: hit.fills,
        ability: save.grant.ability,
        avoidsConditions: [save.grant.failedSaveCondition],
        against: SPELL_MAGICAL_EFFECT_SOURCE,
        dc: (state) =>
          spellSaveDcForCaster(state, save.aura.originId, save.aura.auraRef),
        hole: (facts): BattleEmanationAuraMeleeHitSavingThrowOutcomeHole => ({
          ...facts,
          auraRef: save.aura.auraRef,
          auraOriginId: save.aura.originId,
        }),
        saverMayBeUnaffected: false,
        failureByFiveOrMoreIsWorse: false,
        afterFailure: (state, saver) =>
          withFailedSaveCondition(state, save, saver),
      },
      point,
    ),
  }));
}

// The attacker has the condition until the end of its next turn.
function withFailedSaveCondition(
  state: BattleState,
  save: EmanationAuraMeleeHitAttackerSave,
  attacker: BattleCreatureState,
): BattleState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: attacker,
    effect: {
      kind: "condition",
      magical: true,
      sourceProcedureRef: save.aura.auraRef,
      sourceCombatantId: save.aura.originId,
      conditions: [save.grant.failedSaveCondition],
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt: endOfNextTurnExpiration(
        state,
        attacker.combatantId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      attacker.combatantId,
      battleCreatureWithActiveEffects(allocation.owner, [
        ...allocation.owner.activeEffects,
        allocation.effect,
      ]),
    ),
  };
}
