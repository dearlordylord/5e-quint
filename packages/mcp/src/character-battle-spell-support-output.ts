import type { CharacterBattleSpellSupportSchema } from "./character-battle-spell-support-schema.ts";
import { characterBuildClassSpellBattleSupport } from "@dnd/character-battle-runtime";
import type { CharacterBuild } from "@dnd/character-creation-runtime";
import {
  characterSheetDruidCircleLandPreparedSpellAccess,
  type CharacterSheetDruidCircleLand,
} from "@dnd/character-sheet-runtime";
import type {
  DruidCircleLandChoice,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Match, Result } from "effect";
import type { AvailableCharacterSession } from "./session-store.ts";

export function characterBattleSpellSupportOutput(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): typeof CharacterBattleSpellSupportSchema.Type {
  return characterBuildClassSpellBattleSupport(input).map(
    ({ spellId, admission }) =>
      Match.value(admission).pipe(
        Match.when({ tag: "admitted" }, (value) => ({
          spellId,
          ...value,
          nextStep: "discoverBattleActs" as const,
        })),
        Match.when({ tag: "notBattleOwned" }, (value) => ({
          spellId,
          ...value,
          nextStep: "planWithoutBattleCasting" as const,
        })),
        Match.when({ tag: "rejected" }, (value) => ({
          spellId,
          ...value,
          nextStep: "resolveBattleEntryBlocker" as const,
        })),
        Match.when({ tag: "spellRecordUnavailable" }, (value) => ({
          spellId,
          ...value,
          nextStep: "resolveSpellRecordAvailability" as const,
        })),
        Match.exhaustive,
      ),
  );
}

/**
 * The sheet's class spells in battle, and for a Circle of the Land Druid its
 * land and the Circle Spells that land prepares.
 */
export function sheetSpellOutput(
  sheet: AvailableCharacterSession,
  unitLibrary: UnitCatalog,
): {
  readonly classSpellBattleSupport: typeof CharacterBattleSpellSupportSchema.Type;
  readonly druidCircleLand?: {
    readonly land: DruidCircleLandChoice;
    readonly spellIds: readonly UnitRecord["id"][];
  };
} {
  const access = characterSheetDruidCircleLandPreparedSpellAccess({
    sheet,
    unitLibrary,
  });
  const classSpellBattleSupport = characterBattleSpellSupportOutput({
    build: sheet.build,
    unitLibrary,
    druidCircleLand: sheet.druidCircleLand,
  });
  /* v8 ignore next -- @preserve -- The sheet's land was admitted against its Circle Spells grant when the sheet was built. */
  if (Result.isFailure(access)) return { classSpellBattleSupport };
  if (access.success === undefined) return { classSpellBattleSupport };
  const { land, spellIds } = access.success;
  return { classSpellBattleSupport, druidCircleLand: { land, spellIds } };
}
