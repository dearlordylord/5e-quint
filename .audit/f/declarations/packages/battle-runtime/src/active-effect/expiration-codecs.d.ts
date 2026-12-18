import { Schema } from "effect";
export declare const BattleActiveEffectExpirationSchema: Schema.Codec<
  | {
      readonly kind: "startOfTurn";
      readonly combatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
    }
  | {
      readonly kind: "endOfTurn";
      readonly combatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly round: number &
        import("effect/Brand").Brand<"PositiveInteger"> &
        import("effect/Brand").Brand<"Round">;
    }
  | {
      readonly kind: "concentration";
      readonly combatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly durationTicks?: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    }
  | {
      readonly kind: "duration";
      readonly durationTicks: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    }
  | {
      readonly kind: "untilDispelled";
    },
  | {
      readonly kind: "startOfTurn";
      readonly combatantId: string;
    }
  | {
      readonly kind: "endOfTurn";
      readonly combatantId: string;
      readonly round: number;
    }
  | {
      readonly kind: "concentration";
      readonly combatantId: string;
      readonly durationTicks?: number;
    }
  | {
      readonly kind: "duration";
      readonly durationTicks: number;
    }
  | {
      readonly kind: "untilDispelled";
    },
  never,
  never
>;
export declare const DurationBattleActiveEffectExpirationSchema: Schema.Codec<
  {
    readonly kind: "duration";
    readonly durationTicks: number &
      import("effect/Brand").Brand<"ElapsedTimeTicks">;
  },
  {
    readonly kind: "duration";
    readonly durationTicks: number;
  },
  never,
  never
>;
export declare const ConcentrationBattleActiveEffectExpirationSchema: Schema.Codec<
  {
    readonly kind: "concentration";
    readonly combatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly durationTicks?: number &
      import("effect/Brand").Brand<"ElapsedTimeTicks">;
  },
  {
    readonly kind: "concentration";
    readonly combatantId: string;
    readonly durationTicks?: number;
  },
  never,
  never
>;
