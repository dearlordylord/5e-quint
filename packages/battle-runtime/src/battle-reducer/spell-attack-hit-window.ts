import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { SpellAttackKind } from "../active-effect/execution-vocabulary.ts";
import type {
  BattleAttackHitContinuation,
  BattleAttackRollResult,
  BattleCreatureState,
  BattleFill,
  BattleObserverSenses,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
import { maybeOpenAttackHitReactionWindow } from "./interrupt-execution.ts";
import type { RuleReactions } from "./rule-reactions.ts";
import { optionalProperty } from "../optional-property.ts";
import { spellDamageTypes } from "./spells-damage-fills.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";

export function isSpellHitDependentFill(fill: BattleFill): boolean {
  return fill.kind === "rolledDice" || fill.kind === "concentrationSavingThrow";
}

export function maybeOpenSpellAttackHitReactionWindow(input: {
  readonly stateBeforeRoll: BattleState;
  readonly stateAfterRoll: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly roll: BattleAttackRollResult;
  readonly attackKind: SpellAttackKind;
  readonly damageTypes: ReturnType<typeof spellDamageTypes>;
  readonly dependentFills: readonly BattleFill[];
  readonly continuation: BattleAttackHitContinuation;
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly rules?: RuleReactions;
}) {
  return maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: input.stateBeforeRoll,
    stateAfterRoll: input.stateAfterRoll,
    frame: {
      trigger: "attackHit",
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
      attackRollDependentFillHoleIds: input.dependentFills.map(
        ({ holeId }) => holeId,
      ),
      attackerId: input.attackerId,
      targetId: input.target.combatantId,
      attackRoll: input.roll,
      attackKind: spellAttackKindForRedirect(input.attackKind),
      attackOutcomeFacts: spellAttackOutcomeFacts(
        input.stateAfterRoll,
        input.attackerId,
        input.attackKind,
      ),
      damageTypes: input.damageTypes,
      continuation: input.continuation,
    },
    handledInterruptTrigger: input.handledInterruptTrigger,
    battleObserverSenses: input.battleObserverSenses,
    ...optionalProperty("rules", input.rules),
  });
}
