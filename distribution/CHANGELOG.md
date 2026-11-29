# Release notes

## 0.2.0 — unreleased

- Support level-6 Warlock Fiend Patron Dark One's Own Luck: any ability
  check or saving throw, a Death Saving Throw included and one that succeeds
  too, offers the roller's 1d10 once its rerolls are decided, alongside the
  other added dice, and each use is spent when the die is added
  (ASSUMPTIONS.md A78). Dark One's Own Luck is authored in a new Surface
  family, `d20_test_feature_die`, which names the tests it adds to, whether
  it is offered only on a failed one (`failed_d20_test`) or on any
  (`d20_test`), and spends a linked resource or the feature's own uses.
  Tactical Mind keeps its published `failed_ability_check_resource_boost`
  shape, and Battle reads both as one D20 Test feature die. Battle holes and
  fills rename `failedAbilityCheckResourceBoosts` to `d20TestFeatureDice` and
  the effect kind `failed_ability_check_resource_boost` to
  `d20_test_feature_die`; saving throw and Death Saving Throw holes offer it
  too.

- Careful Spell grants automatic success on the spell's saving throw even
  when a condition would cause automatic failure. The saving throw hole lists
  protected creatures in `targetAutomaticSuccesses`. Submit their outcomes
  with `succeeded: true` and `withoutRoll: true`.

- Start the battle's opening turn like every other turn, so the first
  participant gets its start-of-turn effects, such as a Death Saving Throw at
  0 Hit Points or Heroic Warrior's Heroic Inspiration. When that start needs a
  roll or choice, the battle opens with Start Turn as its only Act and a
  `turnStart` pending procedure; MCP exposes it as `start_turn`. Hosts that
  admit initial companions use `startBattleWithCompanionRoster`, replacing
  `composeBattleCompanionRoster`; it completes the roster before opening the turn. `finishInitialInitiativeSetup` now returns a `Result`.

- Expose the required spell-area input shape and explicit object facts in Battle
  requests. Retain invalid requests for correction, and add safe cancellation of
  unanswered action selections without reverting committed effects.
- Admit requested reduction dice with named MCP Reaction modifiers while keeping
  other Reactions on their staged input workflow. Clarify checkpoint-based Battle
  narration and map status.
- Preserve bounded tool names and rejection diagnostics through Play Session
  responses without logging arguments, session identifiers, or result prose.

- Rename the MCP character-choice tools to `get_character_creation_choices` and
  `apply_character_creation_choices`; update workflow instructions and display
  names without changing character-creation behavior.

- Support level-7 Barbarian Feral Instinct and Instinctive Pounce through character
  creation and battle handoff. Query selected Initiative Advantage before rolling;
  entering Rage can optionally move half current Speed through ordinary movement,
  Opportunity Attack, and movement-hazard resolution.

- Extend character creation and level gains with source-scoped repeated feat
  choices, College of Lore skill and spell choices, and additional Fighting Style
  selection. Retain the original grant when replacing a Fighting Style.
- Add Bardic Inspiration recovery through Short Rests and Spell Slots, Wizard
  prepared-spell replacement after Short Rests, and Hunter mark knowledge and
  selected attack defenses through the existing sheet and battle APIs.

- Publish the breaking Battle frontier contract: ordinary hole results expose
  the `replaySubject` that must be replayed and a required `pendingProcedure`.
  Turn-boundary procedures identify their ending actor, source turn, and
  requested occurrence, including incoming Death Saving Throw metadata.
- Extend the packed SDK and MCP consumers to exercise the public frontier
  contract through the character and Stat Block battle paths.

## 0.1.3

- Tighten battle lifecycle, attack-outcome, and saving-throw roll-mode
  contracts, including canonical death-save and hit-point transitions, and
  derive multiple D20 selection from its roll mode and faces.
- Harden surface trace IDs, accumulate and finalize dependency traces through a
  typed Result before rendering, and validate MCP character/session projections
  at the public boundaries.

## 0.1.2

- Release the current SDK and MCP packages.

## Unreleased

- Explain the MCP player experience, client setup, and local session limits in
  the package README, and correct the example pin to published version 0.1.1.

## 0.1.1

- Add npm discovery keywords to the SDK and MCP packages.

## 0.1.0 — unreleased

- Package the existing SRD runtime APIs as `@dearlordylord/dnd-sdk`, with ESM
  JavaScript and TypeScript declarations.
- Package the existing stdio server as `@dearlordylord/dnd-mcp` with the
  `dnd-mcp` executable.
- Add isolated packed-consumer verification and a shared-repository release
  command. Existing rule-support limits remain unchanged.
