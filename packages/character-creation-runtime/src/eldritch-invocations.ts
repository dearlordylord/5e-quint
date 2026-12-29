// KERNEL-COVERAGE: runtime-owner CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE
import { unitId, type ClassName } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { allCantripsFromClassSpellList } from "@dnd/surface/surface/unit-catalog-core";
import {
  isFixedDistancePointRange,
  type EffectAtom,
  type AuthoredUnitFacts,
  type AuthoredUnitFactsOf,
  type FeatRecord,
  type SpellRecord,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Option } from "effect";
import { CLASS_CANTRIP_CHOICE_KEY } from "./phase1-manifest.ts";
import {
  creationChoiceOptionId,
  eldritchInvocationId,
  type CharacterBuildEldritchInvocationRepeatableChoice,
  type CharacterBuildEldritchInvocationSelection,
  type CharacterBuildProjection,
  type CharacterChoiceSelection,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type EldritchInvocationId,
  type CreationUnitCatalog,
} from "./types.ts";

export type EldritchInvocationPrerequisite =
  | { readonly kind: "minimumWarlockLevel"; readonly level: number }
  | {
      readonly kind: "knownWarlockCantrip";
      readonly cantrip: "deals_damage" | "attack_roll_damage";
    }
  | {
      readonly kind: "knownInvocation";
      readonly invocationId: EldritchInvocationId;
    };

export type EldritchInvocationOption = {
  readonly invocationId: EldritchInvocationId;
  readonly optionId: CreationChoiceOptionId;
  readonly label: string;
  readonly prerequisites: readonly EldritchInvocationPrerequisite[];
  readonly repeatability:
    | { readonly kind: "once" }
    | {
        readonly kind: "repeatable";
        readonly choice: EldritchInvocationRepeatableChoiceRule;
      };
};

export type EldritchInvocationRepeatableChoiceRule =
  | {
      readonly kind: "knownWarlockCantrip";
      readonly cantrip: "deals_damage" | "attack_roll_damage";
      readonly minimumRangeFeet?: number;
    }
  | { readonly kind: "originFeat" };

export type EldritchInvocationSelection =
  CharacterBuildEldritchInvocationSelection;

type SpellActivationMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "activation" }
>;
type SpellActivationPhase = SpellActivationMechanics["phases"][number];
type SaveGatePhase = Extract<
  SpellActivationPhase,
  { readonly kind: "save_gate" }
>;
type DirectPhaseEffect = NonNullable<
  Extract<SpellActivationPhase, { readonly kind: "direct" }>["effects"]
>[number];

const ORIGIN_FEAT_CATEGORY = "origin" as const satisfies FeatRecord["category"];
const WARLOCK_CLASS_NAME = "warlock" as const satisfies ClassName;
const TIED_CANTRIP_SEPARATOR = ":";

function invocationOption(input: {
  readonly invocationId: string | EldritchInvocationId;
  readonly label: string;
  readonly prerequisites?: readonly EldritchInvocationPrerequisite[];
  readonly repeatability?: EldritchInvocationOption["repeatability"];
}): EldritchInvocationOption {
  const invocationId = eldritchInvocationId(input.invocationId);
  return {
    invocationId,
    optionId: creationChoiceOptionId(invocationId),
    label: input.label,
    prerequisites: input.prerequisites ?? [],
    repeatability: input.repeatability ?? { kind: "once" },
  };
}

function knownInvocation(
  invocationId: EldritchInvocationId,
): EldritchInvocationPrerequisite {
  return {
    kind: "knownInvocation",
    invocationId,
  };
}

const PACT_OF_THE_BLADE_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_blade");
const PACT_OF_THE_CHAIN_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_chain");
const PACT_OF_THE_TOME_INVOCATION_ID = eldritchInvocationId("pact_of_the_tome");
const THIRSTING_BLADE_INVOCATION_ID = eldritchInvocationId("thirsting_blade");

// SRD 5.2.1 classes.md:9046–9048. The invocation references a distinct Spell Unit.
export const ARMOR_OF_SHADOWS_INVOCATION_OPTION = {
  ...invocationOption({
    invocationId: "armor_of_shadows",
    label: "Armor of Shadows",
  }),
  slotFreeSelfCastSpellId: unitId("mage_armor") satisfies SpellRecord["id"],
} as const;

// SRD 5.2.1 classes.md:9056–9060. The invocation grants a sense of its own.
export const DEVILS_SIGHT_INVOCATION_OPTION = {
  ...invocationOption({
    invocationId: "devils_sight",
    label: "Devil's Sight",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
  }),
  normalSightInTheDarkRangeFeet: PositiveInteger(120),
} as const;

// SRD 5.2.1 classes.md:9042: "You can add your Charisma modifier to that
// spell's damage rolls."
export const AGONIZING_BLAST_INVOCATION_OPTION = {
  ...invocationOption({
    invocationId: "agonizing_blast",
    label: "Agonizing Blast",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 2 },
      { kind: "knownWarlockCantrip", cantrip: "deals_damage" },
    ],
    repeatability: {
      kind: "repeatable",
      choice: { kind: "knownWarlockCantrip", cantrip: "deals_damage" },
    },
  }),
  damageRollAbility: "cha",
} as const;

// SRD 5.2.1 classes.md:9083: "its range increases by a number of feet equal
// to 30 times your Warlock level."
export const ELDRITCH_SPEAR_INVOCATION_OPTION = {
  ...invocationOption({
    invocationId: "eldritch_spear",
    label: "Eldritch Spear",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 2 },
      { kind: "knownWarlockCantrip", cantrip: "deals_damage" },
    ],
    repeatability: {
      kind: "repeatable",
      choice: {
        kind: "knownWarlockCantrip",
        cantrip: "deals_damage",
        minimumRangeFeet: 10,
      },
    },
  }),
  rangeIncreaseFeetPerWarlockLevel: PositiveInteger(30),
} as const;

// SRD 5.2.1 classes.md:9207: "When you hit a Large or smaller creature with
// that cantrip, you can push the creature up to 10 feet straight away from
// you."
export const REPELLING_BLAST_INVOCATION_OPTION = {
  ...invocationOption({
    invocationId: "repelling_blast",
    label: "Repelling Blast",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 2 },
      { kind: "knownWarlockCantrip", cantrip: "attack_roll_damage" },
    ],
    repeatability: {
      kind: "repeatable",
      choice: {
        kind: "knownWarlockCantrip",
        cantrip: "attack_roll_damage",
      },
    },
  }),
  largestPushedSize: "large",
  pushUpToFeet: PositiveInteger(10),
} as const;

// SRD 5.2.1 classes.md:9034-9235. This catalog is character-creation
// option ownership only; invocation execution remains outside this package.
export const SRD_ELDRITCH_INVOCATION_OPTIONS = [
  AGONIZING_BLAST_INVOCATION_OPTION,
  ARMOR_OF_SHADOWS_INVOCATION_OPTION,
  invocationOption({
    invocationId: "ascendant_step",
    label: "Ascendant Step",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 5 }],
  }),
  DEVILS_SIGHT_INVOCATION_OPTION,
  invocationOption({
    invocationId: "devouring_blade",
    label: "Devouring Blade",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 12 },
      knownInvocation(THIRSTING_BLADE_INVOCATION_ID),
    ],
  }),
  invocationOption({ invocationId: "eldritch_mind", label: "Eldritch Mind" }),
  invocationOption({
    invocationId: "eldritch_smite",
    label: "Eldritch Smite",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 5 },
      knownInvocation(PACT_OF_THE_BLADE_INVOCATION_ID),
    ],
  }),
  ELDRITCH_SPEAR_INVOCATION_OPTION,
  invocationOption({
    invocationId: "fiendish_vigor",
    label: "Fiendish Vigor",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
  }),
  invocationOption({
    invocationId: "gaze_of_two_minds",
    label: "Gaze of Two Minds",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 5 }],
  }),
  invocationOption({
    invocationId: "gift_of_the_depths",
    label: "Gift of the Depths",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 5 }],
  }),
  invocationOption({
    invocationId: "gift_of_the_protectors",
    label: "Gift of the Protectors",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 9 },
      knownInvocation(PACT_OF_THE_TOME_INVOCATION_ID),
    ],
  }),
  invocationOption({
    invocationId: "investment_of_the_chain_master",
    label: "Investment of the Chain Master",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 5 },
      knownInvocation(PACT_OF_THE_CHAIN_INVOCATION_ID),
    ],
  }),
  invocationOption({
    invocationId: "lessons_of_the_first_ones",
    label: "Lessons of the First Ones",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
    repeatability: { kind: "repeatable", choice: { kind: "originFeat" } },
  }),
  invocationOption({
    invocationId: "lifedrinker",
    label: "Lifedrinker",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 9 },
      knownInvocation(PACT_OF_THE_BLADE_INVOCATION_ID),
    ],
  }),
  invocationOption({
    invocationId: "mask_of_many_faces",
    label: "Mask of Many Faces",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
  }),
  invocationOption({
    invocationId: "master_of_myriad_forms",
    label: "Master of Myriad Forms",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 5 }],
  }),
  invocationOption({
    invocationId: "misty_visions",
    label: "Misty Visions",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
  }),
  invocationOption({
    invocationId: "one_with_shadows",
    label: "One with Shadows",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 5 }],
  }),
  invocationOption({
    invocationId: "otherworldly_leap",
    label: "Otherworldly Leap",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 2 }],
  }),
  invocationOption({
    invocationId: PACT_OF_THE_BLADE_INVOCATION_ID,
    label: "Pact of the Blade",
  }),
  invocationOption({
    invocationId: PACT_OF_THE_CHAIN_INVOCATION_ID,
    label: "Pact of the Chain",
  }),
  invocationOption({
    invocationId: PACT_OF_THE_TOME_INVOCATION_ID,
    label: "Pact of the Tome",
  }),
  REPELLING_BLAST_INVOCATION_OPTION,
  invocationOption({
    invocationId: THIRSTING_BLADE_INVOCATION_ID,
    label: "Thirsting Blade",
    prerequisites: [
      { kind: "minimumWarlockLevel", level: 5 },
      knownInvocation(PACT_OF_THE_BLADE_INVOCATION_ID),
    ],
  }),
  invocationOption({
    invocationId: "visions_of_distant_realms",
    label: "Visions of Distant Realms",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 9 }],
  }),
  invocationOption({
    invocationId: "whispers_of_the_grave",
    label: "Whispers of the Grave",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 7 }],
  }),
  invocationOption({
    invocationId: "witch_sight",
    label: "Witch Sight",
    prerequisites: [{ kind: "minimumWarlockLevel", level: 15 }],
  }),
] as const satisfies ReadonlyArray<EldritchInvocationOption>;

/**
 * Every invocation that character creation offers at some Warlock level. Only
 * Lessons of the First Ones is missing: the effect of its Origin feat isn't
 * supported.
 */
export const CREATION_ELDRITCH_INVOCATION_OPTIONS: readonly EldritchInvocationOption[] =
  SRD_ELDRITCH_INVOCATION_OPTIONS.filter(
    ({ repeatability }) =>
      repeatability.kind === "once" ||
      repeatability.choice.kind === "knownWarlockCantrip",
  );

export type EldritchInvocationPrerequisiteFacts = {
  readonly unitLibrary: CreationUnitCatalog;
  readonly warlockLevel: number;
  readonly knownInvocationIds: readonly EldritchInvocationId[];
  readonly knownWarlockCantripIds: readonly UnitRecord["id"][];
};

// SRD 5.2.1 classes.md:8966: an invocation with a prerequisite is learned only once it is met.
export function unmetEldritchInvocationPrerequisite(
  option: EldritchInvocationOption,
  facts: EldritchInvocationPrerequisiteFacts,
): EldritchInvocationPrerequisite | undefined {
  return option.prerequisites.find(
    (prerequisite) => !eldritchInvocationPrerequisiteMet(prerequisite, facts),
  );
}

function eldritchInvocationPrerequisiteMet(
  prerequisite: EldritchInvocationPrerequisite,
  facts: EldritchInvocationPrerequisiteFacts,
): boolean {
  if (prerequisite.kind === "minimumWarlockLevel") {
    return facts.warlockLevel >= prerequisite.level;
  }
  if (prerequisite.kind === "knownInvocation") {
    return facts.knownInvocationIds.includes(prerequisite.invocationId);
  }
  return facts.knownWarlockCantripIds.some((cantripId) =>
    knownWarlockCantripSatisfiesEldritchInvocationRule({
      unitLibrary: facts.unitLibrary,
      cantripId,
      cantrip: prerequisite.cantrip,
    }),
  );
}

export type EldritchInvocationSelectionIssue =
  | {
      readonly code: "unknownEldritchInvocation";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "missingRepeatableEldritchInvocationChoice";
      readonly invocationId: EldritchInvocationId;
      readonly message: string;
    }
  | {
      readonly code: "invalidRepeatableEldritchInvocationChoice";
      readonly invocationId: EldritchInvocationId;
      readonly repeatableChoice?: CharacterBuildEldritchInvocationRepeatableChoice;
      readonly message: string;
    }
  | {
      readonly code: "unmetEldritchInvocationPrerequisite";
      readonly invocationId: EldritchInvocationId;
      readonly prerequisite: EldritchInvocationPrerequisite;
      readonly message: string;
    };

type EldritchInvocationSelectionFacts = Omit<
  EldritchInvocationPrerequisiteFacts,
  "knownInvocationIds"
> & { readonly selections: readonly EldritchInvocationSelection[] };

/** The first selection that a Warlock with exactly these invocations couldn't have. */
export function eldritchInvocationSelectionIssue(
  input: EldritchInvocationSelectionFacts,
): EldritchInvocationSelectionIssue | undefined {
  const prerequisiteFacts = {
    ...input,
    knownInvocationIds: input.selections.map(
      (selection) => selection.invocationId,
    ),
  };
  for (const selection of input.selections) {
    const option = eldritchInvocationOptionForInvocationId(
      selection.invocationId,
    );
    /* v8 ignore start -- @preserve -- EldritchInvocationSelection carries an id already parsed against the closed installed invocation roster. */
    if (option === undefined) {
      return {
        code: "unknownEldritchInvocation",
        invocationId: selection.invocationId,
        message: `Unknown Eldritch Invocation id ${selection.invocationId}.`,
      };
    }
    /* v8 ignore stop -- @preserve */

    const repeatableChoiceIssue = invalidRepeatableChoiceIssue({
      ...input,
      selection,
      repeatability: option.repeatability,
    });
    if (repeatableChoiceIssue !== undefined) {
      return repeatableChoiceIssue;
    }

    const unmet = unmetEldritchInvocationPrerequisite(
      option,
      prerequisiteFacts,
    );
    if (unmet !== undefined) {
      return {
        code: "unmetEldritchInvocationPrerequisite",
        invocationId: selection.invocationId,
        prerequisite: unmet,
        message: `${selection.invocationId} does not meet its Eldritch Invocation prerequisite.`,
      };
    }
  }

  return undefined;
}

function invalidRepeatableChoiceIssue(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly knownWarlockCantripIds: readonly UnitRecord["id"][];
  readonly selection: EldritchInvocationSelection;
  readonly repeatability: EldritchInvocationOption["repeatability"];
}): EldritchInvocationSelectionIssue | undefined {
  if (input.repeatability.kind === "once") {
    /* v8 ignore start -- @preserve -- Parsing correlates once-only invocation ids with the nonRepeatable selection variant. */
    return input.selection.kind === "nonRepeatable"
      ? undefined
      : {
          code: "invalidRepeatableEldritchInvocationChoice",
          invocationId: input.selection.invocationId,
          repeatableChoice: input.selection.repeatableChoice,
          message:
            "Only Repeatable Eldritch Invocations can carry an associated repeatable choice.",
        };
    /* v8 ignore stop -- @preserve */
  }

  /* v8 ignore start -- @preserve -- Parsing correlates repeatable invocation ids with the repeatable selection variant. */
  if (input.selection.kind === "nonRepeatable") {
    return {
      code: "missingRepeatableEldritchInvocationChoice",
      invocationId: input.selection.invocationId,
      message:
        "Repeatable Eldritch Invocation selections must include the associated cantrip or Origin feat choice.",
    };
  }
  /* v8 ignore stop -- @preserve */

  return repeatableChoiceAvailable({
    ...input,
    choiceRule: input.repeatability.choice,
    repeatableChoice: input.selection.repeatableChoice,
  })
    ? undefined
    : {
        code: "invalidRepeatableEldritchInvocationChoice",
        invocationId: input.selection.invocationId,
        repeatableChoice: input.selection.repeatableChoice,
        message:
          "Repeatable Eldritch Invocation selection is not available to this build.",
      };
}

function repeatableChoiceAvailable(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly knownWarlockCantripIds: readonly UnitRecord["id"][];
  readonly choiceRule: EldritchInvocationRepeatableChoiceRule;
  readonly repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice;
}): boolean {
  if (
    !eldritchInvocationRepeatableChoiceSatisfiesRule({
      unitLibrary: input.unitLibrary,
      choiceRule: input.choiceRule,
      repeatableChoice: input.repeatableChoice,
    })
  ) {
    return false;
  }

  return input.choiceRule.kind !== "knownWarlockCantrip"
    ? true
    : input.repeatableChoice.kind === "knownWarlockCantrip" &&
        input.knownWarlockCantripIds.includes(input.repeatableChoice.cantripId);
}

/** The cantrips chosen for a Warlock at creation, or undefined while that question is open. */
export function chosenWarlockCantripIds(input: {
  readonly choices: readonly CharacterChoiceSelection[];
  readonly unitLibrary: CreationUnitCatalog;
}): readonly UnitRecord["id"][] | undefined {
  for (const choice of input.choices) {
    if (
      choice.kind === "unitChoice" &&
      choice.source.choiceKey === CLASS_CANTRIP_CHOICE_KEY &&
      isWarlockClass(input.unitLibrary, choice.source.unitId)
    )
      return choice.options.flatMap(({ unitRef }) =>
        unitRef === undefined ? [] : [unitRef.unitId],
      );
  }
  return undefined;
}

function isWarlockClass(
  unitLibrary: CreationUnitCatalog,
  classUnitId: UnitRecord["id"],
): boolean {
  const unit = Option.getOrUndefined(unitLibrary.getUnit(classUnitId));
  return unit?.kind === "class" && unit.className === WARLOCK_CLASS_NAME;
}

export function knownWarlockCantripIds(input: {
  readonly build: Pick<CharacterBuildProjection, "spellcasting">;
  readonly classUnitId: UnitRecord["id"];
  readonly unitLibrary: CreationUnitCatalog;
}): readonly UnitRecord["id"][] {
  /* v8 ignore start -- @preserve -- A Warlock build always has its Pact Magic spellcasting source. */
  const cantripIds =
    input.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === input.classUnitId,
    )?.cantrips ?? [];
  /* v8 ignore stop -- @preserve */
  return cantripIds.filter((cantripId) =>
    allCantripsFromClassSpellList({
      className: WARLOCK_CLASS_NAME,
      spellIds: [cantripId],
      unitLibrary: input.unitLibrary,
    }),
  );
}

/** Each chosen invocation whose required invocation isn't chosen with it. */
export function invocationsMissingRequiredInvocation(
  optionIds: readonly CreationChoiceOptionId[],
): readonly {
  readonly optionId: CreationChoiceOptionId;
  readonly label: string;
  readonly requiredLabel: string;
}[] {
  return CREATION_ELDRITCH_INVOCATION_OPTIONS.filter((option) =>
    optionIds.includes(option.optionId),
  ).flatMap(({ optionId, label, prerequisites }) =>
    requiredInvocations(prerequisites)
      .filter((required) => !optionIds.includes(required.optionId))
      .map((required) => ({ optionId, label, requiredLabel: required.label })),
  );
}

function requiredInvocations(
  prerequisites: readonly EldritchInvocationPrerequisite[],
): readonly EldritchInvocationOption[] {
  return prerequisites.flatMap((prerequisite) => {
    const required =
      prerequisite.kind === "knownInvocation"
        ? eldritchInvocationOptionForInvocationId(prerequisite.invocationId)
        : undefined;
    return required === undefined ? [] : [required];
  });
}

/** Whether a Warlock of this level can tie an invocation to a cantrip, so that the cantrips are chosen first. */
export function eldritchInvocationChoiceFollowsCantrips(
  warlockLevel: number,
): boolean {
  return CREATION_ELDRITCH_INVOCATION_OPTIONS.some(
    ({ repeatability, prerequisites }) =>
      repeatability.kind === "repeatable" &&
      prerequisites.every(
        (prerequisite) =>
          prerequisite.kind !== "minimumWarlockLevel" ||
          warlockLevel >= prerequisite.level,
      ),
  );
}

/** Every option that some answer to the creation question can include at this Warlock level. */
export function eldritchInvocationCreationChoiceOptions(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly warlockLevel: number;
  readonly knownWarlockCantripIds: readonly UnitRecord["id"][];
}): readonly CreationChoiceOption[] {
  const answerableInvocationIds = CREATION_ELDRITCH_INVOCATION_OPTIONS.map(
    (option) => option.invocationId,
  );
  return CREATION_ELDRITCH_INVOCATION_OPTIONS.filter(
    (option) =>
      unmetEldritchInvocationPrerequisite(option, {
        ...input,
        knownInvocationIds: answerableInvocationIds,
      }) === undefined,
  ).flatMap((option) =>
    option.repeatability.kind === "once"
      ? [
          {
            optionId: option.optionId,
            label: labelWithRequiredInvocations(option),
          },
        ]
      : cantripTiedChoiceOptions(option, option.repeatability.choice, input),
  );
}

/** One option per known cantrip that the invocation can be tied to. */
function cantripTiedChoiceOptions(
  option: EldritchInvocationOption,
  choiceRule: EldritchInvocationRepeatableChoiceRule,
  input: {
    readonly unitLibrary: CreationUnitCatalog;
    readonly knownWarlockCantripIds: readonly UnitRecord["id"][];
  },
): readonly CreationChoiceOption[] {
  return input.knownWarlockCantripIds.flatMap((cantripId) => {
    const cantrip = input.unitLibrary.getUnit(cantripId);
    return Option.isSome(cantrip) &&
      eldritchInvocationRepeatableChoiceSatisfiesRule({
        unitLibrary: input.unitLibrary,
        choiceRule,
        repeatableChoice: { kind: "knownWarlockCantrip", cantripId },
      })
      ? [
          {
            optionId: creationChoiceOptionId(
              [option.optionId, cantripId].join(TIED_CANTRIP_SEPARATOR),
            ),
            label: `${option.label} (${cantripChoiceName(cantrip.value)})`,
          },
        ]
      : [];
  });
}

/**
 * The cantrip's name as an invocation's option gives it. The hit of a weapon
 * attack that a cantrip makes, True Strike's, takes none of these invocations
 * in battle yet (ASSUMPTIONS.md A191 and A193), so its options say so.
 */
function cantripChoiceName(cantrip: AuthoredUnitFacts): string {
  return cantrip.kind === "spell" && makesWeaponAttack(cantrip)
    ? `${cantrip.name}; no effect in battle yet`
    : cantrip.name;
}

function labelWithRequiredInvocations(
  option: EldritchInvocationOption,
): string {
  const required = requiredInvocations(option.prerequisites).map(
    ({ label }) => label,
  );
  return required.length === 0
    ? option.label
    : `${option.label} (requires ${required.join(" and ")})`;
}

function eldritchInvocationSelectionForOptionId(
  optionId: CreationChoiceOptionId,
): EldritchInvocationSelection | undefined {
  const [invocationOptionId, ...cantripIdParts] = optionId.split(
    TIED_CANTRIP_SEPARATOR,
  );
  const option = CREATION_ELDRITCH_INVOCATION_OPTIONS.find(
    (candidate) => candidate.optionId === invocationOptionId,
  );
  if (option === undefined) return undefined;
  const { invocationId, repeatability } = option;
  if (repeatability.kind === "once")
    return { kind: "nonRepeatable", invocationId };
  return cantripIdParts.length === 0
    ? undefined
    : {
        kind: "repeatable",
        invocationId,
        repeatableChoice: {
          kind: "knownWarlockCantrip",
          cantripId: unitId(cantripIdParts.join(TIED_CANTRIP_SEPARATOR)),
        },
      };
}

export function eldritchInvocationOptionForInvocationId(
  invocationId: EldritchInvocationId,
): EldritchInvocationOption | undefined {
  return SRD_ELDRITCH_INVOCATION_OPTIONS.find(
    (option) => option.invocationId === invocationId,
  );
}

export function isRepeatableEldritchInvocation(
  invocationId: EldritchInvocationId,
): boolean {
  return (
    eldritchInvocationOptionForInvocationId(invocationId)?.repeatability
      .kind === "repeatable"
  );
}

export function eldritchInvocationRepeatableChoiceSatisfiesRule(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly choiceRule: EldritchInvocationRepeatableChoiceRule;
  readonly repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice;
}): boolean {
  if (input.choiceRule.kind === "originFeat") {
    return (
      input.repeatableChoice.kind === "originFeat" &&
      isOriginFeat(input.unitLibrary, input.repeatableChoice.featUnitId)
    );
  }

  return (
    input.repeatableChoice.kind === "knownWarlockCantrip" &&
    knownWarlockCantripSatisfiesEldritchInvocationRule({
      unitLibrary: input.unitLibrary,
      cantripId: input.repeatableChoice.cantripId,
      cantrip: input.choiceRule.cantrip,
      ...(input.choiceRule.minimumRangeFeet === undefined
        ? {}
        : { minimumRangeFeet: input.choiceRule.minimumRangeFeet }),
    })
  );
}

export function knownWarlockCantripSatisfiesEldritchInvocationRule(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly cantripId: UnitRecord["id"];
  readonly cantrip: Extract<
    EldritchInvocationPrerequisite,
    { readonly kind: "knownWarlockCantrip" }
  >["cantrip"];
  readonly minimumRangeFeet?: number;
}): boolean {
  const unit = input.unitLibrary.getUnit(input.cantripId);
  if (Option.isNone(unit) || unit.value.kind !== "spell") {
    return false;
  }

  if (
    input.minimumRangeFeet !== undefined &&
    !spellRangeIsAtLeast(unit.value, input.minimumRangeFeet)
  ) {
    return false;
  }

  return input.cantrip === "attack_roll_damage"
    ? isAttackRollDamageCantrip(unit.value)
    : isDamageCantrip(unit.value);
}

export function selectedEldritchInvocationFeatures(input: {
  readonly selectedFromUnitId: UnitRecord["id"];
  readonly optionIds: readonly CreationChoiceOptionId[];
}): readonly {
  readonly kind: "selectedEldritchInvocation";
  readonly selectedFromUnitId: UnitRecord["id"];
  readonly selection: EldritchInvocationSelection;
}[] {
  return input.optionIds.flatMap((optionId) => {
    const selection = eldritchInvocationSelectionForOptionId(optionId);
    return selection === undefined
      ? []
      : [
          {
            kind: "selectedEldritchInvocation",
            selectedFromUnitId: input.selectedFromUnitId,
            selection,
          },
        ];
  });
}

function isOriginFeat(
  unitLibrary: CreationUnitCatalog,
  featUnitId: UnitRecord["id"],
): boolean {
  const unit = unitLibrary.getUnit(featUnitId);
  return (
    Option.isSome(unit) &&
    unit.value.kind === "feat" &&
    unit.value.category === ORIGIN_FEAT_CATEGORY
  );
}

function spellRangeIsAtLeast(
  spell: AuthoredUnitFactsOf<"spell">,
  minimumFeet: number,
): boolean {
  const range = spell.mechanics.range;
  return (
    spell.mechanics.family === "activation" &&
    isFixedDistancePointRange(range) &&
    range.feet >= minimumFeet
  );
}

function isDamageCantrip(spell: AuthoredUnitFactsOf<"spell">): boolean {
  return (
    spell.mechanics.family === "activation" &&
    spell.mechanics.level === 0 &&
    spell.mechanics.phases.some((phase) => phaseDealsDamage(phase))
  );
}

function isAttackRollDamageCantrip(
  spell: AuthoredUnitFactsOf<"spell">,
): boolean {
  return (
    spell.mechanics.family === "activation" &&
    spell.mechanics.level === 0 &&
    spell.mechanics.phases.some(phaseDealsDamageViaAttackRoll)
  );
}

function makesWeaponAttack(spell: AuthoredUnitFactsOf<"spell">): boolean {
  return (
    spell.mechanics.family === "activation" &&
    spell.mechanics.phases.some(
      (phase) =>
        phase.kind === "direct" &&
        (phase.effects?.some(directPhaseEffectIsWeaponAttack) ?? false),
    )
  );
}

function phaseDealsDamage(phase: SpellActivationPhase): boolean {
  if (phase.kind === "attack_roll") {
    return phase.onHit.some(effectDealsDamage);
  }

  if (phase.kind === "save_gate") {
    return (
      effectDealsDamage(phase.onFail) ||
      saveGateSuccessOutcomeDealsDamage(phase.onSuccess)
    );
  }

  if (phase.kind === "direct") {
    return phase.effects?.some(directPhaseEffectDealsDamage) ?? false;
  }

  return false;
}

function phaseDealsDamageViaAttackRoll(phase: SpellActivationPhase): boolean {
  if (phase.kind === "attack_roll") {
    return phase.onHit.some(effectDealsDamage);
  }

  if (phase.kind === "direct") {
    return phase.effects?.some(directPhaseEffectIsWeaponAttack) ?? false;
  }

  return false;
}

function saveGateSuccessOutcomeDealsDamage(
  outcome: SaveGatePhase["onSuccess"],
): boolean {
  return outcome.kind === "half_damage" || effectDealsDamage(outcome);
}

function directPhaseEffectDealsDamage(effect: DirectPhaseEffect): boolean {
  return effect.kind === "damage" || directPhaseEffectIsWeaponAttack(effect);
}

function directPhaseEffectIsWeaponAttack(effect: DirectPhaseEffect): boolean {
  return effect.kind === "make_weapon_attack";
}

function effectDealsDamage(effect: EffectAtom): boolean {
  return effect.kind === "damage";
}
