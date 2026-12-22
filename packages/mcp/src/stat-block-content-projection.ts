import { statBlockGearEntry } from "@dnd/surface/surface/stat-block-types";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { Match } from "effect";

type StatBlockProcedureEntry =
  | NonNullable<StatBlockRecord["statBlock"]["actions"]>[number]
  | NonNullable<StatBlockRecord["statBlock"]["bonusActions"]>[number]
  | NonNullable<StatBlockRecord["statBlock"]["reactions"]>[number]
  | NonNullable<
      NonNullable<StatBlockRecord["statBlock"]["legendaryActions"]>["entries"]
    >[number];
type StatBlockExecutableProcedureEntry = Extract<
  StatBlockProcedureEntry,
  { readonly kind: "executable" }
>;
type StatBlockAttack = Extract<
  StatBlockExecutableProcedureEntry["procedure"],
  { readonly kind: "attack_roll" }
>;

export function statBlockSummary(record: StatBlockRecord) {
  const statBlock = record.statBlock;
  const orderedProcedures = authoredProcedureEntries(statBlock);
  return {
    statBlockId: record.id,
    name: record.name,
    size:
      typeof statBlock.size === "string"
        ? { kind: "fixed" as const, size: statBlock.size }
        : {
            kind: "alternatives" as const,
            options: statBlock.size.options,
          },
    creatureType: statBlock.creatureType,
    armorClass: literalNumber(statBlock.ac.value),
    hitPoints: literalNumber(statBlock.hp),
    initiativeModifier: statBlock.initiative.modifier,
    attacks: orderedProcedures.flatMap(({ entry }) =>
      isAttackProcedure(entry)
        ? [attackSummary(statBlock.gear, entry.procedure)]
        : [],
    ),
    orderedProcedures: orderedProcedures.map(({ section, entry }) =>
      procedureSummary(section, entry),
    ),
    damageVulnerabilities: damageModifierTypes(statBlock.vulnerabilities),
    damageResistances: damageModifierTypes(statBlock.resistances),
    damageResistanceChoices: damageResistanceChoices(statBlock.resistances),
    damageImmunities: damageModifierTypes(statBlock.immunities),
    conditionImmunities: conditionModifierTypes(statBlock.immunities),
    provenanceKind: record.provenance.kind,
    provenanceSection: record.provenance.section,
  };
}

function authoredProcedureEntries(
  statBlock: StatBlockRecord["statBlock"],
): ReadonlyArray<{
  readonly section: "action" | "bonus_action" | "reaction" | "legendary_action";
  readonly entry: StatBlockProcedureEntry;
}> {
  return [
    ...(statBlock.actions ?? []).map((entry) => ({
      section: "action" as const,
      entry,
    })),
    ...(statBlock.bonusActions ?? []).map((entry) => ({
      section: "bonus_action" as const,
      entry,
    })),
    ...(statBlock.reactions ?? []).map((entry) => ({
      section: "reaction" as const,
      entry,
    })),
    ...(statBlock.legendaryActions?.entries ?? []).map((entry) => ({
      section: "legendary_action" as const,
      entry,
    })),
  ];
}

function isAttackProcedure(
  entry: StatBlockProcedureEntry,
): entry is StatBlockExecutableProcedureEntry & {
  readonly procedure: StatBlockAttack;
} {
  return entry.kind === "executable" && entry.procedure.kind === "attack_roll";
}

function procedureSummary(
  section: "action" | "bonus_action" | "reaction" | "legendary_action",
  entry: StatBlockProcedureEntry,
) {
  if (entry.kind === "textOnly") {
    return {
      section,
      procedureOrdinal: entry.procedureOrdinal,
      kind: "textOnly" as const,
      name: entry.name,
      description: entry.description,
      reason: entry.reason,
      resourceRefs: entry.resourceRefs,
    };
  }
  const procedure = entry.procedure;
  return {
    section,
    procedureOrdinal: entry.procedureOrdinal,
    kind: "executable" as const,
    procedureKind: procedure.kind,
    name: procedure.name,
    resourceRefs: entry.resourceRefs,
    ...(procedure.kind === "spellcasting"
      ? {
          spellcastingGroups: procedure.groups.map((group) => ({
            kind: group.kind,
            resourceRefs: group.resourceRefs,
            spells: group.spells,
          })),
        }
      : {}),
  };
}

type StatBlockThrownWeapon = NonNullable<
  Extract<
    StatBlockAttack,
    { readonly attackType: "melee_or_ranged" }
  >["thrownWeapon"]
>;

/** What a "Melee or Ranged" attack throws, with how many the Gear lists. */
function thrownWeaponSummary(
  gear: StatBlockRecord["statBlock"]["gear"],
  thrownWeapon: StatBlockThrownWeapon | undefined,
) {
  if (thrownWeapon === undefined) return {};
  if (thrownWeapon.kind === "returns") return { thrownWeapon };
  const entry = statBlockGearEntry(gear, thrownWeapon.gearOrdinal);
  /* v8 ignore next -- @preserve -- StandaloneStatBlockSchema admits only thrown Gear that names one of its Gear entries */
  if (entry === undefined) return {};
  return {
    thrownWeapon: {
      kind: "gear" as const,
      item: entry.item,
      quantity: entry.quantity ?? 1,
    },
  };
}

function attackSummary(
  gear: StatBlockRecord["statBlock"]["gear"],
  attack: StatBlockAttack,
) {
  const summary = {
    attackName: attack.name,
    attackType: attack.attackType,
    attackBonus: literalNumber(attack.attackBonus),
    onHit: attack.onHit.map((effect) => JSON.stringify(effect)),
  };
  return Match.value(attack).pipe(
    Match.discriminatorsExhaustive("attackType")({
      melee: (meleeAttack) => ({
        ...summary,
        reachFeet: meleeAttack.reachFeet,
      }),
      ranged: (rangedAttack) => ({
        ...summary,
        normalRangeFeet: rangedAttack.rangeFeet.normal,
        longRangeFeet: rangedAttack.rangeFeet.long,
      }),
      melee_or_ranged: (eitherAttack) => ({
        ...summary,
        reachFeet: eitherAttack.reachFeet,
        normalRangeFeet: eitherAttack.rangeFeet.normal,
        longRangeFeet: eitherAttack.rangeFeet.long,
        ...thrownWeaponSummary(gear, eitherAttack.thrownWeapon),
      }),
    }),
  );
}

function literalNumber(
  value:
    | StatBlockRecord["statBlock"]["ac"]["value"]
    | StatBlockRecord["statBlock"]["hp"]
    | StatBlockAttack["attackBonus"],
): number {
  return value.value;
}

function damageModifierTypes(
  value:
    | StatBlockRecord["statBlock"]["vulnerabilities"]
    | StatBlockRecord["statBlock"]["resistances"]
    | StatBlockRecord["statBlock"]["immunities"]
    | undefined,
): string[] {
  if (value === undefined) {
    return [];
  }
  if ("kind" in value && value.kind === "choose_one_from") {
    return [];
  }
  return "damageTypes" in value ? [...value.damageTypes] : [];
}

function damageResistanceChoices(
  value: StatBlockRecord["statBlock"]["resistances"] | undefined,
): string[] {
  return value?.kind === "choose_one_from" ? [...value.options] : [];
}

function conditionModifierTypes(
  value: StatBlockRecord["statBlock"]["immunities"],
): string[] {
  return value !== undefined && "conditions" in value
    ? [...value.conditions]
    : [];
}
