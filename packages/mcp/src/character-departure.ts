// A character goes from a battle back to its sheet, alone or with everybody
// (ASSUMPTIONS.md A183).
import {
  CombatantId,
  battleDeparture,
  battleWithCharacterAfterBattle,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import {
  settleCharacterSheetFromBattle,
  type CharacterSheetBattleHandoffIssue,
} from "@dnd/character-battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { CONDITIONS } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option, Result, Schema } from "effect";

const LEFT_TO_TABLE_NOTE =
  "The battle no longer tracks these effects; the table does.";

/** What a tool that takes characters out of a battle says about them beforehand. */
export const LASTING_EFFECTS_LEFT_TO_TABLE =
  "What still runs, such as Mage Armor, Aid, Rage, Concentration, a potion or a grapple, doesn't block this. The battle stops tracking what ran on a combatant that leaves, and what that combatant gave to others or held on them, except, on a combatant that stays, effects that don't depend on it, such as what a potion gave, a wound, Burning, a Wand of Paralysis's condition or the Phantom Steed spell, and none of it is carried into the next battle: the answer lists each in leftToTable, with whom it was on, its source and the time left, for the table to track. That includes a condition with a time limit, however long; the Character Sheet keeps only conditionsKept. Hit Points above a maximum that Aid no longer raises are cut to it, as hitPointsCut says, and nothing else is taken. ammunitionLeft says what each character has left of its ammunition. leftProne names the characters who were Prone: the Character Sheet doesn't keep it, unless it keeps a condition that holds their Speed at 0, so each gets up as soon as its Speed isn't 0. Spent uses stay spent, and a Wild Shape form ends.";

const ParticipantSchema = Schema.Struct({
  combatantId: CombatantId,
  displayName: Schema.optionalKey(Schema.String),
});

const ConditionsSchema = Schema.Array(Schema.Literals(CONDITIONS));

/** What still ran on, or came from, the combatants that left the battle. */
export const LeftToTableSchema = Schema.Struct({
  note: Schema.Literal(LEFT_TO_TABLE_NOTE),
  effects: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      on: ParticipantSchema,
      from: ParticipantSchema,
      timeLeft: Schema.String,
      concentration: Schema.optionalKey(Schema.Literal(true)),
      conditions: Schema.optionalKey(ConditionsSchema),
      conditionsKept: Schema.optionalKey(ConditionsSchema).annotate({
        description:
          "The conditions that the Character Sheet keeps: those without a set end.",
      }),
      exhaustionLevelsEnded: Schema.optionalKey(Schema.Number).annotate({
        description:
          "The Exhaustion levels that suffocating gave, gone now that the creature can breathe.",
      }),
    }),
  ),
  hitPointsCut: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        on: ParticipantSchema,
        from: Schema.Number,
        to: Schema.Number,
        diesWhenIncreaseEnds: Schema.optionalKey(Schema.Literal(true)).annotate(
          {
            description:
              "A drain took all of the creature's own Hit Point maximum. It keeps a maximum of 1 while Aid lasts, and dies when Aid ends unless the maximum is restored first, as by a Long Rest.",
          },
        ),
      }),
    ),
  ).annotate({
    description: "Hit Points above the maximum that is left without Aid.",
  }),
  ammunitionLeft: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        on: ParticipantSchema,
        ammunition: Schema.String,
        magicBonus: Schema.optionalKey(Schema.Number),
        remaining: Schema.Number,
      }),
    ),
  ).annotate({
    description:
      "The ammunition a character has left, for its next battle: the Character Sheet doesn't count it.",
  }),
  leftProne: Schema.optionalKey(Schema.Array(ParticipantSchema)).annotate({
    description:
      "The characters who left the battle Prone, which the Character Sheet doesn't keep. Each gets up as soon as nothing, such as a condition in effects, holds its Speed at 0.",
  }),
});

/** The sheet of a character that leaves the battle, with nothing running on it. */
export const settleDepartingCharacter = (
  input: Parameters<typeof settleCharacterSheetFromBattle>[0] & {
    readonly sheet: CharacterSheet;
  },
): Result.Result<CharacterSheet, CharacterSheetBattleHandoffIssue> =>
  settleCharacterSheetFromBattle({
    ...input,
    battleSession: battleWithCharacterAfterBattle(
      input.battleSession,
      input.combatantId,
    ),
  });

/**
 * What the table takes over from a battle that is over, or that goes on as
 * `remaining`. Absent when nothing ran.
 */
export function leftToTable(input: {
  readonly battleSession: BattleRuntimeSession;
  readonly remaining?: BattleRuntimeSession;
  readonly unitLibrary: UnitCatalog;
}): { readonly leftToTable?: typeof LeftToTableSchema.Type } {
  const { lastingEffects, hitPointsCut, ammunitionLeft, leftProne } =
    battleDeparture({
      session: input.battleSession,
      ...(input.remaining === undefined
        ? {}
        : { remaining: input.remaining.state }),
      itemName: (definitionId) =>
        Option.getOrUndefined(input.unitLibrary.getUnit(definitionId))?.name,
    });
  const left = [lastingEffects, hitPointsCut, ammunitionLeft, leftProne];
  if (left.every(({ length }) => length === 0)) return {};
  return {
    leftToTable: {
      note: LEFT_TO_TABLE_NOTE,
      effects: lastingEffects,
      ...(hitPointsCut.length === 0 ? {} : { hitPointsCut }),
      ...(ammunitionLeft.length === 0
        ? {}
        : {
            ammunitionLeft: ammunitionLeft.map(({ magic, ...stock }) => ({
              ...stock,
              ...(magic === undefined ? {} : { magicBonus: magic.bonus }),
            })),
          }),
      ...(leftProne.length === 0 ? {} : { leftProne }),
    },
  };
}
