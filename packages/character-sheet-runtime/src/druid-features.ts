import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";

import {
  druidWildShapeKnownFormsAfterLongRestWithStatBlockCatalog,
  druidWildShapeKnownFormsConstructionWithStatBlockCatalog,
  druidWildShapeKnownFormsFromInputWithStatBlockCatalog,
} from "./druid-features-core.ts";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type {
  CharacterSheetInput,
  CharacterSheetLongRestInput,
  SheetBuildHistory,
} from "./sheet-types.ts";

export {
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  druidCircleLandAfterLongRest,
  druidCircleLandChoicesForBuild,
  druidCircleLandFromInput,
  isDruidCircleLandChoice,
  bookOfShadowsPreparedSpellSelectionIssue,
} from "./druid-features-core.ts";

export function druidWildShapeStatBlockCatalogFromInput(
  statBlockCatalog: StatBlockCatalog | undefined,
): StatBlockCatalog {
  return statBlockCatalog ?? srdStatBlockCatalog;
}

type DruidWildShapeKnownFormsInput = Pick<
  CharacterSheetInput<SheetBuildHistory>,
  | "build"
  | "unitLibrary"
  | "druidWildShapeKnownFormStatBlockIds"
  | "statBlockCatalog"
>;

function druidWildShapeKnownFormsInputWithStatBlockCatalog(
  input: DruidWildShapeKnownFormsInput,
) {
  return {
    ...input,
    statBlockCatalog: druidWildShapeStatBlockCatalogFromInput(
      input.statBlockCatalog,
    ),
  };
}

export function druidWildShapeKnownFormsFromInput(
  input: DruidWildShapeKnownFormsInput,
) {
  return druidWildShapeKnownFormsFromInputWithStatBlockCatalog(
    druidWildShapeKnownFormsInputWithStatBlockCatalog(input),
  );
}

export function druidWildShapeKnownFormsConstruction(
  input: DruidWildShapeKnownFormsInput,
) {
  return druidWildShapeKnownFormsConstructionWithStatBlockCatalog(
    druidWildShapeKnownFormsInputWithStatBlockCatalog(input),
  );
}

export function druidWildShapeKnownFormsAfterLongRest(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory>;
  readonly build: CharacterSheetLongRestInput<SheetBuildHistory>["completion"]["startedRest"]["sheet"]["build"];
}) {
  return druidWildShapeKnownFormsAfterLongRestWithStatBlockCatalog({
    ...input,
    input: {
      ...input.input,
      statBlockCatalog: druidWildShapeStatBlockCatalogFromInput(
        input.input.statBlockCatalog,
      ),
    },
  });
}
