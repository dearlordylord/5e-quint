import { type HeldOwnedItem } from "@dnd/shared/types";
import { Schema } from "effect";
declare const LastChargeDestructionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"last_charge_roll">;
  readonly die: Schema.Literal<20>;
  readonly destroyOn: Schema.Literal<1>;
}>;
export type HeldItemLastChargeDestruction =
  typeof LastChargeDestructionSchema.Type;
declare const HeldItemChargePoolInitSchema: Schema.Struct<{
  readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly mechanics: Schema.Struct<{
    readonly family: Schema.Literal<"shared_charge_pool">;
    readonly pool: Schema.Struct<{
      readonly kind: Schema.Literal<"charge_pool">;
      readonly poolId: Schema.Codec<
        string & import("effect/Brand").Brand<"ItemChargePoolId">,
        string,
        never,
        never
      >;
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly uses: Schema.Number;
      }>;
      readonly recharge: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"dawn">;
          readonly regain: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Number;
              readonly dieSize: Schema.Number;
            }>;
          }>;
        }>
      >;
    }>;
    readonly activations: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly activationId: Schema.Codec<
          string & import("effect/Brand").Brand<"ItemChargeActivationId">,
          string,
          never,
          never
        >;
        readonly poolId: Schema.Codec<
          string & import("effect/Brand").Brand<"ItemChargePoolId">,
          string,
          never,
          never
        >;
        readonly chargeCost: Schema.Number;
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standard_action">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"holding_item">;
        }>;
        readonly phase: Schema.Struct<{
          readonly kind: Schema.Literal<"direct">;
          readonly attachment: Schema.Struct<{
            readonly kind: Schema.Literal<"self">;
          }>;
          readonly effects: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly kind: Schema.Literal<"heal_hp">;
              readonly amount: Schema.Struct<{
                readonly kind: Schema.Literal<"fixed">;
                readonly expr: Schema.Struct<{
                  readonly dice: Schema.Number;
                  readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
                  readonly flat: Schema.optionalKey<Schema.Int>;
                }>;
              }>;
              readonly target: Schema.Literal<"self">;
            }>
          >;
        }>;
      }>
    >;
  }>;
  readonly lastChargeDestruction: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"last_charge_roll">;
      readonly die: Schema.Literal<20>;
      readonly destroyOn: Schema.Literal<1>;
    }>
  >;
  readonly remaining: Schema.brand<Schema.Number, "ResourceCount">;
}>;
export type HeldItemChargePoolInit = typeof HeldItemChargePoolInitSchema.Type;
declare const HeldItemChargePoolSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly mechanics: Schema.Struct<{
        readonly family: Schema.Literal<"shared_charge_pool">;
        readonly pool: Schema.Struct<{
          readonly kind: Schema.Literal<"charge_pool">;
          readonly poolId: Schema.Codec<
            string & import("effect/Brand").Brand<"ItemChargePoolId">,
            string,
            never,
            never
          >;
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly uses: Schema.Number;
          }>;
          readonly recharge: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"dawn">;
              readonly regain: Schema.Struct<{
                readonly kind: Schema.Literal<"fixed">;
                readonly expr: Schema.Struct<{
                  readonly dice: Schema.Number;
                  readonly dieSize: Schema.Number;
                }>;
              }>;
            }>
          >;
        }>;
        readonly activations: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly activationId: Schema.Codec<
              string & import("effect/Brand").Brand<"ItemChargeActivationId">,
              string,
              never,
              never
            >;
            readonly poolId: Schema.Codec<
              string & import("effect/Brand").Brand<"ItemChargePoolId">,
              string,
              never,
              never
            >;
            readonly chargeCost: Schema.Number;
            readonly activationCost: Schema.Struct<{
              readonly kind: Schema.Literal<"standard_action">;
              readonly action: Schema.Literal<"magic">;
            }>;
            readonly condition: Schema.Struct<{
              readonly kind: Schema.Literal<"holding_item">;
            }>;
            readonly phase: Schema.Struct<{
              readonly kind: Schema.Literal<"direct">;
              readonly attachment: Schema.Struct<{
                readonly kind: Schema.Literal<"self">;
              }>;
              readonly effects: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly kind: Schema.Literal<"heal_hp">;
                  readonly amount: Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Number;
                      readonly dieSize: Schema.Literals<
                        readonly [4, 6, 8, 10, 12]
                      >;
                      readonly flat: Schema.optionalKey<Schema.Int>;
                    }>;
                  }>;
                  readonly target: Schema.Literal<"self">;
                }>
              >;
            }>;
          }>
        >;
      }>;
      readonly lastChargeDestruction: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"last_charge_roll">;
          readonly die: Schema.Literal<20>;
          readonly destroyOn: Schema.Literal<1>;
        }>
      >;
      readonly disposition: Schema.Struct<{
        readonly kind: Schema.Literal<"live">;
        readonly remaining: Schema.brand<Schema.Number, "ResourceCount">;
      }>;
    }>,
    Schema.Struct<{
      readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly mechanics: Schema.Struct<{
        readonly family: Schema.Literal<"shared_charge_pool">;
        readonly pool: Schema.Struct<{
          readonly kind: Schema.Literal<"charge_pool">;
          readonly poolId: Schema.Codec<
            string & import("effect/Brand").Brand<"ItemChargePoolId">,
            string,
            never,
            never
          >;
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly uses: Schema.Number;
          }>;
          readonly recharge: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"dawn">;
              readonly regain: Schema.Struct<{
                readonly kind: Schema.Literal<"fixed">;
                readonly expr: Schema.Struct<{
                  readonly dice: Schema.Number;
                  readonly dieSize: Schema.Number;
                }>;
              }>;
            }>
          >;
        }>;
        readonly activations: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly activationId: Schema.Codec<
              string & import("effect/Brand").Brand<"ItemChargeActivationId">,
              string,
              never,
              never
            >;
            readonly poolId: Schema.Codec<
              string & import("effect/Brand").Brand<"ItemChargePoolId">,
              string,
              never,
              never
            >;
            readonly chargeCost: Schema.Number;
            readonly activationCost: Schema.Struct<{
              readonly kind: Schema.Literal<"standard_action">;
              readonly action: Schema.Literal<"magic">;
            }>;
            readonly condition: Schema.Struct<{
              readonly kind: Schema.Literal<"holding_item">;
            }>;
            readonly phase: Schema.Struct<{
              readonly kind: Schema.Literal<"direct">;
              readonly attachment: Schema.Struct<{
                readonly kind: Schema.Literal<"self">;
              }>;
              readonly effects: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly kind: Schema.Literal<"heal_hp">;
                  readonly amount: Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Number;
                      readonly dieSize: Schema.Literals<
                        readonly [4, 6, 8, 10, 12]
                      >;
                      readonly flat: Schema.optionalKey<Schema.Int>;
                    }>;
                  }>;
                  readonly target: Schema.Literal<"self">;
                }>
              >;
            }>;
          }>
        >;
      }>;
      readonly lastChargeDestruction: Schema.Struct<{
        readonly kind: Schema.Literal<"last_charge_roll">;
        readonly die: Schema.Literal<20>;
        readonly destroyOn: Schema.Literal<1>;
      }>;
      readonly disposition: Schema.Struct<{
        readonly kind: Schema.Literal<"destroyed">;
        readonly activationId: Schema.Codec<
          string & import("effect/Brand").Brand<"ItemChargeActivationId">,
          string,
          never,
          never
        >;
        readonly round: Schema.brand<
          Schema.brand<Schema.Number, "PositiveInteger">,
          "Round"
        >;
        readonly preSpendRemaining: Schema.brand<
          Schema.Number,
          "ResourceCount"
        >;
        readonly result: Schema.Literal<1>;
        readonly holeId: Schema.brand<Schema.Trimmed, "HoleId">;
      }>;
    }>,
  ]
>;
export type HeldItemChargePool = typeof HeldItemChargePoolSchema.Type;
export declare const equivalentHeldItemChargePools: import("effect/Equivalence").Equivalence<
  | {
      readonly definitionId: string & import("effect/Brand").Brand<"UnitId">;
      readonly mechanics: {
        readonly family: "shared_charge_pool";
        readonly pool: {
          readonly kind: "charge_pool";
          readonly poolId: string &
            import("effect/Brand").Brand<"ItemChargePoolId">;
          readonly cap: {
            readonly kind: "fixed";
            readonly uses: number;
          };
          readonly recharge?: {
            readonly kind: "dawn";
            readonly regain: {
              readonly kind: "fixed";
              readonly expr: {
                readonly dice: number;
                readonly dieSize: number;
              };
            };
          };
        };
        readonly activations: readonly [
          {
            readonly activationId: string &
              import("effect/Brand").Brand<"ItemChargeActivationId">;
            readonly poolId: string &
              import("effect/Brand").Brand<"ItemChargePoolId">;
            readonly chargeCost: number;
            readonly activationCost: {
              readonly kind: "standard_action";
              readonly action: "magic";
            };
            readonly condition: {
              readonly kind: "holding_item";
            };
            readonly phase: {
              readonly kind: "direct";
              readonly attachment: {
                readonly kind: "self";
              };
              readonly effects: readonly [
                {
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                },
                ...{
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                }[],
              ];
            };
          },
          ...{
            readonly activationId: string &
              import("effect/Brand").Brand<"ItemChargeActivationId">;
            readonly poolId: string &
              import("effect/Brand").Brand<"ItemChargePoolId">;
            readonly chargeCost: number;
            readonly activationCost: {
              readonly kind: "standard_action";
              readonly action: "magic";
            };
            readonly condition: {
              readonly kind: "holding_item";
            };
            readonly phase: {
              readonly kind: "direct";
              readonly attachment: {
                readonly kind: "self";
              };
              readonly effects: readonly [
                {
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                },
                ...{
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                }[],
              ];
            };
          }[],
        ];
      };
      readonly lastChargeDestruction?: {
        readonly kind: "last_charge_roll";
        readonly die: 20;
        readonly destroyOn: 1;
      };
      readonly disposition: {
        readonly kind: "live";
        readonly remaining: number &
          import("effect/Brand").Brand<"ResourceCount">;
      };
    }
  | {
      readonly definitionId: string & import("effect/Brand").Brand<"UnitId">;
      readonly mechanics: {
        readonly family: "shared_charge_pool";
        readonly pool: {
          readonly kind: "charge_pool";
          readonly poolId: string &
            import("effect/Brand").Brand<"ItemChargePoolId">;
          readonly cap: {
            readonly kind: "fixed";
            readonly uses: number;
          };
          readonly recharge?: {
            readonly kind: "dawn";
            readonly regain: {
              readonly kind: "fixed";
              readonly expr: {
                readonly dice: number;
                readonly dieSize: number;
              };
            };
          };
        };
        readonly activations: readonly [
          {
            readonly activationId: string &
              import("effect/Brand").Brand<"ItemChargeActivationId">;
            readonly poolId: string &
              import("effect/Brand").Brand<"ItemChargePoolId">;
            readonly chargeCost: number;
            readonly activationCost: {
              readonly kind: "standard_action";
              readonly action: "magic";
            };
            readonly condition: {
              readonly kind: "holding_item";
            };
            readonly phase: {
              readonly kind: "direct";
              readonly attachment: {
                readonly kind: "self";
              };
              readonly effects: readonly [
                {
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                },
                ...{
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                }[],
              ];
            };
          },
          ...{
            readonly activationId: string &
              import("effect/Brand").Brand<"ItemChargeActivationId">;
            readonly poolId: string &
              import("effect/Brand").Brand<"ItemChargePoolId">;
            readonly chargeCost: number;
            readonly activationCost: {
              readonly kind: "standard_action";
              readonly action: "magic";
            };
            readonly condition: {
              readonly kind: "holding_item";
            };
            readonly phase: {
              readonly kind: "direct";
              readonly attachment: {
                readonly kind: "self";
              };
              readonly effects: readonly [
                {
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                },
                ...{
                  readonly kind: "heal_hp";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: number;
                      readonly dieSize: 4 | 6 | 8 | 10 | 12;
                      readonly flat?: number;
                    };
                  };
                  readonly target: "self";
                }[],
              ];
            };
          }[],
        ];
      };
      readonly lastChargeDestruction: {
        readonly kind: "last_charge_roll";
        readonly die: 20;
        readonly destroyOn: 1;
      };
      readonly disposition: {
        readonly kind: "destroyed";
        readonly activationId: string &
          import("effect/Brand").Brand<"ItemChargeActivationId">;
        readonly round: number &
          import("effect/Brand").Brand<"PositiveInteger"> &
          import("effect/Brand").Brand<"Round">;
        readonly preSpendRemaining: number &
          import("effect/Brand").Brand<"ResourceCount">;
        readonly result: 1;
        readonly holeId: string & import("effect/Brand").Brand<"HoleId">;
      };
    }
>;
export declare function initializeHeldItemChargePool({
  remaining,
  ...pool
}: HeldItemChargePoolInit): HeldItemChargePool;
export declare function heldItemChargePoolInitIssue(
  heldItem: HeldOwnedItem | undefined,
  pool: HeldItemChargePoolInit | undefined,
): string | null;
export declare function heldItemChargePoolIssue(
  heldItem: HeldOwnedItem | undefined,
  pool: HeldItemChargePool | undefined,
): string | null;
export {};
