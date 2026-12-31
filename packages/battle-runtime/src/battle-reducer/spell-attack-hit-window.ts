import type { DamageType } from "@dnd/surface/surface/types";
import type {
  BattleAttackRollResult,
  BattleFill,
  BattleInterruptedProcedure,
  BattleResolutionResult,
  BattleState,
  SpellTargetDamageRider,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { CombatantId } from "../identity.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
import { isDuplicateHitInterceptionDuplicateRollFill } from "./duplicate-hit-interception.ts";
import { maybeOpenAttackHitReactionWindow } from "./interrupt-execution.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";

/**
 * The Reactions to the hit of a spell's one attack, such as Shield and Cutting
 * Words, whether the spell is cast now or was readied and is released now.
 */
export function openSpellAttackHitWindow(attack: {
  readonly input: {
    readonly state: BattleState;
    readonly subject: BattleSubject;
    readonly fills: readonly BattleFill[];
    readonly handledInterruptTrigger?: BattleInterruptTrigger | undefined;
    readonly battleObserverSenses?: BattleObserverSenses | undefined;
  };
  readonly stateAfterRoll: BattleState;
  readonly targetId: CombatantId;
  readonly attackRoll: BattleAttackRollResult;
  readonly attackKind: Parameters<typeof spellAttackOutcomeFacts>[2];
  readonly damageTypes: readonly DamageType[];
  readonly riders: readonly SpellTargetDamageRider[];
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const { input, stateAfterRoll, attackKind } = attack;
  const attackerId = input.subject.actorId;
  return maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: input.state,
    stateAfterRoll,
    frame: {
      trigger: "attackHit",
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
      attackRollDependentFillHoleIds: input.fills
        .filter(
          (fill) =>
            (fill.kind === "rolledDice" &&
              !isDuplicateHitInterceptionDuplicateRollFill(fill)) ||
            fill.kind === "concentrationSavingThrow",
        )
        .map((fill) => fill.holeId),
      attackerId,
      targetId: attack.targetId,
      attackRoll: attack.attackRoll,
      attackKind: spellAttackKindForRedirect(attackKind),
      attackOutcomeFacts: spellAttackOutcomeFacts(
        stateAfterRoll,
        attackerId,
        attackKind,
      ),
      damageTypes: [
        ...new Set([
          ...attack.damageTypes,
          ...attack.riders.map((rider) => rider.damage.damageType),
        ]),
      ],
      continuation: attack.continuation,
    },
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
  });
}
