import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { CombatantId } from "../identity.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleGrantedAreaSaveDamageActionSavingThrowOutcomeHole,
  BattleResolutionInputForSubject,
  BattleState,
} from "../battle-state-execution.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import { grantedAreaSaveDamageActionHoleKey } from "./selected-effect-hole-key.ts";
import {
  boundGrantedAreaSaveDamageActionEffect,
  type BoundGrantedAreaSaveDamageActionEffect,
} from "./spell-modifier-binding.ts";

export type GrantedAreaSaveDamageActionEffect =
  BoundGrantedAreaSaveDamageActionEffect;

export type GrantedAreaSaveDamageActionSubject = Extract<
  BattleResolutionInputForSubject<
    Extract<
      import("../battle-subjects.ts").BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "grantedAreaSaveDamageAction";
      }
    >
  >["subject"],
  { readonly command: "grantedAreaSaveDamageAction" }
>;

export function grantedAreaSaveDamageActionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    !combatantCanTakeActions(state, actor) ||
    !canSpendAction(state.currentTurnResources, "magic")
  ) {
    return [];
  }
  return activeGrantedAreaSaveDamageActionEffects(state, actor).map(
    (effect) => {
      const subject = grantedAreaSaveDamageActionSubject(actorId, effect);
      return {
        subject,
        initialHoles: [
          grantedAreaSaveDamageActionSavingThrowOutcomeHole(
            state,
            actorId,
            effect,
          ),
        ],
      };
    },
  );
}

export function grantedAreaSaveDamageActionSavingThrowOutcomeHole(
  state: BattleState,
  actorId: CombatantId,
  effect: GrantedAreaSaveDamageActionEffect,
): BattleGrantedAreaSaveDamageActionSavingThrowOutcomeHole {
  const key = grantedAreaSaveDamageActionHoleKey(
    spellActiveEffectExecutionRef(effect),
    "saving-throw-outcome",
  );
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label:
      effect.area.kind === "attachedCreatureCone"
        ? "Granted area-save-damage Cone Saving Throw outcomes"
        : "Granted area-save-damage Sphere Saving Throw outcomes",
    areaInput: {
      kind:
        effect.area.kind === "attachedCreatureCone"
          ? "areaMembership"
          : "visiblePointSphereArea",
      originAnchorId: actorId,
    },
    grantedAreaSaveDamageAction: {
      sourceCombatantId: effect.sourceCombatantId,
      sourceProcedureRef: effect.sourceProcedureRef,
      area: effect.area,
    },
    ability: effect.save.ability,
    dc: saveDcForQuestion(state, effect, effect.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      { ability: "dex", against: SPELL_MAGICAL_EFFECT_SOURCE },
      "everyCombatant",
    ),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId,
          },
        }
      : {}),
  };
}

function activeGrantedAreaSaveDamageActionEffects(
  state: BattleState,
  actor: BattleCreatureState,
): readonly GrantedAreaSaveDamageActionEffect[] {
  return actor.activeEffects.flatMap((effect) => {
    if (effect.kind !== "grantedAreaSaveDamageAction") {
      return [];
    }
    const boundEffect = boundGrantedAreaSaveDamageActionEffect(state, effect);
    return boundEffect === undefined ? [] : [boundEffect];
  });
}

function grantedAreaSaveDamageActionSubject(
  actorId: CombatantId,
  effect: GrantedAreaSaveDamageActionEffect,
): GrantedAreaSaveDamageActionSubject {
  return {
    tag: "runtimeCommand",
    actorId,
    command: "grantedAreaSaveDamageAction",
    effectRef: spellActiveEffectExecutionRef(effect),
  };
}
