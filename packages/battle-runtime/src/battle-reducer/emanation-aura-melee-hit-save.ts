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
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleEmanationAuraMeleeHitSavingThrowOutcomeHole,
  BattleFill,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import {
  emanationAuraMeleeHitAttackerSaves,
  type EmanationAuraMeleeHitAttackerSave,
} from "./emanation-aura-membership.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";
import {
  afterFailedSave,
  triggeredUseDecisionHoleId,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  withCombatantAtPoint,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";

/** How a hit's order names a spell aura's saving throw for the attacker. */
export const EMANATION_AURA_MELEE_HIT_SAVE_LABEL =
  "Saving throw for hitting a creature in a spell's aura";

const EMANATION_AURA_MELEE_HIT_SAVE_STEP = "save";

/** The hit of a melee attack roll on a creature, as a spell aura reads it. */
export type EmanationAuraMeleeHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly fills: TriggeredUseFills;
};

type MeleeHitSave = EmanationAuraMeleeHitAttackerSave & {
  readonly attackerId: CombatantId;
  readonly saveStep: TriggeredUseFollowUp<"savingThrowOutcome">;
};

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
  return emanationAuraMeleeHitAttackerSaves(
    hit.state,
    hit.targetId,
    battleCreatureType(attacker),
  ).map((save) => {
    const meleeHitSave: MeleeHitSave = {
      ...save,
      attackerId: hit.attackerId,
      saveStep: triggeredUseFollowUp(
        point,
        save.aura.auraRef,
        EMANATION_AURA_MELEE_HIT_SAVE_STEP,
        "savingThrowOutcome",
      ),
    };
    return {
      kind: "body",
      offered: {
        useRef: save.aura.auraRef,
        actorId: hit.attackerId,
        actsOn: [],
        label: EMANATION_AURA_MELEE_HIT_SAVE_LABEL,
        choices: USE_OR_DECLINE_CHOICES,
      },
      // Nobody decides it: it happens when its turn in the order comes, and
      // a decision for it is invalid.
      decide: (decisions) =>
        decisions.some(
          (fill) =>
            fill.holeId ===
            triggeredUseDecisionHoleId(point, save.aura.auraRef),
        )
          ? {
              tag: "invalid",
              message: "Nobody decides a spell aura's saving throw at a hit.",
            }
          : {
              tag: "chosen",
              body: {
                followUps: [meleeHitSave.saveStep],
                run: (state) =>
                  resolveMeleeHitSave(
                    state,
                    triggeredUseFollowUpFill(hit.fills, meleeHitSave.saveStep),
                    meleeHitSave,
                  ),
              },
            },
    };
  });
}

function resolveMeleeHitSave(
  state: BattleState,
  savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined,
  save: MeleeHitSave,
): TriggeredUseBodyResult {
  if (savingThrow === undefined) {
    const hole = meleeHitSavingThrowHole(state, save);
    return hole === null
      ? {
          tag: "invalid",
          message:
            "The aura's caster has no spell save DC for the attacker's saving throw.",
        }
      : { tag: "needsHoles", holes: [hole] };
  }
  const outcomes = savingThrowOutcomesThatStand(savingThrow.value).outcomes;
  const [outcome] = outcomes;
  if (outcomes.length !== 1 || outcome?.targetId !== save.attackerId) {
    return {
      tag: "invalid",
      message: "The aura's saving throw must be the attacker's alone.",
    };
  }
  const savingThrowState = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state,
    actorId: save.aura.originId,
    targetId: save.attackerId,
    savingThrow,
  });
  if (savingThrowState === null) {
    return {
      tag: "invalid",
      message:
        "The aura's saving throw relationship facts must answer its hole's request.",
    };
  }
  const applied = withCombatantAtPoint(
    savingThrowState,
    save.attackerId,
    (attacker) => ({
      tag: "ok",
      state: outcome.succeeded
        ? savingThrowState
        : withFailedSaveCondition(savingThrowState, save, attacker),
      shovePushes: [],
      movedCreatureIds: [],
    }),
  );
  return outcome.succeeded
    ? applied
    : afterFailedSave(applied, save.attackerId);
}

// The attacker has the condition until the end of its next turn.
function withFailedSaveCondition(
  state: BattleState,
  save: MeleeHitSave,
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
        save.attackerId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      save.attackerId,
      battleCreatureWithActiveEffects(allocation.owner, [
        ...allocation.owner.activeEffects,
        allocation.effect,
      ]),
    ),
  };
}

function meleeHitSavingThrowHole(
  state: BattleState,
  save: MeleeHitSave,
): BattleEmanationAuraMeleeHitSavingThrowOutcomeHole | null {
  const dc = spellSaveDcForCaster(state, save.aura.originId, save.aura.auraRef);
  return dc === null
    ? null
    : {
        kind: "savingThrowOutcome",
        holeId: save.saveStep.holeId,
        holeInstanceKey: save.saveStep.holeInstanceKey,
        label: EMANATION_AURA_MELEE_HIT_SAVE_LABEL,
        auraRef: save.aura.auraRef,
        auraOriginId: save.aura.originId,
        ...unitFeatureSingleTargetSavingThrowProjection({
          state,
          actorId: save.aura.originId,
          targetId: save.attackerId,
          ability: save.grant.ability,
          against: SPELL_MAGICAL_EFFECT_SOURCE,
          dc: { kind: "fixed", dc },
        }),
      };
}
