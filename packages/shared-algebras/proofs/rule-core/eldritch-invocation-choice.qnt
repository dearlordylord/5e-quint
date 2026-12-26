// KERNEL-COVERAGE: qnt-owner CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.eldritch-invocation-choice
module eldritch_invocation_choice {
  // SRD 5.2.1 classes.md:8966: "If an invocation has a prerequisite, you must meet
  // it to learn that invocation."
  // classes.md:9044 (Agonizing Blast) and the other Repeatable invocations:
  // "Each time you do so, choose a different eligible cantrip" or Origin feat.
  type InvocationOption = {
    minimumLevel: int,
    requiredInvocations: Set[int],
    // Empty when the invocation is not Repeatable.
    repeatChoices: Set[int],
  }

  // What the invocation is tied to: a cantrip or an Origin feat, when Repeatable.
  type InvocationTie = NoTie | TiedTo(int)

  type Invocation = { id: int, tie: InvocationTie }

  type InvocationReplacement =
    | KeepInvocations
    | ReplaceInvocation({ removed: Invocation, added: Invocation })

  type InvocationResult =
    | InvocationsAccepted(Set[Invocation])
    | InvocationsRejected

  // classes.md:8759-8949, Eldritch Invocations column of the Warlock Features
  // table.
  pure val invocationsByLevel: List[int] =
    [1, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10]

  pure def invocationCount(warlockLevel: int): int = invocationsByLevel.nth(warlockLevel - 1)

  pure def tieFits(option: InvocationOption, tie: InvocationTie): bool =
    match tie {
      | NoTie => option.repeatChoices == Set()
      | TiedTo(choice) => option.repeatChoices.contains(choice)
    }

  pure def qualifies(options: int -> InvocationOption, warlockLevel: int, known: Set[Invocation], invocation: Invocation): bool = all {
    options.keys().contains(invocation.id),
    warlockLevel >= options.get(invocation.id).minimumLevel,
    options.get(invocation.id).requiredInvocations.subseteq(known.map(other => other.id)),
    tieFits(options.get(invocation.id), invocation.tie),
  }

  // classes.md:8968: "Whenever you gain a Warlock level, you can replace one of
  // your invocations with another one for which you qualify. You can't replace an
  // invocation if it's a prerequisite for another invocation that you have."
  pure def canReplaceInvocation(
    options: int -> InvocationOption,
    held: Set[Invocation],
    removed: Invocation,
    added: Invocation,
  ): bool = all {
    held.contains(removed),
    not(held.contains(added)),
    held.exclude(Set(removed)).forall(other =>
      not(options.get(other.id).requiredInvocations.contains(removed.id))),
  }

  // classes.md:8970: the gains bring the number to the one in the table.
  // classes.md:8972: "You can't pick the same invocation more than once unless its
  // description says otherwise." Two ties of one Repeatable invocation differ, so
  // a repeated pick shows as a smaller set.
  pure def gainInvocations(
    options: int -> InvocationOption,
    warlockLevel: int,
    held: Set[Invocation],
    gained: List[Invocation],
    replacement: InvocationReplacement,
  ): InvocationResult = {
    val replacementAllowed = match replacement {
      | KeepInvocations => true
      | ReplaceInvocation(change) => canReplaceInvocation(options, held, change.removed, change.added)
    }
    val kept = match replacement {
      | KeepInvocations => held
      | ReplaceInvocation(change) => held.exclude(Set(change.removed)).union(Set(change.added))
    }
    val known = gained.foldl(kept, (picked, invocation) => picked.union(Set(invocation)))
    if (all {
      replacementAllowed,
      held.size() + gained.length() == invocationCount(warlockLevel),
      known.size() == held.size() + gained.length(),
      known.forall(invocation => qualifies(options, warlockLevel, known, invocation)),
    })
      InvocationsAccepted(known)
    else
      InvocationsRejected
  }
}
