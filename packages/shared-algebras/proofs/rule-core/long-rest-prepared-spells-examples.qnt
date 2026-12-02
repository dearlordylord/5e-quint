// RAW: SRD 5.2.1 classes.md:2195-2199, 3505-3509, 4410-4412, 5635-5639, 6404-6408, 6416 and spells.md:67-69.
module longRestPreparedSpellsExamples {
  import longRestPreparedSpells.* from "./long-rest-prepared-spells"

  pure val one: Preparation = {
    selected: List("first", "second", "third"),
    eligible: Set("first", "second", "third", "fourth", "fifth", "grant"),
    alwaysPrepared: Set("grant"),
    oneReplacement: true,
  }
  pure val anyCount = { ...one, oneReplacement: false }
  pure val first = { removed: "first", added: "fourth" }
  pure val second = { removed: "second", added: "fifth" }

  run oneReplacementVersusAny = {
    assert(admitted(one, List(first)))
      .then(assert(not(admitted(one, List(second, first)))))
      .then(assert(settle(one, List(second, first)) == one.selected))
      .then(assert(settle(anyCount, List(second, first)) == List("fourth", "fifth", "third")))
  }

  run requiresEligibleAdditionAndSelectedRemoval = {
    assert(not(admitted(one, List({ ...first, added: "notEligible" }))))
      .then(assert(not(admitted(one, List({ ...first, removed: "notSelected" })))))
      .then(assert(not(admitted(one, List({ ...first, added: "second" })))))
      .then(assert(not(admitted(anyCount, List(first, { ...second, added: first.added })))))
      .then(assert(not(admitted(anyCount, List(first, { ...second, removed: first.removed })))))
      .then(assert(not(admitted(anyCount, List()))))
  }

  run alwaysPreparedIsSeparateFromSelectedPositions = {
    assert(not(admitted(one, List({ ...first, added: "grant" }))))
      .then(assert(not(admitted(one, List({ ...first, removed: "grant" })))))
      .then(assert(settle(one, List({ ...first, added: "grant" })) == one.selected))
      .then(assert(settle({ ...one, alwaysPrepared: Set("first", "grant") }, List(second)) == List("first", "fifth", "third")))
  }
}
