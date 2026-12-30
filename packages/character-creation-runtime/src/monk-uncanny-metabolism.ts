// KERNEL-COVERAGE: runtime-owner CREATION.CLASS_FEATURE_SOURCE_FACT.PROJECTION
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { Match, Result, Option } from "effect";
import { DAMAGE_DIE_SIZES, type DamageDieSize } from "@dnd/shared/types";
import type {
  ClassFeatureRecord,
  DiceExpr,
  DiceExprDelta,
  AuthoredUnitFacts,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
import { characterBuildFeatureUnitIds } from "./finalization.ts";
import type { CharacterBuild } from "./types.ts";
import {
  MONK_MONKS_FOCUS_UNIT_ID,
  characterBuildMonksFocusFacts,
} from "./monk-focus.ts";
import { characterBuildClassFeatureOwnerLevel } from "./class-feature-facts.ts";

export const MONK_UNCANNY_METABOLISM_UNIT_ID = authoredUnitId(
  "monk_uncanny_metabolism",
);
export const MONK_MARTIAL_ARTS_UNIT_ID = authoredUnitId("monk_martial_arts");

type MonkUncannyMetabolismFeature = ClassFeatureRecord & {
  readonly className: "monk";
  readonly mechanics: Extract<
    ClassFeatureRecord["mechanics"],
    { readonly family: "initiative_focus_recovery" }
  > & {
    readonly recovery: {
      readonly when: { readonly kind: "roll_initiative" };
      readonly recovers: {
        readonly kind: "all_expended_uses";
        readonly resourceUnitId: UnitRecord["id"];
      };
      readonly limit: {
        readonly kind: "once_until_rest_finished";
        readonly rest: "long";
      };
    };
  };
};

type MonkMartialArtsFeature = ClassFeatureRecord & {
  readonly className: "monk";
  readonly mechanics: Extract<
    ClassFeatureRecord["mechanics"],
    { readonly family: "passive" }
  >;
};
type MonkMartialArtsPassiveGrant =
  MonkMartialArtsFeature["mechanics"]["grants"][number];
type ReplaceDamageDieGrant = Extract<
  MonkMartialArtsPassiveGrant,
  { readonly kind: "replace_damage_die" }
>;
type ThresholdTierDamageDie = Extract<
  ReplaceDamageDieGrant["die"],
  { readonly kind: "threshold_tiers" }
>;
type MonkMartialArtsDieGrant = ReplaceDamageDieGrant & {
  readonly scope: "unarmed_or_monk_weapon";
  readonly die: ThresholdTierDamageDie & { readonly axis: "class" };
};

export type CharacterBuildMonkUncannyMetabolismFacts = {
  readonly unitId: typeof MONK_UNCANNY_METABOLISM_UNIT_ID;
  readonly trigger: "roll_initiative";
  readonly optional: boolean;
  readonly oncePerLongRestUse: {
    readonly resetCadence: { readonly kind: "long_rest" };
  };
  readonly focusRecovery: {
    readonly resourceUnitId: typeof MONK_MONKS_FOCUS_UNIT_ID;
    readonly recoversAllExpended: true;
  };
  readonly healing: {
    readonly target: "self";
    readonly martialArtsDieSourceUnitId: UnitRecord["id"];
    readonly martialArtsDie: {
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
    };
    readonly monkLevelBonus: number;
  };
};

export type CharacterBuildMonkUncannyMetabolismFactsIssue = {
  readonly tag: "monkUncannyMetabolismFactsIssue";
  readonly message: string;
};

export function characterBuildMonkUncannyMetabolismFacts(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildMonkUncannyMetabolismFacts | undefined,
  CharacterBuildMonkUncannyMetabolismFactsIssue
> {
  if (
    !characterBuildFeatureUnitIds(input.build, input.unitLibrary).includes(
      authoredUnitId(MONK_UNCANNY_METABOLISM_UNIT_ID),
    )
  ) {
    return Result.succeed(undefined);
  }

  const featureUnit = input.unitLibrary.getUnit(
    MONK_UNCANNY_METABOLISM_UNIT_ID,
  );
  if (Option.isNone(featureUnit)) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires an installed Unit.",
    );
  }
  if (!isMonkUncannyMetabolismFeature(featureUnit.value)) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires the installed Surface feature record.",
    );
  }

  const focusFacts = characterBuildMonksFocusFacts(input);
  if (Result.isFailure(focusFacts)) {
    return monkUncannyMetabolismFactsIssue(focusFacts.failure.message);
  }
  if (focusFacts.success === undefined) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires the shared Monk's Focus resource projection.",
    );
  }
  if (
    featureUnit.value.mechanics.recovery.recovers.resourceUnitId !==
    focusFacts.success.unitId
  ) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism recovery must reference the shared Monk's Focus resource.",
    );
  }

  const martialArtsUnitId =
    featureUnit.value.mechanics.healing.amount.martialArtsUnitId;
  const martialArtsUnit = input.unitLibrary.getUnit(martialArtsUnitId);
  if (Option.isNone(martialArtsUnit)) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires the installed Martial Arts Unit.",
    );
  }
  const martialArtsDieGrant = findMonkMartialArtsDieGrant(
    martialArtsUnit.value,
  );
  if (martialArtsDieGrant === undefined) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires Martial Arts die source facts.",
    );
  }

  const monkLevel = characterBuildClassFeatureOwnerLevel({
    build: input.build,
    unitLibrary: input.unitLibrary,
    feature: featureUnit.value,
  });
  /* v8 ignore start -- @preserve -- Admission retains Uncanny Metabolism only with its owning Monk class progression. */
  if (Result.isFailure(monkLevel)) {
    return monkUncannyMetabolismFactsIssue(monkLevel.failure.message);
  }
  /* v8 ignore stop -- @preserve */
  const martialArtsDie = monkMartialArtsDieForLevel({
    dieGrant: martialArtsDieGrant,
    monkLevel: monkLevel.success,
  });
  if (Result.isFailure(martialArtsDie))
    return Result.fail(martialArtsDie.failure);

  return Result.succeed({
    unitId: MONK_UNCANNY_METABOLISM_UNIT_ID,
    trigger: featureUnit.value.mechanics.recovery.when.kind,
    optional: featureUnit.value.mechanics.recovery.optional,
    oncePerLongRestUse: {
      resetCadence: restLimitResetCadence(
        featureUnit.value.mechanics.recovery.limit,
      ),
    },
    focusRecovery: {
      resourceUnitId: focusFacts.success.unitId,
      recoversAllExpended: true,
    },
    healing: {
      target: featureUnit.value.mechanics.healing.target,
      martialArtsDieSourceUnitId: martialArtsUnitId,
      martialArtsDie: martialArtsDie.success,
      monkLevelBonus: monkLevel.success,
    },
  });
}

function restLimitResetCadence(
  limit: MonkUncannyMetabolismFeature["mechanics"]["recovery"]["limit"],
): CharacterBuildMonkUncannyMetabolismFacts["oncePerLongRestUse"]["resetCadence"] {
  return Match.value(limit.rest).pipe(
    Match.when("long", () => ({ kind: "long_rest" }) as const),
    Match.exhaustive,
  );
}

function isMonkUncannyMetabolismFeature(
  unit: AuthoredUnitFacts,
): unit is MonkUncannyMetabolismFeature {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "monk" ||
    unit.mechanics.family !== "initiative_focus_recovery"
  ) {
    return false;
  }
  const { recovery, healing } = unit.mechanics;
  return (
    recovery.when.kind === "roll_initiative" &&
    recovery.recovers.kind === "all_expended_uses" &&
    recovery.limit?.rest === "long" &&
    healing.kind === "heal_hp" &&
    healing.target === "self" &&
    healing.amount.kind === "monk_martial_arts_die_plus_monk_level"
  );
}

function findMonkMartialArtsDieGrant(
  unit: AuthoredUnitFacts,
): MonkMartialArtsDieGrant | undefined {
  if (
    unit.kind === "class_feature" &&
    unit.className === "monk" &&
    unit.mechanics.family === "passive"
  ) {
    return unit.mechanics.grants.find(isMonkMartialArtsDieGrant);
  }
  return undefined;
}

function monkMartialArtsDieForLevel(input: {
  readonly dieGrant: MonkMartialArtsDieGrant;
  readonly monkLevel: number;
}): Result.Result<
  CharacterBuildMonkUncannyMetabolismFacts["healing"]["martialArtsDie"],
  CharacterBuildMonkUncannyMetabolismFactsIssue
> {
  const baseDie = parseSingleDamageDie(input.dieGrant.die.base);
  if (Result.isFailure(baseDie)) return Result.fail(baseDie.failure);

  let die = baseDie.success;
  const applicableTiers = [...input.dieGrant.die.tiers]
    .filter((tier) => tier.atLevel <= input.monkLevel)
    .sort((left, right) => left.atLevel - right.atLevel);
  for (const tier of applicableTiers) {
    const tierDie = applySingleDamageDieOverride({
      die,
      override: tier.override,
    });
    if (Result.isFailure(tierDie)) return Result.fail(tierDie.failure);
    die = tierDie.success;
  }

  return Result.succeed(die);
}

function isMonkMartialArtsDieGrant(
  grant: MonkMartialArtsPassiveGrant,
): grant is MonkMartialArtsDieGrant {
  return (
    grant.kind === "replace_damage_die" &&
    grant.scope === "unarmed_or_monk_weapon" &&
    grant.die.kind === "threshold_tiers" &&
    grant.die.axis === "class"
  );
}

function parseSingleDamageDie(
  value: DiceExpr,
): Result.Result<
  CharacterBuildMonkUncannyMetabolismFacts["healing"]["martialArtsDie"],
  CharacterBuildMonkUncannyMetabolismFactsIssue
> {
  if (value.dice !== 1 || value.flat !== undefined) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires a single Martial Arts damage die.",
    );
  }
  if (!isDamageDieSize(value.dieSize)) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires a supported Martial Arts damage die size.",
    );
  }
  return Result.succeed({ dice: 1, dieSize: value.dieSize });
}

function applySingleDamageDieOverride(input: {
  readonly die: CharacterBuildMonkUncannyMetabolismFacts["healing"]["martialArtsDie"];
  readonly override: DiceExprDelta;
}): Result.Result<
  CharacterBuildMonkUncannyMetabolismFacts["healing"]["martialArtsDie"],
  CharacterBuildMonkUncannyMetabolismFactsIssue
> {
  if (input.override.dice !== undefined || input.override.flat !== undefined) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires Martial Arts tiers to override only die size.",
    );
  }
  if (input.override.dieSize === undefined) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires Martial Arts tiers to override die size.",
    );
  }
  if (!isDamageDieSize(input.override.dieSize)) {
    return monkUncannyMetabolismFactsIssue(
      "Uncanny Metabolism requires a supported Martial Arts damage die size.",
    );
  }
  return Result.succeed({ dice: 1, dieSize: input.override.dieSize });
}

function isDamageDieSize(value: number): value is DamageDieSize {
  return DAMAGE_DIE_SIZES.some((dieSize) => dieSize === value);
}

function monkUncannyMetabolismFactsIssue(
  message: string,
): Result.Result<never, CharacterBuildMonkUncannyMetabolismFactsIssue> {
  return Result.fail({ tag: "monkUncannyMetabolismFactsIssue", message });
}
