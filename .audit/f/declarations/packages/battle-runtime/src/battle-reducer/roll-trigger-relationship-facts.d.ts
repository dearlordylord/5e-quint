import type {
  BattleExecutableSpellInvocation,
  BattleSavingThrowRelationshipFact,
  BattleFill,
  BattleAttackRollRelationshipFact,
  BattleSpellTargetListRelationshipFact,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
type TargetChoiceFill = Extract<
  BattleFill,
  {
    readonly kind: "targetChoice";
  }
>;
export type BattleAttackTargetChoiceFill = Omit<
  TargetChoiceFill,
  "relationshipFacts"
> & {
  readonly relationshipFacts?: readonly [BattleAttackRollRelationshipFact];
};
export declare function parseAttackTargetChoiceFill(
  fill: TargetChoiceFill,
  attackerId: CombatantId,
  relationshipDecisionRequired: boolean,
):
  | {
      readonly tag: "ok";
      readonly fill: BattleAttackTargetChoiceFill;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function parseAttackRollRelationshipFacts(
  facts: readonly BattleAttackRollRelationshipFact[],
  attackerId: CombatantId,
  targetId: CombatantId,
  relationshipDecisionRequired: boolean,
):
  | readonly []
  | readonly [
      BattleAttackRollRelationshipFact,
      ...BattleAttackRollRelationshipFact[],
    ]
  | null;
export declare function parseSpellTargetListRelationshipFacts(
  facts: readonly BattleSpellTargetListRelationshipFact[],
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  targetIds: readonly CombatantId[],
): readonly BattleSpellTargetListRelationshipFact[] | null;
export declare function parseSavingThrowRelationshipFacts(
  facts: readonly BattleSavingThrowRelationshipFact[],
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  relationshipDecisionRequired: boolean,
): readonly BattleSavingThrowRelationshipFact[] | null;
export declare function attackRollTargetIsEnemy(
  facts: readonly BattleAttackRollRelationshipFact[],
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean;
export declare function savingThrowTargetsEnemy(
  facts: readonly BattleSavingThrowRelationshipFact[],
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
): boolean;
export declare function spellTargetIsHostileToCaster(
  facts: readonly BattleSpellTargetListRelationshipFact[],
  casterId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): boolean;
export {};
