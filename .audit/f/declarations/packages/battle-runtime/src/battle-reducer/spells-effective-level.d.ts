import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import { type BattleSpellEffectLevel } from "../procedure-execution/spell-effect-level.ts";
export {
  BattleSpellEffectLevel,
  parseBattleSpellEffectLevel,
} from "../procedure-execution/spell-effect-level.ts";
export declare function spellInvocationEffectiveSpellLevel(
  invocation: RuntimeSpellProcedureExecution,
): BattleSpellEffectLevel;
export declare function spellInvocationCastLevel(
  invocation: RuntimeSpellProcedureExecution,
): BattleSpellEffectLevel;
