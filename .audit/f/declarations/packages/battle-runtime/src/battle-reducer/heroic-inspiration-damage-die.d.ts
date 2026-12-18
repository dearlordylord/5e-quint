import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  DieRollResult,
  Index,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { AttackDamageComponent } from "./statblock-attacks.ts";
export type DamageDiePosition = {
  readonly groupIndex: Index;
  readonly dieIndex: Index;
};
type DamageDieReplacement =
  | {
      readonly tag: "accepted";
      readonly groups: ReadonlyNonEmptyArray<RolledDiceGroup>;
    }
  | {
      readonly tag: "invalidDiePosition";
    }
  | {
      readonly tag: "invalidReplacementFace";
      readonly reason: string;
    };
/** Replace one die in the already-admitted, ordered attack damage groups. */
export declare function replaceHeroicInspirationDamageDie(input: {
  readonly components: readonly AttackDamageComponent[];
  readonly groups: readonly RolledDiceGroup[];
  readonly position: DamageDiePosition;
  readonly replacement: DieRollResult;
}): DamageDieReplacement;
export {};
