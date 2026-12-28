import { Brand } from "effect";

import {
  battleExecutionScopeCursor,
  type BattleExecutionScopeOrdinal,
  type BattleId,
  type CombatantId,
} from "./identity.ts";
import type {
  AdmittedBattleStatBlockCombatant,
  BattleStatBlockCombatantInitialization,
  StatBlockBattleOrigin,
} from "./stat-block-combatant-execution-state.ts";
import {
  allocateExecutionScopeRef,
  allocateStatBlockExecution,
  executionReferenceAllocator,
  type AdmittedStatBlockOccurrences,
  type ExecutionScopeAllocator,
} from "./stat-block-execution-allocation.ts";

const AdmittedBattleStatBlockCombatant =
  Brand.nominal<AdmittedBattleStatBlockCombatant>();

/**
 * A Stat Block admitted for battle that no combatant has yet. A creature that
 * a spell can bring in is admitted before the battle starts, and becomes a
 * combatant when the spell brings it in.
 */
export type StatBlockCombatantTemplate = Pick<
  StatBlockBattleOrigin,
  "statBlockId" | "mechanics"
> & {
  readonly initialization: BattleStatBlockCombatantInitialization;
  readonly occurrences: AdmittedStatBlockOccurrences;
} & Brand.Brand<"StatBlockCombatantTemplate">;

export function statBlockCombatantFromTemplate(input: {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  readonly template: StatBlockCombatantTemplate;
  readonly startingScopeOrdinal: BattleExecutionScopeOrdinal;
}): AdmittedBattleStatBlockCombatant {
  const { battleId, combatantId, template, startingScopeOrdinal } = input;
  const scopeAllocator: ExecutionScopeAllocator = {
    battleId,
    combatantId,
    scopeOrdinal: startingScopeOrdinal,
  };
  const { execution } = allocateStatBlockExecution(
    executionReferenceAllocator(allocateExecutionScopeRef(scopeAllocator)),
    template.occurrences,
  );
  return AdmittedBattleStatBlockCombatant({
    battleId,
    combatantId,
    origin: {
      statBlockId: template.statBlockId,
      mechanics: template.mechanics,
      execution,
    },
    initialization: template.initialization,
    cursorTransition: {
      from: startingScopeOrdinal,
      to: battleExecutionScopeCursor(scopeAllocator.scopeOrdinal),
    },
  });
}
