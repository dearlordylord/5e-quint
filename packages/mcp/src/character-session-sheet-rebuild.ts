import {
  characterSheetSpellSlotSourceState,
  rebuildCharacterSheet,
} from "@dnd/character-sheet-runtime";
import type { DamageType } from "@dnd/shared/types";
import type { DruidCircleLandChoice } from "@dnd/surface/surface/types";
import type { StatBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { Result, Match } from "effect";

import type { McpPlaySessionRoot } from "./composition-root.ts";
import { availableSessionWithRitual } from "./character-session-registry.ts";
import type { AvailableCharacterSession } from "./session-store.ts";

export function rebuildCharacterSheetForOperation(
  root: McpPlaySessionRoot,
  input: {
    readonly sheet: AvailableCharacterSession;
    readonly build: AvailableCharacterSession["build"];
    readonly druidWildShapeKnownFormStatBlockIds?: readonly StatBlockId[];
    readonly druidCircleLandChoice?: DruidCircleLandChoice;
    readonly fiendishResilienceDamageType?: DamageType;
  },
): Result.Result<AvailableCharacterSession, string> {
  const hitPointState = Match.value(input.sheet.hitPoints).pipe(
    Match.when({ tag: "positive" }, (hitPoints) => ({
      currentHp: hitPoints.currentHp,
      tempHp: hitPoints.tempHp,
    })),
    Match.when({ tag: "knockedOut" }, (hitPoints) => ({
      currentHp: Hp(1),
      tempHp: hitPoints.tempHp,
      positiveHpUnconscious: { tag: "knockedOut" as const },
    })),
    Match.when({ tag: "zero" }, (hitPoints) => ({
      currentHp: Hp(0),
      tempHp: hitPoints.tempHp,
      zeroHpLifecycle: hitPoints.lifecycle,
    })),
    Match.exhaustive,
  );
  const bookOfShadowsPresence =
    "bookOfShadowsPresence" in input.sheet &&
    input.sheet.bookOfShadowsPresence !== undefined
      ? { bookOfShadowsPresence: input.sheet.bookOfShadowsPresence }
      : {};
  const pactSlots =
    "pactSlotExpenditure" in input.sheet &&
    input.sheet.pactSlotExpenditure !== undefined
      ? { pactSlots: input.sheet.pactSlotExpenditure }
      : {};
  const druidWildShapeKnownForms =
    input.druidWildShapeKnownFormStatBlockIds === undefined
      ? input.sheet.druidWildShapeKnownForms === undefined
        ? {}
        : {
            druidWildShapeKnownFormStatBlockIds:
              input.sheet.druidWildShapeKnownForms.statBlockIds,
          }
      : {
          druidWildShapeKnownFormStatBlockIds:
            input.druidWildShapeKnownFormStatBlockIds,
        };
  const rebuilt = rebuildCharacterSheet(
    {
      characterId: input.sheet.characterId,
      build: input.build,
      ...hitPointState,
      hitPointMaximumReduction: input.sheet.hitPointMaximumReduction,
      exhaustionLevel: input.sheet.exhaustionLevel,
      conditions: input.sheet.conditions,
      unitLibrary: root.unitLibrary,
      spentHitDice: input.sheet.spentHitDice,
      restFeatureUses: input.sheet.restFeatureUses,
      resourceExpenditures: input.sheet.resourceExpenditures,
      heroicInspiration: input.sheet.heroicInspiration,
      companion: input.sheet.companion,
      statBlockCatalog: root.statBlockCatalog,
      ...bookOfShadowsPresence,
      ...pactSlots,
      ...druidWildShapeKnownForms,
      ...restChoicesForRebuild(input),
    },
    characterSheetSpellSlotSourceState(input.sheet),
  );
  return rebuilt.pipe(
    Result.mapError((issue) => issue.message),
    Result.map((sheet) => availableSessionWithRitual(input.sheet, sheet)),
  );
}

function restChoicesForRebuild(
  input: Parameters<typeof rebuildCharacterSheetForOperation>[1],
) {
  const land =
    input.druidCircleLandChoice === undefined
      ? input.sheet.druidCircleLand
      : { land: input.druidCircleLandChoice };
  const resilience =
    input.fiendishResilienceDamageType === undefined
      ? input.sheet.fiendishResilience
      : { damageType: input.fiendishResilienceDamageType };
  return {
    ...(land === undefined ? {} : { druidCircleLand: land }),
    ...(resilience === undefined ? {} : { fiendishResilience: resilience }),
  };
}
