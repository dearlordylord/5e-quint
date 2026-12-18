import type { Hp } from "@dnd/shared/types";
import { type DeathSaveRuntimeState } from "@dnd/shared-algebras/death-saves-algebra";
export type ZeroHpLifecycle =
  | {
      readonly policy: "diesAtZeroHp";
    }
  | {
      readonly policy: "usesDeathSavingThrows";
      readonly deathSaves: DeathSaveRuntimeState;
    };
export type CharacterZeroHpLifecycleInit = Extract<
  ZeroHpLifecycle,
  {
    readonly policy: "usesDeathSavingThrows";
  }
>;
export declare function zeroHpLifecycleIsTerminal(combatant: {
  readonly hp: Hp;
  readonly zeroHpLifecycle: ZeroHpLifecycle;
}): boolean;
