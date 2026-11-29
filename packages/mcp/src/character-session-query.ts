import type { BattleId, CharacterId } from "@dnd/battle-runtime";
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import {
  characterSheetAbilityCheckAbility,
  characterSheetAbilityCheckProficiencyBonusProjection,
  characterSheetArmorClassProjection,
  characterSheetDruidWildShapeKnownForms,
  characterSheetJumpDistanceAbility,
  characterSheetLinkedSpeedGrants,
  characterSheetSpellAccessesForBuild,
  characterSheetSpellbookRitualAccess,
  characterSheetSpellbookRitualAccessesForBuild,
  characterSheetSpellbookRitualInvocationProjection,
  characterSheetWeaponMasterySelectedReferenceProjection,
  type CharacterSheetAbilityCheckAbility,
  type CharacterSheetArmorClassProjection,
  type CharacterSheetDruidWildShapeKnownForms,
  type CharacterSheetIssue,
  type CharacterSheetJumpDistanceAbility,
  type CharacterSheetLinkedSpeedGrant,
  type CharacterSheetSpellAccess,
  type CharacterSheetSpellbookRitualAccess,
  type CharacterSheetSpellbookRitualInvocationProjection,
  type CharacterSheetWeaponMasterySelectedReferenceProjection,
} from "@dnd/character-sheet-runtime";
import { Result, Match } from "effect";

import type { McpPlaySessionRoot } from "./composition-root.ts";
import type {
  CharacterSessionQueryInput,
  QueryCharacterSessionToolInput,
} from "./character-session-query-tool-input.ts";
import type { AvailableCharacterSession } from "./session-store.ts";

type SuccessProjection<Candidate> =
  Candidate extends Result.Result<infer Projection, unknown>
    ? Projection
    : never;
type CharacterSheetAbilityCheckProficiencyBonusProjection = SuccessProjection<
  ReturnType<typeof characterSheetAbilityCheckProficiencyBonusProjection>
>;

export type CharacterSessionQueryProjection =
  | {
      readonly kind: "abilityCheckAbility";
      readonly projection: CharacterSheetAbilityCheckAbility;
    }
  | {
      readonly kind: "abilityCheckProficiencyBonus";
      readonly projection: CharacterSheetAbilityCheckProficiencyBonusProjection;
    }
  | {
      readonly kind: "jumpDistanceAbility";
      readonly projection: CharacterSheetJumpDistanceAbility;
    }
  | {
      readonly kind: "linkedSpeedGrants";
      readonly projection: readonly CharacterSheetLinkedSpeedGrant[];
    }
  | {
      readonly kind: "armorClass";
      readonly projection: CharacterSheetArmorClassProjection;
    }
  | {
      readonly kind: "spellAccess";
      readonly projection: readonly CharacterSheetSpellAccess[];
    }
  | {
      readonly kind: "knownForms";
      readonly projection: CharacterSheetDruidWildShapeKnownForms;
    }
  | {
      readonly kind: "weaponMasterySelections";
      readonly projection: CharacterSheetWeaponMasterySelectedReferenceProjection;
    }
  | {
      readonly kind: "spellbookRitualAccesses";
      readonly projection: readonly CharacterSheetSpellbookRitualAccess[];
    }
  | {
      readonly kind: "spellbookRitualAccess";
      readonly projection: CharacterSheetSpellbookRitualAccess;
    }
  | {
      readonly kind: "spellInvocation";
      readonly projection: CharacterSheetSpellbookRitualInvocationProjection;
    };

export type CharacterSessionQueryIssue =
  | {
      readonly tag: "unknownCharacterSession";
      readonly characterId: CharacterId;
    }
  | {
      readonly tag: "inBattleCharacterSession";
      readonly characterId: CharacterId;
      readonly battleId: BattleId;
    }
  | {
      readonly tag: "queryRejected";
      readonly characterId: CharacterId;
      readonly queryKind: CharacterSessionQueryInput["kind"];
      readonly issue: CharacterSheetIssue;
    };

export type CharacterSessionQueryRequest = Omit<
  QueryCharacterSessionToolInput,
  "characterId"
> & {
  readonly characterId: CharacterId;
};

export function queryCharacterSession(
  root: McpPlaySessionRoot,
  input: CharacterSessionQueryRequest,
): Result.Result<CharacterSessionQueryProjection, CharacterSessionQueryIssue> {
  const session = root.sessionStore.characters.get(input.characterId);
  if (session === undefined) {
    return Result.fail({
      tag: "unknownCharacterSession",
      characterId: input.characterId,
    });
  }
  if (session.tag === "inBattle") {
    return Result.fail({
      tag: "inBattleCharacterSession",
      characterId: input.characterId,
      battleId: session.battleId,
    });
  }

  return projectCharacterSessionQuery({
    sheet: session,
    unitLibrary: root.unitLibrary,
    query: input.query,
    characterId: input.characterId,
  });
}

function projectCharacterSessionQuery(input: {
  readonly sheet: AvailableCharacterSession;
  readonly unitLibrary: UnitCatalog;
  readonly query: CharacterSessionQueryInput;
  readonly characterId: CharacterId;
}): Result.Result<CharacterSessionQueryProjection, CharacterSessionQueryIssue> {
  return Match.value(input.query).pipe(
    Match.when({ kind: "abilityCheckAbility" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetAbilityCheckAbility({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
          skill: query.skill,
          defaultAbility: query.defaultAbility,
          activeFeatureUnitIds: query.activeFeatureUnitIds,
        }),
      ),
    ),
    Match.when({ kind: "abilityCheckProficiencyBonus" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetAbilityCheckProficiencyBonusProjection({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
          skill: query.skill,
          otherProficiencyBonus: query.otherProficiencyBonus,
        }),
      ),
    ),
    Match.when({ kind: "jumpDistanceAbility" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetJumpDistanceAbility({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
          defaultAbility: query.defaultAbility,
        }),
      ),
    ),
    Match.when({ kind: "linkedSpeedGrants" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetLinkedSpeedGrants(input.sheet.build, input.unitLibrary),
      ),
    ),
    Match.when({ kind: "armorClass" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetArmorClassProjection({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
          ...(query.baseChoice === undefined
            ? {}
            : { baseChoice: query.baseChoice }),
        }),
      ),
    ),
    Match.when({ kind: "spellAccess" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetSpellAccessesForBuild({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
        }),
      ),
    ),
    Match.when({ kind: "knownForms" }, (query) => {
      const projection = characterSheetDruidWildShapeKnownForms(input.sheet);
      return projection === undefined
        ? queryRejected(
            input,
            query,
            "Character Session does not have Druid Wild Shape known forms.",
          )
        : Result.succeed({ kind: query.kind, projection });
    }),
    Match.when({ kind: "weaponMasterySelections" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetWeaponMasterySelectedReferenceProjection({
          sheet: input.sheet,
          unitLibrary: input.unitLibrary,
          featureUnitId: query.featureUnitId,
        }),
      ),
    ),
    Match.when({ kind: "spellbookRitualAccesses" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetSpellbookRitualAccessesForBuild({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
        }),
      ),
    ),
    Match.when({ kind: "spellbookRitualAccess" }, (query) =>
      projectCharacterSheetResult(
        input,
        query,
        characterSheetSpellbookRitualAccess({
          build: input.sheet.build,
          unitLibrary: input.unitLibrary,
          spellId: query.spellId,
        }),
      ),
    ),
    Match.when({ kind: "spellInvocation" }, (query) =>
      Result.succeed({
        kind: query.kind,
        projection: characterSheetSpellbookRitualInvocationProjection({
          sheet: input.sheet,
          unitLibrary: input.unitLibrary,
          spellId: query.spellId,
          invocation: query.invocation,
        }),
      }),
    ),
    Match.exhaustive,
  );
}

function projectCharacterSheetResult<
  Query extends CharacterSessionQueryInput,
  Projection,
>(
  input: {
    readonly characterId: CharacterId;
  },
  query: Query,
  result: Result.Result<Projection, CharacterSheetIssue>,
): Result.Result<
  { readonly kind: Query["kind"]; readonly projection: Projection },
  CharacterSessionQueryIssue
> {
  return Result.isFailure(result)
    ? queryRejected(input, query, result.failure.message, result.failure)
    : Result.succeed({ kind: query.kind, projection: result.success });
}

function queryRejected<Query extends CharacterSessionQueryInput>(
  input: { readonly characterId: CharacterId },
  query: Query,
  message: string,
  issue: CharacterSheetIssue = {
    tag: "characterSheetIssue",
    message,
  },
): Result.Result<never, CharacterSessionQueryIssue> {
  return Result.fail({
    tag: "queryRejected",
    characterId: input.characterId,
    queryKind: query.kind,
    issue,
  });
}
