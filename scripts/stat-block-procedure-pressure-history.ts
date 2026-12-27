import { Brand } from "effect";
import {
  STAT_BLOCK_SPELL_REFERENCE_CASTING_TIME_KINDS,
  STAT_BLOCK_SPELL_REFERENCE_DURATION_KINDS,
  type StatBlockProcedurePressureRowId,
  type StatBlockSpellReferenceClassification,
  type StatBlockSpellReferenceDefinitionCounts,
} from "../packages/battle-runtime/src/stat-block-procedure-pressure.ts";

export const PRE_RESOLUTION_BASELINE_REVISION =
  "312a425f5a1ae9723ff192aaadb1ee1600befa27" as const;
const CONTENT_PATH = "packages/surface/content/";
const rowId = Brand.nominal<StatBlockProcedurePressureRowId>();
type Classification = StatBlockSpellReferenceClassification;
export type HistoricalSpellReference = Pick<
  Classification,
  "rowId" | "groupKind" | "section" | "hasCastAtLevel"
> & { readonly spellId: string };
type HistoricalSpell = {
  readonly id: string;
  readonly mechanics: Readonly<Record<string, unknown>>;
};
export type HistoricalSpellReferencePopulation = {
  readonly references: readonly HistoricalSpellReference[];
  readonly spells: ReadonlyMap<string, HistoricalSpell>;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function object(value: unknown, label: string): Record<string, unknown> {
  if (!isObject(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value;
}
function array(value: unknown, label: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value;
}
function string(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a nonempty string.`);
  }
  return value;
}
function ordinal(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new Error("Historical procedure ordinal must be a positive integer.");
  }
  return value;
}
function referenceKey(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\u0027\u2019]/g, "");
}

export function projectSpellReferences(
  records: readonly unknown[],
): readonly HistoricalSpellReference[] {
  return records.flatMap((record, recordIndex) => {
    const block = object(object(record, "Stat Block").statBlock, "statBlock");
    return (
      ["actions", "bonusActions", "reactions", "legendaryActions"] as const
    ).flatMap((section) => {
      const value = block[section];
      const entries =
        value === undefined
          ? []
          : section === "legendaryActions"
            ? array(object(value, section).entries, section)
            : array(value, section);
      return entries.flatMap((value) => {
        const entry = object(value, section);
        if (entry.kind !== "executable") return [];
        const procedure = object(entry.procedure, "procedure");
        if (procedure.kind !== "spellcasting") return [];
        const procedureOrdinal = ordinal(entry.procedureOrdinal);
        return array(procedure.groups, "spellcasting groups").flatMap(
          (value, groupIndex) => {
            const group = object(value, "spellcasting group");
            const groupKind = group.kind;
            if (groupKind !== "at_will" && groupKind !== "limited") {
              throw new Error("Historical spellcasting group kind is invalid.");
            }
            return array(group.spells, "spell references").flatMap(
              (value, spellIndex) => {
                const spell = object(value, "spell reference");
                const spellId = string(spell.spellId, "spellId");
                if (spell.restriction !== undefined) return [];
                return [
                  {
                    rowId: rowId(
                      `stat-block-${String(recordIndex + 1)}:${JSON.stringify({ kind: "spellReference", section, procedureOrdinal, groupOrdinal: groupIndex + 1, spellOrdinal: spellIndex + 1 })}`,
                    ),
                    spellId,
                    groupKind,
                    section,
                    hasCastAtLevel: spell.castAtLevel !== undefined,
                  },
                ];
              },
            );
          },
        );
      });
    });
  });
}

function importedInputs(
  contents: string,
  expressions: string,
  readJson: (sourcePath: string) => unknown,
): readonly unknown[] {
  const bindings = new Map(
    [
      ...contents.matchAll(
        /import\s+(\w+)\s+from\s+["'](?:\.\.\/)+content\/([^"']+\.json)["'];/g,
      ),
    ].map((match) => [match[1], match[2]] as const),
  );
  const cache = new Map<string, unknown>();
  return expressions
    .split(",")
    .filter((expression) => expression.trim() !== "")
    .map((expression) => {
      const match = /^\s*(\w+)(?:\[(\d+)\])?\s*$/.exec(expression);
      const source = match === null ? undefined : bindings.get(match[1]);
      if (match === null || source === undefined) {
        throw new Error(
          `Pinned collection has an invalid import binding: ${expression.trim()}`,
        );
      }
      if (!cache.has(source))
        cache.set(source, readJson(CONTENT_PATH + source));
      const input = cache.get(source);
      if (match[2] === undefined) return input;
      const indexed = array(input, source)[Number(match[2])];
      if (indexed === undefined)
        throw new Error(
          `Pinned collection index is absent: ${expression.trim()}`,
        );
      return indexed;
    });
}

export function readHistoricalSpellReferencePopulation(
  readSource: (sourcePath: string) => string,
): HistoricalSpellReferencePopulation {
  const readJson = (sourcePath: string): unknown =>
    JSON.parse(readSource(sourcePath));
  const aggregate = readSource(
    "packages/surface/src/surface/generated/srd-stat-block-aggregate.ts",
  );
  const recordExpressions =
    /export const srdStatBlockAggregateInputs = \[([\s\S]*?)\] as const;/.exec(
      aggregate,
    )?.[1];
  if (recordExpressions === undefined)
    throw new Error("Pinned Stat Block aggregate array is absent.");
  const records = importedInputs(aggregate, recordExpressions, readJson);
  const catalog = readSource("packages/surface/src/surface/unit-catalog.ts");
  const unitExpressions =
    /export const srdUnitCollection = defineSrdUnitCollection\(\{\s*units: \[([\s\S]*?)\]\.map\(/.exec(
      catalog,
    )?.[1];
  if (unitExpressions === undefined)
    throw new Error("Pinned Unit collection array is absent.");
  const spells = new Map<string, HistoricalSpell>();
  for (const value of importedInputs(catalog, unitExpressions, readJson)) {
    const unit = object(value, "historical Unit");
    if (unit.kind !== "spell") continue;
    const id = string(unit.id, "historical spell id");
    const mechanics = object(unit.mechanics, id);
    if (spells.has(referenceKey(id))) {
      throw new Error(`Pinned spell ${id} has a duplicate identity.`);
    }
    spells.set(referenceKey(id), { id, mechanics });
  }
  return { references: projectSpellReferences(records), spells };
}

function historicalSpellFacets(
  spell: HistoricalSpell,
): Pick<Classification, "castingTimeKind" | "durationKind"> {
  const castingTimeKind = object(
    spell.mechanics.castingTime,
    `${spell.id} castingTime`,
  ).kind;
  const durationKind = object(
    spell.mechanics.duration,
    `${spell.id} duration`,
  ).kind;
  const castingTime = STAT_BLOCK_SPELL_REFERENCE_CASTING_TIME_KINDS.find(
    (kind) => kind === castingTimeKind && kind !== "unresolved",
  );
  const duration = STAT_BLOCK_SPELL_REFERENCE_DURATION_KINDS.find(
    (kind) => kind === durationKind && kind !== "unresolved",
  );
  if (castingTime === undefined || duration === undefined) {
    throw new Error(
      `Pinned spell ${spell.id} has invalid classification metadata.`,
    );
  }
  return { castingTimeKind: castingTime, durationKind: duration };
}

export function classifyHistoricalSpellReferences(
  population: HistoricalSpellReferencePopulation,
  profiledDefinitionIds: readonly string[],
): {
  readonly rows: readonly Classification[];
  readonly definitionCounts: StatBlockSpellReferenceDefinitionCounts;
  readonly shippedDefinitionIds: ReadonlySet<string>;
  readonly unresolvedDefinitionIds: ReadonlySet<string>;
} {
  const profiled = new Set(profiledDefinitionIds.map(referenceKey));
  const shipped = new Set<string>();
  const unresolved = new Set<string>();
  const rows = population.references.map(
    ({ spellId, ...reference }): Classification => {
      const id = referenceKey(spellId);
      const spell = population.spells.get(id);
      (spell === undefined ? unresolved : shipped).add(id);
      const facets =
        spell === undefined ? undefined : historicalSpellFacets(spell);
      return {
        rowId: reference.rowId,
        definitionStatus: spell === undefined ? "unresolved" : "shipped",
        profileStatus:
          spell !== undefined && profiled.has(id) ? "profiled" : "unprofiled",
        groupKind: reference.groupKind,
        section: reference.section,
        hasCastAtLevel: reference.hasCastAtLevel,
        castingTimeKind: facets?.castingTimeKind ?? "unresolved",
        durationKind: facets?.durationKind ?? "unresolved",
      };
    },
  );
  return {
    rows,
    definitionCounts: {
      total: shipped.size + unresolved.size,
      shipped: shipped.size,
      unresolved: unresolved.size,
    },
    shippedDefinitionIds: shipped,
    unresolvedDefinitionIds: unresolved,
  };
}
