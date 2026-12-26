import type {
  ClassFeatureRecord,
  ClassName,
  ClassRecord,
  SpellRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { Result } from "effect";
import type {
  CharacterBattleFeaturePreparedSpellInit,
  CharacterBattleSpellListFact,
} from "./character-battle-resources.ts";
import { spellBattleSupport } from "./spell-battle-support.ts";

type ChosenSpellGrant = Extract<
  CharacterBattleFeaturePreparedSpellInit,
  { readonly chosen: unknown }
>;

/** Checks supplied authored evidence; the canonical build projector owns its provenance. */
export function chosenFeaturePreparedSpellIssue(input: {
  readonly entry: ChosenSpellGrant;
  readonly feature: ClassFeatureRecord;
  readonly owner: UnitRecord | undefined;
  readonly classLevel: number | undefined;
}): string | null {
  const { entry, feature, owner, classLevel } = input;
  if (feature.mechanics.family !== "chosen_prepared_spell_access")
    return "Chosen prepared spells require a chosen prepared-spell feature.";
  if (
    classLevel === undefined ||
    !ownsChosenFeature(owner, feature, classLevel)
  )
    return "Chosen prepared spells require their earned owning class and level.";
  const slots = owningSpellSlotLevels(owner, classLevel);
  if (slots === undefined)
    return "Chosen prepared spells require the owning class's spell-slot progression.";
  const levels = chosenSpellListLevels(
    entry.chosen.spellLists,
    feature.mechanics.eligibleSpellLists,
  );
  if (Result.isFailure(levels)) return levels.failure;
  return (
    chosenSelectionIssue(
      entry.chosen.spellIds,
      feature.mechanics.choiceCount,
      levels.success,
      slots,
    ) ??
    admittedChosenSpellIssue(
      entry.spells,
      new Set(entry.chosen.spellIds),
      levels.success,
    )
  );
}

function ownsChosenFeature(
  owner: UnitRecord | undefined,
  feature: ClassFeatureRecord,
  classLevel: number,
): owner is ClassRecord {
  return (
    owner?.kind === "class" &&
    owner.className === feature.className &&
    classLevel >= feature.acquiredAtLevel
  );
}

function owningSpellSlotLevels(
  owner: ClassRecord,
  classLevel: number,
): ReadonlySet<number> | undefined {
  const casting = owner.spellcasting;
  if (casting === undefined || !("spellcastingProgression" in casting))
    return undefined;
  const row = casting.spellcastingProgression.find(
    ({ atLevel }) => atLevel === classLevel,
  );
  return row === undefined
    ? undefined
    : new Set(
        row.spellSlots
          .filter(({ count }) => count > 0)
          .map(({ spellLevel }) => Number(spellLevel)),
      );
}

function chosenSpellListLevels(
  lists: readonly CharacterBattleSpellListFact[],
  eligible: readonly ClassName[],
): Result.Result<ReadonlyMap<UnitRecord["id"], number>, string> {
  const levels = new Map<UnitRecord["id"], number>();
  const classes = new Set<ClassName>();
  for (const list of lists) {
    if (!eligible.includes(list.className) || classes.has(list.className))
      return Result.fail(
        "Chosen prepared-spell lists must match the feature's eligible lists without duplicates.",
      );
    classes.add(list.className);
    const issue = mergeSpellListLevels(levels, list);
    if (issue !== null) return Result.fail(issue);
  }
  return Result.succeed(levels);
}

function mergeSpellListLevels(
  levels: Map<UnitRecord["id"], number>,
  list: CharacterBattleSpellListFact,
): string | null {
  if (list.leveled.some(({ spellLevel }) => spellLevel < 1))
    return "Leveled spell-list entries must have positive spell levels.";
  for (const { spellId, spellLevel } of [
    ...list.cantrips.map((spellId) => ({ spellId, spellLevel: 0 })),
    ...list.leveled,
  ]) {
    if (!validSpellListLevel(levels, spellId, spellLevel))
      return "Chosen prepared-spell list evidence contains conflicting spell levels.";
    levels.set(spellId, spellLevel);
  }
  return null;
}

function validSpellListLevel(
  levels: ReadonlyMap<UnitRecord["id"], number>,
  spellId: UnitRecord["id"],
  level: number,
): boolean {
  return (
    Number.isInteger(level) &&
    level >= 0 &&
    level <= 9 &&
    (!levels.has(spellId) || levels.get(spellId) === level)
  );
}

function chosenSelectionIssue(
  ids: readonly UnitRecord["id"][],
  count: number,
  levels: ReadonlyMap<UnitRecord["id"], number>,
  slots: ReadonlySet<number>,
): string | null {
  const selected = new Set(ids);
  if (ids.length !== count || selected.size !== count)
    return "Chosen prepared spells require the authored number of distinct selections.";
  for (const spellId of selected) {
    const level = levels.get(spellId);
    if (level === undefined || (level !== 0 && !slots.has(level)))
      return "Chosen prepared spell is outside the eligible lists or owning class's slots.";
  }
  return null;
}

function admittedChosenSpellIssue(
  spells: readonly SpellRecord[],
  selected: ReadonlySet<UnitRecord["id"]>,
  levels: ReadonlyMap<UnitRecord["id"], number>,
): string | null {
  const admitted = new Set<UnitRecord["id"]>();
  for (const spell of spells) {
    if (
      !selected.has(spell.id) ||
      admitted.has(spell.id) ||
      levels.get(spell.id) !== spell.mechanics.level ||
      spellBattleSupport(spell.mechanics).tag === "rejected"
    )
      return "Admitted chosen spells must be unique supported records of the selected spells and levels.";
    admitted.add(spell.id);
  }
  return null;
}
