# Battle Runtime Architecture Graph

This is a data-flow map of the `@dnd/battle-runtime` reducer. It owns the
battle protocol for package callers: initialize combatants, discover battle
subjects, replay caller fills, resolve state transitions, and expose snapshots.

`@dnd/battle-runtime` is the semantic authority for Unit/StatBlock-backed battle
behavior. Its QNT authority is distributed: generic SRD procedure semantics live
in shared rule-core QNT algebras, focused runtime slices project those
facts into battle reducer protocol, and focused MBT/proof witnesses connect the
modeled obligations to TypeScript behavior. There is no current package-local
full-shell aggregation spec; focused specs import the narrower modules they use
directly.

Within the TypeScript reducer, `battle-reducer/dispatcher.ts` owns admitted
subject selection and the exhaustive typed-procedure dispatch table; procedure
algorithms remain in their focused owners. It delegates replay execution to
`battle-reducer/replay-continuation.ts`. That replay owner reconstructs the
recorded fill prefix and submitted suffix, resumes ordinary and stored-glyph
procedures, and restores replay frames when more holes remain. Mechanical
equality for continuation fills is owned by
`battle-reducer/battle-fill-equality.ts`, so replay, reroll, and continuation
callers share one comparison algorithm.
Triggered Reaction spells are executed by
`battle-reducer/triggered-reaction-spell-procedures.ts`; Falling, Feather Fall
landing, and fly-speed cleanup are executed by
`battle-reducer/environmental-fall-procedures.ts`. The dispatcher selects and
delegates these admitted procedures without owning their staged algorithms.
The central check of D20 Test reroll decisions on ability checks and saving
throws (natural-1 rerolls and Heroic Inspiration), the re-asked holes, and the
Heroic Inspiration spend are owned by `battle-reducer/d20-test-reroll-fills.ts`,
which receives the post-D20 prefix-resolution operation as a closed capability. Spells cast
with the Bonus Action taken as a weapon attack hits are uses in the hit's
order: `battle-reducer/attack-hit-bonus-action-spell-caster.ts` offers them
when the attacker and the spell's trigger admit them. The spells whose damage
joins a weapon attack's (Divine, Searing, and Shining Smite) are uses at the
hit's damage: `battle-reducer/attack-hit-damage-spells.ts` runs their casting
at the hit (the table's Reaction facts, the Counterspell window, the post-cast
Readied window, and the countered replay), and
`battle-reducer/spell-procedure-profiles/attack-hit-damage-spell-casts.ts`
spends their resources and applies their effects. The spell that acts on the
creature hit (Ensnaring Strike) is a use of its own in the order:
`battle-reducer/attack-hit-effect-spells.ts` runs its casting the same way,
with the target's save between the casting's windows, and
`battle-reducer/spell-procedure-profiles/attack-hit-effect-spell-casts.ts`
spends its resources and applies its condition;
`battle-reducer/attack-hit-spell-cast-countered.ts` resumes either kind's
countered casting before or after the attack's damage.
Levitate altitude and self-transformation controls live in
`battle-reducer/active-spell-control-procedures.ts`; Fog Cloud, Cloudkill, and
Warding Bond cleanup commands live in
`battle-reducer/spell-effect-cleanup-procedures.ts`; creature-type protection
save, condition, and possession procedures live in
`battle-reducer/protection-charm-procedures.ts`.

Standard-action, Magic Action, Bonus Action, unit-feature, Wild Shape,
familiar-attack, and held-weapon activation eligibility is projected
exhaustively by `battle-reducer/action-eligibility.ts`. Escape
Grapple discovery, stale-subject eligibility, and execution share the typed spend operation in
`battle-reducer/action-resource-kinds.ts`, so an Extra Attack or Stat Block
Multiattack resource cannot be mistaken for the creature's Action.

Voluntary Concentration ending is resolved by
`battle-reducer/concentration-procedures.ts`. Persistent-area appearance-save
turn admission is owned alongside those procedures in
`battle-reducer/persistent-spatial-spell-procedures.ts`.

`battle-reducer/reducer-route.ts` composes route candidates through the typed
protocol in `battle-reducer/reducer-route-protocol.ts` and
`battle-reducer/reducer-route-composition.ts`; the composer alone owns terminal
and composable first-applicable precedence. `attack-routes.ts` owns weapon,
creature, and general battle-action routes; `combatant-lifecycle-routes.ts`
owns zero-Hit-Point stabilization, death saves, Concentration teardown, and Hit
Point restoration routes; `compelled-behavior-routes.ts` owns Command effect projection;
`spell-defense-routes.ts` owns defensive armor, warding, and spell-attack
routes; and `effect-lifecycle-routes.ts` owns repeat-save, roll-modifier,
damage-reduction, and scalar-effect lifecycle routes. Companion lifecycle,
feature actions, spatial effects, marked-damage riders,
condition-immunity/temporary-HP lifecycle, and protection/charm behavior live
in their corresponding focused `*-routes.ts` owners, alongside the movement,
weapon-hosted spell, after-hit spell, metamagic, reaction-spell,
spell-invocation, Wild Shape, and passive-projection owners. Route families
return terminal or composable results explicitly rather than relying on callers
to remember short-circuit rules.

Interrupt windows are split by lifecycle responsibility. Opening and discovery
belong to `battle-reducer/interrupt-execution.ts`; decision admission, Reaction
resource spending, active interrupt re-entry, responder progression, checkpoint
closure, and continuation resumption belong to
`battle-reducer/interrupt-lifecycle.ts`. The lifecycle owner exposes an opaque
execution capability so the dispatcher supplies admitted subject resolution and
continuation resumption without recreating lifecycle state or introducing a
reverse module dependency.
`battle-reducer/interrupt-route-projection.ts` owns route events for interrupt
resolution, creature-fall windows, and Feather Fall landing.
`battle-reducer/interrupt-continuation.ts` owns the replay-versus-non-replay
choice, active continuation-frame selection, and the sequencing of every
non-replay continuation variant. The dispatcher supplies its closed replay and
attack-resolution capabilities, then delegates continuation resolution through
that single typed owner.

Find Familiar lifecycle, reappearance, shared-senses, and touch-delivery
procedures belong to `battle-reducer/companion-lifecycle-procedures.ts`. Touch
delivery receives admitted spell resolution as a closed execution capability,
so its connection fact, target-fact translation, spell result, and familiar
Reaction commitment remain one procedure without reversing the dispatcher
dependency. `battle-reducer/spell-reaction-continuation.ts` owns the paired
wrapper subject and original fills used by every spell interrupt producer;
the state-backed replay-continuation route is the authority that tells Find
Familiar its Reaction is already committed, so a caller cannot forge that
state and later holes cannot bypass or double-spend it. Legendary-action window
consumption and closure are centralized in
`battle-reducer/legendary-action-window.ts` for every delegated procedure.
The authored Stat Block lookup needed for familiar reappearance is owned by
`find-familiar-stat-block-catalog.ts`; admission and presentation consume this
narrow capability, while runtime state retains projected source-free execution
facts and the presentation companion separately.
Druid Wild Shape follows the same boundary: the authored form projection stays
at admission/presentation, and source-free known-form facts live in
`druid-wild-shape-known-form-runtime.ts` for execution consumers.

Post-cast persistent spatial spell procedures are owned by
`battle-reducer/persistent-spatial-spell-procedures.ts`. It owns the admitted
command boundary and the spell-specific cleanup, direction-change, reposition,
and ram flows for Grease, Web, Sleet Storm, Gust of Wind, Flaming Sphere, and
Moonbeam. The dispatcher delegates the family as one unit;
`battle-reducer/persistent-area-save-damage.ts` binds each Cloudkill or Insect
Plague subject to its trigger, holes, effect, fill parsing, and per-turn marking
behavior as one typed procedure, so their shared save/damage replay algorithm
has one owner.
Turn-boundary orchestration remains in `turn-boundary-lifecycle.ts`, while
distance-triggered Spike Growth damage remains part of movement resolution.
`battle-reducer/persistent-spatial-spell-discovery.ts` owns the active-effect
vocabulary and hole/projection construction shared with `discoverBattleActs`;
procedure-only staged holes remain local to the execution owner.

Command follow-ups are owned by `battle-reducer/compelled-behavior-procedures.ts`, which
keeps pending-effect admission, Grovel/Drop resolution, Approach/Flee movement
continuations, and their End Turn sequencing behind one interface.
`battle-reducer/compelled-behavior-halt.ts` owns Halt's turn-start resource/movement
projection and its exhaustive stale-subject suppression classification.
`battle-reducer/compelled-behavior-discovery.ts` owns the pending-effect query
and Drop hole projection shared with battle discovery. Voluntary, granted, and
spell-constrained movement is owned by `battle-reducer/movement-procedures.ts`;
its single parser owns movement-mode selection and cost/witness validation,
while Spike Growth remains inseparable from post-movement effects. Turn
advancement and ordered start/end-turn effect processing remain in
`battle-reducer/turn-boundary-lifecycle.ts`.
`battle-reducer/turn-boundary-hole-frontier.ts` owns the named save-before-
damage and end-before-start hole precedence used by that lifecycle; callers
pass `ResolvedTurnBoundaryFills` by field rather than positional convention.

Keep battle-runtime integration vocabulary such as `Actor`, `Combatant`,
`BattleState`, `ActiveEffect`, `Hole`, and replay variants in battle-runtime QNT
model modules, starting with
`battle-runtime-model.qnt`, and let focused specs direct-import those modules
when they need the moved names. Domain behavior helpers can live in narrower
QNT modules, such as `battle-runtime-find-familiar.qnt`,
`battle-runtime-light.qnt`, `battle-runtime-light-emitters.qnt`,
`battle-runtime-light-spell-lifecycle.qnt`, and
`battle-runtime-light-spell-attacks.qnt`, and
`battle-runtime-creature-type-protection.qnt`,
`battle-runtime-armor-class.qnt`,
`battle-runtime-armor-spell-resolution.qnt`, `battle-runtime-thaumaturgy.qnt`,
and `battle-runtime-bardic-inspiration.qnt`, and `battle-runtime-hit-points.qnt`,
`battle-runtime-turn-order.qnt`, and `battle-runtime-damage-type-adjustment.qnt`,
`battle-runtime-spell-cast-resources.qnt`,
`battle-runtime-spell-attack-facts.qnt`,
`battle-runtime-spell-attack-direct-resolution.qnt`, and
`battle-runtime-chained-spell-attack.qnt`, and
`battle-runtime-save-gated-facts.qnt`,
`battle-runtime-save-gated-damage-resolution.qnt`,
`battle-runtime-marked-riders.qnt`, and
`battle-runtime-marked-spells.qnt`,
`battle-runtime-reaction-window.qnt`, `battle-runtime-concentration.qnt`,
`battle-runtime-actor-combatants.qnt`, and
`battle-runtime-sanctuary.qnt`, `battle-runtime-invisibility.qnt`,
`battle-runtime-target-action-effect-early-end.qnt`,
`battle-runtime-hellish-rebuke-reaction.qnt`,
`battle-runtime-opportunity-attack.qnt`,
`battle-runtime-fighter-rage-resistances.qnt`,
`battle-runtime-feather-fall.qnt`, and
`battle-runtime-jump-movement.qnt`, and
`battle-runtime-weapon-hit-spell-riders.qnt`,
`battle-runtime-weapon-hit-turn-effects.qnt`, and
`battle-runtime-fighter-ongoing-features.qnt`, and
`battle-runtime-timed-effects.qnt`, and
`battle-runtime-attack-facts.qnt`, `battle-runtime-hidden.qnt`, and
`battle-runtime-movement.qnt`, and
`battle-runtime-restoration-and-buffs.qnt`, and
`battle-runtime-sleep-hideous-laughter.qnt`, and
`battle-runtime-turn-advancement.qnt`, and
`battle-runtime-command-next-turn.qnt`,
`battle-runtime-command-control-next-turn.qnt`,
`battle-runtime-command-movement-next-turn.qnt`,
`battle-runtime-grease-ground-hazard.qnt`,
`battle-runtime-web-restraint-area-hazard.qnt`,
`battle-runtime-spike-growth-movement-hazard.qnt`,
`battle-runtime-sleet-storm-area-hazard.qnt`,
`battle-runtime-persistent-area-core.qnt`,
`battle-runtime-magical-darkness-point-origin.qnt`, and
the focused `battle-runtime-flaming-sphere-*.qnt` and
`battle-runtime-moonbeam-*.qnt` semantic families, and
`battle-runtime-weapon-attacks.qnt`, when the split follows SRD language and
avoids duplicate state names or compatibility-wrapper churn.
Package-local `battle-runtime-*-tests.qnt` files group QNT self-tests by domain
so test context can be loaded without treating one battle shell as the
architectural center.
The opt-in proof lane (`test:qnt-proofs`) discovers every `run`-block `.qnt` by
content and runs each as its own bounded `quint test`, so a runaway proof fails
that one module instead of hanging the suite (see CLAUDE.md "QNT proof lane").
`check:qnt-proof-closure` discovers that same root set and caps replacement
closures at 60 counted files and 12,500 physical lines. Import-free vocabulary
leaves are excluded only from the file count; established larger integration
proofs have non-growing executable ceilings.

The promoted MBT strategy is selective. MBT proves reducer facts after Surface
decode/projection; it must not enumerate all Surface-authored content multiplied
by all battle states. Shared reducer algebras remain covered by modular MBT,
broad Surface/Unit/StatBlock catalog coverage defaults to table-driven contract
tests, and integrated battle-runtime MBT is reserved for small semantic
algebras and selected high-risk public reducer verticals. The first selected
integrated candidate is Fighter weapon Attack against a Skeleton Stat Block
target through `discoverBattleActs`, `resolveBattleSubject`, and
`snapshotBattle`.

Reducer extension follows SRD procedure families, not authored names. Surface
records and retained origin data select supported procedures; support gates
reject unsupported authored shapes before reducer replay. Production support
gates must classify Surface mechanics, not hard-code concrete Unit ids, Spell
ids, Stat Block ids, feature names, monster names, or authored slugs as semantic
switches. Add reducer state or a new `BattleSubject` only for a reusable
procedure family such as a timing window, resource protocol, target/save flow,
interrupt/Reaction flow, persistent effect, movement procedure, or other durable
transition. Do not add one branch per Unit, spell, feature, monster action, or
slug, and do not reintroduce projected executable vocabulary.

## System Graph

```mermaid
flowchart TD
  CharacterBuild["Character Build + selected Unit refs<br/>owner: composition layer<br/>why: finalized PC facts enter battle without importing character creation"]
  StatBlock["StatBlockRecord<br/>owner: @dnd/surface catalog/composition<br/>why: monster/NPC authored facts enter battle without Core catalogs"]
  Init["BattleCreatureInit[]<br/>input to startBattle; includes caller-supplied Initiative scores<br/>why: one-time battle initialization boundary<br/>without: battle would import source package state directly"]
  State["BattleState<br/>data: battle id, initiative, combatants, current-turn resources<br/>why: durable non-spatial legality/replay input<br/>without: discovery and resolution would not share one combat snapshot"]
  Creature["BattleCreatureState<br/>data: HP, temp HP, AC state, conditions, zero-HP lifecycle, origin<br/>why: shared combat view for Character-derived and Stat Block-derived creatures<br/>without: runtime branches on source objects instead of combat facts"]
  Origin["origin<br/>data: Character or Stat Block origin facts retained for supported act discovery<br/>why: source attribution without a second executable content language<br/>without: battle either loses selected capability facts or imports source package state"]
  MonsterResources["StatBlockMutableResourceState<br/>source: mutable execution facts for projected Stat Block controls<br/>data: remaining X/Day uses, unavailable Recharge parts, Legendary Action uses remaining<br/>why: monster resources are execution state, not Unit facts"]
  ArmorClass["ArmorClassState helpers<br/>input: combatant.armorClass<br/>success: current Armor Class<br/>why: attack rolls compare against derived AC without storing a duplicate scalar"]
  ActionEconomy["action-economy-algebra<br/>input: BattleTurnResources<br/>success: can spend/spend/reset action resources<br/>why: one turn-resource model; no scalar action quota"]
  AttackRoll["attack-roll-algebra<br/>input: AttackRollResult + Armor Class<br/>success: SRD natural 1/20 and AC hit fact<br/>why: one d20 attack-roll adjudication path"]
  RuntimeDice["runtime-dice-algebra<br/>input: rolled dice groups + weapon damage dice expression<br/>success: validated dice count/range facts<br/>why: one dice-roll validation path"]
  Discover["discoverBattleActs(state)<br/>success: AvailableBattleAct[] = subject + label + summary + initial holes<br/>why: public act discovery API<br/>without: callers duplicate legality checks"]
  Subject["BattleSubject<br/>action.attack, pactOfTheChainFamiliarAttack, action.multiattack, generic combat actions, actionSpell, unitFeature, or runtimeCommand movement/turn/reaction/Command follow-up commands<br/>why: stable caller-selected replay key, including turn-start Death Saving Throw and Command Drop fills"]
  FillSession["caller-owned BattleFill[]<br/>data: accumulated answers for a selected subject<br/>why: replay-from-root input<br/>without: partially answered forms become durable battle state"]
  Resolve["resolveBattleSubject(state, subject, fills)<br/>success: resolved next BattleState<br/>continuation: needsHoles<br/>invalid: stale subject, wrong actor, bad fill, unsupported subject/shape<br/>why: top-level replay/refill dispatcher"]
  EndTurn["End Turn resolution<br/>success: next initiative actor + reset turn action economy<br/>why: runtime command for turn advancement"]
  CommandDrop["Command Drop follow-up<br/>input: canonical Character selected-loadout held objects or heldObjectFacts fill<br/>success: droppedObjects outcomes + pending effect cleanup + target End Turn<br/>why: Drop needs table/object facts without storing duplicate inventory"]
  CommandApproach["Command Approach follow-up<br/>input: Movement fill with caller-supplied route/proximity facts<br/>success: Movement spend + pending effect cleanup; target End Turn only if within 5 ft<br/>why: Approach needs table route facts without storing pathfinding state"]
  CommandFlee["Command Flee follow-up<br/>input: Movement fill with caller-supplied fastest-available moving-away facts<br/>success: full selected Movement spend + pending effect cleanup + target End Turn<br/>why: Flee needs table route facts while Opportunity Attacks stay derived from actual movement"]
  Support["support gates/readers<br/>success: authored shape selects a supported procedure family<br/>invalid: unsupported authored shape fails before reducer replay"]
  AttackOption["supported Attack action option<br/>source: character selected weapon or projected Stat Block attack<br/>why: attack bonus, damage, reach, normal/long range, and attack identity derive from admitted inputs"]
  MonsterControl["monster control resources<br/>success: spend X/Day or Recharge; discover Legendary Actions after another turn; refresh Legendary Actions and recharge rolls at start turn; pending Multiattack dispatches expose matching dispatch attacks, Movement, and End Turn<br/>why: reusable Stat Block limited-use protocol"]
  UnitFeature["Unit feature activation/passive support<br/>source: retained Unit + runtime use-count, turn-resource, spell-access grant, or support-profile state<br/>success: Action Surge grants one non-Magic action; Second Wind spends Bonus Action and heals; Innate Sorcery records a one-minute active window and projects active Sorcerer spell DC/attack benefits; Favored Enemy grants feature-prepared Hunter's Mark plus a retained Long Rest free-cast resource; Defense admits a passive Armor Class bonus profile; Savage Attacker chooses weapon damage dice"]
  SpellAct["spell act<br/>source: retained Spell Records + runtime Spell Slot/class-feature/invocation spell-access/effect state<br/>success: action-time spells consume Magic action; Magic Missile allocates darts and spends the selected slot; Armor of Shadows casts self-targeted Mage Armor with no Spell Slot through the persistent armor procedure; Eldritch Mind projects Advantage only onto damage-triggered Concentration maintenance Saving Throw holes; Favored Enemy casts Hunter's Mark through classFeatureFreeCastSpellInvocationRef without touching Spell Slots when free uses remain, otherwise the same spell can use ordinary slot invocation; Hex records Necrotic marked damage, the cast-time chosen ability, matching Ability Check Disadvantage, transfer after 0 HP, and slot-scaled Concentration duration; direct healing spells restore selected targets, including Mass Cure Wounds point-origin Sphere choices; Spare the Dying makes zero-HP non-dead Character Build targets Stable through death-save lifecycle state; Shield, Hellish Rebuke, and Feather Fall spend Reaction + slot from trigger windows; Feather Fall stores per-target mitigation and resolves caller-supplied landings as cleanup plus fall-damage/Falling-Prone prevention outcomes; Expeditious Retreat spends Bonus Action + slot, immediately resolves Dash, and stores concentration-owned Bonus Action Dash permission; Ray of Frost records Speed effect; Shocking Grasp denies Opportunity Attacks; True Strike hosts proficient weapon attack replay with spellcasting ability and Radiant cantrip damage; Eldritch Blast resolves character-level beams with independent creature-or-object targets, attack rolls, and Force damage; Guiding Bolt, Ray of Sickness, Vicious Mockery, and Sleep record source-owned timed attack-roll/condition/lifecycle riders; Grease records a timed ground hazard whose entry saves are caller-triggered from table area membership and whose end-turn saves resolve through End Turn; Animal Friendship, Ensnaring Strike, and Protection from Evil and Good record source-owned condition/protection effects; Searing Smite records source-owned timed burn damage plus Constitution save-to-end; Poison Spray, Starry Wisp, Sacred Flame, Acid Splash, Inflict Wounds, and Dissonant Whispers apply admitted spell damage; Chill Touch applies melee spell attack damage and blocks target Hit Point regain until the caster's next turn ends; Dissonant Whispers failed saves can spend target Reaction for caller-supplied movement and table-supplied Opportunity Attack threats; creature-or-object spell attacks consume caller-supplied object range, Armor Class, and damage disposition facts"]
  AttackReplay["Attack replay<br/>subject carries attack name; needs target -> attack roll -> damage on hit<br/>success: miss spends action, hit applies damage then spends action<br/>why: staged holes match the SRD attack sequence without a second attack IR"]
  Damage["apply HP damage<br/>success: temp HP absorbed first, HP clamped at 0, zero-HP lifecycle or melee Knock Out applied<br/>why: one HP mutation boundary"]
  Hidden["Hidden state<br/>source: Hide/Search procedure<br/>data: discovery DC<br/>why: battle-owned execution fact for Invisible projection, Search, and reveal triggers"]
  Snapshot["snapshotBattle(state)<br/>success: JSON-friendly read model<br/>why: callers do not depend on internal Map state"]

  CharacterBuild --> Init
  StatBlock --> Init
  Init --> State --> Creature
  Creature --> Origin
  Origin --> MonsterResources
  Creature --> ArmorClass
  State --> ActionEconomy
  State --> Discover --> Subject
  State --> Snapshot
  State --> Resolve
  Subject --> Resolve
  FillSession --> Resolve
  Resolve -->|runtimeCommand.endTurn| EndTurn --> State
  Resolve -->|runtimeCommand.commandDrop| CommandDrop --> EndTurn
  Resolve -->|runtimeCommand.commandApproach| CommandApproach --> EndTurn
  Resolve --> Support
  Support -->|action.attack| AttackOption --> AttackReplay
  MonsterResources --> MonsterControl --> AttackReplay
  Support -->|unitFeature| UnitFeature --> State
  Support -->|actionSpell| SpellAct --> Damage
  AttackReplay --> AttackRoll
  AttackReplay --> RuntimeDice
  AttackReplay --> Damage --> State
  Resolve -->|action.hide / action.search / bonusAction.hide| Hidden --> State
  ArmorClass --> AttackRoll
  ActionEconomy --> Discover
  ActionEconomy --> AttackReplay

  classDef implemented fill:#eef6ff,stroke:#2563eb,color:#172554;
  class CharacterBuild,StatBlock,Init,State,Creature,Origin,MonsterResources,ArmorClass,ActionEconomy,AttackRoll,RuntimeDice,Discover,Subject,FillSession,Resolve,EndTurn,CommandDrop,CommandApproach,Support,AttackOption,MonsterControl,AttackReplay,UnitFeature,SpellAct,Damage,Snapshot implemented;
```

## Interpretation Graph

```mermaid
flowchart TD
  Subject["BattleSubject<br/>action.attack, action.multiattack, actionSpell, unitFeature, runtimeCommand.endTurn, or source-owned Command follow-up"]
  CurrentActor["actorId === currentActing(state.initiative)<br/>success: continue<br/>failure: invalid wrongActor<br/>why: subject legality is turn-local"]
  EndTurn["runtimeCommand.endTurn<br/>success: resolved next turn; asks for start-turn Death Saving Throw, recharge, or spell-condition damage fills when needed<br/>invalid: wrong actor, stale fills, or fills that do not match requested holes"]
  CommandDrop["runtimeCommand.commandDrop<br/>success: consumes canonical held-object facts or heldObjectFacts fill, emits droppedObjects, then resolves End Turn<br/>invalid: stale pending Command, duplicate object ids, or mismatched fills"]
  CommandApproach["runtimeCommand.commandApproach<br/>success: consumes Movement route/proximity facts, spends Movement, clears pending Command, conditionally resolves End Turn<br/>invalid: stale pending Command, missing route fact, or mismatched fills"]
  Attack["action.attack + attackName<br/>success: staged target/roll/damage replay<br/>invalid: actor missing, unsupported shape, no action resource, bad fills"]
  UnitFeature["unitFeature<br/>success: spend retained feature resource, record an ongoing occurrence, or grant Bardic Inspiration dice<br/>invalid: no use remains, no Bonus Action, or already used this turn"]
  Magic["actionSpell + spellId<br/>success: staged action-time spell replay via Magic action, including supported attack, save, damage, mixed attack-plus-burst, scalar buff, and creature-type protection/charm spells<br/>invalid: unsupported spell shape, no Magic action, no slot for prepared spell"]
  AttackOption["supported Attack action option<br/>source: BattleCreatureState.origin character weapon or projected Stat Block attack<br/>why: selected attack identity and source-free damage facts stay coupled"]
  Target["target choice<br/>caller/table supplies spatially legal target using authored reach/range metadata; ranged facts carry normal or long range band<br/>needsHoles until caller selects a combatant"]
  Roll["attack roll<br/>needsHoles until caller supplies AttackRollResult"]
  AfterRoll["attackRollAfterRollDecisions<br/>asks the roll again for its rerolls, then, while it misses the AC as it stands, for a held Bardic Inspiration die<br/>invalid: a decision out of order, without its source, or on a hit"]
  HitCheck["attackRollHits(roll that stands, target AC)<br/>hit: ask/apply damage<br/>miss: spend action"]
  DamageHole["damage roll<br/>needsHoles only after a hit"]
  Apply["apply damage + spend action<br/>success: resolved next BattleState"]

  Subject --> CurrentActor
  CurrentActor --> EndTurn
  CurrentActor --> CommandDrop --> EndTurn
  CurrentActor --> CommandApproach --> EndTurn
  CurrentActor --> Attack --> AttackOption --> Target --> Roll --> AfterRoll --> HitCheck
  CurrentActor --> UnitFeature
  CurrentActor --> Magic
  HitCheck -->|hit| DamageHole --> Apply
  HitCheck -->|miss| Apply

  classDef implemented fill:#eef6ff,stroke:#2563eb,color:#172554;
  class Subject,CurrentActor,EndTurn,CommandDrop,CommandApproach,Attack,UnitFeature,AfterRoll,Magic,AttackOption,Target,Roll,HitCheck,DamageHole,Apply implemented;
```

## Implemented Slice Boundaries

- Public subjects include `action.attack` with an authored `attackName`,
  `action.multiattack`, `actionSpell` with a retained Spell Record id,
  `unitFeature` with a retained Unit id, and runtime commands such as
  `runtimeCommand.endTurn` and source-owned Command follow-ups such as
  `runtimeCommand.commandDrop` and `runtimeCommand.commandApproach`. They select reusable runtime procedures; they
  are not a projected executable taxonomy and are not one reducer branch per
  authored slug.
- A held Bardic Inspiration die is added on the D20 Test's own hole: attack
  rolls, ability checks, saving throws and Death Saving Throws are asked again
  with it after their rerolls, while the test as it stands fails. An attack
  roll or an ability check that a Reaction turns into a failure is asked again
  when its subject replays (ASSUMPTIONS.md A70).
- An ability check that stands successful after its after-roll decisions opens
  one `abilityCheckSucceeded` Reaction window per check hole, in the after-roll
  fold every battle ability check passes before its owner reads it. The hole
  first asks the table for each possible reactor's range. A reduction taken
  there is the subject's evidence against the check's hole, and each owner
  reads the check through the same lowered projection as attack rolls.
- Fills are caller/session state, not durable `BattleState`. Command Drop uses
  a `heldObjectFacts` fill only when retained Character loadout facts do not
  already establish the target's held objects; resolved `droppedObjects` are
  outcomes, not durable object-placement or inventory state.
- Reaction decisions are durable state transitions. A `needsHoles` result may
  return a `BattleState` with an `interruptStack`; MCP and other callers must
  store that state before filling the `reactionDecision` hole or any holes for
  the selected reaction procedure. The frame carries its own interrupted
  continuation so callers do not manually resume attacks, spells, saves, or
  after-damage procedures.
- Initiative scores are caller-supplied in `BattleCreatureInit`; this runtime
  orders turns from those scores but does not derive them from Stat Blocks.
- Attack replay uses target, attack-roll, and on-hit damage holes. Authored
  reach/range remains content metadata; the caller/table supplies spatially
  legal targets and the runtime does not store pairwise distances. Ranged target
  facts carry a single selected range band; long range feeds the shared
  Advantage/Disadvantage roll-mode path. Ensnaring Strike helper escapes use a
  table-supplied actor-within-restrained-target-reach fact on the escape check.
- Hide/Search replay is gated by battle-owned Hide prerequisite state: the GM
  adjudicated that the actor is Heavily Obscured or behind enough cover and out
  of enemy line of sight. Successful Hide then records one executable fact, the
  Hide check total as the Search DC. Snapshots project Invisible from that
  state. Search, making an attack roll, and casting a spell with a Verbal
  component clear it.
- Stat Block-derived creatures can be initialized, damaged, and use supported
  named attacks from the source-free execution projection.
- Stat Block-derived control resources are projected once from authored
  `StatBlockRecord` limited-use and Legendary Action fields at admission.
  Mutable X/Day, Recharge, and Legendary Action execution facts live in
  `StatBlockMutableResourceState`; execution uses the projected limits and
  thresholds rather than reading the authored record. No monster control
  resource is inferred from UnitRecord facts.
- Character-derived attacks come from a supported weapon Attack action option
  assembled at the composition boundary.
- Supported melee attack damage can carry the attacker's Knock Out choice into
  the HP mutation boundary. The choice leaves the target at 1 HP with
  Unconscious and explicit Knocked Out state when the damage would otherwise
  reduce positive HP to 0 without Massive Damage; it is not a zero-HP lifecycle
  state.
- Character-derived Action Surge comes from a retained Unit admitted by the
  shared Action Surge support parser plus runtime use-count state. It grants a
  Unit-sourced action resource carrying the authored non-Magic restriction.
- Character-derived Second Wind comes from a retained Unit admitted by the
  support parser for direct self-healing Bonus Action features. It asks for the
  healing roll, spends the turn Bonus Action and retained use-count resource,
  and applies HP healing through the battle HP boundary.
- Character-derived action-time spell acts come from retained Spell Records
  plus runtime Spell Slot, class-feature invocation, and active-effect state.
  `see_invisibility` is the narrow observer-sight case: it stores only a timed
  self effect on the caster, does not remove the target's Invisible condition,
  and leaves object/Ethereal visibility at a table-witness boundary.
  Prepared spells normally spend the selected slot; cantrips do not. Favored
  Enemy adds Hunter's Mark as a feature-prepared spell and can invoke the same
  spell procedure through `classFeatureFreeCastSpellInvocationRef`, spending its
  retained Long Rest resource instead of Spell Slot state while free uses
  remain. `magic_missile` derives dart count from slot level and uses a spell
  target allocation fill for one or several table-legal targets. `ray_of_frost`
  requires both its Cold damage and Speed-reduction rider before discovery.
  `shocking_grasp`, `guiding_bolt`, and
  `ray_of_sickness` use the same spell attack damage path with typed
  source-owned post-damage effects for Opportunity Attack denial, next attack
  roll Advantage against the target, and Poisoned. Save-gate damage spells
  either ask for one creature
  target first, as with `sacred_flame` and `inflict_wounds`, or use a
  table-supplied affected-target outcome hole for admitted areas such as
  `acid_splash`, `burning_hands`, and `color_spray`; damage is requested only
  for targets whose Saving Throw outcome and admitted replacement riders still
  produce damage. `burning_hands` is the self-origin Cone save-for-half branch;
  `color_spray` is the self-origin Cone save-gated condition branch. The table
  supplies affected targets rather than the reducer deriving grid geometry.
  `faerie_fire` uses a non-excluding point-origin Cube affected-target outcome
  hole and stores one concentration-owned outline effect on failed-save
  creatures; that effect drives sight-gated attack-roll Advantage and
  Invisible-benefit denial. Caller-supplied object ids in the same area fill
  store concentration-owned object outlines, and caller-supplied object sight
  facts drive object-target attack-roll Advantage and Invisible-benefit denial
  for those objects. Dim Light remains outside this runtime subset.
  `dissonant_whispers` is a one-creature Wisdom save-for-half branch whose
  failed-save rider spends the target's Reaction when available, accepts a
  caller-supplied safest-route Movement fill, and uses table-supplied movement
  threats to open Opportunity Attack windows. `feather_fall` is a
  falling-trigger Reaction spell from caller-supplied falling and range facts;
  its active effect projects a descent-rate cap, and
  `resolveFallingCreatureMitigationLanding`
  consumes caller-supplied landing facts to remove only the landed target's
  mitigation and return fall-damage plus Falling-Prone prevention outcomes
  without deriving fall distance or geometry. `chromatic_orb` is a separate chained spell attack profile with one
  cast-local damage-type choice, step-scoped target/attack/damage holes,
  duplicate-d8 leap gating, target uniqueness, and previous-target range facts.
  `eldritch_blast` and `scorching_ray` share an independent spell-attack
  sequence profile with one Magic action spend, spell-specific attack count,
  sequence-part creature-or-object target choices, separate attack rolls, and
  per-spell damage on each hit. Eldritch Blast uses character-level beam
  scaling and cantrip access; Scorching Ray uses Spell Slot level ray scaling
  and prepared-spell access.
  `vicious_mockery` adds an attack-roll-only Disadvantage effect on failed
  saves.
  `sleep` has a separate admission profile for caller-supplied point-origin
  5-foot-radius Sphere targets. It asks for Wisdom Saving Throw outcomes only
  for selected creatures that are not automatic successes, derives
  Exhaustion-immunity automatic success from retained Stat Block condition
  immunities, accepts caller-supplied non-sleeper facts as automatic successes,
  and spends the Magic action plus Spell Slot. Failed saves record a typed
  per-target concentration-owned pending lifecycle that applies Incapacitated
  until that target's next end turn; the end-turn command then asks for the
  second Wisdom save and either removes that target's Sleep effect or escalates
  it to concentration-owned Unconscious. Damage from any source or a
  caller-supplied adjacent shake-awake action removes Sleep from one target.
  `animal_friendship` and `charm_person` add the same save-gated condition
  procedure for Beast-target and Humanoid-target Charmed effects. Charm Person
  annotates hostile targets' Wisdom saves with Advantage, and both Charmed
  effects end when the caster or an ally damages the target.
  `protection_from_evil_and_good` adds a concentration protection active effect
  whose attacker creature-type filter feeds attack-roll Disadvantage, prevents
  scoped-creature possession attempts, and prevents scoped-creature Charmed or
  Frightened condition application. Runtime relevant-effect save commands
  project Advantage for new Saving Throws against already-applied possession,
  Charmed, or Frightened effects from scoped creature types; fresh spell-cast
  condition saves are not treated as that boundary.
- Stat Block damage vulnerabilities, resistances, and immunities are read from
  the projected source-free combatant mechanics at the HP mutation boundary.
- Optional attack damage riders are retained feature profiles, not named
  reducer branches. The hit offers each eligible one as a triggered use that
  joins the damage, decided when the damage's turn comes; the damage hole lists
  the riders taken, and once-per-turn rider use is stored in turn resources.
  Sneak Attack is the first admitted profile.
- Optional weapon damage dice choices are retained Unit support profiles, not
  named reducer branches. The hit offers each eligible one as a triggered use
  that joins the damage; the damage hole lists the choices taken, whose fill
  must then give both rolls, and once-per-turn choice use is stored in turn
  resources. Savage Attacker is the first admitted profile.
- Save damage replacement riders are retained feature profiles, not named
  reducer branches. Save-gate damage replay derives the final full, half, or no
  damage result from the single Saving Throw outcome and the admitted profile.
- Supported Stat Block Multiattack entries spend the Attack action, consume the
  first listed attack dispatch, and grant remaining named dispatch attacks from
  the Actions section. While any dispatch remains pending, discovery and replay
  allow only matching dispatch attacks, Movement, and End Turn, which closes
  unspent dispatches. Unsupported conditional on-hit riders are filtered by
  support gates and are not copied into MCP state.
- New authored abilities are data-only when they fit these implemented
  procedure families. Widen readers or support gates when the authored shape is
  legal but unsupported. Add reducer state or QNT/MBT behavior only for a
  reusable SRD procedure family, not for catalog breadth.
- Bonus-action availability is represented in turn resources. Off-Hand Attack,
  prepared Bonus Action healing spells, Expeditious Retreat's immediate Dash
  cast, Second Wind, support-profile-backed Cunning Action Dash/Disengage/Hide,
  and admitted Stat Block Bonus Action options spend the same Bonus Action
  resource while reusing package-owned procedures. Slot-spent
  spell procedures also share a turn-resource fact for the SRD one-Spell-Slot
  per-turn rule. Divine Smite, Searing Smite, and Shining Smite are uses at a
  melee weapon or Unarmed Strike hit's damage, one per hit, offered with the
  hit's other uses on an attack not made with a Bonus Action: taking one casts
  it when the damage's turn comes, opening the Reaction window on its casting
  (Counterspell's) and joining its damage to the attack's unless countered.
  Searing Smite also records timed turn-start Fire damage that ends on the
  target's successful Constitution save. Ensnaring Strike is a use of its own
  in a weapon attack hit's order (one Bonus Action spell per hit, smite or
  not): its casting opens the same Reaction window, then gates Restrained
  behind the target Strength save, records spell-owned turn-start Piercing
  damage, and uses the shared spell-restraint escape action for the target or
  a table-positioned helper.
  True Strike is admitted from an existing
  character proficient weapon attack option, consumes the Magic action, and
  reuses the attack replay lane with spellcasting ability replacement plus
  Radiant cantrip-scaling damage. Off-Hand Attack
  uses the shared attack host Reaction windows before the Bonus Action resource
  is committed for damage replay. Broader generic Bonus Action subjects remain
  future width.
- Pact of the Chain familiar attack is a dedicated subject whose actor is the
  Warlock and whose attack host is the present owned familiar. Discovery and
  resolution require selected Pact access, an available Warlock Attack-action
  attack, a supported familiar Stat Block Actions attack, and a familiar that
  can take Reactions; resolution forgoes one Warlock attack and spends the
  familiar's Reaction while replaying the familiar attack through the shared
  Attack path.
- Focused QNT slices constrain this implemented subset. The old root
  `battle.qnt` monolith was removed from the worktree; it remains historical
  restore material recoverable from git history, not the target for new
  runtime behavior.
- `src/weapon-attack-skeleton.mbt.test.ts` plus
  `battle-runtime-weapon-attack-skeleton.mbt.qnt` targets the public weapon
  Attack reducer path against Skeleton as one focused fixture. It does not
  require MBT for every authored Unit or Stat Block.
- Focused rule-core MBT lanes use one small `.mbt.qnt` spec and one matching
  driver per QCORE family. They project scalar QCORE-observable facts and call
  production reducer entrypoints instead of duplicating reducer logic. The first
  focused lane is `rule-core-movement.mbt.qnt` plus
  `src/rule-core-movement.mbt.test.ts`, covering QCORE7 Movement, Dash,
  Disengage, Stand from Prone, Grapple/Escape/Release, and decline-only
  Opportunity Attack resume against `resolveBattleSubject` and
  `resolveBattleReaction`.

## Relationship To Deleted Correction

Deleted `packages/surface-runtime-correction` material represented earlier
Surface/Unit reducer mechanics. Its remaining facts are preserved here as
restoration pressure, not as active package architecture:

- generic Unit activation for `spell | class_feature` activations with exactly
  one `attack_roll`, `save_gate`, or `direct` phase;
- generic UnitRecord resolution for cantrip attack/save-gate effects, direct
  `heal_hp` with action cost and target-list bounds, and `grant_extra_action`;
- spell-slot and use-count gates;
- generic Surface attachment projection and damage-type hole projection,
  including temporary attachment and damage-type reference fills;
- broader save-gate spell support outside the admitted one-creature,
  point-origin Sphere, self-origin Cone, and primary-target-origin Emanation
  damage profiles.

Future restorations belong in `@dnd/battle-runtime` implementation,
deterministic tests, and focused QNT specs. Restore SRD procedure families
through battle subjects, support gates, battle-owned holes/fills, reducer
state, and focused specs. Do not revive Correction as
the promoted owner, keep a parallel Correction reducer, or reintroduce projected
executable vocabulary.
