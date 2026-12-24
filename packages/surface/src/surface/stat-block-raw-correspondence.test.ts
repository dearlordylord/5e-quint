import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { Match, Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  discoverSrdStatBlocks,
  SRD_ANIMALS_STAT_BLOCK_SOURCE_PATH,
} from "../../../../scripts/srd521-stat-block-parity.ts";

import {
  AuthoredExecutableProcedureSchema,
  CreatureTraitSchema,
  SrdStatBlockRecordSchema,
  StandaloneCreatureSenseSchema,
  StandaloneStatBlockSchema,
  StatBlockCommunicationSchema,
  StatBlockLanguageSetSchema,
  StatBlockLiteralValueSchema,
  StatBlockProcedureEntrySchema,
  StatBlockProcedureResourceRefsSchema,
  StatBlockProcedureResourceSchema,
  StatBlockTextOnlyReasonSchema,
} from "./schema.ts";
import { srdStatBlockCollection } from "./stat-block-catalog.ts";
import { normalizeStatBlockIdentity } from "./stat-block-identity.ts";
import { bindRawCorrespondence } from "./stat-block-raw-correspondence-binding.test-support.ts";

/*
 * This is an independent source oracle for the installed pilot records. The
 * values below are transcribed from the complete local SRD 5.2.1 stat-block
 * spans named in `source`; they intentionally do not import a content JSON or
 * Dhall peer. The general section vocabulary and procedure facts are bounded
 * by monsters.md:373-433. Hit Dice is the one explicitly deferred
 * authored fact. XP and Proficiency Bonus are printed source facts derived
 * from Challenge Rating, but have no authored field in this schema. Each
 * `rawSpanSha256` is an integrity binding to the cited local text, not a
 * semantic parser or a second source of authored facts.
 */

type NonEmpty<T> = readonly [T, ...T[]];

type EncodedLiteralValue = Schema.Codec.Encoded<
  typeof StatBlockLiteralValueSchema
>;
type EncodedProcedure = Schema.Codec.Encoded<
  typeof AuthoredExecutableProcedureSchema
>;
type EncodedProcedureEffect = Extract<
  EncodedProcedure,
  { readonly kind: "attack_roll" }
>["onHit"][number];
type EncodedDamageEffect = Extract<
  EncodedProcedureEffect,
  { readonly kind: "damage" }
>;
type EncodedDamageAmount = EncodedDamageEffect["amount"];
type EncodedDamageExpression = Extract<
  EncodedDamageAmount,
  { readonly expr: unknown }
>["expr"];
type EncodedResourceRefs = Schema.Codec.Encoded<
  typeof StatBlockProcedureResourceRefsSchema
>;
type EncodedSomeResourceRefs = Extract<
  EncodedResourceRefs,
  { readonly kind: "some" }
>;
type EncodedStandaloneStatBlock = Schema.Codec.Encoded<
  typeof StandaloneStatBlockSchema
>;
type EncodedStandaloneSpeed = Schema.Codec.Encoded<
  typeof StandaloneStatBlockSchema
>["speeds"][number];
type EncodedStandaloneConcreteSpeed = Exclude<
  EncodedStandaloneSpeed,
  { readonly kind: "gm_choice" }
>;
type EncodedStandaloneSense = Schema.Codec.Encoded<
  typeof StandaloneCreatureSenseSchema
>;
type EncodedCommunication = Schema.Codec.Encoded<
  typeof StatBlockCommunicationSchema
>;
type EncodedLanguageSet = Schema.Codec.Encoded<
  typeof StatBlockLanguageSetSchema
>;
type EncodedTrait = Schema.Codec.Encoded<typeof CreatureTraitSchema>;
type EncodedTextOnlyReason = Schema.Codec.Encoded<
  typeof StatBlockTextOnlyReasonSchema
>;

const decode = <S extends Schema.Codec<unknown, unknown, never, never>>(
  schema: S,
  input: Schema.Codec.Encoded<S>,
): S["Type"] =>
  Schema.decodeUnknownSync(schema, STRICT_OBJECT_PARSE_OPTIONS)(input);

const noResourceRefs: Extract<EncodedResourceRefs, { readonly kind: "none" }> =
  { kind: "none" };

/** The `some` branch is deliberately impossible to call without an ordinal. */
const resourceRefs = (
  firstOrdinal: EncodedSomeResourceRefs["ordinals"][number],
  ...remainingOrdinals: readonly EncodedSomeResourceRefs["ordinals"][number][]
): EncodedSomeResourceRefs => {
  const ordinals: EncodedSomeResourceRefs["ordinals"] = [
    firstOrdinal,
    ...remainingOrdinals,
  ];
  return { kind: "some", ordinals };
};

const literal = (value: number): EncodedLiteralValue => ({
  kind: "literal",
  value,
});

const dice = (
  diceCount: number,
  dieSize: EncodedDamageExpression["dieSize"],
  flat?: number,
): EncodedDamageExpression => ({
  dice: diceCount,
  dieSize,
  ...(flat === undefined ? {} : { flat }),
});

const damage = (
  damageType: EncodedDamageEffect["damageType"],
  staticValue: number,
  expression?: EncodedDamageExpression,
): EncodedProcedureEffect => ({
  kind: "damage",
  damageType,
  amount:
    expression === undefined
      ? { kind: "fixed", static: staticValue }
      : { kind: "fixed", expr: expression, static: staticValue },
});

const advantageDamage = (
  damageType: Extract<
    EncodedProcedureEffect,
    { readonly kind: "conditional_bonus_damage" }
  >["damageType"],
): EncodedProcedureEffect => ({
  kind: "conditional_bonus_damage",
  when: { kind: "attack_roll_had_advantage" },
  damageType,
  amount: {
    kind: "fixed",
    expr: dice(1, 4),
    static: 2,
  },
});

const sizeCondition = (
  condition: Extract<
    EncodedProcedureEffect,
    { readonly kind: "apply_condition_if_target_size_at_most" }
  >["condition"],
  maxCreatureSize: Extract<
    EncodedProcedureEffect,
    { readonly kind: "apply_condition_if_target_size_at_most" }
  >["maxCreatureSize"],
): EncodedProcedureEffect => ({
  kind: "apply_condition_if_target_size_at_most",
  condition,
  maxCreatureSize,
});

const executable = (
  procedureOrdinal: number,
  procedure: Exclude<EncodedProcedure, { readonly kind: "spellcasting" }>,
): Extract<
  Schema.Schema.Type<typeof StatBlockProcedureEntrySchema>,
  { readonly kind: "executable" }
> => {
  const entry = decode(StatBlockProcedureEntrySchema, {
    kind: "executable",
    procedureOrdinal,
    procedure,
    resourceRefs: noResourceRefs,
  });
  if (entry.kind === "executable") return entry;
  throw new Error("The executable correspondence entry decoded as textOnly.");
};

type EncodedAttackProcedure = Extract<
  EncodedProcedure,
  { readonly kind: "attack_roll" }
>;
type EncodedAttackInput = {
  readonly procedureOrdinal: number;
  readonly attackBonus: number;
  readonly onHit: NonEmpty<EncodedProcedureEffect>;
} & (
  | Omit<
      Extract<EncodedAttackProcedure, { readonly attackType: "melee" }>,
      "kind" | "attackBonus" | "onHit"
    >
  | Omit<
      Extract<EncodedAttackProcedure, { readonly attackType: "ranged" }>,
      "kind" | "attackBonus" | "onHit"
    >
);

const attack = (
  input: EncodedAttackInput,
): Schema.Schema.Type<typeof StatBlockProcedureEntrySchema> => {
  const { procedureOrdinal, attackBonus, onHit, ...procedure } = input;
  return executable(procedureOrdinal, {
    kind: "attack_roll",
    ...procedure,
    attackBonus: literal(attackBonus),
    onHit,
  });
};

const multiattack = (
  procedureOrdinal: number,
  dispatchProcedureOrdinal: number,
  count: number,
) =>
  executable(procedureOrdinal, {
    kind: "multiattack",
    name: "Multiattack",
    dispatches: [
      {
        procedureOrdinal: dispatchProcedureOrdinal,
        count: literal(count),
      },
    ],
  });

const textOnly = (
  procedureOrdinal: number,
  name: string,
  description: string,
  reason: EncodedTextOnlyReason,
  refs: EncodedResourceRefs = noResourceRefs,
): Extract<
  Schema.Schema.Type<typeof StatBlockProcedureEntrySchema>,
  { readonly kind: "textOnly" }
> => {
  const entry = decode(StatBlockProcedureEntrySchema, {
    kind: "textOnly",
    procedureOrdinal,
    name,
    description,
    reason,
    resourceRefs: refs,
  });
  if (entry.kind === "textOnly") return entry;
  throw new Error("The textOnly correspondence entry decoded as executable.");
};

const actionOption = (procedureOrdinal: number) =>
  executable(procedureOrdinal, {
    kind: "action_option",
    name: "Nimble Escape",
    options: ["disengage", "hide"],
  });

const trait = (
  name: string,
  description: string,
  effect?: NonNullable<EncodedTrait["effect"]>,
): EncodedTrait => ({
  name,
  description,
  ...(effect === undefined ? {} : { effect }),
});

type EncodedDarkvision = Extract<
  EncodedStandaloneSense,
  { readonly kind: "darkvision" }
>;

const darkvision = (
  rangeFeet: number,
  qualifier?: EncodedDarkvision["qualifier"],
): EncodedDarkvision => ({
  kind: "darkvision",
  rangeFeet,
  ...(qualifier === undefined ? {} : { qualifier }),
});

const blindsight = (
  rangeFeet: number,
): Exclude<
  EncodedStandaloneSense,
  Extract<EncodedStandaloneSense, { readonly kind: "darkvision" }>
> & {
  readonly kind: "blindsight";
} => ({
  kind: "blindsight",
  rangeFeet,
});

const speed = (
  kind: EncodedStandaloneConcreteSpeed["kind"],
  feet: number,
): EncodedStandaloneConcreteSpeed =>
  Match.value(kind).pipe(
    Match.when("walk", () => ({ kind: "walk", feet: literal(feet) }) as const),
    Match.when("fly", () => ({ kind: "fly", feet: literal(feet) }) as const),
    Match.when("swim", () => ({ kind: "swim", feet: literal(feet) }) as const),
    Match.when(
      "climb",
      () => ({ kind: "climb", feet: literal(feet) }) as const,
    ),
    Match.when(
      "burrow",
      () => ({ kind: "burrow", feet: literal(feet) }) as const,
    ),
    Match.exhaustive,
  );

const namedLanguages = (
  firstLanguage: string,
  ...remainingLanguages: readonly string[]
): Extract<EncodedLanguageSet, { readonly kind: "named" }> => ({
  kind: "named",
  languages: [firstLanguage, ...remainingLanguages],
});

const spoken = (
  firstLanguage: string,
  ...remainingLanguages: readonly string[]
): Extract<
  EncodedCommunication,
  { readonly kind: "spoken_and_understood" }
> => ({
  kind: "spoken_and_understood",
  languages: namedLanguages(firstLanguage, ...remainingLanguages),
});

const understood = (
  firstLanguage: string,
  ...remainingLanguages: readonly string[]
): Extract<
  EncodedCommunication,
  { readonly kind: "understood_but_cannot_speak" }
> => ({
  kind: "understood_but_cannot_speak",
  languages: namedLanguages(firstLanguage, ...remainingLanguages),
});

const dailyResource = (
  ordinal: number,
  uses: number,
): Schema.Schema.Type<typeof StatBlockProcedureResourceSchema> =>
  decode(StatBlockProcedureResourceSchema, {
    ordinal,
    ownership: "shared",
    limit: { kind: "daily", uses },
  });

type EncodedStandaloneNonSwarmStatBlock = Extract<
  EncodedStandaloneStatBlock,
  { readonly swarm?: never }
>;

type StandaloneStatBlockInput = Omit<
  EncodedStandaloneNonSwarmStatBlock,
  "ac" | "hp"
> & {
  readonly ac: number;
  readonly hp: number;
};

const standaloneStatBlock = (
  input: StandaloneStatBlockInput,
): Schema.Schema.Type<typeof StandaloneStatBlockSchema> => {
  const {
    ac,
    hp,
    creatureTypeTags,
    savingThrowModifiers,
    skillModifiers,
    vulnerabilities,
    resistances,
    immunities,
    senses,
    gear,
    resources,
    bonusActions,
    reactions,
    traits,
    ...required
  } = input;
  return decode(StandaloneStatBlockSchema, {
    ...required,
    ...(creatureTypeTags === undefined ? {} : { creatureTypeTags }),
    ac: { value: literal(ac) },
    hp: literal(hp),
    ...(savingThrowModifiers === undefined ? {} : { savingThrowModifiers }),
    ...(skillModifiers === undefined ? {} : { skillModifiers }),
    ...(vulnerabilities === undefined ? {} : { vulnerabilities }),
    ...(resistances === undefined ? {} : { resistances }),
    ...(immunities === undefined ? {} : { immunities }),
    ...(senses === undefined ? {} : { senses }),
    ...(gear === undefined ? {} : { gear }),
    ...(resources === undefined ? {} : { resources }),
    ...(bonusActions === undefined ? {} : { bonusActions }),
    ...(reactions === undefined ? {} : { reactions }),
    ...(traits === undefined ? {} : { traits }),
  });
};

type SourceRecordInput = Omit<
  Schema.Codec.Encoded<typeof SrdStatBlockRecordSchema>,
  "kind" | "provenance" | "statBlock"
> & {
  readonly source: string;
  readonly rawSpanSha256: string;
  readonly statBlock: EncodedStandaloneStatBlock;
};

type SourceCorrespondenceExpectation = {
  readonly record: Schema.Schema.Type<typeof SrdStatBlockRecordSchema>;
  readonly rawSpanSha256: string;
};

const sourceRecord = (
  input: SourceRecordInput,
): SourceCorrespondenceExpectation => ({
  record: decode(SrdStatBlockRecordSchema, {
    id: input.id,
    kind: "statBlock",
    name: input.name,
    challengeRating: input.challengeRating,
    statBlock: input.statBlock,
    provenance: { kind: "srd-5.2.1", section: input.source },
  }),
  rawSpanSha256: input.rawSpanSha256,
});

const sourceCorrespondence: readonly SourceCorrespondenceExpectation[] = [
  sourceRecord({
    id: "stat_block_bat",
    name: "Bat",
    source: "animals.md:432-497",
    rawSpanSha256:
      "74c17b35abaf88dd56bc5c456411207beec00d8bf972711c54ca6a6863684caa",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 1,
      speeds: [speed("walk", 5), speed("fly", 30)],
      abilityScores: { str: 2, dex: 15, con: 8, int: 2, wis: 12, cha: 4 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -3 },
      ],
      senses: [blindsight(60)],
      passivePerception: 11,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_cat",
    name: "Cat",
    source: "animals.md:855-927",
    rawSpanSha256:
      "925788aabd03ae60d5915148d94fe5e881eae63322b7c51fc17a62de791b3af0",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 2,
      speeds: [speed("walk", 40), speed("climb", 40)],
      abilityScores: { str: 3, dex: 15, con: 10, int: 3, wis: 12, cha: 7 },
      initiative: { modifier: 2, score: 12 },
      skillModifiers: [
        { skill: "perception", modifier: 3 },
        { skill: "stealth", modifier: 4 },
      ],
      senses: [darkvision(60)],
      passivePerception: 13,
      communication: { kind: "none" },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 4 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -2 },
      ],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Scratch",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("slashing", 1)],
        }),
      ],
      traits: [
        trait(
          "Jumper",
          "The cat's jump distance is determined using its Dexterity rather than its Strength.",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_frog",
    name: "Frog",
    source: "animals.md:1646-1720",
    rawSpanSha256:
      "89a5a5e18f9bf611bdfeb81d4386dd493d8d2025fc7f0739a96396cbcec8f9ee",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 11,
      hp: 1,
      speeds: [speed("walk", 20), speed("swim", 20)],
      abilityScores: { str: 1, dex: 13, con: 8, int: 1, wis: 8, cha: 3 },
      initiative: { modifier: 1, score: 11 },
      savingThrowModifiers: [
        { ability: "str", modifier: -5 },
        { ability: "dex", modifier: 1 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -5 },
        { ability: "wis", modifier: -1 },
        { ability: "cha", modifier: -4 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 1 },
        { skill: "stealth", modifier: 3 },
      ],
      senses: [darkvision(30)],
      passivePerception: 11,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 3,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
      traits: [
        trait("Amphibious", "The frog can breathe air and water."),
        trait(
          "Standing Leap",
          "The frog's Long Jump is up to 10 feet and its High Jump is up to 5 feet with or without a running start.",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_hawk",
    name: "Hawk",
    source: "animals.md:3849-3915",
    rawSpanSha256:
      "353a4b2171791c973588db0cbd2ad27ee18ae507981f79d862edd39e01b39c1d",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 13,
      hp: 1,
      speeds: [speed("walk", 10), speed("fly", 60)],
      abilityScores: { str: 5, dex: 16, con: 8, int: 2, wis: 14, cha: 6 },
      initiative: { modifier: 3, score: 13 },
      savingThrowModifiers: [
        { ability: "str", modifier: -3 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 2 },
        { ability: "cha", modifier: -2 },
      ],
      skillModifiers: [{ skill: "perception", modifier: 6 }],
      passivePerception: 16,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Talons",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("slashing", 1)],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_lizard",
    name: "Lizard",
    source: "animals.md:4363-4434",
    rawSpanSha256:
      "5b16e148c129f23346dfc3890480b04aeba8b78ebde2d9fe4920c45b56491641",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 10,
      hp: 2,
      speeds: [speed("walk", 20), speed("climb", 20)],
      abilityScores: { str: 2, dex: 11, con: 10, int: 1, wis: 8, cha: 3 },
      initiative: { modifier: 0, score: 10 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 0 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -5 },
        { ability: "wis", modifier: -1 },
        { ability: "cha", modifier: -4 },
      ],
      senses: [darkvision(30)],
      passivePerception: 9,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 2,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
      traits: [
        trait(
          "Spider Climb",
          "The lizard can climb difficult surfaces, including along ceilings, without needing to make an ability check.",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_octopus",
    name: "Octopus",
    source: "animals.md:4652-4732",
    rawSpanSha256:
      "c18d40b6e9e785d4931ab70935c77129dae2dfdf9f1060adf8d01fc83418847f",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "small",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 3,
      speeds: [speed("walk", 5), speed("swim", 30)],
      abilityScores: { str: 4, dex: 15, con: 11, int: 3, wis: 10, cha: 4 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -3 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: -3 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 2 },
        { skill: "stealth", modifier: 6 },
      ],
      senses: [darkvision(30)],
      passivePerception: 12,
      communication: { kind: "none" },
      resources: [dailyResource(1, 1)],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Tentacles",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("bludgeoning", 1)],
        }),
      ],
      reactions: [
        textOnly(
          1,
          "Ink Cloud",
          "Trigger: A creature ends its turn within 5 feet of the octopus while underwater. Response: The octopus releases ink that fills a 5-foot Cube centered on itself, and the octopus moves up to its Swim Speed. The Cube is Heavily Obscured for 1 minute or until a strong current or similar effect disperses the ink.",
          "unsupported_procedure_family",
          resourceRefs(1),
        ),
      ],
      traits: [
        trait(
          "Compression",
          "The octopus can move through a space as narrow as 1 inch without expending extra movement to do so.",
        ),
        trait("Water Breathing", "The octopus can breathe only underwater."),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_owl",
    name: "Owl",
    source: "animals.md:4734-4806",
    rawSpanSha256:
      "1eb142caca4b296e578858ffaf1465c86da082f1d0fb8fdc98701a6ee5b34ad3",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 11,
      hp: 1,
      speeds: [speed("walk", 5), speed("fly", 60)],
      abilityScores: { str: 3, dex: 13, con: 8, int: 2, wis: 12, cha: 7 },
      initiative: { modifier: 1, score: 11 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 1 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -2 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 5 },
        { skill: "stealth", modifier: 5 },
      ],
      senses: [darkvision(120)],
      passivePerception: 15,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Talons",
          attackAbility: "dex",
          attackBonus: 3,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("slashing", 1)],
        }),
      ],
      traits: [
        trait(
          "Flyby",
          "The owl doesn't provoke an Opportunity Attack when it flies out of an enemy's reach.",
          { kind: "flying_does_not_provoke_opportunity_attacks" },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_rat",
    name: "Rat",
    source: "animals.md:5241-5313",
    rawSpanSha256:
      "2ea3e936c92d5b131ac5e85c846a5d6221ec60aa67604fd23b77421cef4b3c9a",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 10,
      hp: 1,
      speeds: [speed("walk", 20), speed("climb", 20)],
      abilityScores: { str: 2, dex: 11, con: 9, int: 2, wis: 10, cha: 4 },
      initiative: { modifier: 0, score: 10 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 0 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: -3 },
      ],
      skillModifiers: [{ skill: "perception", modifier: 2 }],
      senses: [darkvision(30)],
      passivePerception: 12,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 2,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
      traits: [
        trait(
          "Agile",
          "The rat doesn't provoke an Opportunity Attack when it moves out of an enemy's reach.",
          { kind: "movement_does_not_provoke_opportunity_attacks" },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_raven",
    name: "Raven",
    source: "animals.md:5315-5387",
    rawSpanSha256:
      "fe4b8106d1aa7b95c8e5e84b0637bc3da61e8414b1fa883332d5c295cc29ad03",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 2,
      speeds: [speed("walk", 10), speed("fly", 50)],
      abilityScores: { str: 2, dex: 14, con: 10, int: 5, wis: 13, cha: 6 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -3 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -2 },
      ],
      skillModifiers: [{ skill: "perception", modifier: 3 }],
      passivePerception: 13,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Beak",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
      traits: [
        trait(
          "Mimicry",
          "The raven can mimic simple sounds it has heard, such as a whisper or chitter. A hearer can discern the sounds are imitations with a successful DC 10 Wisdom (Insight) check.",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_spider",
    name: "Spider",
    source: "animals.md:5822-5896",
    rawSpanSha256:
      "29156d6ee7d3a271055657d5a8e56bd833019219df762f0db545d74a0639695d",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 1,
      speeds: [speed("walk", 20), speed("climb", 20)],
      abilityScores: { str: 2, dex: 14, con: 8, int: 1, wis: 10, cha: 2 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -5 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: -4 },
      ],
      skillModifiers: [{ skill: "stealth", modifier: 4 }],
      senses: [darkvision(30)],
      passivePerception: 10,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1), damage("poison", 2, dice(1, 4))],
        }),
      ],
      traits: [
        trait(
          "Spider Climb",
          "The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check.",
        ),
        trait(
          "Web Walker",
          "The spider ignores movement restrictions caused by webs, and the spider knows the location of any other creature in contact with the same web.",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_weasel",
    name: "Weasel",
    source: "animals.md:6778-6844",
    rawSpanSha256:
      "652814ea29c72a9188365f025eea9b744c4a0f9dc7ed1d49f1718033f859bf03",
    challengeRating: 0,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 13,
      hp: 1,
      speeds: [speed("walk", 30), speed("climb", 30)],
      abilityScores: { str: 3, dex: 16, con: 8, int: 2, wis: 12, cha: 3 },
      initiative: { modifier: 3, score: 13 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: -1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -4 },
      ],
      skillModifiers: [
        { skill: "acrobatics", modifier: 5 },
        { skill: "perception", modifier: 3 },
        { skill: "stealth", modifier: 5 },
      ],
      senses: [darkvision(60)],
      passivePerception: 13,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 1)],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_venomous_snake",
    name: "Venomous Snake",
    source: "animals.md:6570-6635",
    rawSpanSha256:
      "af39ad61d118a1147f8b158fb541a9d8e1a49e964c00cf36b474d5722f1a2af0",
    challengeRating: 0.125,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 5,
      speeds: [speed("walk", 30), speed("swim", 30)],
      abilityScores: { str: 2, dex: 15, con: 11, int: 1, wis: 10, cha: 3 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -5 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: -4 },
      ],
      senses: [blindsight(10)],
      passivePerception: 10,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("piercing", 4, dice(1, 4, 2)),
            damage("poison", 3, dice(1, 6)),
          ],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_imp",
    name: "Imp",
    source: "monsters-A-Z.md:9862-9940",
    rawSpanSha256:
      "d268be080236aac7864d79d922f827f20b2ab6aaf0e5c853a47074bf242bd50a",
    challengeRating: 1,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "fiend",
      creatureTypeTags: ["devil"],
      alignment: { order: "lawful", morality: "evil" },
      ac: 13,
      hp: 21,
      speeds: [speed("walk", 20), speed("fly", 40)],
      abilityScores: { str: 6, dex: 17, con: 13, int: 11, wis: 12, cha: 14 },
      initiative: { modifier: 3, score: 13 },
      savingThrowModifiers: [
        { ability: "str", modifier: -2 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: 0 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: 2 },
      ],
      skillModifiers: [
        { skill: "deception", modifier: 4 },
        { skill: "insight", modifier: 3 },
        { skill: "stealth", modifier: 5 },
      ],
      resistances: { kind: "fixed", damageTypes: ["cold"] },
      immunities: {
        damageTypes: ["fire", "poison"],
        conditions: ["poisoned"],
      },
      senses: [darkvision(120, "unimpeded_by_magical_darkness")],
      passivePerception: 11,
      communication: spoken("Common", "Infernal"),
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Sting",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("piercing", 6, dice(1, 6, 3)),
            damage("poison", 7, dice(2, 6)),
          ],
        }),
        textOnly(
          2,
          "Invisibility",
          "The imp casts Invisibility on itself, requiring no spell components and using Charisma as the spell-casting ability.",
          "unsupported_procedure_family",
        ),
        textOnly(
          3,
          "Shape-Shift",
          "The imp shape-shifts to resemble a rat (Speed 20 ft.), a raven (20 ft., Fly 60 ft.), or a spider (20 ft., Climb 20 ft.), or it returns to its true form. Its game statistics are the same in each form, except for its Speed. Any equipment it is wearing or carrying isn't transformed.",
          "unsupported_procedure_family",
        ),
      ],
      traits: [
        trait(
          "Magic Resistance",
          "The imp has Advantage on saving throws against spells and other magical effects.",
          {
            kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
          },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_pseudodragon",
    name: "Pseudodragon",
    source: "monsters-A-Z.md:13479-13555",
    rawSpanSha256:
      "81cde06c3b1e37bb42483ba6805e198b83c869e74c460d227769a97e8f865410",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "dragon",
      alignment: { order: "neutral", morality: "good" },
      ac: 14,
      hp: 10,
      speeds: [speed("walk", 15), speed("fly", 60)],
      abilityScores: { str: 6, dex: 15, con: 13, int: 10, wis: 12, cha: 10 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -2 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: 0 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: 0 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 5 },
        { skill: "stealth", modifier: 4 },
      ],
      senses: [blindsight(10), darkvision(60)],
      passivePerception: 15,
      communication: understood("Common", "Draconic"),
      actions: [
        multiattack(1, 2, 2),
        attack({
          procedureOrdinal: 2,
          name: "Bite",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 4, dice(1, 4, 2))],
        }),
        textOnly(
          3,
          "Sting",
          "Constitution Saving Throw: DC 12, one creature the pseudodragon can see within 5 feet. Failure: 5 (2d4) Poison damage, and the target has the Poisoned condition for 1 hour. Failure by 5 or More: While Poisoned, the target also has the Unconscious condition, which ends early if the target takes damage or a creature within 5 feet of it takes an action to wake it.",
          "unsupported_action_shape",
        ),
      ],
      traits: [
        trait(
          "Magic Resistance",
          "The pseudodragon has Advantage on saving throws against spells and other magical effects.",
          {
            kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
          },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_quasit",
    name: "Quasit",
    source: "monsters-A-Z.md:13645-13725",
    rawSpanSha256:
      "aefdbf6626d34a6ca8abbe8e228583ecf011167600fc5e00c1d96d1ab58f1b84",
    challengeRating: 1,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "fiend",
      creatureTypeTags: ["demon"],
      alignment: { order: "chaotic", morality: "evil" },
      ac: 13,
      hp: 25,
      speeds: [speed("walk", 40)],
      abilityScores: { str: 5, dex: 17, con: 10, int: 7, wis: 10, cha: 10 },
      initiative: { modifier: 3, score: 13 },
      savingThrowModifiers: [
        { ability: "str", modifier: -3 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: -2 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: 0 },
      ],
      skillModifiers: [{ skill: "stealth", modifier: 5 }],
      resistances: {
        kind: "fixed",
        damageTypes: ["cold", "fire", "lightning"],
      },
      immunities: {
        damageTypes: ["poison"],
        conditions: ["poisoned"],
      },
      senses: [darkvision(120)],
      passivePerception: 10,
      communication: spoken("Abyssal", "Common"),
      resources: [dailyResource(1, 1)],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Rend",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("slashing", 5, dice(1, 4, 3)),
            {
              kind: "apply_condition",
              condition: "poisoned",
              expiresAt: { kind: "source_next_turn_start" },
            },
          ],
        }),
        textOnly(
          2,
          "Invisibility",
          "The quasit casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability.",
          "unsupported_procedure_family",
        ),
        textOnly(
          3,
          "Scare",
          "Wisdom Saving Throw: DC 10, one creature within 20 feet. Failure: The target has the Frightened condition. At the end of each of its turns, the target repeats the save, ending the effect on itself on a success. After 1 minute, it succeeds automatically.",
          "unsupported_action_shape",
          resourceRefs(1),
        ),
        textOnly(
          4,
          "Shape-Shift",
          "The quasit shape-shifts to resemble a bat (Speed 10 ft., Fly 40 ft.), a centipede (40 ft., Climb 40 ft.), or a toad (40 ft., Swim 40 ft.), or it returns to its true form. Its game statistics are the same in each form, except for its Speed. Any equipment it is wearing or carrying isn't transformed.",
          "unsupported_procedure_family",
        ),
      ],
      traits: [
        trait(
          "Magic Resistance",
          "The quasit has Advantage on saving throws against spells and other magical effects.",
          {
            kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
          },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_sprite",
    name: "Sprite",
    source: "monsters-A-Z.md:16262-16334",
    rawSpanSha256:
      "4ee57221199e11134ea3e233fda80c83a5d8945cd6b2b59e278c595d1f4fcf5d",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "fey",
      alignment: { order: "neutral", morality: "good" },
      ac: 15,
      hp: 10,
      speeds: [speed("walk", 10), speed("fly", 40)],
      abilityScores: { str: 3, dex: 18, con: 10, int: 14, wis: 13, cha: 11 },
      initiative: { modifier: 4, score: 14 },
      savingThrowModifiers: [
        { ability: "str", modifier: -4 },
        { ability: "dex", modifier: 4 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: 2 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: 0 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 3 },
        { skill: "stealth", modifier: 8 },
      ],
      passivePerception: 13,
      communication: spoken("Common", "Elvish", "Sylvan"),
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Needle Sword",
          attackAbility: "dex",
          attackBonus: 6,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 6, dice(1, 4, 4))],
        }),
        attack({
          procedureOrdinal: 2,
          name: "Enchanting Bow",
          attackAbility: "dex",
          attackBonus: 6,
          attackType: "ranged",
          rangeFeet: { normal: 40, long: 160 },
          onHit: [
            {
              kind: "damage",
              damageType: "piercing",
              amount: { kind: "fixed", static: 1 },
            },
            {
              kind: "apply_condition",
              condition: "charmed",
              expiresAt: { kind: "source_next_turn_start" },
            },
          ],
        }),
        textOnly(
          3,
          "Heart Sight",
          "Charisma Saving Throw: DC 10, one creature within 5 feet the sprite can see (Celestials, Fiends, and Undead automatically fail the save). Failure: The sprite knows the target's emotions and alignment.",
          "unsupported_action_shape",
        ),
        textOnly(
          4,
          "Invisibility",
          "The sprite casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability.",
          "unsupported_procedure_family",
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_riding_horse",
    name: "Riding Horse",
    source: "animals.md:5532-5597",
    rawSpanSha256:
      "2087f735cd6561d3815700cc3ca50d4fc65f34e1b37ab2f1664c66efeda16356",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "large",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 11,
      hp: 13,
      speeds: [speed("walk", 60)],
      abilityScores: { str: 16, dex: 13, con: 12, int: 2, wis: 11, cha: 7 },
      initiative: { modifier: 1, score: 11 },
      savingThrowModifiers: [
        { ability: "str", modifier: 3 },
        { ability: "dex", modifier: 1 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 0 },
        { ability: "cha", modifier: -2 },
      ],
      passivePerception: 10,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Hooves",
          attackAbility: "str",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("bludgeoning", 7, dice(1, 8, 3))],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_wolf",
    name: "Wolf",
    source: "animals.md:6846-6918",
    rawSpanSha256:
      "99726c02b078aac2875384f970afbe256ffea421e649a10e71deb95a4a4acd58",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "medium",
      creatureType: "beast",
      alignment: "unaligned",
      ac: 12,
      hp: 11,
      speeds: [speed("walk", 40)],
      abilityScores: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: 2 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: -4 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: -2 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 5 },
        { skill: "stealth", modifier: 4 },
      ],
      senses: [darkvision(60)],
      passivePerception: 15,
      communication: { kind: "none" },
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Bite",
          attackAbility: "str",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("piercing", 5, dice(1, 6, 2)),
            sizeCondition("prone", "medium"),
          ],
        }),
      ],
      traits: [
        trait(
          "Pack Tactics",
          "The wolf has Advantage on attack rolls against a creature if at least one of the wolf's allies is within 5 feet of the creature and the ally doesn't have the Incapacitated condition.",
          {
            kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target",
          },
        ),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_goblin_warrior",
    name: "Goblin Warrior",
    source: "monsters-A-Z.md:7327-7402",
    rawSpanSha256:
      "063f9e6dc6f4ac2d764ff71d1daadb326437a2e6c83553c6cdb45dd0f9571535",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "small",
      creatureType: "fey",
      creatureTypeTags: ["goblinoid"],
      alignment: { order: "chaotic", morality: "neutral" },
      ac: 15,
      hp: 10,
      speeds: [speed("walk", 30)],
      abilityScores: { str: 8, dex: 15, con: 10, int: 10, wis: 8, cha: 8 },
      initiative: { modifier: 2, score: 12 },
      savingThrowModifiers: [
        { ability: "str", modifier: -1 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 0 },
        { ability: "int", modifier: 0 },
        { ability: "wis", modifier: -1 },
        { ability: "cha", modifier: -1 },
      ],
      skillModifiers: [{ skill: "stealth", modifier: 6 }],
      senses: [darkvision(60)],
      passivePerception: 9,
      communication: spoken("Common", "Goblin"),
      gear: [
        { item: "Leather Armor" },
        { item: "Scimitar" },
        { item: "Shield" },
        { item: "Shortbow" },
      ],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Scimitar",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("slashing", 5, dice(1, 6, 2)),
            advantageDamage("slashing"),
          ],
        }),
        attack({
          procedureOrdinal: 2,
          name: "Shortbow",
          attackAbility: "dex",
          attackBonus: 4,
          attackType: "ranged",
          rangeFeet: { normal: 80, long: 320 },
          ammunition: "arrow",
          onHit: [
            damage("piercing", 5, dice(1, 6, 2)),
            advantageDamage("piercing"),
          ],
        }),
      ],
      bonusActions: [actionOption(1)],
    }),
  }),
  sourceRecord({
    id: "stat_block_skeleton",
    name: "Skeleton",
    source: "monsters-A-Z.md:15497-15567",
    rawSpanSha256:
      "27ce554cd10cf840b1e9839e0ec64b4ce0c0f239130f8474ee42deceeba353b2",
    challengeRating: 0.25,
    statBlock: standaloneStatBlock({
      size: "medium",
      creatureType: "undead",
      alignment: { order: "lawful", morality: "evil" },
      ac: 14,
      hp: 13,
      speeds: [speed("walk", 30)],
      abilityScores: { str: 10, dex: 16, con: 15, int: 6, wis: 8, cha: 5 },
      initiative: { modifier: 3, score: 13 },
      savingThrowModifiers: [
        { ability: "str", modifier: 0 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: 2 },
        { ability: "int", modifier: -2 },
        { ability: "wis", modifier: -1 },
        { ability: "cha", modifier: -3 },
      ],
      immunities: {
        damageTypes: ["poison"],
        conditions: ["exhaustion", "poisoned"],
      },
      vulnerabilities: { kind: "fixed", damageTypes: ["bludgeoning"] },
      senses: [darkvision(60)],
      passivePerception: 9,
      communication: {
        kind: "understood_but_cannot_speak",
        languages: {
          kind: "named_plus_other_languages",
          languages: ["Common"],
          additionalLanguages: 1,
        },
      },
      gear: [{ item: "Shortbow" }, { item: "Shortsword" }],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Shortsword",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [damage("piercing", 6, dice(1, 6, 3))],
        }),
        attack({
          procedureOrdinal: 2,
          name: "Shortbow",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "ranged",
          rangeFeet: { normal: 80, long: 320 },
          ammunition: "arrow",
          onHit: [damage("piercing", 6, dice(1, 6, 3))],
        }),
      ],
    }),
  }),
  sourceRecord({
    id: "stat_block_sphinx_of_wonder",
    name: "Sphinx of Wonder",
    source: "monsters-A-Z.md:15897-15976",
    rawSpanSha256:
      "50c18612d940463b96f332552067f29f97d4d8867c5adad72993d3dbf942d8ca",
    challengeRating: 1,
    statBlock: standaloneStatBlock({
      size: "tiny",
      creatureType: "celestial",
      alignment: { order: "lawful", morality: "good" },
      ac: 13,
      hp: 24,
      speeds: [speed("walk", 20), speed("fly", 40)],
      abilityScores: { str: 6, dex: 17, con: 13, int: 15, wis: 12, cha: 11 },
      initiative: { modifier: 3, score: 13 },
      skillModifiers: [
        { skill: "arcana", modifier: 4 },
        { skill: "religion", modifier: 4 },
        { skill: "stealth", modifier: 5 },
      ],
      savingThrowModifiers: [
        { ability: "str", modifier: -2 },
        { ability: "dex", modifier: 3 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: 2 },
        { ability: "wis", modifier: 1 },
        { ability: "cha", modifier: 0 },
      ],
      resistances: {
        kind: "fixed",
        damageTypes: ["necrotic", "psychic", "radiant"],
      },
      senses: [darkvision(60)],
      passivePerception: 11,
      communication: spoken("Celestial", "Common"),
      resources: [dailyResource(1, 2)],
      actions: [
        attack({
          procedureOrdinal: 1,
          name: "Rend",
          attackAbility: "dex",
          attackBonus: 5,
          attackType: "melee",
          reachFeet: 5,
          onHit: [
            damage("slashing", 5, dice(1, 4, 3)),
            damage("radiant", 7, dice(2, 6)),
          ],
        }),
      ],
      reactions: [
        textOnly(
          1,
          "Burst of Ingenuity",
          "Trigger: The sphinx or another creature within 30 feet makes an ability check or a saving throw. Response: The sphinx adds 2 to the roll.",
          "unsupported_procedure_family",
          resourceRefs(1),
        ),
      ],
      traits: [
        trait(
          "Magic Resistance",
          "The sphinx has Advantage on saving throws against spells and other magical effects.",
          {
            kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
          },
        ),
      ],
    }),
  }),
] as const;

describe("SRD Stat Block source correspondence", () => {
  test("binds every expectation to its cited local SRD span", () => {
    for (const expectation of sourceCorrespondence) {
      const { record, rawSpanSha256 } = expectation;
      const source = record.provenance.section;
      expect(
        bindRawCorrespondence({
          source,
          expectedName: record.name,
          expectedSha256: rawSpanSha256,
        }),
        `Invalid local RAW binding for ${record.id} (${source})`,
      ).toMatchObject({
        tag: "bound",
        source,
        sha256: rawSpanSha256,
      });
    }
  });

  test("rejects synthetic span and digest drift", () => {
    const source = "animals.md:1-2";
    const syntheticSpan = "## Synthetic Fixture\n\nBody.\n";
    const readFile = () => syntheticSpan;
    const expectedSha256 =
      "0bf16b2b2ce3ad4a60a6215ec30c1d550f0f614e4ccf69dd43d02998c753fc59";

    expect(
      bindRawCorrespondence({
        source,
        expectedName: "Synthetic Fixture",
        expectedSha256,
        readFile,
      }),
    ).toMatchObject({ tag: "bound", source, sha256: expectedSha256 });

    expect(
      bindRawCorrespondence({
        source: "animals.md:1-1",
        expectedName: "Synthetic Fixture",
        expectedSha256,
        readFile,
      }),
    ).toMatchObject({ tag: "invalid", reason: "digest-mismatch" });

    expect(
      bindRawCorrespondence({
        source: "monsters-A-Z.md:1-2",
        expectedName: "Synthetic Fixture",
        expectedSha256,
        readFile,
      }),
    ).toMatchObject({ tag: "invalid", reason: "digest-mismatch" });

    expect(
      bindRawCorrespondence({
        source: "animals.md:1-3",
        expectedName: "Synthetic Fixture",
        expectedSha256:
          "816b2803df931cf808c7c6973b3a85516a4f3d870e086cff87302f75deebff88",
        readFile: () => "## Synthetic Fixture\n\nChanged.\n",
      }),
    ).toMatchObject({ tag: "invalid", reason: "digest-mismatch" });

    expect(
      bindRawCorrespondence({
        source,
        expectedName: "Synthetic Fixture",
        expectedSha256:
          "0000000000000000000000000000000000000000000000000000000000000000",
        readFile,
      }),
    ).toMatchObject({ tag: "invalid", reason: "digest-mismatch" });
  });

  test("matches installed pilot records against the independent all-facts matrix", () => {
    const expectedById = new Map(
      sourceCorrespondence.map(({ record }) => [record.id, record]),
    );
    const installedCorrespondenceRecords =
      srdStatBlockCollection.statBlocks.filter((record) =>
        expectedById.has(record.id),
      );
    const actualIds = installedCorrespondenceRecords.map((record) => record.id);

    expect(sourceCorrespondence).toHaveLength(expectedById.size);
    expect(installedCorrespondenceRecords).toHaveLength(
      sourceCorrespondence.length,
    );
    expect(new Set(actualIds).size).toBe(sourceCorrespondence.length);
    expect([...actualIds].sort()).toEqual([...expectedById.keys()].sort());

    for (const record of installedCorrespondenceRecords) {
      const expected = expectedById.get(record.id);
      expect(
        expected,
        `Missing RAW expectation for ${record.id}`,
      ).toBeDefined();
      expect(record).toEqual(expected);
    }
  });

  test("installs every canonical Animals identity present in the RAW denominator", () => {
    const animalsSourcePath = SRD_ANIMALS_STAT_BLOCK_SOURCE_PATH;
    const animalsDiscovery = discoverSrdStatBlocks([
      {
        sourcePath: animalsSourcePath,
        contents: readFileSync(
          join(
            dirname(fileURLToPath(import.meta.url)),
            "../../../../",
            animalsSourcePath,
          ),
          "utf8",
        ),
      },
    ]);
    const animalsSourceIdentities = new Set(
      animalsDiscovery.identities.map((identity) =>
        normalizeStatBlockIdentity(identity.name),
      ),
    );
    const installedAnimalsIdentities = new Set(
      srdStatBlockCollection.statBlocks
        .filter((record) => record.provenance.section.startsWith("animals.md:"))
        .map((record) => normalizeStatBlockIdentity(record.name)),
    );

    expect(animalsDiscovery.issues).toEqual([]);
    expect([...installedAnimalsIdentities].sort()).toEqual(
      [...animalsSourceIdentities].sort(),
    );
  });
});
