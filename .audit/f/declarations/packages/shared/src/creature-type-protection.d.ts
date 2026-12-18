import { Schema } from "effect";
import { type CreatureType, type SurfaceCondition } from "./game-facts.ts";
import type { ReadonlyNonEmptyArray } from "./non-empty-array.d.ts";
type CreatureTypeProtectionOutcome =
  | {
      readonly kind: "new_applications";
      readonly result: "prevented";
    }
  | {
      readonly kind: "new_saves_against_existing_effects";
      readonly mode: "advantage";
    };
type CreatureTypeProtectionCapability =
  | {
      readonly kind: "attack_rolls_against_target";
      readonly mode: "disadvantage";
    }
  | {
      readonly kind: "relevant_effect_protection";
      readonly conditions: ReadonlyNonEmptyArray<SurfaceCondition>;
      readonly possession: "included";
      readonly outcomes: ReadonlyNonEmptyArray<CreatureTypeProtectionOutcome>;
    };
export interface CreatureTypeProtectionPolicy {
  readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
  readonly protections: ReadonlyNonEmptyArray<CreatureTypeProtectionCapability>;
}
export declare const CreatureTypeProtectionPolicySchema: Schema.Struct<{
  readonly creatureTypes: Schema.NonEmptyArray<
    Schema.Literals<
      readonly [
        "aberration",
        "beast",
        "celestial",
        "construct",
        "dragon",
        "elemental",
        "fey",
        "fiend",
        "giant",
        "humanoid",
        "monstrosity",
        "ooze",
        "plant",
        "undead",
      ]
    >
  >;
  readonly protections: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"attack_rolls_against_target">;
          readonly mode: Schema.Literal<"disadvantage">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"relevant_effect_protection">;
          readonly conditions: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >;
          readonly possession: Schema.Literal<"included">;
          readonly outcomes: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"new_applications">;
                  readonly result: Schema.Literal<"prevented">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"new_saves_against_existing_effects">;
                  readonly mode: Schema.Literal<"advantage">;
                }>,
              ]
            >
          >;
        }>,
      ]
    >
  >;
}>;
export {};
