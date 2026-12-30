import {
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  type CharacterMagicItemGift,
} from "@dnd/character-creation-runtime";
import {
  characterSheetAtDawn,
  giveCharacterSheetMagicItem,
  type CharacterSheetId,
} from "@dnd/character-sheet-runtime";
import { resourceCount } from "@dnd/shared/types";
import { Match, Result } from "effect";

import type { McpPlaySessionRoot } from "./composition-root.ts";
import { filledHoleValuesFromTool } from "./character-session-calendar-operation.ts";
import { characterSessionOperationInvalid } from "./character-session-operation-invalid.ts";
import type { ApplyCharacterSessionOperationToolInput } from "./character-session-operation-tool-input.ts";
import { CharacterSessionOperationOutputSchema } from "./character-tool-output.ts";
import { schemaJsonContent } from "./schema-codec.ts";
import { mcpSessionSummary } from "./session-snapshot-output.ts";
import type { AvailableCharacterSession } from "./session-store.ts";

type OperationOf<
  Kind extends ApplyCharacterSessionOperationToolInput["operation"]["kind"],
> = Extract<
  ApplyCharacterSessionOperationToolInput["operation"],
  { readonly kind: Kind }
>;

export function applyGiveMagicItemOperation(
  root: McpPlaySessionRoot,
  input: {
    readonly characterId: CharacterSheetId;
    readonly session: AvailableCharacterSession;
    readonly operation: OperationOf<"giveMagicItem">;
  },
) {
  const given = Result.flatMap(
    magicItemGiftFromTool(input.operation.item),
    (gift) =>
      giveCharacterSheetMagicItem({
        sheet: input.session,
        unitLibrary: root.unitLibrary,
        gift,
      }),
  );
  if (Result.isFailure(given))
    return characterSessionOperationInvalid(
      input.characterId,
      given.failure.message,
    );
  const { sheet, item } = given.success;
  root.sessionStore.characters.set(sheet);
  return schemaJsonContent(CharacterSessionOperationOutputSchema, {
    character: sheet,
    result: { tag: "magicItemGiven", item },
    session: mcpSessionSummary(root.sessionStore.snapshot()),
  });
}

function magicItemGiftFromTool(
  item: OperationOf<"giveMagicItem">["item"],
): Result.Result<CharacterMagicItemGift, { readonly message: string }> {
  return Match.value(item).pipe(
    Match.when({ kind: "itemInstance" }, ({ unitId, charges, damageType }) =>
      Result.succeed({
        kind: "itemInstance" as const,
        definitionId: unitId,
        ...(charges === undefined ? {} : { remaining: resourceCount(charges) }),
        ...(damageType === undefined ? {} : { damageType }),
      }),
    ),
    Match.when({ kind: "catalogItem" }, ({ unitId, magicVariantId }) =>
      Result.gen(function* () {
        return {
          kind: "catalogItem" as const,
          unitId: yield* characterEquipmentItemUnitId(unitId),
          magicVariantId:
            yield* characterEquipmentMagicVariantId(magicVariantId),
        };
      }).pipe(
        Result.mapError(({ value }) => ({
          message: `${value} isn't the id of a weapon, a suit of armor, a Shield or a magic variant.`,
        })),
      ),
    ),
    Match.exhaustive,
  );
}

export function applyPassDawnOperation(
  root: McpPlaySessionRoot,
  input: {
    readonly characterId: CharacterSheetId;
    readonly session: AvailableCharacterSession;
    readonly operation: OperationOf<"passDawn">;
  },
) {
  const dawn = characterSheetAtDawn({
    sheet: input.session,
    unitLibrary: root.unitLibrary,
    occurrence: input.operation.occurrence,
    fills: filledHoleValuesFromTool(input.operation.fills),
  });
  if (Result.isFailure(dawn))
    return characterSessionOperationInvalid(
      input.characterId,
      dawn.failure.message,
    );
  if (dawn.success.tag === "resolved")
    root.sessionStore.characters.set(dawn.success.sheet);
  return schemaJsonContent(CharacterSessionOperationOutputSchema, {
    character:
      dawn.success.tag === "resolved" ? dawn.success.sheet : input.session,
    result: Match.value(dawn.success).pipe(
      Match.when({ tag: "resolved" }, ({ recharged }) => ({
        tag: "dawnPassed" as const,
        recharged,
      })),
      Match.when({ tag: "needsHoles" }, ({ holes }) => ({
        tag: "dawnNeedsHoles" as const,
        holes,
      })),
      Match.exhaustive,
    ),
    session: mcpSessionSummary(root.sessionStore.snapshot()),
  });
}
