import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { Hp } from "@dnd/shared/types";
import { Brand } from "effect";
export type KnockedOutOneHp = Hp & Brand.Brand<"KnockedOutOneHp">;
export declare const KnockedOutOneHp: Brand.Constructor<KnockedOutOneHp>;
export type KnockedOutConditionState = ConditionState &
  Brand.Brand<"KnockedOutConditionState">;
export declare const KnockedOutConditionState: Brand.Constructor<KnockedOutConditionState>;
