import type { SpellMechanics } from "@dnd/surface/surface/types";
import { admitRegisteredSpellProcedureMechanics } from "./battle-reducer/spell-procedure-profiles/admission-registry.ts";
export type SpellBattleSupport =
  | {
      readonly tag: "admitted";
    }
  | Exclude<
      ReturnType<typeof admitRegisteredSpellProcedureMechanics>,
      {
        readonly tag: "admitted";
      }
    >;
export declare function spellBattleSupport(
  mechanics: SpellMechanics,
): SpellBattleSupport;
