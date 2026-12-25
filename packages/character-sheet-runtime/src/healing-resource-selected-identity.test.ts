// UNIT-IDENTITY-EVIDENCE: selected-identity-replay healing-stabilization paladin_lay_on_hands
// UNIT-IDENTITY-REPLAY: healing-stabilization paladin_lay_on_hands doLayOnHandsRestoreHpAndRemovePoisoned
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { Hp } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  applyLayOnHands,
  characterSheetId,
  characterSheetResources,
  rebuildCharacterSheet,
  type CharacterSheet,
  type CharacterSheetResourceState,
} from "./index.ts";

type HealingResourceSelectedIdentityAction =
  keyof typeof healingResourceSelectedIdentityActions;

type HealingResourceSelectedIdentityProjection = {
  readonly sourceHp: number;
  readonly targetHp: number;
  readonly targetPoisoned: boolean;
  readonly poolExpended: number;
  readonly poolRemaining: number;
  readonly outcome: "init" | "resolved";
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly HealingResourceSelectedIdentityAction[];
  readonly expected: HealingResourceSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "healing-stabilization";
  readonly unitId: "paladin_lay_on_hands";
  readonly actions: readonly HealingResourceSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet healing resource selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const healingResourceSelectedIdentityActions = {
  doLayOnHandsRestoreHpAndRemovePoisoned: restoreHitPointsAndRemovePoisoned,
};

const selectedUnitIdentityReplays = [
  {
    taskId: "healing-stabilization",
    unitId: "paladin_lay_on_hands",
    actions: ["doLayOnHandsRestoreHpAndRemovePoisoned"],
    sequences: [
      {
        name: "before-lay-on-hands",
        actions: [],
        expected: {
          sourceHp: 12,
          targetHp: 3,
          targetPoisoned: true,
          poolExpended: 0,
          poolRemaining: 10,
          outcome: "init",
        },
      },
      {
        name: "restore-hit-points-and-remove-poisoned-from-one-pool",
        actions: ["doLayOnHandsRestoreHpAndRemovePoisoned"],
        expected: {
          sourceHp: 12,
          targetHp: 5,
          targetPoisoned: false,
          poolExpended: 7,
          poolRemaining: 3,
          outcome: "resolved",
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet healing resource selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<HealingResourceSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime = projectHealingResourceSelectedIdentityState(
          layOnHandsSheets(),
          "init",
        );

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = healingResourceSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function restoreHitPointsAndRemovePoisoned(): HealingResourceSelectedIdentityProjection {
  return projectHealingResourceSelectedIdentityState(
    requireSuccess(
      applyLayOnHands({
        ...layOnHandsSheets(),
        unitLibrary,
        restoreHp: Hp(2),
        removePoisoned: true,
      }),
    ),
    "resolved",
  );
}

function layOnHandsSheets(): {
  readonly source: CharacterSheet;
  readonly target: CharacterSheet;
} {
  return {
    source: requireSuccess(
      rebuildCharacterSheet({
        companion: { tag: "none" },
        characterId: characterSheetId("character:lay-on-hands-source"),
        build: buildFor("paladin", 2),
        currentHp: Hp(12),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        unitLibrary,
      }),
    ),
    target: requireSuccess(
      rebuildCharacterSheet({
        companion: { tag: "none" },
        characterId: characterSheetId("character:lay-on-hands-target"),
        build: buildFor("fighter", 1),
        currentHp: Hp(3),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: ["poisoned"],
        unitLibrary,
      }),
    ),
  };
}

function projectHealingResourceSelectedIdentityState(
  sheets: { readonly source: CharacterSheet; readonly target: CharacterSheet },
  outcome: HealingResourceSelectedIdentityProjection["outcome"],
): HealingResourceSelectedIdentityProjection {
  const pool = layOnHandsPool(sheets.source);
  return {
    sourceHp: characterSheetCurrentHp(sheets.source),
    targetHp: characterSheetCurrentHp(sheets.target),
    targetPoisoned: sheets.target.conditions.includes("poisoned"),
    poolExpended: pool.expended,
    poolRemaining: pool.count - pool.expended,
    outcome,
  };
}

function layOnHandsPool(
  sheet: CharacterSheet,
): Extract<
  CharacterSheetResourceState,
  { readonly tag: "layOnHandsHealingPool" }
> {
  const resources = characterSheetResources(sheet, unitLibrary);
  if (Result.isFailure(resources)) {
    throw new Error(resources.failure.message);
  }
  const pool = resources.success.find(
    (
      resource,
    ): resource is Extract<
      CharacterSheetResourceState,
      { readonly tag: "layOnHandsHealingPool" }
    > => resource.tag === "layOnHandsHealingPool",
  );
  if (pool === undefined) {
    throw new Error("Expected Lay On Hands healing pool.");
  }
  return pool;
}

function characterSheetCurrentHp(sheet: CharacterSheet): number {
  return sheet.hitPoints.tag === "positive" ? sheet.hitPoints.currentHp : 0;
}

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}
