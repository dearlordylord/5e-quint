// KERNEL-COVERAGE: qnt-owner CREATION.MULTICLASS.PREREQUISITE_ADMISSION
module multiclassPrerequisiteCore {
  // .references/srd-5.2.1/character-creation.md "Multiclassing > Prerequisites":
  // "To qualify for a new class, you must have a score of at least 13 in the
  // primary ability of the new class and your current classes."
  //
  // TypeScript derives each class's prerequisite from its Surface class
  // container's Primary Ability facts.

  type Ability = Str | Dex | Con | Int_ | Wis | Cha
  type ClassName = Barbarian | Bard | Cleric | Druid | Fighter | Monk | Paladin | Ranger | Rogue | Sorcerer | Warlock | Wizard

  val MULTICLASS_THRESHOLD: int = 13

  pure def mcPrereq(scores: Ability -> int, cls: ClassName): bool = match cls {
    | Barbarian => scores.get(Str) >= MULTICLASS_THRESHOLD
    | Bard => scores.get(Cha) >= MULTICLASS_THRESHOLD
    | Cleric => scores.get(Wis) >= MULTICLASS_THRESHOLD
    | Druid => scores.get(Wis) >= MULTICLASS_THRESHOLD
    | Fighter => scores.get(Str) >= MULTICLASS_THRESHOLD or scores.get(Dex) >= MULTICLASS_THRESHOLD
    | Monk => scores.get(Dex) >= MULTICLASS_THRESHOLD and scores.get(Wis) >= MULTICLASS_THRESHOLD
    | Paladin => scores.get(Str) >= MULTICLASS_THRESHOLD and scores.get(Cha) >= MULTICLASS_THRESHOLD
    | Ranger => scores.get(Dex) >= MULTICLASS_THRESHOLD and scores.get(Wis) >= MULTICLASS_THRESHOLD
    | Rogue => scores.get(Dex) >= MULTICLASS_THRESHOLD
    | Sorcerer => scores.get(Cha) >= MULTICLASS_THRESHOLD
    | Warlock => scores.get(Cha) >= MULTICLASS_THRESHOLD
    | Wizard => scores.get(Int_) >= MULTICLASS_THRESHOLD
  }

  pure def validMulticlassClassChange(currentClasses: Set[ClassName], newClass: ClassName): bool =
    currentClasses.size() > 0 and not(currentClasses.contains(newClass))

  pure def canMulticlass(scores: Ability -> int, currentClasses: Set[ClassName], newClass: ClassName): bool =
    validMulticlassClassChange(currentClasses, newClass)
    and currentClasses.union(Set(newClass)).forall(cls => mcPrereq(scores, cls))
}
