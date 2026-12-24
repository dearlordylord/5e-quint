// A character goes from a battle back to its sheet, alone or with everybody
// (ASSUMPTIONS.md A183).
import {
  CombatantId,
  characterLeavesBattle,
  type CharacterBattleDeparture,
} from "@dnd/battle-runtime";
import {
  settleCharacterSheetFromBattle,
  type CharacterSheetBattleHandoffIssue,
} from "@dnd/character-battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { CONDITIONS } from "@dnd/shared/types";
import { Result, Schema } from "effect";

const LEFT_TO_TABLE_NOTE =
  "The battle no longer tracks these effects; the table does.";

/** What a tool that takes characters out of a battle says about them beforehand. */
export const LASTING_EFFECTS_LEFT_TO_TABLE =
  "What still runs on a character, such as Mage Armor, Aid, Rage or Concentration, doesn't block this. The battle stops tracking it, and it isn't carried into the next battle: the answer lists each effect in leftToTable, with its source and the time left, for the table to track. The Character Sheet keeps only conditionsKept of them. Hit Points above its maximum are cut to it, as hitPointsCut says. Spent uses stay spent, and a Wild Shape form ends.";

const ParticipantSchema = Schema.Struct({
  combatantId: CombatantId,
  displayName: Schema.optionalKey(Schema.String),
});

const ConditionsSchema = Schema.Array(Schema.Literals(CONDITIONS));

/** What still ran on the characters that left the battle. */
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
        description: "The conditions that the Character Sheet keeps.",
      }),
    }),
  ),
  hitPointsCut: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        on: ParticipantSchema,
        from: Schema.Number,
        to: Schema.Number,
      }),
    ),
  ).annotate({
    description:
      "Hit Points above the Character Sheet's maximum, which the sheet can't hold.",
  }),
});

export type CharacterDeparture = Pick<
  CharacterBattleDeparture,
  "lastingEffects" | "hitPointsCut"
>;

/** The sheet of a character that leaves the battle, and what stays with the table. */
export function settleDepartingCharacter(
  input: Parameters<typeof settleCharacterSheetFromBattle>[0] & {
    readonly sheet: CharacterSheet;
  },
): Result.Result<
  { readonly sheet: CharacterSheet; readonly departure: CharacterDeparture },
  CharacterSheetBattleHandoffIssue
> {
  const { session, ...departure } = characterLeavesBattle(
    input.battleSession,
    input.combatantId,
  );
  return Result.map(
    settleCharacterSheetFromBattle({ ...input, battleSession: session }),
    (sheet) => ({ sheet, departure }),
  );
}

export function leftToTable(departures: readonly CharacterDeparture[]): {
  readonly leftToTable?: typeof LeftToTableSchema.Type;
} {
  const effects = departures.flatMap(({ lastingEffects }) => lastingEffects);
  const hitPointsCut = departures.flatMap((departure) =>
    departure.hitPointsCut === undefined ? [] : [departure.hitPointsCut],
  );
  if (effects.length === 0 && hitPointsCut.length === 0) return {};
  return {
    leftToTable: {
      note: LEFT_TO_TABLE_NOTE,
      effects,
      ...(hitPointsCut.length === 0 ? {} : { hitPointsCut }),
    },
  };
}
