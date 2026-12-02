// RAW: SRD 5.2.1 classes.md:2195-2199, 3505-3509, 4410-4412, 5635-5639, 6404-6408 and spells.md:67-69.
// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.LONG_REST_PREPARED_REPLACEMENT
module longRestPreparedSpells {
  type SpellReplacement = { removed: str, added: str }
  type Preparation = {
    selected: List[str],
    eligible: Set[str],
    alwaysPrepared: Set[str],
    oneReplacement: bool,
  }

  pure def admitted(source: Preparation, replacements: List[SpellReplacement]): bool = {
    val selectedIds = source.selected.foldl(Set(), (ids, spell) => ids.union(Set(spell)))
    all {
      replacements.length() > 0,
      not(source.oneReplacement) or replacements.length() == 1,
      replacements.indices().forall(i => {
        val choice = replacements.nth(i)
        all {
          selectedIds.contains(choice.removed),
          source.eligible.contains(choice.added),
          not(selectedIds.contains(choice.added)),
          not(source.alwaysPrepared.contains(choice.added)),
          replacements.indices().forall(j =>
            i == j or (choice.removed != replacements.nth(j).removed and choice.added != replacements.nth(j).added)),
        }
      }),
    }
  }

  pure def settle(source: Preparation, replacements: List[SpellReplacement]): List[str] =
    if (admitted(source, replacements))
      replacements.foldl(source.selected, (selected, choice) =>
        selected.foldl([], (updated, spell) =>
          updated.append(if (spell == choice.removed) choice.added else spell)))
    else source.selected
}
