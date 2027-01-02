# Release notes

## 0.2.0 — unreleased

- The bolt of a Javelin of Lightning can be thrown at an object or a location, so
  also where no creature is in its Line. `throwWeaponAsBolt` is offered even
  when it can reach nobody, with empty `targetIds` in its `savingThrowOutcome`
  hole. An answer with empty `affectedTargetIds` spends the attack and the bolt
  without a damage roll. The table deals with damage to a target object
  (ASSUMPTIONS A170).
- A released readied Mind Spike or Phantasmal Killer keeps its caster's
  Concentration on the spell when the target fails its save, as when it is cast
  on the caster's turn. Damage to the caster asks for the Concentration save, and
  a failed save ends the spell. If the caster loses Concentration or drops to 0
  Hit Points while the spell is released, the spell deals its damage and then
  ends (ASSUMPTIONS A230).
- Breaking: character creation asks one loadout question for each slot, `armor`,
  `shield` and `weapon`, for every owned item that fits it. The hole id
  `cc:loadout-source:e:<n>:<unit>:s:<slot>` is now `cc:loadout-source:s:<slot>`,
  and the loadout source has no `equipmentUnitId`. The option ids `worn`,
  `wielded` and `wielded_one_handed` are gone: an armor or Shield option is its
  Unit id, a weapon option is `<unit>:one_handed` or `<unit>:two_handed`, and
  `none` (`LOADOUT_EMPTY_OPTION_ID` in the SDK) leaves the slot empty.
  `CharacterCreationSupportProfile` has no `loadoutChoices`. In the SDK,
  `LoadoutSourceKeyText` is `s:<slot>`, and `LoadoutSourceKeyIssue` has no
  `loadoutSourceKeyPrefixMismatch`, `loadoutSourceKeyMissingLength` or
  `loadoutSourceKeyInvalidLength` tag. A weapon held two-handed beside a Shield
  is refused.
- Potion of Gaseous Form runs in battle. A character that owns it can drink it or
  administer it with a Bonus Action. The creature has the effect of the Gaseous
  Form spell for an hour without Concentration, and ends it with a Bonus Action:
  the new `runtimeCommand` command `endMistCloudFormWithBonusAction`, offered next
  to the `endMistCloudForm` Magic action, which ends only a casting's form.
  `end_misty_form` runs both. A creature kept from shape-shifting isn't among the
  potion's recipients, and Dispel Magic doesn't end what the potion gave.
- Fixed: what a potion gives a creature goes on for the potion's own time when
  whoever administered it leaves the battle. It used to end at once, for every
  potion with a lasting effect and for the Potion of Poison's condition. These
  effects have `outlivesSource: true` (ASSUMPTIONS A123, A183).
- Breaking: a question about an effect with `outlivesSource: true` names it by
  `effectRef`, without `sourceCombatantId` and `sourceProcedureRef`. That holds for
  a Potion of Heroism's d4 in `d20RollModifiers` and `targetBonuses`, and for the
  d4 of a Potion of Growth or Diminution in `spellWeaponDamageRiders`. The
  `d20RollModifierDice` of a Death Saving Throw then take the `effectRef` too.
- Fixed: when the creature whose turn it is leaves, the creature that acts next
  has the action that Haste or a Potion of Speed adds to its turn.
- Breaking: when the creature whose turn it is leaves, the next creature's turn
  waits for Start Turn, as after a death. Its Reaction and movement come back,
  effects that last until the start or end of a turn end on time, and a round
  that ended counts down. That turn used to go on without having started, so
  Haste, for example, lasted a round too long. A Legendary Action can follow the
  turn of a creature that dies or leaves on it, once the next turn has started. In
  the SDK, the
  `BattleTurnStartStatus` kind `pendingAfterDeath` is now
  `pendingAfterPassedTurn` (ASSUMPTIONS A33).
- An effect that nothing in the battle names any more, such as a potion's whose
  giver left, is listed by all that it does, not by its first part alone.
- Giant Insect runs in battle, through the `creatureSummoning` procedure of Find
  Steed. Druids can prepare it, and it is in the SRD unit catalog
  (`giant_insect`). The cast asks `summonedCreaturePlacement`: each of the hole's
  `forms` has an `optionId` (`centipede`, `spider` or `wasp`), and with
  `requiresCasterSight` the answer needs `casterSightFacts`, the caster's view of
  the space at the same `distanceFeet`. The insect has the numbers for the slot's
  level, a Multiattack of half that level, and for the spider a Web Bolt that
  reduces its target's Speed to 0 until the start of the insect's next turn. The
  centipede can take its Bonus Action Venomous Spew with
  `takeStatBlockBonusAction` on each of its turns. The insect
  leaves the battle when it drops to 0 Hit Points or when the spell ends, as
  another casting, lost Concentration or Dispel Magic ends it (ASSUMPTIONS A222).
  The table takes the Dodge action for an insect that gets no command.
- Surface: a spawned creature's `placement` can say
  `visible_unoccupied_space_within_range`. A Stat Block attack's hit can have the
  effect `reduce_speed_to_zero`, a condition's `duration` can be
  `start_of_source_next_turn`, and a named Multiattack's `count` can be
  `half_spell_level`, with `anyOf` for a choice of attacks.
- The GM can give a character a magic item over MCP: the operation
  `giveMagicItem` with the result `magicItemGiven`, and the ChatGPT tool
  `give_magic_item`. It takes every published magic item except ammunition,
  which `start_battle` already takes: a potion, wand, staff or worn item by its
  Unit id, with fewer charges or the damage type the GM chose where the item
  needs one, and a weapon, suit of armor or Shield with the variant of a
  template. The returned `item` names it in later calls. `completeShortRest`
  takes `attunementFocus`, so a character can attune to an item or end the
  Attunement. The operation `passDawn` and the tool `pass_dawn` return charges
  at dawn: they ask for the roll of every item that recharges, then report
  `dawnPassed`. In the SDK: `giveCharacterSheetMagicItem` and
  `characterSheetAtDawn`.
- Phantom Steed runs in battle, through the `creatureSummoning` procedure of Find
  Steed. It is cast over ten turns. The form in its `summonedCreaturePlacement`
  hole has an `initiativeModifier`: send the bare d20 as `initiativeD20`, since
  this steed rolls an Initiative of its own. Find Steed's hole has no such
  modifier and refuses a roll. Creatures other than its caster are offered
  `mountCreature` for it too. The `mountReachRequest` then has
  `chosenBySummonerId`; confirm it only when that caster lets the creature ride.
  A mounted steed's Initiative becomes its rider's, so `turnOrder` can change.
  The spell ends after 1 hour, by Dispel Magic, or when the steed takes damage.
  The steed's snapshot then has `fadesUntilRound`, the round at whose start it
  disappears, and it takes no new rider. The readings are in ASSUMPTIONS A223.
- A character that casts Phantom Steed needs the Riding Horse among its
  `summonableStatBlocks`. A character built from a build or sheet has it.
- Animate Dead runs in battle, through a new spell procedure,
  `creatureReanimation`. It is cast over ten turns. The cast then asks one hole,
  `reanimatedCreatures`: name each new creature with an id of your own, its form,
  its remains (`combatantBody` for a body in the hole's `bodyChoices`, else
  `otherRemains`), their distance and the ammunition it needs, and give one bare
  d20 for each form in `initiativeRolls`. The creatures join on their own
  Initiative. The new command `orderSummonedCreatures` (MCP tool
  `order_creatures`) spends the caster's Bonus Action and asks
  `summonedCreatureOrders`: which creatures get orders, and whether these last for
  the `nextTurn` or `untilComplete`. A creature without orders Dodges by itself as
  its turn starts and is offered only its movement. Snapshots show `orders`, and
  `bodyReanimated` on a dead creature whose body was used. The readings are in
  ASSUMPTIONS A216.
- A character's spellcasting can carry `summonableStatBlocks`, the Stat Blocks
  that its spells name. A character built from a build or sheet gets them from the
  Stat Block catalog, for the spells that its classes and their features prepare. A host that builds the spellcasting itself adds the Skeleton
  and the Zombie, or the battle doesn't offer Animate Dead.
- The Surface records of Animate Dead and Create Undead name the `remains` that
  each creature is made from, `bones` or `corpse`.
- Added: mounted combat with the steed of Find Steed (ASSUMPTIONS A213). Six new
  runtime commands: `mountCreature` (with `mountId`), `dismount`, `moveMount`,
  `directMount` (with `mountAction`: `dash`, `disengage` or `dodge`),
  `standMountFromProne` and `saveToStayMounted`. Mounting asks a
  `targetSpatialFacts` hole for the fact in its `mountReachRequest`, a new fact
  kind `mountWithin5Feet`. A mounted creature's snapshot has `mountId`, and
  `move` isn't offered to it. When a rider owes the saving throw against falling
  off, `saveToStayMounted` is the only act offered, whoever's turn it is. A
  rider's Readied movement, and movement that a feature gives it, are shorter by
  half its Speed, which it pays to get off. Other
  mounts can't be ridden yet, and a Lance is still Two-Handed for a rider.
- Added: Life Bond and the Bonus Actions of the steed of Find Steed (ASSUMPTIONS
  A214). `takeStatBlockBonusAction` (with `procedureRef`, and with `mountId` when
  a rider directs its mount) takes Healing Touch, Fey Step or Fell Glare. When the
  caster regains Hit Points from a level 1+ spell, `shareRegainedHitPoints` is the
  only act offered, and its `targetSpatialFacts` hole asks how far apart the two
  are. A `teleportDestination` hole now says in `destinationKind` which `kind` its
  answer has: Fey Step takes the new `unoccupiedDestination`, a space that the
  steed needn't see. The teleport of a ridden steed names its rider as `riderId`.
- Plant Growth's Overgrowth runs in battle, through a new spell procedure,
  `movementCostArea`. Its `spellAreaChoice` hole says `casterMayExcludeAreas`;
  answer it with a `movementCostArea` value that names the area. The area stays
  for the rest of the battle, in the snapshot's `movementCostAreas`. While there
  is one, the `movement` hole asks for `movementCostArea`: state the feet of the
  path inside each area, and each of them costs 4 feet of movement, plus the
  extra feet of Difficult Terrain, crawling and the like (ASSUMPTIONS A217). A
  jump of the Jump spell doesn't ask for it, since it keeps its own price.
  Enrichment takes 8 hours to cast and stays outside battle.
- Faithful Hound joins the SRD unit catalog and the Wizard's spell list, and runs
  in battle, through the spell procedure `persistentAreaSaveDamage`. At the start
  of each of its caster's turns the battle asks a new hole,
  `persistentAreaSourceTurnStrike`: answer `strikesEnemyWithinReach` with one of
  its `candidateTargetIds`, `noEnemyWithinReach`, or `casterTooFarAway` when the
  caster is or was more than 300 feet away, which ends the spell. The bitten creature then makes its save. The hole
  `startTurnOccurrenceOrder` can list the bite, with the new occurrence kind of
  the same name, beside other effects of the turn's start. On a later turn
  `movableZoneReposition` moves the hound with a Magic action (ASSUMPTIONS A219).
  Its barking and its senses stay with the table.
- A space that Guardian of Faith, Conjure Animals or Faithful Hound appears in is
  refused when `casterSightFacts` puts it beyond the spell's range.
- A start of a turn that goes on after a Reaction to a failed save, such as one
  against Cloudkill's fog, no longer brings earlier effects twice when it asks
  another question, and can open a second Reaction window.
- The act that moves a spell's area names that area in its summary, so two
  castings of one spell can be told apart.
- Remove Curse runs in battle, through a new spell procedure, `curseRemoval`. Its
  act asks for a `targetChoice` or an `objectTargetChoice`; answer one of the
  two. A touched creature is freed of every Bestow Curse and Hex on it, and their
  caster's Concentration on them ends. Hunter's Mark isn't a curse and goes on.
  A touched object only spends the casting: the table applies what happens to a
  cursed magic item and its owner's Attunement (ASSUMPTIONS A220). In the Surface
  catalog, Remove Curse's effect is now `end_all_curses` instead of `none`, and a
  `mark` attachment whose spell calls it a curse has `isCurse`.
- Polymorph runs in battle, through a new spell procedure,
  `saveGatedShapeShift`. When the target fails its save, the cast asks a new
  hole, `spellShapeShiftFormChoice`, whose `choices` are the Beasts that the
  target can become (`statBlockId` and `challengeRating`); answer with one
  `statBlockId`. The target then has the Beast's Stat Block as its `origin` in
  snapshots, with its own under the new `trueFormOrigin`, and the Beast's Hit
  Points as `tempHp`. It turns back when it has no Temporary Hit Points left,
  when the spell ends, or when it dies. Polymorph can be cast on any creature,
  the caster included, and Dispel Magic works on it. What carries over is in
  ASSUMPTIONS A221. A character needs the Stat Blocks to choose from: pass
  `statBlockCatalog` with its sheet, or `shapeShiftStatBlocks` with its battle
  entry, or the spell isn't offered. Not covered yet: Readying it, casting it from
  a Stat Block or a Wand of Polymorph, a grapple by the Beast, a later attack with
  a spell that the creature cast before, riding a steed that is a Beast, and
  Antimagic Field, which the table settles.
- Breaking: `BattleState` can hold `shapeShiftForms`, a creature can hold
  `trueForm`, and a Stat Block creature's `mechanics` gains `challengeRating`, so
  battles saved before this change no longer open.
- Magic Circle runs in battle, through a new spell procedure,
  `creatureTypeWardedArea`. Its area fill, `creatureTypeWardedArea`, names the
  ward, the caster's view of its point, the creature types, the direction
  (`keepsOut` or `keepsIn`) and the creatures inside. The ward gives creatures of
  those types Disadvantage on attack rolls against the targets it protects, and
  keeps them from possessing, charming or frightening those targets. A point
  farther away than 10 feet, or behind Total Cover, is refused. Report who
  is inside with `reportCreatureTypeWardedAreaOccupants` whenever it changes; a
  creature that teleports across makes a Charisma save with
  `creatureTypeWardedAreaCrossingSave`, offered on any turn, also between the
  attacks of a Multiattack. A creature in an Antimagic Field's aura is neither
  hampered nor protected, and the rest of the ward goes on. Snapshots list the
  wards in `creatureTypeWardedAreas` (ASSUMPTIONS A167).
- Characters can cast a spell with a casting time of a minute or more in battle,
  as Stat Blocks could. `startSpellCasting` and `continueSpellCasting` take the
  Magic action of each turn and hold Concentration; on the last turn the spell's
  own cast is offered, and only then is the Spell Slot spent. Magic Circle is the
  first such spell. Both acts now name the spell and its level, and their
  `presentation` is of kind `spell` instead of `intrinsic`, also for a Stat
  Block's casting.
- Fixed: Twinned Spell costs its Sorcery Point on Heroism and Freedom of
  Movement. Before, the second target was free.
- Resilient Sphere joins the SRD unit catalog and the Wizard's spell list, and
  runs in battle (new spell procedure and active effect `enclosingBarrier`). A
  Large or smaller creature that is willing or fails a Dexterity save is enclosed
  for up to a minute of Concentration. No attack, spell, area, aura, hold or
  Reaction gets from it to another creature or back. It isn't offered movement,
  but the new action `rollEnclosingBarrier` (MCP tool `roll_enclosing_barrier`)
  rolls the sphere up to half its Speed, and an enclosed caster isn't offered
  spells that leave an area in place. The spell ends when the creature teleports
  out, and Dispel Magic can target the sphere from outside. The readings are in
  ASSUMPTIONS A175.

- Dimension Door runs in battle, through a new spell procedure,
  `accompaniedTeleportation`. The cast asks one hole of the same name: answer
  with the destination and its distance, the willing creature brought along
  (`companion`, or `null`), and whether the arrival is `clear` or `blocked`. A
  clear arrival reports each traveller in the result's `teleports`, and moving
  them stays with the client. A blocked one asks for a single 4d6 Force damage
  roll for both travellers, and nobody moves (ASSUMPTIONS A172). With a companion
  it then asks a new hole, `simultaneousDamageOrder`: the caster's player lists
  the hole's `damagedIds` in the order they take the damage. The first hole's
  `damageTakenReactionRequests` ask for what the companion needs to react to
  that damage, with Retaliation for example.
- Breaking: the result's `teleports` can hold a second kind of outcome,
  `accompaniedTeleportation`, with `casterId`, `travellerId` and `destinationId`.
  `selfTeleport` is unchanged.
- Daylight runs in battle, through a new spell procedure, `sunlightEmission`.
  Its area fill, `sunlightArea`, names the point or the object that the sunlight
  comes from and the magical Darkness of level 3 or lower that it reaches, which
  the cast ends. The light is a `spellLightEmitter` for an hour, without
  Concentration. Its `emission` has `sunlight: true`; its `attachment` can be the
  new kind `area`, a point, which opaque cover doesn't block. Dispel Magic and
  Antimagic Field work on it. Darkness of level 3 or lower cast into it names the
  sunlight in `spellCreatedLightOverlaps` and is dispelled at once. The area
  question lists what the answer can name: `spellCreatedDarknessOverlapChoices`
  for Daylight, each with its `areaId`, and `spellCreatedLightOverlapChoices` for
  Darkness, each with its light's `attachment`. When the two come to overlap
  later, `endPersistentAreaTraitForEnvironment` ends the Darkness (ASSUMPTIONS
  A168). A Glyph of Warding can't store Daylight yet.
- An act that disperses a spell's area names the area in its summary, so two areas
  of one spell can be told apart.
- Fixed: `endPersistentAreaTraitForEnvironment` ended its caster's Concentration
  on another spell when the area came from a Glyph of Warding.
- Breaking: Land's Aid asks one question first, who is in the Sphere. The saves,
  the healing target and the dice are asked after it, and only creatures in the
  Sphere can be named. The act's `initialHoles` had all five questions before.
- Fixed: when a spell such as Fireball damages several concentrating creatures,
  their Concentration saves are taken in the order of the listed saves, one at a
  time where an earlier one could change a later one. A save no longer keeps the
  help of a spell that has ended in the same damage, such as Bless's d4
  (ASSUMPTIONS A229).
- Fixed: Breath Weapon, Land's Aid and Sear Undead asked what their damage to a
  creature leads to, and then refused the answer, so the feature could never
  finish. This happened when they dropped a creature to 0 Hit Points in a battle
  with a Fiend Warlock (Dark One's Blessing), and when they damaged a creature
  under Charm Person.
- Fixed: a Monk who lowered an attack's damage to 0 with Deflect Attacks couldn't
  redirect it when the attacker had an active Rage. Every redirect target was
  refused, with or without the fact that it is the attacker's enemy. The redirect
  target takes no such fact.
- Added: Silence works in battle. Its cast asks one `spellAreaChoice` for a
  `pointOriginSphere`, answered with `kind: "soundlessArea"`, a name for the area
  (`areaId`) and the creatures entirely inside it (`insideIds`, the caster too if
  it is one). They take no Thunder damage, have the Deafened condition, and can't
  cast a spell with a Verbal component. A Sorcerer who knows Subtle Spell is
  offered its Magic action casts with Subtle Spell only. When a creature crosses
  the edge, report who is inside with the `runtimeCommand`
  `reportSoundlessAreaOccupants`, or `report_aura_members` in ChatGPT, on any
  creature's turn. The snapshot lists the areas in `soundlessAreas`. A creature
  in an Antimagic Field's aura is free of the area. Sound, objects and the
  Sphere's place stay with the table (ASSUMPTIONS A210).
- Fixed: a spell cast with Subtle Spell always costs its Sorcery Point. For many
  spells, such as Blur or True Strike, it cost none.
- Fixed: a creature that fell took no damage. The battle only reported the damage
  after Slow Fall. The landing now takes it off the creature's Hit Points as
  Bludgeoning damage: Temporary Hit Points, Resistance, Immunity, the saving
  throw to keep Concentration, dropping to 0 Hit Points and Death Saving Throw
  failures all apply. A creature that takes damage lands Prone, unless it is
  immune to that condition. The landing refuses more than 120, the most that
  20d6 deals. While it is owed, the table can still end a Warding Bond that the
  fall stretched too far, and a creature that leaves the battle doesn't cancel
  the falls of the others.
- Breaking: every reported fall asks for its landing. After `creatureFalls`, or a
  granted flight that ends with `cannotStopFall`, the only act is
  `resolveFallDamageLanding`, with the hole `fallDamageLanding` for the damage the
  table rolled. It used to be asked only after Slow Fall. A fall that Feather
  Fall slows still asks nothing when it lands. The interrupt frame
  `fallDamageLandingMitigation` is now `fallDamageLanding`, a `creatureFalls`
  checkpoint has `fallDamageReductionAmount` in place of `landingMitigations`, and
  the function `resolveFallDamageLanding` and the type
  `BattleFallDamageLandingResult` are gone: answer the act.
  `fallLanding.effectiveFallDamage` is what the creature took, after Resistance
  too, and is already off its Hit Points: a host that took it off itself has to
  stop.
- Breaking: `characterSheetResources` lists each recovery that works once until a Long
  Rest, such as the Wizard's Arcane Recovery, as a new `resourceRecovery`
  resource with its `count` and `expended`, which MCP's character output shows
  too. Code that matches every resource `tag` needs a case for it.
- Fixed: a Tiefling's Hellish Rebuke without a spell slot (Fiendish Legacy, the
  Infernal legacy) was offered after damage and then refused with "Triggered
  Reaction spell command requires a prepared slotted Reaction spell". It now
  resolves at level 1 and spends the use, and no spell slot.
- Changed: a `triggeredUseDecision` after a hit names its spell or feature in
  `label`, and what a casting of the spell costs: "Use Sneak Attack with this
  hit's damage roll", "Use Divine Smite (Level 2 Spell Slot) with this hit's
  damage roll", "Cast Ensnaring Strike (Level 1 Spell Slot) on the creature this
  hit struck". A `simultaneousEffectOrder` lists them by the same names. A use
  whose spell or feature has no name keeps the old text.
- Added: Phantasmal Force runs in battle (new spell procedure `saveGatedPhantasm`, new
  active effect `phantasm`). A target that fails its Intelligence save perceives
  a phantasm while the caster concentrates. It can take the new action
  `studyPhantasm` (MCP tool `study_illusion`), whose Intelligence (Investigation)
  check ends the spell. Once on each of its turns the caster can use the new
  command `dealPhantasmDamage` (MCP tool `deal_phantasm_damage`) for 2d8 Psychic
  damage, and the table says whether the phantasm is dangerous and how far the
  target is from it. Dispel Magic can end it. The readings are in ASSUMPTIONS A207.
- Added: Major Image runs in battle (new spell procedure and active effect
  `illusoryImage`). Its cast asks one `spellAreaChoice` for a `visibleSpotCube`,
  answered with `kind: "illusoryImage"`, a name for the image (`areaId`) and the
  caster's view of its spot (`casterSightFacts`). From a level 3 slot the image
  needs Concentration for up to 10 minutes. From a higher slot it lasts until
  dispelled, without Concentration, and stands beside the caster's other images.
  The caster moves it with the `runtimeCommand` `moveIllusoryImage`
  (`move_spell_zone` in ChatGPT), which takes a Magic action and asks how far the
  image and its new spot are. Another creature can take the action
  `studyIllusoryImage` (`study_illusion`) to see through it. When physical
  interaction reveals an image, report who sees through it with
  `reportIllusoryImageDiscerners` (`report_revealed_illusion`). The snapshot
  lists the images in `illusoryImages`, each with the creatures that see through
  it. What an image shows stays with the table (ASSUMPTIONS A218).
- Fixed: a battle with Dispel Magic's ability check open on a creature with Death
  Ward couldn't be saved and opened again.
- Breaking: a table fact that the open question doesn't ask for is refused by its
  name, and the question stays open. A field that is asked for on its own counts
  too, such as `cover`, `distanceFeet` or `targetSightFacts`. In an answer about
  Counterspell, Hellish Rebuke or Retaliation each fact has to copy one of the
  question's entries. Answers in a saved game aren't checked again.
- Added: an attack's `factRequests` has `attackTargetDistance` with the fields
  `cover` and `attackerCover`. A spell's `spellTargetSpatialFactRequest` has
  `asksForCover`, also for the new target after Sanctuary. `spellAreaChoice` has
  `requiresCasterSight`, and `spellTargetList` has `requiresCasterAmongTargets`
  (Pass without Trace) and `targetSpatialFactRequest` (Feather Fall).
- Breaking: some spell questions name their fact by new fields. The question that
  ends a Warding Bond has `casterId` and `maxDistanceFeet` in
  `linkedEffectSeparation`, instead of `sourceCombatantId` and `rangeFeet`.
  Levitate's altitude question has `targetRangeFactRequest`, a fact to copy,
  instead of `requiresTargetWithinRangeFact`. Dispel Magic's fact is a copy of
  `targetSpatialFactRequest`: a `rangeFeet` below the spell's 120 is refused.
- Breaking: the fact `weaponMasteryPushDisposition` is removed. An attack's target
  question no longer takes the Push mastery's push. Once "Use Push" is chosen, a
  `targetChoice` with `pushRequest` asks where the target ends, as for Repelling
  Blast, and takes one `attackForcedMovement` fact. Punch and Grab, when it asks
  again after a move, takes only the `attackTargetDistance` fact that its
  `targetSpatialFactRequest` names, no longer a `grappleTargetWithinReach` fact.
- Changed: a Monk 10's Step of the Wind asks first whether the Monk carries
  somebody (`unitFeatureDecision`: `use` or `decline`), and only after `use`
  for the creature. The act has no initial question any more, and a host that
  sent the carried creature as its first answer is refused. When nobody Large
  or smaller is there, nothing is asked.
- Fixed: Sneak Attack from an ally beside the target, Pack Tactics, and the
  Advantage or Disadvantage of an unseen attacker or target came up only when the
  table volunteered the fact. An attack's target question now asks: `attack` has
  the optional `factRequests`, which names each wanted fact by its kind:
  `attackerAllyWithin5FeetOfTarget` (only for an attacker whose Pack Tactics or
  unspent Sneak Attack can use an ally), `attackTargetDistance` with its field
  `targetSightFacts`, and `attackTargetCannotSeeAttacker`. The MCP tools say how
  to answer each one, and leaving the fact out still means no.
  A wrong id in an answer about an ally or about sight is refused by its name.
- Fixed: an Invisible attacker had Advantage against a target whose Blindsight
  reaches it, unless the table named the attacker's cover. And a target that
  takes the Dodge action no longer hinders an attacker that it can't see.
- Fixed: Sneak Attack from an ally beside the target never came up on a readied
  attack, even when the table named the ally.
- Fixed: a dead creature named as the ally beside the target gave Pack Tactics and
  Sneak Attack, and the question for an ally still came when only the dead were
  left.
- Changed: `fill_battle_hole` names the wrong fact of an attack's target when the
  distance is right. It used to blame the distance.

- Fixed: the declared `Encoded` type of `BattleFillSchema` lacked fields that the
  schema accepts, such as `spellDamageReroll` and a saving throw's
  `spatialFacts`, and had one that it refuses. What the schema accepts is
  unchanged.
- Fixed: a character in armor with the Defense feat read one less Armor Class on
  the sheet than it had in battle. The sheet now counts the feat.
- Breaking: `characterArmorClassState` is removed from
  `@dearlordylord/dnd-sdk/character-battle`, and
  `passiveArmorClassBonusProfileForUnit` from `@dearlordylord/dnd-sdk/battle`.
  Use `characterSheetArmorClassState` from
  `@dearlordylord/dnd-sdk/character-sheet`, which counts Defense and fails with a
  `CharacterSheetIssue`. A host that added Defense to the sheet's Armor Class
  itself must stop, or it counts twice.
- Fixed: when an action is played again after a Reaction, `resolveBattleSubject`
  took a repeated answer for the earlier one even when it had changed, such as
  Great Weapon Fighting's choice, a target's distance or a saving throw's cover,
  and the battle went on with the earlier answer. The changed answer is refused
  now. A list whose order says nothing may come in another order. Two changes
  still go unnoticed: in the answers from before the damage once the damage is
  dealt, and in the facts about a target that Sanctuary replaced or its
  replacement.
- Fixed: a saved game couldn't be opened again once a spell with Transmuted,
  Extended or Subtle Spell waited for another creature's Reaction, or while a
  Warlock shared the senses of an Imp or another familiar whose Darkvision
  magical Darkness doesn't impede.
- Fixed: a battle could get stuck when a creature dropped to 0 Hit Points in the
  middle of its own spell or attack, such as a caster hit by its own Scorching
  Ray before somebody could answer the next ray with Shield. The spell or the
  weapon attack goes on now, and Cleave or Horde Breaker no longer follows once
  the attacker is down.
- Fixed: with several creatures saving at once, a reroll decision for one that has
  none was accepted, and the battle was stuck. It is refused now, and
  `undecidedRollerIds` in the question names who still has something to decide.
- A call whose game couldn't be opened again is refused with the reason
  `gameWouldNotReopen`, and the saved game stays as it was before the call.
- Opening a saved game, and checking that one can be opened again, is faster.
- Fixed: over MCP, a walk out of a creature's reach offered no Opportunity
  Attack unless the host built one from internal references. The movement
  question now names in `opportunityAttackReactors` each creature that could
  make one, and in its `reachesFeet` the reaches of its melee attacks. The table
  lists in `provokedOpportunityAttacks` each reach the walk leaves, with only
  `reactorId` and `distanceFeet`. The battle then offers that creature an
  Opportunity Attack with each melee attack of that reach, its Unarmed Strike
  included, and it chooses one or lets it pass. The `fill_battle_hole` input, the
  ChatGPT movement input and `describe_mcp_workflow` explain both steps
  (ASSUMPTIONS A194).
- A Paladin 3 can use Divine Sense in a battle, for a Bonus Action and one use
  of Channel Divinity. The reply (`divineSense`) names each Celestial, Fiend and
  Undead in the battle with its creature type; the table says which are within
  60 feet, and which consecrated or desecrated places are. It lasts 10 minutes
  and ends when the Paladin has the Incapacitated condition. Over ChatGPT the
  tool is `sense_creature_types` (ASSUMPTIONS A195).
- Fixed: a battle couldn't be ended, and a character couldn't be taken out of it,
  while anything still lasted, such as Mage Armor, Aid, Rage, Innate Sorcery or a
  Petrified character. `end_battle` and `removeCombatant` now work whenever no
  question is open. The new `leftToTable` lists each effect that still ran, on
  whom, who caused it and how long it had left; the battle no longer tracks
  these, the table does. That includes grapples, potions, conditions with a time
  limit and what a removed combatant gave to others. `ammunitionLeft` says how
  much ammunition each character has left.
- Fixed: a Sorcerer who spent a spell slot of a level that also had a slot created
  with Font of Magic couldn't end the battle. The ordinary slots are spent first.
- Fixed: the damage type a Fiend Warlock 10 chooses for Fiendish Resilience,
  and the one a Circle of the Land Druid 10's current land gives with Nature's
  Ward, now halve that damage in a battle, and Nature's Ward keeps the Druid from
  being Poisoned there. The battle's procedure bindings show the Resistance as a
  `passiveDamageResistance` whose damage type is
  `{ kind: "restChoice", holeId, value }`, and the immunity as the new
  `passiveConditionImmunity`. `battleCreatureInitFromCharacterBuild` takes the
  sheet's `fiendishResilience` as it takes `druidCircleLand`.
- Fixed: a Fiend Warlock can reach level 10 over MCP, and one can be created at
  level 10. A new character has already rested, so `finalize_character` asks for
  the damage type of Fiendish Resilience in the new `fiendishResilience`
  argument, `{ damageType }` of any type but Force. A Warlock who gains level 10
  in play chooses it with `fiendishResilienceDamageType` beside the level gain.
  `fiendishResilienceDamageTypeChoicesForBuild` lists the choices.
- Fixed: a Druid can gain levels 2, 3, 4 and 8 over MCP. The level gain takes
  `druidWildShapeKnownFormStatBlockIds` at 2, 4 and 8, and
  `druidCircleLandChoice` when Circle of the Land is gained.
- Added: an MCP character sheet projection lists in the new `passiveDefenses`
  the damage types and conditions the character always resists or is immune to,
  by its species, its features and the magic items it wears. The SDK exports
  `characterFeatureDamageResistances` for the first two and
  `characterSheetPassiveDefenseProjection`, which reads rest choices, Aura of
  Courage, Aura of Devotion and worn items. A Paladin's auras stop while the
  Paladin is Incapacitated. The Nature's Ward record
  (`druid_natures_ward`) now carries the Resistance of each land.
- Fixed: a character who ends a battle Prone leaves it standing. Before, the
  sheet kept Prone through a Long Rest, and the next battle started with the
  character Prone. `leftProne` in `leftToTable` names each such character, who
  gets up as soon as nothing holds their Speed at 0. Prone stays only when the
  sheet also keeps a condition with a Speed of 0: Paralyzed, Petrified or
  Restrained. Other conditions and Exhaustion stay on the sheet as before.
- A Cleric 2 can use Divine Spark in a battle, as a Magic action that spends
  one use of the Cleric's Channel Divinity. The Cleric chooses to restore Hit
  Points or to deal Necrotic or Radiant damage, then chooses another creature it
  can see within 30 feet, then rolls 1d8 plus its Wisdom modifier: 2d8 at Cleric
  level 7, 3d8 at 13 and 4d8 at 18. Damage takes a Constitution save against the
  Cleric's spell save DC, and half on a success. It asks the usual damage
  questions, such as Concentration, Hellish Rebuke and the dice of the
  Resistance cantrip and Ray of Enfeeblement. The ChatGPT tool is
  `heal_or_damage_creature`. A Cleric with no use left isn't offered it, and
  uses spent in a battle stay spent after it (ASSUMPTIONS A188). Not in a battle
  yet, so the table rules on them: Supreme Healing at Cleric level 17, whether
  the Cleric holds its Holy Symbol, and Heroic Inspiration on the die.
- Abjure Foes and Divine Spark can't target a creature behind Total Cover, even
  one that its user sees, for example through a window.
- Fixed: a Warlock's Agonizing Blast, Eldritch Spear and Repelling Blast had no
  effect in battle. They now work on each cantrip the Warlock took them for that
  makes its own spell attack, when it is cast as a Warlock cantrip. True Strike's
  weapon attack takes neither Agonizing Blast nor Repelling Blast yet, and
  character creation says so at the choice. Agonizing Blast adds the Charisma
  modifier to each damage roll, once per beam, not doubled on a Critical Hit,
  and not below 0 (ASSUMPTIONS A191). Eldritch Spear adds 30 feet per Warlock
  level to the range: a Warlock 5's Eldritch Blast reaches 270 feet. Repelling
  Blast offers a triggered use at each hit on a Large or smaller creature. A
  chosen use asks a `targetChoice` hole with `pushRequest`, which takes one
  `attackForcedMovement` fact: a push of up to 10 feet, or a blocked one of 0
  feet. A later beam goes by where the earlier pushes left the creature: for a
  Prone, Paralyzed or Unconscious target, for a grapple and for an enemy within 5
  feet. Only its range isn't measured again. The resolved result reports the push
  in `shovePushes`, also after a Reaction such as Shield and from a readied
  cantrip's release. The push comes before the beam's damage (ASSUMPTIONS A193).
- A character can spend a use of Rage, Innate Sorcery, Adrenaline Rush, Draconic
  Flight, Large Form or Stonecunning outside a battle:
  `spendCharacterSheetLimitedUse` in the SDK, the operation `spendLimitedUse`
  with the result `limitedUseSpent` over MCP, and the ChatGPT tool
  `spend_limited_use`. The next battle starts with the uses that are left. The
  sheet keeps the Temporary Hit Points of Adrenaline Rush, and the table tracks
  the other benefits. They don't carry into a battle: to have them there, start
  the battle first and use the feature in it. A use is refused when none is left,
  in Heavy armor for Rage, and for an Incapacitated character or one at 0 Hit
  Points. Every other limited use is refused outside a battle, and so is Innate
  Sorcery for 2 Sorcery Points. A Berserker's Mindless Rage doesn't end the
  sheet's Charmed or Frightened condition (ASSUMPTIONS A178).
- Fixed: a Monk's Unarmored Movement bonus stayed at 10 feet. It now grows
  with the Monk level, as the Monk Features table shows: +15 feet at level 6,
  +20 at 10, +25 at 14 and +30 at 18, in the battle's Speed and in Dash. A
  character with levels in other classes gets the bonus of its Monk level.
  Armor or a Shield still removes all of it. The `modify_speed` grant of a
  Surface record can carry `scaling`, the class levels where the bonus grows.
- Fixed: a character with Extra Attack keeps the other attacks of its Attack
  action when the first attack is a Grapple or a Shove, whether the target
  saves or not. Before, the Grapple or Shove spent the whole action. A Grapple
  or Shove made with an attack that is already owed, or with a Flurry of Blows
  strike, still opens no new attacks.
- Fixed: a creature that can take only an action or a Bonus Action (Slow), or do
  only one of move, action or Bonus Action (Abjure Foes), keeps what goes on with
  the one it takes. Under Abjure Foes that is the other attacks of its Attack
  action, and under both a Grapple or Shove as a strike of a Flurry of Blows.
- Fixed: Counterspell isn't offered against a spell cast with Subtle Spell, unless
  the spell keeps a Material component that it consumes or that has a cost.
- Fixed: a slowed creature with the Nick mastery made two attacks in its Attack
  action. Slow allows one.
- Fixed: an attack that first equips a stowed melee weapon is offered, such as a
  Longsword put away after the first attack and drawn for the second.
- Fixed: a Monk with Empowered Strikes in a Wild Shape form had only the
  form's Bludgeoning Unarmed Strike. Wild Shape keeps class features, so the
  form's Unarmed Strike now offers Bludgeoning and Force, named "Unarmed Strike
  (bludgeoning)" and "Unarmed Strike (force)". Its Stat Block attack selection
  and `action` / `attack` subject carry the chosen `attackDamageType` when there
  is a choice, as a Flurry of Blows strike does, and are refused without it or
  with any other type. The `attackTargetDistance` fact of a Stat Block attack
  takes the same field, and a readied Unarmed Strike keeps the type chosen when
  it was readied.
- Breaking: Sculpt Spells now reaches a single-target Evocation save and the
  later saves of Gust of Wind. An Evoker's Sacred Flame, cast or released after
  being Readied, asks the same `spellTargetList` hole after its `targetChoice`.
  The target is the only one of its `choices`, and a client has to answer it, with
  empty `targetIds` to spare nobody. An Evoker that aims at itself isn't asked.
  Gust of Wind keeps the protected creatures its cast affected: each one's
  end-of-turn Line save lists it in `targetAutomaticSuccesses`, and a rolled
  outcome for it is refused. A protected creature the cast didn't affect stays
  unprotected. A `directionalPersistentArea` effect has the new required
  `featureProtectedTargetIds` (ASSUMPTIONS A164).
- Fixed: Sculpt Spells offers only creatures the Evoker can see, with senses such
  as Darkvision. An Invisible ally isn't offered. With nobody to choose, the hole
  isn't asked: for a Blinded Evoker, or for a Sacred Flame at a creature it can't
  see. The `spellTargetList` hole has a new optional `targetSightRequest` that
  names the creatures only the table's sight facts can settle; give them as
  `targetSightFacts` with `distanceFeet` on the creature's `spellTarget` entry,
  whose `casterId` is the Evoker. Facts that say the Evoker can't see a creature
  refuse the choice. An area spell's opening hole doesn't count Blindsight or
  Truesight yet (ASSUMPTIONS A164). Careful Spell still offers every creature the
  spell can affect.
- Fixed: nobody could give a Bardic Inspiration die on the ChatGPT surface. The
  call for the act was refused with "requires a target creature", and no question
  followed. It now asks for the target. On both surfaces the question names the
  facts it needs: `targetSpatialFactRequest` for the target's range and
  `targetHearingFactRequest` for a target that hears the Bard. Copy each into
  `spatialFacts` and add the `targetId`.
- The questions of Grapple, Shove, Shake Awake, Preserve Life and the creature
  that a Monk carries with Step of the Wind name their fact in the same
  `targetSpatialFactRequest`. Before, a host had to know its name.
- The creation question for a Bard's prepared spells says how many of them may
  come from other classes' lists (Magical Secrets): the hole has
  `addedSpellListOptions` with `max` and the `optionIds` it counts. An answer with
  more is refused with the number while the question is open. Before, it was
  accepted, and the character couldn't be finished or corrected.
- The creation question for Metamagic and the Sorcerer's level gain say which
  options a battle offers for only a few spells so far: Distant, Empowered,
  Extended, Subtle and Twinned Spell.
- Fixed: a Bard who took Alarm, Arcane Lock, Create or Destroy Water, Floating
  Disk, Gentle Repose, Goodberry, Phantom Steed or Purify Food and Drink through
  Magical Secrets couldn't enter any battle. The battle leaves such a spell out,
  and `classSpellBattleSupport` marks it `spellRecordUnavailable`.
- Fixed: the spells a subclass always has prepared (Life Domain, Oath of
  Devotion, Draconic Sorcery, Fiend Patron, Circle of the Land) and the other
  always-prepared spells of class features are offered in battle with Spell
  Slots, as far as battle has a procedure for them. `classSpellBattleSupport`
  lists them too, so a client sees which of them battle can't cast.
- Breaking: `unitIsSupportedClassFeatureSpellFreeCastResource` is removed from
  `@dearlordylord/dnd-sdk/battle`. Use `characterBattleResourceSupportedForUnit`
  to ask whether battle supports a Unit's resource.
- Added: a raging Barbarian of level 3 or higher is offered Strength, with Rage's
  Advantage, for a battle check with Acrobatics, Intimidation, Perception,
  Stealth or Survival (Primal Knowledge): Hide, Search, an Acrobatics check to
  escape a Grapple, and any other check of those skills that a battle asks for.
  The question lists it under `abilitySubstitutions` with the roll mode it has
  with Strength; the answer is still the total (ASSUMPTIONS A184). Over MCP only
  the escape can be played yet: no tool input says where a creature can hide, so
  a battle there offers neither Hide nor Search.
- Added: a Bard of level 7 has Countercharm. When the Bard or another creature
  fails the save of a spell that makes it Charmed or Frightened, the save's
  question is asked again with the new `failedSavingThrowReactionRerolls`: the
  Bard can take a Reaction to reroll the save, and the new roll has Advantage
  unless a Disadvantage cancels it. The new roll stands. For another creature,
  the answer says `reactorWithinRange: true`, the table's word that it is within
  30 feet. One save is rerolled this way once, so a second Bard can't react to the
  same save. The question's new `failedSaveConditions` names the conditions a
  failed save surely applies; without it the question doesn't say, and the effect
  can still apply one. Hypnotic Pattern, Abjure Foes, Turn Undead and the repeated
  saves of Fear, Dominate Beast and Compulsion don't offer it yet (ASSUMPTIONS
  A185).
- Added: Stonecunning for a Dwarf. As a Bonus Action the Dwarf gains Tremorsense
  with a range of 60 feet for 10 minutes, Proficiency Bonus times per Long Rest.
  The sheet lists the uses, and a use spent in battle stays spent until a Long
  Rest. The Tremorsense works only while the Dwarf is on or touching stone. It
  isn't sight, and no question of a battle uses it yet, so the table judges what it
  pinpoints; the act says so. An SDK host can ask `combatantSightOfTarget`, whose
  `spatial` facts take the new optional `observerTouchingStone`. Nothing ends the
  Tremorsense early: a battle that ends sooner names it in `leftToTable` with the
  time it has left.
- Added: Giant Ancestry for a Goliath. Creation asks for one of the six benefits,
  and the build keeps it in `speciesChoiceFacts.giantAncestry`. The benefits don't
  run in a battle yet. The question says so, and so does the sheet's inspection
  over MCP, in the new optional `benefitsLeftToTable`. The sheet counts no uses of
  a benefit until something can spend them.
- Fixed: Sacred Weapon no longer uses up the Attack action. The Paladin still
  has every attack of that action after it, one, or two with Extra Attack, and
  they get the bonus. Only attacks can follow, and Sacred Weapon is offered only
  before the first attack of the action. Its act now reads "Start the Attack
  action with Sacred Weapon.", so it no longer has the same summary as the act
  that ends it, "Use Sacred Weapon.".
- Fixed: a Reaction attack on the Barbarian's own turn, such as Retaliation after
  an Opportunity Attack hit it on the move, can use Reckless Attack if it is the
  first attack roll of the turn, and Brutal Strike. The attack asks for both as
  the Attack action does. Reckless Attack not taken with that roll is gone for the
  turn, because it comes with the first attack roll.
- Fixed: a Berserker of level 10 or higher is offered Retaliation when an attack
  hits it from within 5 feet. The distance the attack's own question already asks
  for is enough, also for an Opportunity Attack and for the damage Fire Shield
  deals back; before, the offer came only if the client added a
  `damageSourceWithinReactionRange` fact that no question mentions.
- Fixed: an answer that reports a creature 10 feet away and also within 5 feet is
  refused with the two facts named, and the question stays open. The Reaction was
  offered before.
- Fixed: Retaliation isn't offered with an attack that no longer reaches, when the
  hit that dealt the damage pushed its target and the distance after it is known.
- Fixed: a battle could get stuck when a chosen Reaction attack, Retaliation or a
  readied attack, turned out to be impossible: a push that came with the damage
  took its target out of reach, or the target was behind Total Cover. Only a false
  distance went on. The true facts now end the Reaction with no attack, it stays
  unspent, and the battle goes on. The attack's target question says so with the
  new `attack.endsReactionIfImpossible`.
- Fixed: a battle got stuck when a familiar delivered a damaging Touch spell to a
  creature that could take a Reaction to the damage, such as Hellish Rebuke or
  Storm's Thunder. Cutting Words also didn't lower the attack roll of a spell that
  a familiar delivered. When Sanctuary turns such a spell to a new target, the
  question asks for the familiar's fact (`spawnedCompanionTouchSpellTarget`) and
  cover, not the caster's.
- Breaking: a readied spell that hits with its one attack roll when it is released,
  such as Guiding Bolt or Fire Bolt, now offers the Reactions to that hit, such as
  Shield and Cutting Words. A host must answer this `attackHit` question before the
  spell's damage is asked, as for a spell cast on the caster's own turn. A target
  with Mirror Image has its duplicates rolled first, also when the spell is released
  at another spell's hit; that spell goes on with the rolls it already has. A released
  Chromatic Orb offered the Reactions to its first hit, but Cutting Words didn't lower
  the roll; now it does, and the hit after a leap offers them too.
- Breaking: the act that releases a readied spell outside a Reaction window, "Release
  Fire Bolt with a Reaction.", now spends its caster's Reaction. A caster without one
  isn't offered the act, and it is refused.
- Fixed: a battle could get stuck when a readied spell was released and its target
  was out of range or behind Total Cover. The true facts now end the release: the
  Reaction stays unspent, the spell stays readied with its Concentration, and the
  target's question says so with the new `endsReactionIfImpossible` in
  `spellTargetSpatialFactRequest` or `spellObjectTargetSpatialFactRequest`.
- Fixed: a battle could get stuck when a player learned after a first answer that
  an act can't be done, such as Chromatic Orb's damage type before a target out of
  range. `cancel_battle_action` now withdraws an act while its accepted answers are
  only choices and facts: no roll, creature movement or offered Reaction. That
  includes acts such as Move or Levitate's Altitude Control. Each open question says
  so in its cancellation's new `instruction`. Breaking: the reason `acceptedInput`
  is now `acceptedOutcome`. An act can't be cancelled while a question tells how
  the chosen target is defended, such as the save against Sanctuary or against a
  ram of Flaming Sphere: the new reason is `revealedDefense`.
- Fixed: a battle could get stuck when a readied Magic Missile was released and
  nobody could be a target, for example with everybody behind Total Cover. An
  allocation to nobody now ends the release in the same way, and the question says
  so with `endsReactionIfImpossible`. Cast on one's own turn, it still needs a
  target.
- Fixed: a readied Chromatic Orb that leapt dealt the damage of its first hit again
  with every answer that followed. It deals it once.
- Fixed: a battle could get stuck when Chromatic Orb leapt and nobody was within
  30 feet. The leap's target now has a question beside it, `targetSpatialFacts`
  with the new `noLeapTargetRequest`: the table copies that fact, and the spell
  ends with the damage it dealt. It isn't asked when every creature was hit. A
  leap can also go to a creature that is out of the spell's own range.
- Fixed: Scorching Ray and Eldritch Blast took a target out of range or behind
  Total Cover for a ray, and then refused every roll. The target is now refused
  as it is named, and its question stays open. A ray aimed at a familiar that an
  earlier ray dropped is lost, and the spell goes on; that damage was refused.
- Fixed: a battle could get stuck when Ice Knife's hit dropped a familiar to 0 Hit
  Points; its damage was refused. The shard now bursts where the familiar was, and
  the familiar makes no save.
- Fixed: a battle could get stuck when a spell's save named the wrong creature, or
  came without its area, and that creature had a decision to make after the roll,
  such as Legendary Resistance. Such a save is now refused with its question open.
- Fixed: Cleave, Horde Breaker and Deflect Attacks' redirect can't be declined any
  more once their target is named. The SDK accepted that, and the battle could get
  stuck.
- Fixed: while a roll is asked again for a decision after it, such as Heroic
  Inspiration, the SDK accepted answers to questions that weren't open yet, and
  the battle could get stuck. They are now refused, and the roll's question stays
  open. An answer to a question asked together with the roll is still accepted.
- Fixed: Dispel Magic on a spell of a higher level than its Spell Slot couldn't be
  finished with the ChatGPT tools: the question about the check was an error.
- A call in a saved game is faster, because the check of the saved state takes less
  time.
- Fixed: a battle could get stuck when Command or Dissonant Whispers made a
  creature move that had less room than its Speed, or none. Where the question has
  the new `acceptsNotTaken`, `{kind: "notTaken", holeId}` says that the creature has
  nowhere to go. A shorter flight from Command says so with the new
  `compelledFlee.canGoNoFarther`.
- Breaking: Fear, Turn Undead and Command now always ask for the route of a creature
  that can move, on both tool sets. Starting that act without a route no longer means
  that the creature has nowhere to go; `notTaken` does. The question names the field
  the route needs in the new `compelledRoute`.
- Fixed: Spiritual Weapon can appear or move without an attack: answer its target
  question with `notTaken`. The spell or its Bonus Action is spent.
- Fixed: Disperse Cloudkill takes `notStrong` as an answer, and the fog stays.
- Fixed: Cleave and Horde Breaker aren't offered when the battle has no other
  living creature to target. The use could be taken, and the battle got stuck.
- Fixed: a battle could get stuck when Cleave, Horde Breaker or Deflect Attacks'
  redirect was used and nobody was within reach. The target question now also
  takes a `unitFeatureDecision` fill with `decline`, and says so with the new
  `acceptsDecline`: the use counts as declined and nothing is spent.
- Fixed: a battle could get stuck when a Reaction's damage ended a flight, such as
  an Opportunity Attack that dropped a flying Dragonborn to 0 Hit Points or broke
  the Concentration on Fly. The Reaction and the move it interrupted finish first,
  and then the table says how the creature falls.
- Fixed: Heroic Inspiration spent on a damage die was offered again on the save
  against Deflect Attacks' redirect, and taking it left the battle stuck. So did
  using it on that save after keeping the damage roll.
- Fixed: a battle became unreadable when a Druid in a Wild Shape form readied one
  of the form's attacks: every call returned an error, and the battle couldn't
  end. Each attack of a form can be readied, saved and released. A checkpoint also
  accepts an Opportunity Attack with a form's Unarmed Strike, which made
  `BattleCheckpointFrontierEnvelopeSchema` throw.
- Fixed: a battle could get stuck once an attack's damage was halved or deflected
  while a second creature still had its Opportunity Attack against the same move.
- Fixed: a battle could get stuck when an attack still asked something after its
  damage, such as Cleave, Horde Breaker or Stunning Strike, and an earlier answer
  was a Concentration save with a decision after the roll, such as Dark One's Own
  Luck, or, after a Reaction, the place where a dropped weapon landed.
- Fixed: a battle could get stuck when a Reaction attack hit a creature that
  concentrates and another creature could react to the damage: the Concentration
  save was never accepted.
- Fixed: a battle could get stuck when Cleave, Horde Breaker, an Opportunity Attack
  or Retaliation hit a Ranger with Multiattack Defense and a creature could react
  to the hit. The hit gave its own roll Disadvantage.
- Fixed: a battle could get stuck when a spell attack hit and a creature could react
  to the hit, such as a Bard with Cutting Words: always against a Ranger with
  Multiattack Defense, and against anybody when the roll had an Advantage that it
  used up, such as Guiding Bolt's. So could a weapon attack that rerolled a die of
  such an Advantage with Heroic Inspiration. The roll stands as it was made.
- Fixed: Multiattack Defense gave Disadvantage after a hit that Shield or Cutting
  Words had turned into a miss.
- Fixed: a question that brings damage now names the facts that a Reaction to the
  damage still needs, in the new optional `damageTakenReactionRequests`: who could
  react, to whom, within how many feet, and whether it has to see that creature.
  That covers Retaliation against a spell and Hellish Rebuke against an attack or
  a spell. The answer is one `damageSourceWithinReactionRange` fact per entry; without it
  the Reaction isn't offered, as before. The questions of an attack's or a
  damaging spell's targets and of a damaging spell's area have the field, only
  while such a Reaction could be taken.
- Fixed: Heat Metal's first question didn't say what it needs, so a table that only
  answers what is asked couldn't cast the spell. It now has `targetSpatialFactRequest`,
  as other questions about a chosen target do: copy it into `spatialFacts` with the
  `objectId`.
- Fixed: Heat Metal never told the table to say whether a creature holds or wears
  the glowing object, so nobody had to save to keep hold of it and nobody got
  Disadvantage. The question about who touches the object now carries
  `requestsHoldingOrWearing`, at the cast and on each later Bonus Action, and the
  MCP instructions name the `spellObjectHoldingOrWearing` fact that answers it.
- Fixed: a Fiend Warlock never got the Temporary Hit Points of Dark One's Blessing
  when somebody else dropped an enemy within 10 feet, because no question asked
  how near the enemy was. The `damageRelationshipDecisions` question that comes
  when a creature drops to 0 Hit Points now comes then too, and its new
  `targetWithinFeetOfBeneficiary` gives the distance: answer true only for an
  enemy that near. Not covered yet, not even for the Warlock's own kill: a lasting
  spell's later damage (its area, a ram of Flaming Sphere, the start or end of a
  turn), damage shared through Warding Bond, a Cloaker or a Rug of Smothering, and
  damage from an area that a spell grants or stores, such as Dragon's Breath, Call
  Lightning's later bolts and Glyph of Warding. Breaking: the unasked fact
  `enemyZeroHitPointTemporaryHitPointsBeneficiaryWithinRange` is gone.
- Breaking: a level gain that takes a Bard, Cleric, Druid or Sorcerer to class
  level 4 or 10 names the cantrip it learns in the new
  `preparedSpellcasting.gainedCantrips`, as creation does. A wrong count, a
  cantrip off the class list or one already known fails with
  `invalidListPreparedCantripGainCount`, `invalidListPreparedCantripChoice` or
  `duplicateListPreparedCantripSelection`.
- Find Steed runs in battle, with a Spell Slot or the free casting of Faithful
  Steed, through a new spell procedure, `creatureSummoning`. The cast asks one
  new hole, `summonedCreaturePlacement`: answer with a new `combatantId` for the
  steed, the `formOrdinal` of its creature type from the hole's `forms`, and the
  unoccupied space it appears in, at most `rangeFeet` from the caster. The steed
  joins the battle as a combatant with the Otherworldly Steed's numbers for that
  slot. Its turn comes directly after its caster's (ASSUMPTIONS A215), and its
  snapshot names the caster as `summonerId`. It leaves the battle when it drops
  to 0 Hit Points, when its caster dies, or when another casting replaces it. It
  doesn't stay with the character after the battle yet.
- Paladins gain Faithful Steed (`paladin_faithful_steed`) at level 5: Find Steed
  is always prepared, and the Character Sheet tracks one free cast of it (a
  `spellAccessFreeCast` resource) that a Long Rest restores. Outside a battle,
  spending the free cast only marks it as used, and the table plays the steed.
  Find Steed (`find_steed`) joins the SRD unit catalog so the grant resolves.
- Fixed in the SRD unit catalog: Summon Dragon's rules text no longer includes 38
  other spells, and its Draconic Spirit has AC 19 and Rend 1d6 + 9 at spell level
  5, as the Character Sheet's cast already did. The record no longer states a
  command range or saving throw proficiencies, which the SRD doesn't give it.
- Breaking: an Evoker gains Sculpt Spells at Wizard level 6
  (`wizard_sculpt_spells`, family `spell_save_protected_creatures`). When the
  Evoker casts an Evocation spell that makes the creatures in its area save, or
  releases a Readied one, battle asks a `spellTargetList` hole before the
  `savingThrowOutcome`: the creatures to protect, up to 1 plus the level the
  spell is cast at. A client has to answer it, with empty `targetIds` to protect
  none; a save outcome sent alone brings the question back. The hole's
  `minTargets` is `0`, which was always `1` before. A choice outside the hole's
  `choices`, a repeated one or too many are refused, and the question stays
  open. A protected creature the spell affects succeeds with
  `withoutRoll: true`, and takes no damage where a success halves it; one the
  save outcome doesn't name changes nothing. Wall of Fire, Wind Wall, Moonbeam,
  Hellish Rebuke and Searing Smite don't offer the choice yet, and a spell a
  glyph releases has none (ASSUMPTIONS A164).
- Fixed: a wrong answer to whom Careful Spell protects or Heightened Spell
  hinders was accepted, and then no saving throw report was, so the cast could
  be neither finished nor cancelled. The answer is now refused as it is given,
  with what is allowed, and a creature in an Antimagic Field is no longer among
  the `choices`. A chosen creature that the save outcome doesn't name no longer
  refuses the outcome. The choice then changes nothing, except that Heightened
  Spell's creature still has Disadvantage on its later saves against that Grease
  or Gust of Wind (ASSUMPTIONS A164).
- Fixed: a Halfling's Brave gives Advantage on the saving throw against Abjure
  Foes. The question lists it in `targetRollModes`; a save rolled with it was
  refused before.
- Fixed: Abjure Foes limits a creature to one of move, action or Bonus Action
  only while it is Frightened. The limit stayed for the turn when Aura of Courage
  or damage had already lifted the condition. It is back when the creature leaves
  the aura, and what the creature did that turn counts (ASSUMPTIONS A166). A
  monster that takes Multiattack under the limit makes all its attacks, no longer
  only the first.
- Fixed: `fill_battle_hole` could start one act with the `holeId` of another, such
  as `Wall of Fire Appears on` a creature with that of the same creature's entry.
  The battle kept the answer and then refused every right one, for good. The first
  answer now has to name a question of the act in `subject`, or it is refused with
  `BATTLE_FILL_HOLE_MISMATCH` and nothing starts.
- Fixed: a hit on a creature that could react to it, with Shield for example, left
  a battle that refused every answer when the attacker had declined Brutal Strike
  on an attack with Reckless Attack, or had answered Tactical Master either way.
  The attack now goes on after the Reaction, whether it is taken or declined, with
  the mastery property that was chosen.
- Fixed: a raging Barbarian had no Advantage on Strength checks and Strength
  saving throws in battle, and nothing said so. Every question that asks for one
  now lists it, such as the save against a Grapple or Entangle and the check that
  ends either, and it cancels with Disadvantage as elsewhere. A Strength save
  whose question lists it is refused if it is rolled with one d20, as against a
  spell or the Monk's Open Hand Technique. The `barbarian_rage` record in the SRD
  unit catalog states the benefit.
- A saving throw rolled in another mode than its question asks for is refused with
  a message that says how to roll it. Before, the message was about a reroll.
- Fixed: Spirit Guardians accepted an area of another kind, or a damage type it
  doesn't offer, and then refused every answer to its other question. Each is
  now refused as it is given, and the question stays open.
- A Monk of level 6 or higher has Empowered Strikes: each Unarmed Strike deals
  Force damage or its normal damage type. Discovery offers one act for each type
  on the Attack action, the Martial Arts Bonus Action and Flurry of Blows, and
  names the type: "Unarmed Strike (force)". Opportunity Attacks, Retaliation and
  readied attacks have the same choice, made when the attack is declared or
  readied (ASSUMPTIONS A165). A `monkFocusFlurryOfBlowsStrike` subject carries
  `attackDamageType` when there is a choice, and is refused without it; a Monk
  below level 6 has no choice and leaves it out. The Unarmed Strike in the
  battle init can have `alternateDamageType: "force"`. The grant kind is
  `grant_unarmed_strike_damage_type_choice`.
- Fixed: a Warlock created at level 7 or 8 now chooses its 6 Eldritch
  Invocations and can gain a level. Before, it got none, and every level gain
  was refused. Creation at any level offers every invocation whose
  prerequisites the Warlock can meet, such as Devil's Sight from level 2. An
  option that needs another invocation says so, as in "Thirsting Blade
  (requires Pact of the Blade)". An answer without the needed invocation is
  refused, and the question stays open. From level 2 the question comes after
  the cantrips and offers Agonizing Blast, Eldritch Spear and Repelling Blast
  once per known cantrip that fits, as in "Agonizing Blast (Eldritch Blast)"
  (`agonizing_blast:eldritch_blast`), so that each can be chosen again for
  another cantrip. Lessons of the First Ones still comes only with a level
  gain, because the effect of its Origin feat isn't supported. In the SDK,
  `CREATION_ELDRITCH_INVOCATION_OPTIONS` replaces
  `LEVEL_ONE_ELDRITCH_INVOCATION_OPTIONS` with another meaning: no longer the
  five invocations without a prerequisite, but every invocation that creation
  offers at some Warlock level, so check `prerequisites` before you use one.
  `eldritchInvocationCreationChoiceOptions` replaces
  `levelOneEldritchInvocationChoiceOptions`; it takes the unit library, the
  Warlock level and the known Warlock cantrips and returns the options of the
  creation question. A support profile can't narrow the Eldritch Invocations
  through `unitOptionIdsByChoiceKey` any more.
- While a battle with a spellcasting monster waits for an answer, `end_turn`,
  `end_battle` and `list_characters` give their ordinary answers again, no
  longer "MCP operation output projection failed."
- The class spell lists of the Bard, Druid, Sorcerer and Warlock now have their
  level 4 and 5 spells, the Wizard's its missing level 4 spells and the
  Ranger's Locate Creature, so creation and level-ups offer them. Conjure
  Minor Elementals, Conjure Woodland Beings, Arcane Eye and Fabricate join the
  SRD unit catalog. Still missing, with no record yet:
  Hallucinatory Terrain, Private Sanctum and Secret Chest.
- A character with Contact Other Plane, Daylight, Dimension Door, Dominate
  Person, Geas, Greater Restoration, Remove Curse or
  Telepathic Bond prepared can enter battle. None of these spells has a battle
  procedure, so none is offered there; until now each was taken for an
  unsupported form of a spell that has one, and stopped the battle from
  starting.
- Fixed: over MCP, a standing area of Black Tentacles, Cloudkill, Conjure
  Animals, Conjure Woodland Beings, Guardian of Faith, Insect Plague, Spirit
  Guardians, Wall of Fire or Wind Wall could be cast and then hurt nobody. The
  battle now offers `persistentAreaSaveDamageSave` among its acts, for each
  creature and each `areaMembershipTrigger` still open this turn, and the act's
  text says which creature and which moment it reports. `discoverBattleActs`
  lists these acts for an SDK host too. The report is also taken before a
  creature follows Command's order.
- Breaking, over MCP: the reports of one standing area about one moment are one
  act for all the creatures the battle asks the same thing. The act names one
  creature and lists the others in `otherActorIds`: to report one of those, send
  its id as the subject's `actorId` and as `targetId` in a saving throw's
  outcome, and leave `effectRef` and `holeId` as they are. A ChatGPT host still
  picks a report by its creature in `chatGptBattleOperations.acts`, and
  `discoverBattleActs` still gives an SDK host one act for each. The first
  question of these acts now has one `holeId` for all the creatures, so an SDK
  host that keeps questions by `holeId` must keep them by act as well. Where
  that question is the damage itself, as on entering a Wall of Fire, each report
  changes the `holeId`: take the next one from the answer.
- Breaking, over MCP: `unresolvedInputs` no longer repeats the inputs of acts
  that aren't started, which makes an answer during a battle 15 to 25% shorter.
  Read them in each act's `initialHoles`. It still lists what a started act
  waits for.
- Fixed: Sleet Storm's and Stinking Cloud's saves were not offered as acts
  either, and are now (`persistentAreaSaveCompositeSave`). A creature moved into
  Web or Sleet Storm on another creature's turn makes its save then; the battle
  refused that save until now (ASSUMPTIONS A147).
- Wind Wall joins the SRD unit catalog and runs in battle, through
  `persistentAreaSaveDamage` with the new `hazard` kind
  `deflectingWindAfterAppearance`. Its cast takes the table's wall
  (`anchoredPointOriginWallArea`). A creature in the wall as it appears makes a
  Strength save against 4d8 Bludgeoning damage; after that the wall harms
  nobody. When the wall deflects an arrow, a bolt or another ordinary
  projectile, name it by its effect in `projectileDeflectedBy`, on the attack's
  `attackTargetDistance` or `attackObjectTarget` fact: the attack then misses
  whatever its roll shows (ASSUMPTIONS A155). A ranged attack's target hole lists
  the standing walls that can be named in
  `attack.projectileDeflectingEffectRefs`. The table keeps the wall's shape,
  who is behind it, and the gases and flyers it stops.
- An effect that by its own rule doesn't depend on the creature that caused it
  stays when that creature leaves the battle: an infernal wound, Burning, the
  Wand of Paralysis's condition, a Phantom Steed's spell, and what a potion gives.
  Such an effect has `outlivesSource: true`. The questions about it name no
  source: `woundHitPointLoss`, a `spellTurnStartDamage` whose `trigger` is
  `burning`, and the wand's `conditionEndTurnSave`, which has the `effectRef`
  instead. Every other effect still ends with its source.
- Fixed: a push, a pull or a straight move that the attack can't make is refused
  with the target, where it can be corrected. A wrong distance used to be
  accepted there and then refused every roll that hit, and a straight move
  toward another creature was dropped without a word. The same holds for the
  Push mastery property.
- Fixed: a battle no longer becomes impossible to load when the target of the
  Allosaurus's granted Bite leaves it, or when a wound or a spell's restraint
  ends while a creature holds a readied action against it.
- Fixed: a Reaction offered during a monster's Multiattack can be taken. Shield,
  Hellish Rebuke, Counterspell, Retaliation, an Opportunity Attack and a readied
  response were offered there and then refused, while the monster still had
  attacks left. The Multiattack goes on afterwards. `reportReadyTrigger` is taken
  there too.
- Fixed: a battle goes on when Haste runs out on the creature that acts first in
  Initiative. The turn kept the additional action of the spell that had ended,
  and `end_turn` failed. A Slow that ran out there still kept that turn to either
  an action or a Bonus Action.
- Fixed: the action that Action Surge gives can stanch a wound, extinguish a
  fire, detach a monster or shake a creature awake.
- Fixed: a creature that was dead at the end of the turn on which it had to
  repeat its saving throw against Sleep or the Cockatrice's Bite repeats it at
  the end of the first turn it takes after it is revived. It used to be never
  asked for.
- Fixed: Chromatic Orb, Ice Knife's burst and Heat Metal ask for the Resistance
  die of the creature they damage.
- Breaking: a die of Resistance or Ray of Enfeeblement that an SDK host sends
  before the damage asks for it is refused at once, in every act; a die that no
  damage asked for used to block the battle. A host that sends all answers at
  once must now hold back Resistance's 1d4 and Ray of Enfeeblement's 1d8 until
  they are asked, if a Reaction can come before them.
- Breaking: End Turn refuses a wrong answer, an answer sent twice and an answer
  that it didn't ask for when they are sent, and says why. It used to keep some of
  them and then refuse the last right answer.
- Fixed: when the first answer to a casting is refused, the act is offered again
  with its first questions, so the table is still asked who could react with
  Counterspell.
- Fixed: a refusal shows the question that the battle asks next. After a request
  with a right and a wrong answer it used to show a question that was already
  answered.
- Breaking: Horde Breaker's hit offers the spells that a weapon's hit offers, a
  smite or Ensnaring Strike, and their casting opens its Reaction window. Cleave's
  hit doesn't yet (ASSUMPTIONS A90).
- Fixed: a battle could get stuck when a Reaction to Cleave's or Horde Breaker's
  attack killed the only other creature left to attack. The attack goes on
  (ASSUMPTIONS A190).
- Breaking: Cleave's and Horde Breaker's hits ask for the Resistance die of the
  second creature, and a decision to use either that an SDK host sends before the
  attack ahead of it has all its dice is refused at once; it could block the
  battle.
- Fixed: a creature under Ray of Enfeeblement can go on with Cleave or Horde
  Breaker after a Reaction, and use both on one hit. The battle asked for the 1d8 of
  the second or third hit again after every right roll. Horde Breaker's hit also
  takes its 1d8 when the first attack missed.
- Fixed: a battle could get stuck when a weapon or an Unarmed Strike hit a creature
  with Mirror Image, no duplicate took the hit, and a Reaction to it was offered,
  such as Shield or Cutting Words, whether or not it was taken. The attack now goes
  on.
- Fixed: a battle could get stuck when Shield or Cutting Words turned a spell's hit
  past Mirror Image into a miss, such as Chromatic Orb's, and the caster added a die to
  the roll, such as Bardic Inspiration's.
- Breaking: a roll for Mirror Image's duplicates that an SDK host sends before a hit
  asks for it is refused at once, with what to do, also when only a Reaction window
  comes before that hit. Sent before Cleave's or Horde Breaker's attack on a
  creature without duplicates, it used to block the battle.
- Fixed: what a Reaction to an attack's hit gives the next attack roll, such as a
  readied Guiding Bolt's Advantage, stays for the next roll. The attack that was
  reacted to used it up, although its roll was already made.
- Fixed: a hit of Chromatic Orb uses up the Advantage that was there for the next
  attack against its target, such as Guiding Bolt's, also when nobody can react to it.
- Fixed: Cutting Words can be used on a hit that the Boon of Combat Prowess made of
  a miss. It was offered and then refused.
- Fixed: a poison that keeps its target from regaining Hit Points stops doing so
  while a worn magic item or an aura makes the target immune to Poisoned.
- The Death Dog's and the Otyugh's Bites say which saving throw their target
  owes after the battle: the attack option's `after_battle` condition has a
  `laterSave` with its ability, DC, when it comes, and what a failure takes off
  the Hit Point maximum (ASSUMPTIONS A131).
- Breaking: Wall of Fire runs in battle, through `persistentAreaSaveDamage`. Its
  cast takes the table's straight or ringed wall
  (`anchoredPointOriginWallArea`). A creature in the wall as it appears makes a
  Dexterity save against 5d8 Fire damage. After that,
  `persistentAreaSaveDamageSave` asks only for the damage roll, with no save,
  when a creature enters the wall (`firstEntryOnTurn`) or ends its turn inside
  it or within 10 feet of the burning side (`turnEndInArea`). Each of the two
  happens once a turn, and a creature that does both burns twice (ASSUMPTIONS
  A152). The table keeps the wall's shape and burning side, and what it hides
  from sight. The new `hazard` kind is `damageWithoutSaveAfterAppearance`.
  Stationary `persistentAreaSaveDamage` effects now carry
  `damagedWithoutSaveThisTurn`: saved battles and Play Session continuations
  with an active Insect Plague or Black Tentacles fail to load and must be
  migrated by hand, by adding that field as
  `{ "firstEntryOnTurn": [], "turnEndInArea": [] }`.
- Surface spells can describe a ringed wall (`wall_ring`) and a side of an area
  that is chosen at casting (`side: "chosen_at_casting"`).
- Two more Stat Block attacks that grapple run: the Animated Rug of Smothering's
  Smother and the Tarrasque's Bite, with the Tarrasque's Multiattack. A Smother
  that hits a Medium or smaller creature asks the attacker, with a
  `unitFeatureDecision` hole, whether to grapple the target instead of dealing
  damage. Until that grapple ends, the target is Blinded and Restrained, takes
  damage at the start of each of its turns, gains a level of Exhaustion at the
  end of each of them, and takes the same damage as the rug, which is halved. A
  creature in the Tarrasque's Bite can't cast Misty Step (ASSUMPTIONS A158).
  Breaking: an authored `grapple_target`, and the attack option's `grappleRider`,
  can have `preventsTeleportation` and `smothering`; the attack option can have
  `smothersInsteadOfDamage`; a grapple can have `preventsTeleportation`; an active
  effect's `kind` can be `smotheringGrapple` and its `expiresAt` can be
  `untilGrappleEnds`; the `trigger` of a `spellTurnStartDamage` can be
  `smotheringGrapple`; and a start-of-turn occurrence can be
  `smotheringGrappleDamage`.
- Attacks that attach the monster to its target run: the Stirge's Proboscis, the
  Cloaker's Attach and Multiattack, and the Darkmantle's Crush. While it is
  attached, the Stirge drains its target at the start of each of its turns, the
  Cloaker blinds its target and shares the damage it takes with it, and the
  Darkmantle has Advantage against its target, the only creature it can attack.
  A Darkmantle that hits with Advantage covers its target, which is Blinded and
  gains a level of Exhaustion at the end of each of its turns. An attached
  monster can't move until it is off (ASSUMPTIONS A154). It comes off with the
  new `detachFromCreature` command, for 5 feet of its movement; with the new
  `detachCreature` action of its target or, for the Stirge and the Cloaker, of
  another creature in reach; or with the new `endAttachment` command, when the
  table rules that something moved the two apart. Breaking: an authored attack's
  `onHit` can hold an `attach_to_target`; the attack option can have an
  `attachRider`; an active effect's `kind` can be `attachedMonster` and its
  `expiresAt` can be `untilDetached`; the `trigger` of a `spellTurnStartDamage`
  can be `attachedMonster`; a start-of-turn occurrence can be
  `attachedMonsterDamage`; a `targetSpatialFacts` hole can have an
  `attachedMonsterReachRequest`; a spatial fact's `kind` can be
  `monsterDetacherWithin5Feet`; and the new action and commands are subjects.
- The ability check of a creature that helps another (stanching its wound,
  detaching a monster from it, or ending a spell's hold on it) names the table's
  fact that it needs in `helperReachRequest`. Breaking: on an `abilityCheck` hole
  this field replaces `requiresTableSpatialFact`. When Sanctuary can move an
  attack, its question carries the attack's `straightMovementRiderMinimumFeet`
  and `forcedMovementRider` too.
- Creatures that take the same damage as another (through Warding Bond, a
  Cloaker or an Animated Rug) are asked about it themselves. Moonbeam, Flaming
  Sphere, Spike Growth, Eldritch Blast, Scorching Ray, Cloudkill, Insect Plague
  and the other persistent areas now ask each of them for its Concentration save.
  One that has Relentless Endurance gets its own `attackDamageDisposition` hole
  wherever the creature dealt the damage would get one.
- Death Ward negates death from the sixth level of Exhaustion that suffocating
  gives: the creature stays at five and the spell ends (ASSUMPTIONS A154).
- Five more Stat Block attacks run: Hurl Flame of the Barbed Devil and the Horned
  Devil, the Iron Golem's Fiery Bolt, the Stone Golem's Force Bolt and the Violet
  Fungus's Rotting Touch. So do the Multiattacks of the two golems and the Violet
  Fungus. Hurl Flame sets an object on fire, but not a creature. An attack whose
  bonus fits Constitution alone uses Constitution (ASSUMPTIONS A113). A battle
  still can't start with an Iron Golem, because its Poison Breath doesn't run yet.
  Breaking: an authored attack's `start_burning`, and the attack option's
  `burningRider`, can have `creaturesAreUnaffected`.
- Three Stat Block attacks with special damage run, and so does the
  Half-Dragon's Multiattack. The Clay Golem's Slam reduces its target's Hit Point
  maximum by the Acid damage taken only (ASSUMPTIONS A104). The Half-Dragon's
  Claw deals damage of the type that the GM chose for its Draconic Origin: a
  battle now takes that choice as the combatant's `chosenDamageType`, which gives
  the Half-Dragon its Resistance too, and the MCP tools take it as
  `chosenDamageType` (ASSUMPTIONS A149). The Dragon Turtle's Bite says that its
  Fire damage gets no Resistance from being underwater. Breaking: an authored
  attack's `onHit` can hold a `damage_of_chosen_resistance_type`, its `damage` a
  `resistanceNotGrantedBy`, and its `decrease_hit_point_maximum_by_damage_taken`
  a `damageType`; the attack option's `hitPointMaximumDecrease` can have a
  `damageType`; and a Stat Block projection can fail with
  `unresolvedDamageTypeChoice`, `invalidDamageTypeSelection` or
  `inapplicableDamageTypeSelection`.
- Attacks that start fires run: the Fire Elemental's Burn and Multiattack, and
  the Magmin's Touch. A creature they hit starts burning, and takes 1d4 Fire
  damage at the start of each of its turns. It stops burning when it takes the
  new Extinguish Fire action, which leaves it Prone, or when the table says that
  the fire was doused, submerged or suffocated, with the new
  `endBurningForEnvironment` command (ASSUMPTIONS A144). An attack like these on
  an object needs the object's `flammability` in its `attackObjectTarget` fact;
  the target hole says so with `requiresObjectFlammability`, and the result's
  `objectIgnitions` lists the objects that start burning. Also fixed: the
  frontier of a battle that waits for the damage of the Pit Fiend's poison, or
  of Ensnaring Strike, at the start of a turn could not be decoded. And damage
  that comes from no creature now ends the conditions that any damage ends.
  Breaking: an authored attack's `onHit` can hold a `start_burning`; the attack
  option can have a `burningRider`; an active effect's `kind` can be `burning`
  and its `expiresAt` can be `untilExtinguished`; the `trigger` of a
  `spellTurnStartDamage` can be `burning`; a start-of-turn occurrence can be
  `burningDamage`; an action subject's `action` can be `extinguishFire`; and a
  runtime command can be `endBurningForEnvironment`.
- The Allosaurus's Claws run. A hit after a straight move of 30 feet knocks a
  Large or smaller target Prone, and the Allosaurus can then make one Bite attack
  against that target before its turn ends, which costs no action (ASSUMPTIONS
  A145). While it has no action left, the Bite is offered against that target
  alone. Breaking: an authored attack's `straight_movement_rider` can hold a
  `grantedAttackProcedureOrdinal`, and so can the attack option's
  `straightMovementRider`; and an action resource's `source` can be
  `statBlockHitGrantedAttack`.
- Stat Block attacks whose hit has a short-lived effect run. 5 SRD attacks become
  executable. The Worg's Bite gives the next attack roll against its target
  Advantage, until the start of the worg's next turn. The Pirate Captain's Rapier
  gives the pirate Advantage on its own next attack roll this turn, also after a
  hit on an object. The Balor's Lightning Blade keeps its target from taking
  Reactions until the start of the balor's next turn. The Frost Giant's Great Bow
  and the Merfolk Skirmisher's Ocean Spear decrease their target's Speed by 10
  feet until the end of its next turn, on each hit (ASSUMPTIONS A137). The Frost
  Giant's, the Balor's and the Pirate Captain's Multiattacks run too. Breaking: an
  authored attack's `onHit` can hold a `next_attack_roll_advantage`,
  `prevent_reactions` or `decrease_speed`; the attack option's
  `nextAttackRollRider` says whose rolls it affects in `rolls`, and its `mode` can
  be `advantage`; the attack option can have a `limitRider`; an active effect's
  `kind` can be `reactionsDenied`; and a Speed modifier's `overlap.feature` can be
  `statBlockAttack`. Saved battles and Play Session continuations that hold a
  `nextAttackRollRider` must be migrated by hand: give it `rolls: "byTarget"`.
- Stat Block attacks whose roll has Advantage in a printed circumstance run. 9
  SRD attacks become executable: those with Advantage against a target the
  attacker is grappling (the Ankheg's and the Mimic's Bites, the Bugbear
  Stalker's Morningstar and the Bugbear Warrior's Light Hammer), against a target
  that doesn't have all its Hit Points (the Giant Shark's, Hunter Shark's,
  Piranha's and Swarm of Piranhas' Bites), and during the first round of combat
  (the Doppelganger's Slam). The Giant Shark's and the Bugbear Stalker's
  Multiattacks run too, and the Mimic's Bite deals its higher damage to a target
  the Mimic is grappling. The attacks with Advantage against a target that
  doesn't have all its Hit Points aren't offered against objects. Breaking: an
  authored attack can hold an `advantageWhen`, and its `damage_with_alternative`
  can have a `when` of `target_is_grappled_by_source`; and the attack option can
  have an `attack.advantageWhen` and an alternative damage of
  `targetIsGrappledBySource`.
- The Death Dog's and the Otyugh's Bites and Multiattacks run. The Bites give a
  Poisoned condition that no turn ends: the target saves against it every 24
  hours (Death Dog) or after each Long Rest (Otyugh), and those saves and the Hit
  Point maximum their failures cost are for the table (ASSUMPTIONS A131). In a
  battle the condition isn't an active effect, so its target's sheet keeps it
  afterwards. Breaking: an authored attack's `onHit` can hold an
  `apply_condition_until_long_rest_save`, and a `target_saving_throw`'s `onFail`
  can be an `apply_condition_until_timed_save`; and the attack option's timed
  condition riders can have an `expiresAt` of `after_battle`.
- The Bearded Devil's Infernal Glaive and Multiattack run. A target that fails
  the Glaive's saving throw has an infernal wound: it loses 1d10 Hit Points,
  which isn't damage, at the start of each of its turns. The wound closes after 1
  minute, when a spell restores Hit Points to the target, or when the target or a
  creature within 5 feet takes the new Stanch Wound action and succeeds on a DC
  12 Wisdom (Medicine) check (ASSUMPTIONS A124). A target already wounded makes
  no saving throw. The loss is asked for by the `rolledDice` hole with
  `woundHitPointLoss`, as the start-of-turn occurrence `woundHitPointLoss`.
  Another creature's `abilityCheck` fill for Stanch Wound needs the spatial fact
  `woundStancherWithin5Feet`. Breaking: an authored `target_saving_throw`'s
  `onFail` can be a `receive_wound`; the attack option's
  `savingThrowRider.onFailure` can be a `wound`; an active effect's `kind` can be
  `wound`; and an action subject's `action` can be `stanchWound`.
- The Pit Fiend's Bite and Multiattack run. A target that fails the Bite's saving
  throw is Poisoned for up to 1 minute: it can't regain Hit Points, takes 6d6
  Poison damage at the start of each of its turns and repeats the save at the end
  of each (ASSUMPTIONS A122). The damage is asked for by the `rolledDice` hole
  with `spellTurnStartDamage`, as Ensnaring Strike's is, and the save by the
  `savingThrowOutcome` hole with `conditionEndTurnSave`. Breaking: an authored
  `target_saving_throw`'s `onFail` can be an
  `apply_condition_until_end_turn_save`; the attack option's
  `savingThrowRider.onFailure` can be a `conditionUntilEndTurnSave`; and a
  condition effect's `turnStartDamage.castOn` is null for an attack's damage. The
  labels of start-of-turn damage no longer call it a spell's.
- Stat Block attacks whose saving throw on a hit has a worse failure run. 2 SRD
  attacks become executable. The Homunculus's Bite Poisons a target until the end
  of the Homunculus's next turn, or, on a failure by 5 or more, for 1 minute,
  Unconscious until it takes damage. The Cockatrice's Petrifying Bite Restrains a
  target, which repeats the save at the end of its next turn and is Petrified for
  24 hours if it fails again (ASSUMPTIONS A120). The `savingThrowOutcome` hole of
  the Homunculus's Bite has `failureByFiveOrMoreIsWorse` in
  `statBlockAttackHitSave`; a failed roll's outcome then says
  `failedByFiveOrMore`. Breaking: an authored `target_saving_throw` can hold an
  `onFailByFiveOrMore` and an `onFail` that is an
  `apply_condition_until_repeated_save`; the attack option's
  `savingThrowRider.onFailure` is now a union with a `kind`; and a condition
  effect's `end` can be `followUpSave` or `dependentConditionEndsOnDamage`.
- A Petrified creature has Resistance to all damage and Immunity to the Poisoned
  condition.
- The saving throw a hit calls for now has Advantage from a feature that helps
  against the condition it avoids, such as Dwarven Resilience against Poisoned.
- Stat Block attacks whose hit calls for a saving throw run ("If the target is a
  non-Undead creature, it is subjected to the following effect. Constitution
  Saving Throw: DC 10."). 2 SRD attacks become executable: the Ghast's and the
  Ghoul's Claw, which Paralyze a target that fails until the end of its next
  turn. The hit asks for the saving throw after its damage, and after a Reaction
  to that damage; an Undead target and one the damage killed make none
  (ASSUMPTIONS A118). The `savingThrowOutcome` hole names the attack in
  `statBlockAttackHitSave`; with `elvesAreUnaffected` there, the table answers
  for an elf with an empty `outcomes`. Breaking: an authored attack's `onHit` can
  hold a `target_saving_throw`, a battle's attack option can carry a
  `savingThrowRider`, and a `savingThrowOutcome` hole can carry
  `statBlockAttackHitSave`.
- Stat Block attacks that push or pull their target on a hit run ("the satyr
  pushes the target up to 10 feet straight away from itself"). 7 SRD attacks
  become executable: the Satyr's Hooves, the Tough Boss's Warhammer and the Fire
  Giant's Hammer Throw push, the Merrow's Harpoon, the Shambling Mound's Charged
  Tendril and the Balor's Flame Whip pull, and the Ettin's Morningstar gives its
  target Disadvantage on its next attack roll, as the Hammer Throw does. With
  them the Multiattacks of the Ettin, Fire Giant, Merrow and Tough Boss run. The
  table states where the target ends up in an `attackForcedMovement` fact with
  the attack's target, and the target hole says which way and how far with
  `forcedMovementRider`; with no fact the target stays where it is, and a fact
  for another attacker or target, or for an attack that moves no target, is
  refused (ASSUMPTIONS A115). The result reports the movement in `shovePushes`.
  The Ettin and the Fire Giant now run in full, and the Merrow all but a trait.
  The Shambling Mound's and the Balor's Multiattacks stay text-only. Breaking:
  an authored attack's `onHit` can hold a `forced_movement` or a
  `next_attack_roll_disadvantage`, a battle's attack option can carry a
  `forcedMovementRider` and a `nextAttackRollRider`, and a `shovePushes`
  disposition can be `pulled`.
- A result's `shovePushes` now include the pushes of a Reaction attack (an
  Opportunity Attack or a readied attack), as with the Push mastery property.
  They used to be lost when the interrupted turn went on. While a move waits for
  another answer after the Reaction, such as Spike Growth's damage dice, the
  pending battle keeps them in `subjectResolutionPhase.objectOutcomes`.
- A creature that a Reaction to its move knocks Prone no longer finishes the walk
  it declared. The move stops, spends no movement and isn't in the result's
  `movements`, as already happened to the movement of a creature whose Speed
  became 0 (ASSUMPTIONS A160). A crawl goes on: a resolved movement whose path is
  all crawled carries `crawled: true`, which a battle saved while a Reaction to a
  Prone creature's crawl was open lacks and needs added by hand.
- A Reaction attack that asks for a damage roll or another answer after its attack
  roll keeps that roll. An answer used to be refused when the hit had already
  changed how the target is attacked, as when it knocked the target Prone.
- After a Reaction to an attack's hit, the attack's next question comes with the
  battle as it was before the hit. What the hit does, such as the Prone
  condition, shows once the attack is over, and happens once.

- Stat Block attacks that deal a second printed amount in one circumstance run
  ("5 (2d4) Piercing damage, or 2 (1d4) Piercing damage if the swarm is
  Bloodied"). 9 SRD attacks become executable: those of the Swarms of Bats,
  Crawling Claws, Insects, Rats, Ravens and Venomous Snakes, the Blood Hawk's
  Beak (more damage to a Bloodied target), and the Goat's and Giant Seahorse's
  Ram (other damage after a straight move of 20 feet, which the table states as
  for the Elk's, ASSUMPTIONS A110). The Blood Hawk and the Goat now run in full;
  the Swarm of Insects still can't start a battle (the GM chooses one of its
  Speeds). A hit deals one amount or the other, judged before its own damage.
  The Swarm of Piranhas' Bites and the Mimic's Bite stay text-only: their
  attack rolls can also have Advantage. Breaking: an authored attack's `onHit`
  can hold a `damage_with_alternative`, and a battle's
  `statBlockDamageSelection` an `alternativeDamageComponent`.
- Stat Block attacks that give a condition until a turn run ("the target has the
  Poisoned condition until the start of the devil's next turn"). 11 SRD attacks
  become executable, and 5 that were authored but couldn't be used now can: the
  Couatl's, Ettercap's, Giant Centipede's and Merrow's Bite, the Assassin's
  Shortsword, the Bearded Devil's Beard, the Bone Devil's Infernal Sting, the
  Cloud Giant's Thundercloud, the Giant Vulture's Gouge, the Hill Giant's Trash
  Lob, the Lich's Paralyzing Touch, the Oni's Nightmare Ray, the Quasit's Rend,
  the Sprite's Enchanting Bow, the Storm Giant's Thunderbolt and the Wyvern's
  Sting. With them the Multiattacks of the Assassin, Bone Devil, Ettercap, Hill
  Giant, Lich, Storm Giant and Wyvern run. The Giant Centipede, Giant Vulture,
  Hill Giant and Wyvern now run in full; the Assassin and the Lich still can't
  start a battle (a Bonus Action and lair-dependent Legendary Actions). The
  target gets the condition with the damage, unless it is immune or a
  spell like Protection from Evil and Good prevents it, and can't regain Hit
  Points while a devil's poison that says so lasts (ASSUMPTIONS A129). A 20 on a
  Death Saving Throw then counts as a success, for Chill Touch too. Breaking:
  an authored attack's `apply_condition` can carry `expiresAt`, now also
  `source_next_turn_start`, and `preventsHitPointRegain`, and a battle's attack
  option can carry `timedConditionRiders`.
- Stat Block attacks that grapple on a hit run ("it has the Grappled condition
  (escape DC 15)"). 24 SRD attacks become executable, and with them the
  Multiattacks of the Giant Crocodile, Giant Scorpion, Grick, Griffon, Purple
  Worm and Tyrannosaurus Rex. The Giant Scorpion, Grick, Griffon and
  Tyrannosaurus Rex now run in full, and the Crocodile, Giant Crab and Giant
  Crocodile all but their traits; the Aboleth, Kraken and Vampire still can't
  start a battle (lair-dependent Legendary Actions). The battle applies the size
  limit, the escape DC, Restrained while the grapple holds and the Mimic's
  Disadvantage on the escape check. An attack whose claws or tentacles all hold
  a creature can target only those creatures, and the Tail of the Giant
  Crocodile and the Tyrannosaurus Rex can't target the creature in its jaws
  (ASSUMPTIONS A128). The Animated Rug of Smothering's, Roper's, Tarrasque's and
  Ankheg's grappling attacks stay text-only: each does more than these rules
  cover. Breaking: an authored attack's `onHit` can hold a `grapple_target`, a
  battle's attack option can carry a `grappleRider`, and a `BattleGrappleLink`
  holds either a `hand` or the `attackProcedureRef` of the attack that grapples.
  A grappler can now let go during a Multiattack too, between its attacks.
  Restoring a saved battle refuses a grapple that its attack couldn't hold.
- Stat Block attacks that deal extra damage and knock Prone after the attacker
  "moved 20+ feet straight toward" the target run. 15 SRD attacks and the
  Elephant's, Mammoth's and Triceratops's Multiattacks become executable. The
  Boar, Elk, Giant Boar, Giant Elk, Giant Goat, Minotaur of Baphomet, Minotaur
  Skeleton, Rhinoceros, Triceratops, Warhorse and Warhorse Skeleton now run in
  full; the Elephant, Mammoth and Gorgon run the attack but still have a
  text-only action, and the Wereboar still can't start a battle (form-restricted
  Speeds). The table states the move in an `attackerMovedStraightTowardTarget`
  fact with the attack's target, which the target hole asks for with
  `straightMovementRiderMinimumFeet`, and can state one move for an attacker and
  target (ASSUMPTIONS A110). Breaking: an authored attack's `onHit` can hold a
  `straight_movement_rider`, and a battle's `statBlockDamageSelection` a
  `straightMovementBonusDamageComponent`.
- A Stat Block attack that knocks its target Prone on a hit (the Dire Wolf's
  Bite) now also does so as an Opportunity Attack or a readied attack.

- Limited uses that a character spends in a battle now stay spent afterwards: a
  Fighter's Second Wind and Indomitable, a Barbarian's Rage, a Sorcerer's Innate
  Sorcery, an Orc's Adrenaline Rush and Relentless Endurance, a Dragonborn's
  Breath Weapon and Draconic Flight, and a Goliath's Large Form. Settling a
  battle, and `end_battle`, report them in `resourceExpenditures`, the sheet
  resources and `list_characters` show them, and the next battle starts with the
  uses that are left. A Short Rest gives back one use of Second Wind and of Rage
  and all uses of Adrenaline Rush. A Long Rest gives back all uses of each.
  Settlement refuses a limited use that the sheet doesn't track, instead of
  dropping it. Breaking: `characterBuildResources` needs the build's `species`,
  because it now returns a species trait's uses too.
- Breaking: a creature saves against Web at most once per turn. One that saved at
  the start of its turn is no longer offered a save for entering the webs later
  that turn, or the other way round. Sleet Storm already worked this way. A Web
  effect lists the creatures that saved in `savedThisTurn`, which replaces
  `entrySavedThisTurn` and `startTurnSavedThisTurn`. Saved battles and Play
  Session continuations with an active Web fail to load and must be migrated by
  hand, by putting the creatures of both old lists in the new one.

- Conjure Animals works in battle. Its cast asks for a `spellAreaChoice` whose
  area is `unoccupiedSpaceOriginEmanation`, answered like Guardian of Faith's.
  Once the caster has spent movement on its turn, `movableZoneReposition` moves
  the pack, up to 30 feet over the turn: its hole's `movableZone.destination` is
  `unoccupiedSpaceCasterSees`, and its fill then needs `casterSightFacts` for the
  space the pack ends in. When the pack comes within 10 feet of a creature, or a
  creature enters that area or ends its turn there, the caster can force a save
  with `persistentAreaSaveDamageSave` and the triggers `areaMovesIntoSpace`,
  `firstEntryOnTurn` and `turnEndInArea`, on a creature it sees
  (`casterSightFacts`), once per turn. A snapshot's `emanationAuras` lists the
  area within 5 feet of the pack, with the new `aroundAreaId`: report the caster
  there with `reportEmanationAuraMembers` for its Advantage on Strength saves.
- Guardian of Faith works in battle. Its cast asks for a `spellAreaChoice` whose
  area is `unoccupiedSpaceOriginEmanation`: place the Large guardian in an
  unoccupied space and answer with `unoccupiedSpaceOriginEmanationArea`, an
  `areaId` that no other guardian of the caster has, and `casterSightFacts` for
  that space. Report an enemy of the caster that comes within 10 feet of the
  guardian, or starts its turn there, with `persistentAreaSaveDamageSave` and the
  new triggers `enemyFirstEntryOnTurn` and `enemyTurnStartInArea`. A creature
  makes one save on a turn at most. The damage is fixed, so no damage roll is
  asked unless the caster's Bestow Curse adds its die. The area is gone from the
  caster's effects once the guardian has dealt 60 damage, counted before the
  creatures' Resistance, Vulnerability and Immunity (ASSUMPTIONS A146).
- The Hydra's heads run in battles. A head dies when the damage of one turn
  reaches 25, and the Hydra dies with its last one. At the end of its turn it
  grows two heads for each that died and regains 20 Hit Points, unless it took
  Fire damage since its last turn. Its Multiattack makes one Bite for each living
  head, and each head beyond the first gives it a Reaction for Opportunity
  Attacks, so it can make several against one creature (ASSUMPTIONS.md A157).
- Breaking: a saving throw hole against a spell gives its DC as a number,
  `dc: { kind: "fixed", dc: 16 }`, on the casting and on every later save. It
  said only `caster_spell_save_dc`, and a caster with two spellcasting classes
  has two. That form remains in a hole only when the battle can't tell the
  number, as when the caster has left it.
- In the ChatGPT app, castings of one spell that read the same now differ in
  their summary: the slot level and whether it is a Spell Slot, a Pact Slot or a
  free casting, and the class where a caster has several.
- In the ChatGPT app, `report_light_exposure` takes `inLight` and
  `report_aura_members` takes `memberIds` beside the Act's key. Both took the key
  alone, which could only repeat the last report, so a trait such as Sunlight
  Sensitivity never applied there and an aura such as Aura of Protection reached
  only its owner. The summary of these acts now names the creature or the aura
  and its last report.
- An Opportunity Attack is no longer offered against a creature that an earlier
  Reaction to the same movement left dead or Unconscious (ASSUMPTIONS.md A157).
- Breaking: those traits have the new effect kinds `multiple_heads` and
  `opportunity_attack_reaction_per_head_beyond_first`, and a Multiattack can have
  `perLivingHead`. A Stat Block's mechanics in a battle have the new required
  `opportunityAttackReactionPerExtraHead`, and a creature with heads needs
  `multipleHeads` in its execution state, so Play Session continuations saved
  before this change no longer decode.
- Three more Stat Block traits run in battles. The Assassin's Evasion leaves it
  no damage on a successful Dexterity saving throw for half damage and half on a
  failed one, unless it is Incapacitated. The Invisible Stalker has the
  Invisible condition for the whole battle. The Rakshasa, with Greater Magic
  Resistance, succeeds on saving throws against spells and other magical effects
  without rolling, and the attack rolls of spells miss it, a natural 20 too
  (ASSUMPTIONS.md A153).
- Fixed: a Monk's or Rogue's Evasion counts against every effect with a
  Dexterity saving throw for half damage. It was left out for a Dragonborn's
  Breath Weapon, Dragon's Breath, a Glyph of Warding's explosive rune and spells
  whose area stays, such as Flaming Sphere.
- Breaking: every saving throw hole can carry `targetAutomaticSuccesses`, the
  targets that succeed without rolling, and a rolled outcome for one of them is
  refused. The new traits have new effect kinds
  (`dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated`,
  `has_invisible_condition` and
  `saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss`),
  and a Stat Block's mechanics in a battle have the new required
  `saveDamageReplacements`, `constantConditions` and `automaticMagicDefense`, so
  Play Session continuations saved before this change no longer decode.
- Stat Block traits on Opportunity Attacks and Reactions run in battles. A
  creature with Agile (Deer, and the familiar form Rat) provokes no Opportunity
  Attacks when it moves, and one with Flyby (Flying Snake, Gargoyle, Giant Owl,
  Giant Wasp, Hippogriff, Pteranodon, and the familiar form Owl) none when it
  flies; so does a Druid in such a form. A creature with Reactive (Marilith) can
  take one Reaction on every turn: a spent one comes back as each turn starts.
  `opportunityAttackExecutionCandidates` takes the mover's `speedKind`, which
  decides whether a creature with Flyby is a candidate.
- Breaking: those traits carry new effect kinds
  (`movement_does_not_provoke_opportunity_attacks`,
  `flying_does_not_provoke_opportunity_attacks` and
  `one_reaction_on_every_turn`), and a Stat Block's mechanics in a battle have
  the new required `unprovokingMovements` and `reactionOnEveryTurn`, so Play
  Session continuations saved before this change no longer decode.
- Stat Block traits that depend on light run in battles: Sunlight Sensitivity
  (Kobold Warrior, Specter, Drider, Wight and Wraith: attack rolls and ability
  checks), Sunlight Weakness (Shadow: every D20 Test) and Light Sensitivity
  (Cloaker: attack rolls in Bright Light). The battle doesn't measure light: the
  new `reportLightExposure` runtime command (MCP tool `report_light_exposure`),
  offered between subjects for each creature with such a trait, reports whether
  it is in the light its trait names (ASSUMPTIONS.md A148). Until a report the
  creature is in none.
- The Hobgoblin Captain's Aura of Authority runs in battles: it and the allies
  in its 10-foot Emanation have Advantage on attack rolls and saving throws. The
  table reports those allies with the existing `reportEmanationAuraMembers`
  command. A creature benefits from every such aura it is in. Any feature or
  trait aura now also ends while the creature it comes from is dead.
- Breaking: those traits carry new effect kinds
  (`attack_roll_and_ability_check_disadvantage_in_sunlight`,
  `d20_test_disadvantage_in_sunlight`, `attack_roll_disadvantage_in_bright_light`
  and `emanation_attack_roll_and_saving_throw_advantage`), a Stat Block's
  mechanics in a battle have the new required `abilityCheckRollModes`, and its
  procedures can be an `emanationAura`, which has no `procedureOrdinal`. Play
  Session continuations saved before this change no longer decode.
- Stat Block traits that change rolls by a creature's own state run in battles:
  Bloodied Fury (Boar, and Giant Boar on melee attack rolls), Bloodied Frenzy
  (Berserker, saving throws too), Blood Frenzy (Sahuagin Warrior) and Blurred
  Form (Steam Mephit). They reach any attack roll the creature makes, Unarmed
  Strikes included, and a Druid in a form that has one. The traits carry new
  effect kinds, such as `attack_roll_advantage_while_bloodied`. Breaking: a Stat
  Block's mechanics in a battle have the new required `stateAttackRollModes`, so
  Play Session continuations saved before this change no longer decode.
- Breaking: Black Tentacles joins the SRD unit catalog and runs in battle, through
  `persistentAreaSaveDamage`. Its cast takes the table's 20-foot square of
  ground with the caster's view of it (`unanchoredPointOriginGroundSquareArea`,
  whose `casterSightFacts` decide whether the caster sees it). A creature in
  the square as it appears, entering it or ending its turn there makes a
  Strength save, once a turn, with `persistentAreaSaveDamageSave`. If it fails,
  it takes 3d6 Bludgeoning damage and is Restrained until the spell ends or it
  takes the `escapeSpellRestraint` action (ASSUMPTIONS A142). Stationary
  `persistentAreaSaveDamage` invocations and effects now carry a `hazard`:
  `damageHalvedOnSave` for Insect Plague, `damageAndRestrained` for Black
  Tentacles. Saved battles and Play Session continuations with an active or
  prepared Insect Plague fail to load and must be migrated by hand, by adding
  that field.
- Legendary Resistance has a typed trait for the 32 SRD Stat Blocks that have
  it; admission still requires supported actions and the rest of the creature's
  mechanics. A saving throw a supported creature fails, with or without a roll, is asked
  again with `failedSavingThrowSuccesses` while it has a use left; answer with
  the same outcome and `failedSavingThrowSuccess: { kind: "succeed" }` or
  `{ kind: "decline" }`. The choice comes after rerolls and added dice
  (ASSUMPTIONS A141). A Concentration saving throw offers it too, and so do a
  Grapple's, a Shove's and Sanctuary's save.
- Breaking: a creature that saves against a Grapple, a Shove, Punch and Grab
  or Sanctuary makes the decisions after the roll that other saving throws
  offer: rerolls, added dice, then the choice to succeed. The save's outcome
  has the shape of a Concentration saving throw's: `succeeded` with
  `d20TestRoll`, or with `withoutRoll: true` when there was no roll. In
  `shoveOutcome`, `failedEffect` stays beside it. In
  `targetingSaveInterdictionOutcome`, `succeeded` replaces `saveSucceeded` and
  `failedOutcome` replaces `outcome`. `failedEffect` and `failedOutcome` are
  needed once the save stands failed; a save that stands successful ignores
  them, and a fill that adds a decision may correct them. Sanctuary's hole says
  the attacker's `rollMode` on this save against a spell, and
  `automaticSuccess: true` for a creature that succeeds on such saves without
  rolling; the outcome must match. A target that automatically fails both saves
  of a Grapple or a Shove gives `withoutRoll: true`, and another target rolls
  with the roll mode of a save it can choose. A check to escape a grapple still
  answers `grappleOutcome` with `succeeded` alone. Saved battles and Play
  Session continuations that hold one of these saves must be migrated by hand.
- An attack that hits a creature with Sanctuary no longer asks for the
  attacker's save against it again after a Reaction to the hit, and the
  decisions on a readied action's roll are paid for once, by the creature that
  rolls. A Reaction that lowers a readied action's check, such as Cutting Words
  on a Hide, lowers it.
- An attack or spell goes on after a Reaction when it doesn't ask again for a
  saving throw that already has decisions, a Concentration saving throw
  included. Before, the Reaction or every answer after it was refused, and the
  saved battle didn't load.
- A saving throw's `failedByFiveOrMore` may change with a reroll or an added
  die, so that it describes the roll that stands.
- `resolveBattleRuntimeSubjectWithTableD20TestCircumstances` and
  `endBattleRuntimeTurnWithTableD20TestCircumstances` accept a saving throw
  rolled with the Advantage or Disadvantage the table ruled for it.
- A battle can start with a creature whose uses depend on its lair. Its input
  takes `inLair` (MCP's `start_battle` too), which sets its Legendary Actions
  and Legendary Resistance. Without it, initialization fails with
  `unresolvedLairPresence`, which replaces
  `unsupportedLairConditionalLegendaryActionUses`. MCP's `list_stat_blocks`
  says which Stat Blocks need it in `usesDependOnLair`.
- The Stat Block trait carries the new effect kind
  `choose_success_on_failed_saving_throw`, with its `uses`.
- Frightened attack rolls and supported ability checks use one dedicated
  `frightenedSourceSight` question tied to the actual roller and exact roll.
  Answer `value.sourceFacts` with each current source's `sourceId` and `spatial`
  observations. The accepted answer survives continuations and JSON restoration;
  contradictory replacements are refused. Attack target placement does not
  silently answer this separate question. Spellcasting ability checks retain the
  same qualification. A source outside the battle stays table-owned.
- Frightened movement requests carry `frightenedSourceIds`. Answer one
  `frightenedSourceApproaches` entry, `{ sourceId, movesCloser }`, per source for
  the whole route, including additional Speed segments. Moving closer is refused;
  a rule already sending the creature away exempts only that particular source.

- An attack roll counts every means by which the attacker sees its target, its
  own senses included. The `attackTargetDistance` and `spellTarget` facts take
  optional `targetSightFacts` (the sight line, the light at the target and any
  obscurement), so a target in Darkness or fog gives Disadvantage unless a sense
  pierces it, and Faerie Fire's Advantage needs an attacker that sees the target.
  On a spell attack they need the exact `distanceFeet`. Without them eyesight
  assumes an open line in good light, and `attackAttackerCannotSeeTarget` still
  closes the line, so existing calls need no change. One behaviour changes: a
  Blinded attacker without Blindsight in range gets no Advantage from Faerie Fire
  against an outlined object, even when `attackerCanSeeObject` is true.

- Deflect Attacks' redirect, Abjure Foes and Superior Hunter's Prey count every
  means by which their user sees the target, its own senses included, and Bardic
  Inspiration every means by which its target sees the Bard. A Blinded Monk
  can now redirect an attack to a creature its Blindsight reaches. The request
  for the target carries a `targetSightRequest`: whose sight the choice needs and,
  in `sightFactsRequiredFor`, the targets only a special sense could show. Answer
  it with `sightFacts` (distance, cover, sight line, light and obscurement) on the
  target's own spatial fact, or for Bardic Inspiration with the fact that the
  target hears the Bard. A choice is refused as `invalidFill` when it lacks
  required facts, or when its facts put the target out of sight or out of the
  feature's range. Without optional facts eyesight assumes an open line in good
  light, so an ordinary choice needs no change. `discoverBattleActCandidates`
  takes the session's senses as an optional last argument, from
  `battleObserverSensesForContext`; pass them so that a character's class and
  species senses count.

- Cutting Words and Uncanny Dodge count every means by which their user sees the
  creature, its own senses included. A Blinded Rogue whose Blindsight reaches the
  attacker can now use Uncanny Dodge. A `reactionModifier` choice that needs its
  responder to see a creature carries a `sightRequirement`: the creature, the
  range where the rule gives one, and whether the table's `sightFacts` are
  `required` or `optional`. Answer it with `sightFacts` (distance, cover, sight
  line, light and obscurement) on the `reactionRollOrDamageReduction` selection.
  A selection without required facts is refused as `invalidFill`, as is one whose
  facts show that the responder can't see the creature or that it is out of
  range. Without optional facts eyesight assumes an open line in good light, so
  an ordinary selection needs no change.

- An Opportunity Attack opens when its reactor sees the mover by any means, its
  own senses included. A Blinded reactor whose Blindsight reaches the mover now
  gets the Reaction, and a threat in `provokedOpportunityAttacks` takes optional
  `moverSightFacts` (the sight line, the light at the mover and any obscurement),
  so Darkness or fog between the two rules it out unless a sense pierces it.
  Without those facts, eyesight still assumes an open line in good light. Two
  behaviours change for existing callers: movement is refused as `invalidFill`
  when only a reactor's Truesight could show it the mover and the threat has no
  `moverSightFacts`, and a creature fleeing from Dissonant Whispers no longer
  provokes a reactor that can't see it.
  `opportunityAttackExecutionCandidates` takes the session's senses as an
  optional last argument, from the newly exported
  `battleObserverSensesForContext`; pass them so that a character's class and
  species senses count. `opportunityAttackThreatEqual` now also compares cover
  and these facts.
- Mirror Image's duplicates can take the hit of every weapon attack. An
  Opportunity Attack or other Reaction attack, Cleave and Horde Breaker now ask
  for the duplicates' roll when they hit, as the Attack action already did, and
  each of a turn's attacks has its own roll. A weapon attack no longer asks for
  the roll a second time after a Reaction to the hit, such as Shield.

- Blur and Mirror Image read the attacker's own senses. Blur's Disadvantage
  goes when the attacker's Blindsight or Truesight reaches the caster at the
  attack's distance, and Mirror Image doesn't affect an attacker that has
  either sense, at any range. Opportunity Attacks and other Reaction attacks,
  Cleave and Horde Breaker now count Blindsight and Truesight too, against
  Blur and against Invisible creatures. Breaking: the target facts
  `attackerPerceivesObscuredTargetWithSense` and
  `attackerUnaffectedByDuplicateHitInterceptionWithSense` are gone, and a fill
  that carries one is rejected; a battle or continuation saved while an attack
  with such a fill was in progress no longer loads. Give the combatant its
  sense instead: a Stat Block's `senses`, or a class feature or species trait
  that grants it.

- An Elf's chosen lineage and a Warlock's Devil's Sight reach the shared sight
  decision. A Drow's Darkvision reaches 120 feet instead of the Elf's 60, and a
  Warlock with Devil's Sight sees normally in Dim Light and Darkness of both
  kinds within 120 feet. Characters built through the Character Sheet route
  need no change. A caller that builds a combatant itself passes
  `speciesLineageId`, and a `normalSightInTheDark` entry with its range in
  `invocationFeatures`. Battle sessions saved before this change keep the
  senses they had. Breaking: a perception projection's `specialSenses` can list
  the `normalSightInTheDark` kind, and names each sense once, with its longest
  range, when two sources give it.
- A character's death now ends its item Attunements in Battle, including
  ability-item changes to HP, attacks and spellcasting. Revivify and saved
  Battle restoration keep them ended; settlement removes the bonds from the
  Character Sheet. Charges, spent uses, item custody and magic that needs no
  Attunement remain. The SDK compiles this one-way transition when admitting
  the character; it does not rebuild arbitrary equipment changes in battle.

- The shared sight decision answers each question a rule asks.
  `resolveObserverSightBy` says whether the observer sees the target by
  certain means (Blur asks about Blindsight and Truesight), and
  `resolveObserverLineOfSight` whether the target is within the observer's
  line of sight, which Blinded and an Invisible target don't break. An
  Unconscious observer perceives nothing, by any sense;
  `combatantCanSeeWithBlindsight` agrees. The decision also covers sight
  that is normal in Darkness of both kinds (a `normalSightInTheDark` sense)
  and a target on the Ethereal Plane, which only callers that build the facts
  themselves can supply. Breaking: a sighting's
  `means` is a list of every means that succeeds instead of the first one,
  in `ObserverSightDecision`, `ObserverLocationDecision` and so
  `combatantSightOfTarget`; and `ObserverSightFacts` requires
  `observerUnconscious` and `targetEthereal`, with `observerSeesInvisible`
  renamed `observerSeesInvisibleAndEthereal`.

- Breaking: Call Lightning is supported in battle. Its cast takes the table's
  storm Cylinder (`unanchoredPointOriginCylinderArea`) and resolves the first
  bolt; while the caster concentrates, each Magic action calls another bolt
  through the `grantedAreaSaveDamageAction` command, with no Spell Slot. The
  table reports who is within 5 feet of each bolt's point. The caster must see
  the cloud's point and each bolt's point: `unanchoredPointOriginCylinderArea`
  requires `casterSightFacts` (distance, cover, sight line and light at the
  point), and a bolt's saving throw area is the new `visiblePointSphereArea`,
  which requires them too. The battle reads the caster's conditions and senses
  against them, so a Blinded caster without Blindsight can't cast it or call a
  bolt (ASSUMPTIONS A106). Every bolt is a
  damage roll of the casting, so Elemental Affinity's modifier joins one of
  them. The `grantedAreaSaveDamageAction` effect gains an optional
  `hostAreaId`; its saving throw hole's `lengthFeet` becomes `area`, either
  `{ kind: "attachedCreatureCone", lengthFeet }` (Dragon's Breath) or
  `{ kind: "pointSphereUnderHostArea", radiusFeet, hostAreaId }`. Saved
  battles and Play Session continuations paused on that hole fail to load
  and must be migrated by hand. Casting outdoors in
  a storm (control of that storm, 1d10 more damage) is not run.
- Breaking: Revivify now runs in battles (procedure `reviveDeadCreature`). It
  targets a creature that died within the last ten rounds, which returns with
  1 Hit Point, its Death Saving Throws reset, 1 Exhaustion level fewer and the
  effects still on it. The target fill must carry a new table fact,
  `spellTargetSpiritDecision` (`returns` or `refuses`), which the hole asks for
  with `requiresSpiritDecision`; a refusal still spends the casting
  (ASSUMPTIONS A126). The diamond, death of old age and missing body parts stay
  with the table. Each creature in a battle now has a `deathTime`, so Play
  Session continuations saved before this change no longer decode.
  Settling a battle into a Character Sheet now writes the battle's Exhaustion
  level to the sheet.
- Gaseous Form runs in battle (new spell procedure and active effect
  `mistCloudForm`). For up to an hour of Concentration its targets fly 10 feet
  and move in no other way, may enter and stop in other creatures' spaces, have
  Resistance to Bludgeoning, Piercing and Slashing damage, Immunity to Prone and
  Advantage on Strength, Dexterity and Constitution saves, and aren't offered
  attacks, spells or uses of objects. The form ends on a target that drops to 0
  Hit Points, or that takes the new action `endMistCloudForm` (MCP tool
  `end_misty_form`), or that Dispel Magic frees; when it was aloft, the table is
  asked about the fall. The Cloud Giant, Djinni, Efreeti and Oni cast it from
  their stat blocks. It can't be Readied or Quickened yet. The readings are in
  ASSUMPTIONS A174.
- Freedom of Movement runs in battle (new spell procedure
  `unhinderedMovement`, new active effect of the same kind). For an hour,
  Difficult Terrain costs its targets no extra movement, spells don't reduce
  their Speed or give them the Paralyzed or Restrained condition, and they
  have a Swim Speed equal to their Speed. A target that is grappled is offered
  a new act, the runtime command `escapeGrappleWithMovement` (MCP tool
  `escape_grapple`), which ends one grapple for 5 feet of movement and no
  action. Condition active effects that a spell gives now carry
  `magical: true`. The spell's record no longer grants Immunity to the
  Paralyzed and Restrained conditions; it uses four new effect atoms:
  `ignore_difficult_terrain`, `block_magical_speed_reduction`,
  `block_magical_condition` and `escape_nonmagical_restraints`. The readings
  are in ASSUMPTIONS A127.
- Overlapping Phantasmal Killer castings now apply only the casting with the
  greatest average recurring damage, or the newest when equally potent.
  Other castings remain stored and resume when that casting ends. A successful
  end-of-turn save does not trigger the suppressed casting again that turn.
  Stored battles carrying this newly introduced recurring effect need its
  spell combining key populated from the originating spell before restoration.

- Phantasmal Killer runs in battle, through `saveGatedDamage`. A failed Wisdom
  save deals the Psychic damage and leaves the new active effect
  `attackAndAbilityCheckRollModeEndTurnSave`: Disadvantage on attack rolls and
  ability checks while the caster concentrates, up to 1 minute. At the end of
  each of its turns the creature saves again (the `savingThrowOutcome` hole's
  `abilityD20TestRollModeEndTurnSave`, whose `affectedAbility` is now an
  ability or `"attackRollsAndAbilityChecks"`). A success ends the spell; a
  failure asks for a new `rolledDice` roll of the casting's dice
  (`spellTurnEndDamage`) and deals it in full (ASSUMPTIONS A114). A successful
  save against the cast deals half the damage and the caster doesn't
  concentrate. Stored in a Glyph of Warding, it lasts its full duration.

- Suggestion runs in battle, through `saveGatedCondition`: one creature within 30
  feet that the caster sees is Charmed while the caster concentrates, up to 8
  hours. Its `spellTargetList` question has the new `targetHearingFactRequest`:
  answer it with that `spellTargetHearsAndUnderstandsCaster` fact beside the
  `spellTarget` fact, or the target is refused. A Deafened creature isn't
  offered. The table plays how the creature pursues the suggestion, and reports
  the activity done with the new runtime command `completeSuggestedActivity`, the
  MCP tool `report_suggested_activity_done`, on any creature's turn. That ends
  the spell, as damage from the caster or an ally does. The condition effect's
  `targetDamagedByCasterOrAlly` escape has a new optional `alsoEndsWhen`
  (ASSUMPTIONS A211).
- Fixed: when a creature's save, an immunity or damage from the caster's side
  ends a Concentration spell whose Charmed condition such damage ends, and it has
  no other target, the caster stops concentrating.
- Dispel Magic ends Suggestion, Charm Person and Charm Monster: aimed at the
  charmed creature or at the spell itself (`activeEffectKind` `condition`), with
  the ability check for a casting of a higher level than its Spell Slot
  (ASSUMPTIONS A212).
- In the Surface schema a duration's `earlyEnd` can be
  `target_completes_suggested_activity`, and a creature target selection can ask
  for `comprehension`: `hears_and_understands_caster`.
- Charm Monster joins the SRD unit catalog and runs in battle, through
  `saveGatedCondition` as Charm Person does: any creature within 30 feet, one
  more for each slot level above 4, Charmed for 1 hour or until the caster or
  its allies damage it.
- Frightened creatures whose spell or feature records the source now qualify
  attack rolls and ability checks against that source's line of sight before
  rolling. The new `frightenedSourceSight` question identifies each source
  separately, including one other than the attack target. Accepted answers
  belong to one roll and survive its continuation replay. Blinded and Invisible
  do not themselves remove this Disadvantage; an obstructed sight line does.
  Standalone Frightened conditions without a source remain table adjudicated.

- Fear runs in battle, through `saveGatedCondition` with the new failed-save
  effect `dropHeldAndDashAway`. Each creature in the Cone that fails its Wisdom
  save drops what it is holding: a `compelledDropPosition` hole for each object
  a character holds, a `heldObjectFacts` hole for any other creature, and the
  result's `droppedObjects`. While Frightened, it must flee on each of its
  turns with `executeCompelledFlee`, whose movement hole includes the Dash the
  flight takes; without a movement fill it has nowhere to move and keeps its
  action. The rest of the turn is its own (ASSUMPTIONS A116). Its end-of-turn
  save's hole carries `conditionEndTurnSave.onlyWithoutLineOfSightToSource`,
  and the `savingThrowOutcome` fill then needs `lineOfSightToSource`: with
  `"withinLineOfSight"` it has no outcomes, with `"outOfLineOfSight"` the
  creature's save. The condition effect's `turnRestriction` can now be
  `dashAwayFromSource`. The Surface has the effect
  `compelled_dash_away_each_turn` and a repeat save's `onlyWhen`.

- A spell's failed save no longer gives a condition to a creature whose Stat
  Block, or an effect on it, makes it immune to that condition (Hold Person on
  a creature immune to Paralyzed, for example).
- Banishment runs in battle, through `saveGatedCondition`. A creature that
  fails its Charisma save is taken off the battlefield, Incapacitated, for as
  long as the spell lasts: its condition effect carries the new `transport`, and
  the battle snapshot marks the creature with `awayFromBattlefield`
  (`"harmlessDemiplane"`). While it is away, target holes leave it out, fills
  that name it and acts of its own are refused, its grapples end, it is in no
  aura, and its light is gone. Its turns still come (ASSUMPTIONS A119). It is
  back when the spell ends. An Aberration, a Celestial, an Elemental, a Fey, or
  a Fiend stays away when the spell lasts its full minute: it is then marked
  `"anotherPlane"`, and End Turn passes its turns until the table removes it.
  The Surface's `transport_exile` effect has the new `afterFullDuration`.
- Blink runs in battle, as the new spell procedure `turnEndEtherealPhase`. While
  it lasts, End Turn on the caster's turn asks one more `rolledDice` hole, with
  `turnEndEtherealPhase`: a d6, after everything else that ends with the turn. On
  a 4 to 6 the caster is on the Ethereal Plane until the start of its next turn,
  or until the spell ends if that comes first: the battle snapshot marks it with
  `awayFromBattlefield: "etherealPlane"`, and it is out of reach there as a
  banished creature is. A creature with See Invisibility or Truesight still sees
  it. The table places it when it returns, within 10 feet of the space it left.
  Dispel Magic ends it (ASSUMPTIONS A173).
- While a creature isn't on the battlefield (Banishment, Blink), its Gust of Wind
  doesn't blow, its Warding Bond shares no damage with it, it gives a ranged
  attack beside it no Disadvantage, and nobody changes its altitude with
  Levitate. A creature it frightens is no longer asked for the line of sight to
  it: its rolls have no Disadvantage, and Fear's save at the end of the turn
  takes the save alone. End Turn of the creature before it now takes what its own
  next turn starts with, such as a save, which used to be refused.
- Breaking: Dispel Magic takes only a target that its question offers. A spell or
  a light on a creature that isn't on the battlefield is no longer one.

- A creature's Stat Block condition immunities now keep every condition an
  active effect gives from affecting it. Until now only its immunity to Prone,
  and to Charmed's consequences, did.
- Bestow Curse runs in battle, as the new spell procedure `saveGatedCurse`. The
  target makes a Wisdom save, and if it fails the new hole `spellCurseChoice`
  asks the caster for one of the curses it lists: Disadvantage on checks and
  saves with one ability, Disadvantage on attack rolls against the caster, or a
  Wisdom save at the start of each of the target's turns to avoid taking the
  Dodge action. That save is a `savingThrowOutcome` hole whose
  `spellTurnStartSave.save` has `failureForces: "dodge"` in place of
  `successEnds`. The slot decides the duration: Concentration up to 1 minute, or
  10 minutes at level 4, then 8 hours, 24 hours or until dispelled without
  Concentration at levels 5, 7 and 9. The curse is the new active effect
  `spellCurse`, and of several castings on one creature only the most recent
  applies (ASSUMPTIONS A121). The fourth curse, 1d8 extra Necrotic damage, isn't
  offered yet.
- A creature that took the Dash action has no movement left while its Speed is
  0 (Grappled, Restrained, Unconscious, Steady Aim). Before, it could still
  move the Dash's extra distance. A combatant's `movement.remainingFeet`, the
  remaining feet of each of its `speedKinds` and the movement hole's budget
  are 0 until the Speed is back; `dashMovementBonusFeet` doesn't change.
- Stunning Strike and Turn Undead now end the Concentration of a creature that
  fails its save: Stunned and Turn Undead's conditions make it Incapacitated.
  When Stunning Strike is resolved before the attack's damage, that damage no
  longer asks the Stunned creature for a Concentration saving throw.
- A grapple now ends as soon as anything leaves its grappler Incapacitated.
  Turn Undead, Stunning Strike ordered after the damage, spells such as Hold
  Person and Sleep, Haste's lethargy and a spell's damage that drops the
  grappler to 0 Hit Points used to leave the target Grappled, with Speed 0,
  until some later attack or movement checked the grapple.
- Stunning Strike, Cunning Strike's Poison option, Turn Undead and Abjure Foes
  now respect Immunity to the condition they give, from a Stat Block (the
  Hydra and Stunned, for example), an active effect or an aura. The save is
  still made and the use still spent, but a failed save doesn't give the
  condition. Turn Undead gives an Undead immune to Frightened only
  Incapacitated, and it still moves away; one immune to both isn't turned.
- Dominate Beast joins the SRD unit catalog and runs in battle, through
  `saveGatedCondition`: one Beast within 60 feet is Charmed while the caster
  concentrates, up to 1 minute, or 10 minutes, 1 hour or 8 hours with a level
  5, 6 or 7+ slot. Its condition effect ends by the new `damageSave`: each
  time the Beast takes damage it repeats the save, without Hideous Laughter's
  Advantage, in the same `saveGatedConditionRepeatSave` hole, and a success
  ends the spell. The table plays the Beast as the caster commands; the
  caster's Reaction is spent alongside the Beast's when the table identifies
  the response as commanded through `reactionCommand`; autonomous Reactions
  spend only the Beast's. Interrupt holes supply the active controller and
  source identifiers, and an unavailable controller cannot command a Reaction.
- A spell invocation's `spellRuleFacts.duration` is the duration at the slot
  it is cast with, not the base duration and its upcast tiers.
  applies (ASSUMPTIONS A121).

- Bestow Curse offers its fourth curse, `extraDamageFromCaster`: 1d8 extra
  Necrotic damage when the caster damages the target with an attack roll or a
  spell. A `rolledDice` hole for such damage lists the curse in
  `spellTargetDamageRiders`, as the new kind `spellCurseDamageRider`, with one
  entry for each cursed creature the roll can damage. The fill gives one more
  roll group for each entry, after the roll's other groups. The field is new on
  the damage rolls of spells without an attack roll, of Chromatic Orb, of lasting
  areas, of turn-start and turn-end spell damage and of Glyph of Warding's
  explosive rune.
  Without the curse no hole changes. A successful save doesn't halve the extra
  damage, and a creature immune to the rest of the damage doesn't take it
  (ASSUMPTIONS A130).

- Stat Block attacks printed as a "Melee or Ranged Attack Roll" run, each made
  in melee or at range as the attacker chooses. 16 SRD attacks and the
  Archmage's, Guard Captain's and Mage's Multiattacks become executable, and
  Bugbear Stalker, Gladiator, Goblin Minion, Guard, Guard Captain, Kobold
  Warrior, Mage, Ogre, Pirate, Salamander, Solar and Warrior Infantry run them
  in battles; the Archmage, Lich, Werebear and Wereboar still can't start a
  battle (a qualified immunity, lair-dependent Legendary Actions and
  form-restricted Speeds). A weapon thrown from the Stat Block's Gear is used
  up, and the attack ends with the last one; weapons that return never run out
  (ASSUMPTIONS A109). Both types use the same ability, the melee one when
  several fit (ASSUMPTIONS A113). Breaking: an authored attack's `attackType` can be
  `melee_or_ranged`, with `reachFeet`, `rangeFeet` and an optional
  `thrownWeapon`; a battle's attack selection for one carries
  `statBlockAttackType`, and its counted weapons are a `thrownWeapon` resource
  pool. A battle or Play Session saved before this version with a creature whose
  attacks changed here, such as the Ogre, can't be restored.
- Characters can wear magic items. The Cloak of Protection, the Ring of
  Protection and Bracers of Defense are published. A worn item is an owned
  `itemInstance` with `remaining: 0`, and `loadout.wornItems` lists the
  instance ids of the ones on the character; `setCharacterSheetEquipmentLoadout`
  and MCP's `setEquipmentLoadout` take the whole list, or `null` for none.
  While its attuned owner wears it, a Cloak or Ring adds 1 to Armor Class and
  saving throws, and the Bracers add 2 to Armor Class without armor or a
  Shield. Each saving throw's hole shows the bonus as a roll modifier term
  with `source: "wornItem"`, Death Saving Throws included, for the table to
  add. In Wild Shape a worn item falls, merges or stays on like other
  equipment, and an item that fell is no longer worn after the battle. The
  table decides how many rings or cloaks fit at once.
- The Ring of Resistance, the Periapt of Proof against Poison and the Brooch of
  Shielding are published and worn the same way. An owned Ring of Resistance
  names the damage type the GM gave it in the new optional `damageType` of its
  `itemInstance`; a build whose ring names none, or whose other items name one,
  is refused (`ownedItemDamageTypeInvalid`). The Periapt stops Poison damage
  and the Poisoned condition: its wearer doesn't gain the condition, and one
  they already had doesn't affect them until the Periapt is off. The Brooch
  halves Force damage and stops Magic Missile's. The Character Sheet's passive
  defenses list what worn items give, with the new `damageImmunities`.
- The Amulet of Health, Gauntlets of Ogre Power and the Headband of Intellect
  are published and worn the same way. While its attuned owner wears one, their
  Constitution, Strength or Intelligence is 19, unless it is that high without
  the item. `build.abilityScores` stays the character's own scores, which level
  gains and prerequisites read; the new `characterBuildAbilityScoresInEffect`
  gives the ones to play with. The Hit Point maximum follows Constitution:
  putting the amulet on heals nothing, and taking it off brings current Hit
  Points down to the lower maximum (ASSUMPTIONS A117). In Wild Shape such an
  item merges or is worn, and can't fall: the equipment hole lists it in the
  new optional `cannotFall`.
- The Stone of Good Luck and the Sentinel Shield are published. The stone is
  listed in `loadout.wornItems` like a worn item, in a hand or a pocket alike:
  while its attuned owner has it on their person, every ability check hole and saving throw lists its +1. A
  held Sentinel Shield, trained or not, gives Advantage on Wisdom (Perception)
  checks and on Initiative, in `characterBattleInitiativeRollMode` and in the
  battle. For the stone, the new `characterBattleInitiativeItemBonus` gives what
  to add to the Initiative roll before calling `characterBattleInitiativeScore`.
- `passivePerception` in a battle follows what reaches a creature's Wisdom
  (Perception) checks, for characters and Stat Blocks: fixed bonuses and
  penalties (the stone's +1, Enthrall's -10), 5 more for Advantage and 5 less
  for Disadvantage, Poisoned included.
- Breaking: `combatantPerceptionCommunicationProjection` takes the whole
  `BattleState` the combatant is in, not only what its conditions need.
- Breaking: a loadout Shield's `magic`, in a battle and in
  `characterSheetSelectedEquipmentFacts`, has the new kind
  `initiativePerceptionAdvantageTemplate`, which carries no `bonus`.
- Surface: equipment predicates have the new kind `item_on_person`.
- The Potions of Heroism, Invisibility, Invulnerability and Resistance are
  published. Like a Potion of Healing, each is an owned `itemInstance` with
  `remaining: 1`, drunk or administered from the hand with a Bonus Action and
  then used up. They ask for no roll: their effects last on the creature that
  swallowed them, with nobody concentrating. Heroism gives 10 Temporary Hit
  Points and the effect of Bless, which adds no second d4 to a casting of Bless
  (ASSUMPTIONS A123). Invisibility ends early like the spell. An owned Potion of
  Resistance names its damage type in `damageType`, like the Ring of Resistance.
  The Potion Miscibility table is left to the table.
- The Potions of Climbing, Flying and Giant Strength are published and used the
  same way, each for 1 hour. Climbing gives a Climb Speed equal to the
  creature's Speed, and Advantage on Strength (Athletics) checks to climb: the
  new `climbingSkillCheck` makes such a check for a table that asks for one.
  Flying gives a Fly Speed equal to its Speed, with hover, and asks the table
  about a fall when it ends, like the Fly spell. Giant Strength is five Units,
  one for each row of the SRD's table (`magic_item_potion_of_giant_strength_hill`,
  `_frost_or_stone`, `_fire`, `_cloud` and `_storm`). It raises a lower Strength
  score, and with it checks, saving throws, the DC of a grapple or shove, and a
  character's Unarmed Strikes and weapon attacks. A Finesse weapon can then use
  either ability. The attack and damage bonuses printed in a Stat Block stay as
  printed (ASSUMPTIONS A135).
- Breaking: an active effect `specialSpeedGrant` that gives a Fly Speed can now
  have the speed `equalToSpeed`. The new active effect kinds are
  `climbingCheckAdvantage` and `abilityScoreFloor`.
- When an effect that gives a Fly Speed ends, the table is asked about a fall
  only if no other effect still gives the creature a Fly Speed.
- A worn item that sets the Strength of a Wild Shape form also raises the saving
  throw and skill modifiers printed in the form's Stat Block.
- The greater, superior and supreme Potions of Healing, the Elixir of Health,
  the Potion of Vitality and the Potion of Poison are published and used the
  same way. The healing potions ask for their own dice. The elixir ends
  Blinded, Deafened, Paralyzed and Poisoned. Vitality ends Poisoned and removes
  every Exhaustion level, on the Character Sheet too. The Potion of Poison asks
  for 4d6 Poison damage, then for a DC 13 Constitution save against an hour of
  Poisoned. A creature that gives it to another is the source of that damage
  (ASSUMPTIONS A138). Magical contagions, and the most Hit Points from each Hit
  Point Die for 24 hours after a Potion of Vitality, are left to the table.
- The Potions of Growth, Diminution and Speed are published and used the same
  way. Growth gives the "enlarge" effect of Enlarge/Reduce for 10 minutes.
  Diminution gives its "reduce" effect for 1d4 hours, and asks for that roll.
  Each ends a casting of Enlarge/Reduce the creature is already under. A later
  casting applies in its place, and the potion goes on when that casting ends
  (ASSUMPTIONS A49). Speed gives the effects of Haste for 1 minute with no
  lethargy after them, and they don't add up with a casting of Haste
  (ASSUMPTIONS A123).
- The Wands of Magic Missiles, Fireballs and Lightning Bolts are published. Each
  is an owned `itemInstance` with its charges in `remaining`. The spell of a wand
  in hand is offered like any other, once for each level its charges pay for,
  with an invocation tagged `heldItemCharges`. It takes no Spell Slot and no
  components, so Counterspell doesn't answer it, and uses the save DC the wand
  prints. The last two wands work only for a holder attuned to them. When a
  spell takes the last charge, the new command `rollHeldItemDestruction` asks
  for the wand's d20 before the turn can end, whoever's turn it is (ASSUMPTIONS
  A151), and a battle settles to the Character Sheet only once it is rolled. A
  wand regains 1d6 + 1 charges at dawn.
- The Wand of Fear and the Staff of Healing are published and work the same way,
  each with several spells on one pool of charges. The wand casts Command with
  only the options flee and grovel, and Fear in a 60-foot Cone: that
  invocation's reference has `coneLengthFeet`, so a host can show it. The staff
  needs Attunement by a Bard, Cleric or Druid. A spell from an item adds the
  highest of its holder's spellcasting ability modifiers, which Magic Initiate
  and a species trait can give too (ASSUMPTIONS A156).
- The Wand of Paralysis is published. `activateHeldItemCharge` offers its ray to a
  holder attuned to it, and asks for one creature and its save in one
  `savingThrowOutcome`, with the `unitFeatureVisibleTargetWithinRange` fact.
  A failed save gives the Paralyzed condition for 1 minute, with a new save at
  the end of each of the creature's turns. The last charge asks for the wand's
  d20 next, and nothing is spent before it is answered (ASSUMPTIONS A159).
- The Necklace of Fireballs is published. `giveMagicItem` asks how many beads it
  has (`charges`, up to 9). List the copy in `wornItems`. While it is
  worn, the new `throwWornItemCharges` command offers a throw of each number of
  beads. It asks for the creatures and objects in the Sphere and the creatures'
  saves in one `savingThrowOutcome`, then for the one damage roll, and settles
  each creature's damage in turn. The first question also asks which creatures
  could take a Reaction to the damage (`damageTakenReactionRequests`). The
  Character Sheet keeps the beads that are left (ASSUMPTIONS A169).
- Breaking: Cloud's Jaunt runs in battle. A Goliath that chose it is offered a
  Bonus Action teleport while it has a Giant Ancestry use left
  (ASSUMPTIONS A225). The new kind `giantAncestryTeleport` joins the battle
  support profiles, the feature's procedure executions and the act bindings.
  `giantAncestryBenefitBattleRun` returns `teleport` for it, and `notRunYet` is
  gone.
- The Javelin of Lightning is published, as a magic template variant of the
  Javelin: own it as `main:weapon_javelin+magic_item_javelin_of_lightning`. Its
  attacks offer Lightning beside Piercing as their `attackDamageType`. While an
  attack of the Attack action is left, the new `throwWeaponAsBolt` command throws
  a javelin that is in hand, or can be drawn, as a bolt in that attack's place.
  It asks for the creatures in the Line, their saves and who could take a
  Reaction to the damage in one `savingThrowOutcome`, then for the one damage
  roll, and the javelin is back in hand (ASSUMPTIONS A170).
- The Staff of Fire is published. Its 10 charges cast Burning Hands, Fireball and
  Wall of Fire with the holder's own spell save DC, for a Druid, Sorcerer, Warlock
  or Wizard attuned to it. While it is in hand it also gives that holder
  Resistance to Fire damage, with or without charges left, in battle and in the
  Character Sheet's `damageResistances`. In battle it ends when the holder falls
  Unconscious, and it doesn't work inside an Antimagic Field.
- Owned equipment can carry `weaponDawnUses`: how many copies of a magic weapon
  have spent a use that returns at dawn. Settling a battle records the bolts it
  spent, and `applyCharacterSheetWeaponDawnReset` gives them back for an
  identified dawn, once for each dawn. So do `characterSheetAtDawn` and
  `passDawn`, without a roll.
- Breaking: the `recharged` list of `characterSheetAtDawn` and `passDawn` can
  have an entry of a second shape for such a weapon, `itemId` and `readyCopies`,
  beside the entries with `instanceId`, `definitionId` and `remaining`.
- A character whose off hand names a copy of a weapon that is owned under its
  main-hand id no longer brings one copy too many into battle.
- Magic Resistance applies to a repeated save against a magical condition even
  after the creature that caused it has left the battle.
- A repeated save against a condition from an item's spell keeps the DC that the
  item prints. A battle refuses an item that prints a save DC for a spell it
  can't keep that DC for, such as Slow.
- Disciple of Life adds nothing to a healing spell cast without a Spell Slot,
  such as Magic Initiate's. It used to add 2 plus the spell's level.
- A character attuned to an item can start a battle when Magic Initiate or a
  species trait gives it a spell it casts once without a Spell Slot.
  Initialization used to throw.
- A `compelledBehaviorOptionChoice` fill must be one of the `choices` its hole
  offers.
- Readying a spell that a feature casts without a Spell Slot, such as Magic
  Initiate's, now uses up that casting. It used to stay available.
- Two castings of Haste on one creature give it one additional action a turn,
  not two.
- Breaking: the active effect `spellGrantedActionResource` has the new field
  `spellCombiningKey`. In a battle's `heldConsumable`, an outcome of kind
  `timedEffects` has `duration` (was `durationTicks`), which is `fixed` or
  `rolled`. A battle saved before this change no longer loads when a creature in
  it can cast Haste or is under it, or when a character started it with a potion
  with lasting effects in hand, such as a Potion of Heroism.
- Surface: a `consumable_effects` duration can be `rolled_time`, and
  `effect_of_spell` can name the spell's `modeId`, or say that the spell's
  `aftermath` is `none`.
- Breaking: the `attackDamageDisposition` hole's `attackerId` is optional. It is
  absent when no creature deals the damage, as when a creature drinks a Potion
  of Poison by itself.
- A condition that ends when its creature takes any damage, like the Frightened
  condition from Abjure Foes, now also ends on damage that no creature dealt,
  such as a fall.
- Breaking: the held potion's names no longer say healing. The subject command
  is `consumeHeldPotion` (was `consumeHeldHealingPotion`), the hole and fill
  kind is `consumableRecipient` (was `consumableHealingRecipient`), and the
  types are `BattleConsumableRecipientHole` and `BattleConsumableRecipientFill`.
  The battle's `heldConsumable` (was `heldConsumableHealing`) holds the
  potion's `outcome` instead of its Surface mechanics; `admitHeldConsumable`
  makes it from an owned copy. A character's `procedureBindings` have the new
  kind `heldConsumable`, the source of a potion's effects.
- Surface: magic items have the new mechanics families `consumable_effects`,
  `consumable_restoration` and `consumable_poison`. A held potion's `outcome` in
  a battle has the matching kinds `timedEffects`, `restoration` and `poison`.
- Surface: magic items have the new mechanics family `spellcasting_charge_pool`:
  one charge pool, and `castings` that name a `spellId`, the `castLevels` it is
  cast at, the `chargeCost` of each and the save DC the item prints. A casting can
  also have an `areaOverride`, a Cone in place of the spell's, and
  `allowedOptions`, the only options of Command it has.
- Surface: an activation of a `shared_charge_pool` can have a `save_gate` phase
  in place of its healing: one visible creature within a range, a save with a
  fixed DC, and a condition with its duration and repeated save.
- Breaking: a character's execution has the new procedure binding kind
  `heldChargedItem`. A battle or Play Session continuation saved while the
  character held an item with activations fails to load with "Saved Battle held
  or worn item has no procedure of its own." and must be started again.
- Surface: a magic item can have `thrown_spell_detonation` mechanics: a worn item
  with a pool of charges that never return, thrown to detonate together as the
  spell it names. The record of the Necklace of Fireballs changes to it.
- Surface: `spellcasting_charge_pool` mechanics can have a `passive`, the
  Resistance an item gives while it is held. The record of the Staff of Fire
  changes to this family from `composite`.
- Surface: a magic weapon template can be for one named weapon
  (`template: "named_weapon_magic"` with `weaponApplicability.kind:
"named_weapon"`), and a variant can have `thrown_weapon_bolt` mechanics. The
  record of the Javelin of Lightning changes from a `magic_item` to such a
  `weapon_template`.
- Breaking: a character weapon's `magic` has the new kind `thrownBoltTemplate`,
  which says whether the bolt is `ready` or `spentUntilDawn`. The `areaInput` of
  a feature's `savingThrowOutcome` can be an `areaMembership` with a
  `lineToTarget`.
- Breaking: a worn item's benefits can include `thrownDetonation`, the first that
  counts charges, and a character's execution has the new procedure binding kind
  `wornChargedItem` for it. The `areaInput` of a feature's `savingThrowOutcome`
  can be a `pointOriginSphereSaveDamageArea`.
- Breaking: a character's spell access can come from a `heldItem`, and a battle's
  `heldItemChargePool` can hold either family of charge pool.
- Breaking: `endCharacterSheetAttunement` needs the `unitLibrary`, since ending
  an Attunement can lower the Hit Point maximum. A host that changes worn items
  or Attunements itself calls the new `characterSheetAfterEquipmentChange`,
  which replaces `characterSheetWithoutAttunementsIfDead`. In a battle,
  `origin.d20Statistics.abilityScores` are the character's own scores;
  `characterAbilityScores(origin)` adds the worn items. `characterBuildHitPoints`
  reads the build's `equipment` too.
- `@dnd/battle-runtime` exports `combatantOwnConditions`, a creature's
  conditions without the Immunity an aura or a worn item gives it. A sheet
  settled from a battle keeps those.
- Ray of Sickness and Cunning Strike's Poison no longer store the condition on
  a creature whose aura, feature or worn item makes it immune.
- Breaking: a battle's roll modifier terms and `targetBonuses` have the new
  source `wornItem`, which names a `sourceUnitId` and no procedure. The
  unpublished duplicate Unit `cloak_of_protection` is gone; use
  `magic_item_cloak_of_protection`.
- Characters can be attuned to magic items. `build.equipment.attunements` names
  the attuned items: `{ kind: "itemInstance", instanceId }` for one with
  charges, or `{ kind: "catalogItem", itemId }` for a magic weapon, armor or
  Shield. A Short Rest attunes a character to one item, or ends an Attunement:
  `completeShortRest` takes `attunementFocus: { kind: "attune", item }` or
  `{ kind: "endAttunement", item }`. It refuses a fourth item, a second copy
  of one (ASSUMPTIONS A125), an item that needs no Attunement and a class or
  spellcaster prerequisite the character doesn't meet; a saved build with such
  an Attunement is refused too. `endCharacterSheetAttunement` ends one the
  table says is lost (the item too far away for a day, or attuned to another
  creature). Death ends them all, and a destroyed item's Attunement ends with
  it.
- An item that requires Attunement its holder lacks now works as its
  nonmagical self instead of being refused: a Defender Longsword fights as a
  Longsword and a magic Shield gives its normal +2. The item keeps its magic
  as a property (`magic: { kind: "unattunedTemplate", ... }`), so Magic Weapon
  still refuses it. A held item with charges stays in hand and offers no
  activation (`heldItemChargePool.unattuned`). Attuned, a variant that Battle
  or the Character Sheet can't run, such as Defender's, is still refused.
- Breaking: `CharacterWeaponMagic`, `ArmorMagic` and a loadout Shield's `magic`
  have the new kind `unattunedTemplate`, which has no `bonus`. Raise Dead's and
  Reincarnate's `deferredMechanics` name
  `dead_glossary_exhaustion_return_cleanup`, since death itself now ends
  Attunement.
- A character gains a new class only with a score of at least 13 in the
  primary ability of that class and of every class it already has (SRD 5.2.1
  "Multiclassing"), which nothing checked before. A finalized class path that
  falls short is an `illegalFinalization` with the cause
  `multiclassPrerequisitesNotMet`; a class level gain fails with that code.
  Both name the gained class and the classes whose prerequisite isn't met.
  The background's increases and the feats of earlier levels count. A saved
  character that never qualified for its second class no longer restores.
- Stoneskin and Greater Invisibility join the SRD unit catalog and run in
  battle. Stoneskin gives one willing creature Resistance to Bludgeoning,
  Piercing and Slashing damage while the caster concentrates, up to 1 hour;
  the diamond dust it consumes stays with the table. Its `scalarBuff`
  invocation carries the new effect `damageResistances`, one
  `damageResistance` active effect per damage type. Greater Invisibility gives
  one touched creature the Invisible condition for up to 1 minute, and the
  target keeps it when it attacks, deals damage or casts a spell. Breaking: a
  `directCondition` invocation's active effect may now have the `end` kind
  `expiry` as well as `targetAction`.

- Magic Resistance runs in battles for the 34 SRD Stat Blocks that have it,
  and for a Druid in a form that has it. A saving throw against a spell or
  another magical effect offers the creature Advantage in `targetRollModes`,
  which cancels with any Disadvantage. ASSUMPTIONS A136 lists which saves
  count. The Stat Block trait carries the new effect kind
  `saving_throw_advantage_against_spell_or_other_magical_effect`.
- A class with Spellcasting or Pact Magic chosen as the second class at
  creation now brings its spells and spell slots: a Fighter 1 / Wizard 1
  chooses the Wizard's cantrips, spellbook and prepared spells, and has the
  slots of a level 1 Wizard. Before, creation offered none of these choices,
  and the character had at most the extra cantrip of a Divine Order or Primal
  Order. A draft on such a class path now has those extra choice holes. A
  character saved without them no longer restores: it fails with
  `missingCreationChoices`, which names each missing choice. Later levels in
  that class add to its spells, Sorcerer level 2 included.
- Creation asks for the subclass, and that subclass's choices, of every class
  that is high enough for one. It asked only for the starting class's before, so
  a Fighter 5 / Paladin 5 had no Paladin oath. A host that fills a draft from its
  own list of holes must fill the new ones too: without them finalization fails
  with `missingCreationChoices`.
- An existing character can gain its first level in any class it qualifies for,
  with that class's multiclass proficiencies, level 1 feature choices, spells
  and spell slots, and matches a character created with both classes. It is a
  `classLevelGain` whose `gainedChoices` make each choice of that level;
  `newClassLevelGainChoiceHoles` lists them with their options, and a gain that
  misses one fails with `invalidClassLevelChoices`, naming it. A skill, tool or
  feat the character already has isn't offered. The other level gain tags fail
  with `firstClassLevelTakesGainedChoices`. Breaking: an earlier version let a
  character gain its first level in Barbarian, Fighter, Rogue or Sorcerer
  without all of that level's choices: Weapon Mastery for the first three, a
  skill and a language too for Rogue, and spells for Sorcerer. A character saved
  after such a gain no longer restores.
- A Sorcerer's Metamagic level gain (`sorcererLevelGain`) also gains the
  prepared spells and spell slots of the new level, as for Sorcerer 9 to 10.
  Before, from Sorcerer level 2 such a gain kept the old spells and slots, and
  naming the new spells failed with
  `unsupportedSorcererPreparedSpellcastingGain`. Breaking: that issue code is
  gone, and `preparedSpellcasting` is required on
  `CharacterBuildSorcererMetamagicLevelGain`. A saved character with a
  Metamagic level gain taken at Sorcerer level 2 or higher no longer restores:
  it fails with `invalidListPreparedSpellGainCount`, and in MCP its Play
  Session doesn't restore. Add the missing spells to that gain's
  `preparedSpellcasting.gainedPreparedSpells` by hand. There is no automatic
  migration.
- Breaking: gaining Paladin 2 asks for its Fighting Style, and gaining Ranger 2
  for its Fighting Style and Deft Explorer's two languages, like creation at
  those levels. The `gainedChoices` of the gain pick the Fighting Style feat or
  Blessed Warrior or Druidic Warrior, then the feat or the two cantrips. A gain
  that misses one fails with `invalidClassLevelChoices`, naming it. Before, the
  character silently went without.
- A level gain refused for missing or illegal `gainedChoices` lists the open ones
  with their options, also for the first level in a new class: over MCP in
  `details.openChoices`, each with the start of the entry that answers it, and in
  the SDK in the issue's `openChoices`. A gain with too few or too many prepared
  spells is told how many the level gives. What other fields of the gain choose,
  such as spells, Metamagic or Weapon Mastery, isn't listed. An Ability Score
  Improvement lists the feats that the character qualifies for, and then the
  ability scores that the chosen feat can raise.
- MCP's `start_battle` and `battle_lifecycle` take a character's
  `armorClassBaseChoices`, as the SDK does, so a Barbarian / Monk or another mix
  with several unarmored Armor Class formulas can enter battle. Without it, or
  with a formula the character doesn't have, the refusal now names the formulas
  to choose from, and says whether the choice is for a Shield or for none.
- Creation no longer offers a feat that can be taken once when another of the
  character's features took it, such as a Fighter's Fighting Style feat to a
  Paladin or to Additional Fighting Style. A draft with one twice asks for both
  choices again, where finalizing it failed with
  `selectedFeatPrerequisitesNotMet`.
- From character level 19, the "another feat of your choice" of a class's Ability
  Score Improvement includes Epic Boon feats, at creation and at a level gain: a
  Ranger 13 / Fighter 6 can take Boon of Combat Prowess at Fighter level 6. An
  Epic Boon feat taken below character level 19 is refused. Origin and Fighting
  Style feats, which the same words allow, are still not offered there.
- A character with Spellcasting from two classes gets the shared spell slots of
  the SRD's Multiclass Spellcaster table, at creation and at each later level:
  a Cleric 1 / Wizard 2 has four level 1 and two level 2 slots, and still
  prepares only level 1 spells. Paladin and Ranger levels count half, rounded
  up class by class (ASSUMPTIONS A140). Warlock levels don't count: Pact Magic
  slots stay apart, and only they come back on a Short Rest. The cause
  `multipleSpellcastingSlotPools`, which refused these characters, is gone.
- Breaking: creation offers every mix of classes. A class path may take levels
  in any classes, in any order, each up to the level supported for that class
  alone and at most 20 in all; before, only a Fighter 1 could add a second
  class, or a Wizard 1 the Fighter. A new class asks for the ability scores the
  character has when gaining it, so the feats of earlier levels count at
  creation too. In the progression hole's `capabilities` and a
  `supportProfile`'s `progressionCapabilities`, `classLevelFrontiers` replaces
  `singleClassLevelFrontiers`, and `firstMulticlassLevelGains` is gone: a class
  the profile lists may be mixed with any other it lists. The new export
  `isSupportedClassPath` checks a path against those capabilities.
- A character with Spellcasting from two classes enters battle, and settles back
  to its sheet. Each spell uses the ability of the class it was prepared for,
  for its attack rolls and its save DC, and all spend the same slots. A spell
  prepared through both classes is offered once for each, and the presentation's
  `invocation.source` then names the `className`. A class feature's prepared
  spells, Circle Spells, Book of Shadows and Turn Undead use the class they come
  from. `spellSaveDcForCaster` without a procedure gives `null` for a character
  with two spellcasting classes, since it has no single spell save DC; with the
  procedure of a Magic Initiate or species spell it now uses that spell's own
  ability instead of the class's. In a battle character init,
  `spellcastingSource.otherClasses` lists the further classes. Turn Undead,
  Abjure Foes, Land's Aid, a spell that a class feature prepares, Armor of
  Shadows and Book of Shadows need their own class listed there; an init that
  lists only another class is refused, and so is one with `spellAccessOnly`,
  except for a prepared spell. The free cast of a feat or species spell uses
  that spell's own ability: a class that prepares the same spell no longer
  offers it too. The Explosive Rune of a two-class caster's Glyph of Warding is
  refused at its release, since the glyph doesn't record which class cast it. A
  battle character's spellcasting state holds `classSpellcastings`, one entry
  per class, in place of `spellcastingSource`, as does the `attunement.end` of a
  character with attuned items. The `save.dc` of a bound Turn Undead, Abjure
  Foes or Land's Aid is now
  `{ kind: "classSpellcastingSpellSaveDc", className }`. Saved battles and Play
  Session continuations that hold one must be migrated by hand.
- A Warlock with another spellcasting class enters battle too, and settles back
  to its sheet. Battles now tell Pact Magic slots from the Spellcasting
  feature's: each entry of a battle character's `spellSlots`, and the `resource`
  of a spell cast with a slot, has a `slotPool`, `spellcasting` or `pactMagic`.
  Either class's spells can be cast from either pool, each slot is spent where
  it came from, and a Readied spell or a Reaction keeps its slot through
  interruptions and saved battles. The two pools share the limit of one Spell
  Slot to cast a spell each turn. For a character with both, a spell is offered
  once for each pool and the presentation's `invocation` names the `slotPool`.
  In a battle character init, `slotPool` on `spellSlots` and
  `spellSlotExpenditures` is optional and means `spellcasting` when absent, and
  a level may occur once in each pool. A host that builds a Warlock's init
  itself must add `slotPool: "pactMagic"` to both: without it the battle starts,
  but doesn't settle to the Warlock's sheet. An init with `pactMagic` slots but
  no Warlock level, or with such slots of two levels, is refused. The
  `exchangeSpellSlotForFeatureUse` subject carries `spellSlotPool` beside
  `spellSlotLevel`, and Wild Companion's `spellSlot` spend is now
  `{ kind, slotPool, slotLevel }`. The handoff check
  `mixedSpellAndPactSlotState` is gone. A Warlock put into battle from its build
  alone now has its Pact Magic slots; before it had none. Saved battles and Play
  Session continuations with a spellcasting character must be migrated by hand.
- Compulsion joins the SRD unit catalog and runs in battle, through
  `saveGatedCondition` on any number of creatures within 30 feet
  (`spellTargetList`). While the caster concentrates, its Bonus Action
  `designateDirectedMove` asks for a direction (`directedMoveDirectionChoice`,
  filled with a `directionId` the table names) for every creature the spell
  still Charms. On its next turn each of them must make that move with
  `executeDirectedMove` before it can `move` or end its turn; the movement fill
  carries `directedMove` with the same `directionId`. A second act, whose
  subject has the `route` `nowhereToGo` in place of `safestRoute`, takes no fill
  and says that the creature has nowhere to go. After the move it repeats its
  save in a `savingThrowOutcome` hole that carries `conditionDirectedMoveSave`.
  The rest of the turn is its own (ASSUMPTIONS A134). The Surface has the
  effect `caster_directed_movement` and the repeat save cadence
  `after_caster_directed_movement`.
- Confusion runs in battle, as the new spell procedure
  `saveGatedRolledTurnBehavior`. Each creature in the Sphere, whose radius grows
  with the slot, makes a Wisdom save. One that fails has no Bonus Actions or
  Reactions, and rolls for its behavior at the start of each of its turns. That
  roll is a `rolledDice` hole whose `rolledTurnBehavior.roll` is
  `{ kind: "behavior" }`, then `{ kind: "direction" }` when a 1 has the creature
  move north, east, south or west. It opens in the new start-turn occurrence
  kind `rolledTurnBehavior`. The turn snapshot's new `rolledTurnBehavior` says
  what was rolled, and Battle offers only what that result allows. The save at
  the end of each turn uses `turnConstraintEndTurnSave`, as Slow's does. The
  table moves the creature and picks the random target of its attack
  (ASSUMPTIONS A133). A battle's `currentTurnResources` gains
  `bonusActionsBarred` and `rolledTurnBehavior`; saved battles and Play Session
  continuations must add `bonusActionsBarred: false` and
  `rolledTurnBehavior: null` by hand.
- Stinking Cloud runs in battle, through `persistentAreaSaveComposite`. Its
  invocations now carry a `hazard`: `proneAndConcentrationLoss` for Sleet
  Storm, `poisonedWithoutActions` for Stinking Cloud, whose area is a Sphere
  (`anchoredPointOriginSphereArea`). A creature that starts its turn in the
  cloud makes a Constitution save with `persistentAreaSaveCompositeSave`. If it
  fails, it is Poisoned until that turn ends and can take no action or Bonus
  Action while it is (ASSUMPTIONS A139). `endPersistentAreaTraitForEnvironment`
  disperses the cloud in a strong wind. A saved battle needs two new
  fields: `actionAndBonusActionBarred` in its turn resources, and the `hazard`
  of a prepared Sleet Storm.

- "Ammunition, +1, +2, or +3" is published and runs in battles. A character
  carries one stock per kind of ammunition and magic bonus: a stock given to
  `characterSheetBattleInit`, or to MCP's `start_battle`, names its variant in
  `magicVariantId`, such as `magic_item_ammunition_plus_1`. A bow then offers
  one attack per stock ("Longbow", "Longbow (+1 arrow)"), and the selection
  carries `ammunitionMagicBonus`. The shot adds the bonus to its attack and
  damage rolls, beside a +N weapon's or Magic Weapon's own bonus (ASSUMPTIONS
  A111), and spends that piece, hit or miss. True Strike offers each stock
  too. Stat Block creatures can't carry magic ammunition. A battle's
  `ammunitionStocks` entry carries the piece's `magic` property.
- A readied attack that fires the last piece of ammunition now deals its
  damage; before, the attack was refused once the piece was spent.
- "Armor, +1, +2, or +3", "Shield, +1, +2, or +3", Mithral Armor and
  Adamantine Armor are published and run in battles, owned like a +N weapon:
  `armor:armor_chain_mail+magic_item_mithral_armor`. +N armor and Shields add
  to Armor Class (a Shield's bonus needs Shield training, as its normal one
  does). Mithral Armor has no Strength requirement and no Stealth
  Disadvantage. Any Critical Hit on the wearer of Adamantine Armor is a normal
  hit, for weapon, Stat Block and spell attacks alike. Battle's loadout
  carries the armor's or Shield's `magic` property.
- Armor whose table entry says so now gives its wearer Disadvantage on
  Dexterity (Stealth) checks in battle, which Battle had left out: Hide in
  Chain Mail asks for a roll with Disadvantage. A battle saved before this
  version doesn't carry the fact, so it goes on without that Disadvantage.

- "Weapon, +1, +2, or +3" is published and runs in battles. A character owns
  one as a base weapon with the template's variant, named in the equipment
  item id after a `+`: `main:weapon_longsword+magic_item_weapon_plus_1`. The
  loadout, quantities and spare copies count it apart from the plain weapon.
  In battle the weapon carries the item's `magic` property, and the attack
  roll and damage roll made with it add the bonus; its attack is presented as
  "Longsword +1". True Strike adds the bonus too, and now also adds the bonus
  of a Magic Weapon spell on its weapon, which it left out. Magic Weapon
  refuses a weapon that already carries its own magic. The sheet's loadout
  refuses a variant no single magic template defines and a template that
  doesn't apply to the item. Breaking: an equipment item Unit id can no longer hold a `+`.

- A hit on a Paralyzed creature from within 5 feet is a Critical Hit, as a hit
  on an Unconscious one already was, and spell attacks now follow that rule for
  both conditions. The distance is the caster's: a spell attack reads
  `distanceFeet` on its `spellTarget` fact, and without it the hit is a
  Critical Hit only on a natural 20. For Spiritual Weapon, add that fact beside
  `spatialMeleeSpellAttackProxyTargetWithinReach`, which measures from the
  force. A hit redirected to a Mirror Image duplicate is a Critical Hit only by
  its roll.

- Beacon of Hope joins the SRD unit catalog and runs in battle, as the new
  spell procedure `savingThrowAdvantageAndMaximizedHealing`. The caster picks
  any number of creatures within 30 feet (`spellTargetList`); while it
  concentrates, up to 1 minute, each has Advantage on Wisdom saving throws and
  Death Saving Throws and regains the most Hit Points a healing roll can give.
  The healing roll is still asked for, since it can heal other creatures too,
  and its dice count as their highest numbers for a creature with the new
  active effect `hitPointRegainMaximized`: from healing spells, Second Wind and
  the other Bonus Action self-healing features, Land's Aid, held charge items
  and Potions of Healing. Healing without dice of its own (half of Vampiric
  Touch's damage) stays as it is (ASSUMPTIONS A108). The Death Saving Throw
  hole's Advantage comes from the new active effect `deathSavingThrowAdvantage`.

- Blight, Ice Storm and Vitriolic Sphere run in battle. Blight joins the SRD
  unit catalog, so a Circle of the Land (arid) Druid 7 can enter battle
  (#970); a polar Land Druid 7 no longer fails on Ice Storm. A Plant target
  of Blight fails its save without a roll. Breaking: a
  `targetAutomaticFailures` entry carries either `conditions` or
  `creatureType`. A spell whose save gate names a failing creature type is
  `notBattleOwned` (facet `autoFailIfTarget`) unless its procedure carries
  that rule. Ice Storm deals Bludgeoning and Cold damage, each halved on a
  success, and its invocation carries `postSaveAreaEffect`
  `areaDifficultTerrain` (the table prices moves through the hail as
  `tableTerrain` until the end of the caster's next turn). A creature that
  fails Vitriolic Sphere's save takes 5d4 Acid damage at the end of its next
  turn. Save-gated damage now takes a point-origin Sphere of any whole-foot
  radius.

- Fire Shield joins the SRD unit catalog and runs in battle. The cast asks one
  `damageTypeChoice`, the damage type dealt back: Fire (with Resistance to
  Cold) or Cold (with Resistance to Fire). The shield sheds light, lasts 10
  minutes without Concentration, and a new casting replaces it. Once an attack
  whose melee attack roll hit the caster from within 5 feet is over, the only
  thing the battle offers is the new `resolveMeleeHitRetaliatoryDamage`
  subject, which rolls 2d8 against the attacker (ASSUMPTIONS A112). When the
  hit doesn't say how far the attacker is, that subject first asks for a
  `meleeAttackerDistance` fact. Breaking: `BattleState` gains
  `pendingMeleeHitRetaliatoryDamage`, so battles saved before this change no
  longer decode.

- Stinking Cloud, Freedom of Movement and Polymorph join the SRD unit
  catalog, so temperate and tropical Circle of the Land Druids can enter
  battle at every supported level; before, their circle spells had no
  installed Unit.

- After a failed save against Ray of Enfeeblement, a Stat Block creature's
  Strength attacks now have Disadvantage, as a Character's already did; before,
  a Stat Block attack never counted as using Strength (#1031).

- Horde Breaker's second attack with an Ammunition weapon spends its own piece
  of ammunition, on a hit or a miss. The battle offers it only while the
  attacker has a piece left after the first attack's, and never with a Loading
  weapon, which the first attack has already fired. Otherwise, using it is
  rejected as `invalidFill`.
- A Stat Block attack whose printed bonus fits more than one ability now
  uses Strength in melee and Dexterity at range, or the spellcasting ability
  for a ranged attack Dexterity doesn't fit (ASSUMPTIONS A113). 37 such SRD
  attacks that were text-only become executable, among them the Harpy's
  Claw, the Hobgoblins' weapons and the Priest's Mace and Radiant Flame, and
  so do 9 Multiattacks built from them. Harpy, Hobgoblin Captain, Knight,
  Manticore, Priest, Sahuagin Warrior and Spirit Naga now run them in
  battles; the Black and Green Dragon Wyrmlings, Spy and Sphinx of Lore still
  can't start a battle (breath weapons, Cunning Action, lair-dependent
  Legendary Actions). The Djinni's Storm Bolt now uses Charisma instead of
  Strength.

- Glyph of Warding's explosive rune takes a spell damage roll modifier. The
  rune's damage roll hole (`glyphExplosiveRune`) offers
  `spellDamageRollAbilityModifiers` when the glyph's caster has Elemental
  Affinity of the rune's damage type, and the release adds the chosen
  modifier to the roll, so `damageRollTotal` and each creature's damage
  (halved on a successful save) include it. The filter reads Glyph of
  Warding's school, now part of the admitted explosive-rune profile
  (`school`), and the caster's class Spellcasting; as an Abjuration spell it
  never qualifies for Empowered Evocation. A rune damage roll fill naming a
  modifier the hole doesn't offer, or an Empowered Spell reroll, is now
  rejected as `damageRollMismatch` instead of ignored.

- A Reaction can turn a spell attack's hit into a miss while Mirror Image is
  active. When no duplicate had taken the hit, Shield turning it into a miss
  was refused as an invalid fill, as was Cutting Words doing so on a Scorching
  Ray. A Fire Bolt or Ice Knife whose roll Cutting Words lowered but that still
  hits no longer asks for the duplicates' roll a second time.
- A spell no longer asks for the Reactions to its casting again after the
  Reactions to its hit or to a failed save. When a creature could react to the
  casting (with Counterspell, or a spell readied for it) and one could react
  later (with Shield, or a spell readied for a failed save), the two windows
  opened in turn without end, even when every Reaction was declined, so the
  spell never finished. Releasing a Readied spell that calls for a save
  (Sacred Flame) no longer opens the window for a casting: the spell was cast,
  and its Reactions offered, when it was Readied.

- Ice Knife's attack deals its damage once when a Reaction window opens during
  the cast. Each answer after the window applied that damage again, even when
  the Reaction (Shield, or a spell readied for a failed save) was declined. A
  Reaction to the burst's failed save no longer opens the windows for the hit
  and the casting again.

- Chromatic Orb rolls for Mirror Image's duplicates. A hit on a creature with
  duplicates up went straight to its damage; it now asks for the duplicates'
  roll (`duplicateHitInterceptionRoll`) first, at the first target and at each
  leap. A duplicate that takes the hit is destroyed, no damage is rolled, and
  the spell ends without a leap (ASSUMPTIONS A132).

- A spell goes on after a Reaction whatever it asked before it. After a Reaction
  window, even a declined one, the next answer to Chromatic Orb or Sorcerous
  Burst was refused because the damage type "was filled twice", as was the
  answer to Magic Missile because of its target allocation. The resumed cast now
  counts a resubmitted answer of any kind once.

- A spell isn't paid for twice after a Reaction to its casting. Spiritual Weapon
  was refused at its damage roll ("Bonus Action spell is no longer available"),
  or at the duplicates' roll of Mirror Image, because the resumed cast had
  already spent the Bonus Action and the spell slot. Ice Knife's hit dealt its
  damage twice, and Scorching Ray's rays after the first were refused when Help
  gave the first Advantage. A spell's question now leaves the battle as the
  window left it until the cast finishes.

- Chromatic Orb deals each hit's damage once when a Reaction interrupts it. When
  the creature it leaps to could react to the hit, the first target took its
  damage a second time. Each leap's hit now opens its own Reactions, on a battle
  where the damage before it is already dealt. A leap's window saved before this
  change carries no progress, so it still resumes from the first attack.

- An attack or spell that Sanctuary moves to a new target goes on after a
  Reaction. After a Reaction window, even a declined one, the next answer was
  refused because the target "was filled twice", for weapon attacks, spell
  attacks, Magic Missile and spells with a saving throw. Sanctuary can also move
  more than one of a spell's attacks, or move one to a creature that has a ward
  of its own: the outcome of one targeting save no longer erases the others, so
  the same save isn't asked for without end.

- Breaking: Spiritual Weapon's attacks and a spell condition's start-of-turn
  damage take a spell damage roll modifier. Spiritual Weapon's damage roll
  hole, on the attack made as it is cast and on each later turn's attack,
  offers `spellDamageRollAbilityModifiers` when the caster has a feature whose
  filter admits the spell (no SRD feature does: Elemental Affinity's types
  don't include Force or Piercing, and both spells are outside the Wizard
  list), and the chosen modifier is
  recorded against the casting that created the force, so its other attacks
  stop offering it. Ensnaring Strike's start-of-turn damage roll hole
  (`spellTurnStartDamage`, condition trigger) offers them the same way for the
  casting that Restrained the target. A condition active effect's
  `turnStartDamage` now carries `castOn`, the turn its spell was cast on.
  Saved battles and Play Session continuations with such an effect need
  `castOn` added by hand. An Empowered Spell reroll on Spiritual Weapon's
  damage roll is still rejected.

- Stat Block Multiattacks can offer a choice between named attacks ("makes
  N attacks, using X or Y in any combination"). 13 SRD
  Multiattacks now run in battles: Bandit Captain, Centaur Trooper, Djinni,
  Drider, Druid, Earth Elemental, Efreeti, Goblin Boss, Scout, Stone Giant,
  Warrior Veteran, Unicorn and Xorn. Each choice is made when its attack is
  made (ASSUMPTIONS A44). Breaking: an authored Multiattack dispatch is either
  `procedureOrdinal` or a `procedureOrdinals` choice; a battle's Multiattack
  procedure lists `dispatchOccurrences` (each one procedure or a choice)
  instead of `dispatchProcedureRefs`, and a choice opens a `listedChoice`
  action resource. Stored play sessions that hold a Multiattack binding saved
  before this change no longer decode.

- Castings of one damage-area spell no longer add up on a creature that is
  in more than one of their areas at once ("Combining Spell Effects",
  ASSUMPTIONS A107): of Conjure Woodland Beings, Spirit Guardians, Cloudkill
  or Insect Plague castings holding the saver, only the one with the most
  damage dice applies, or the most recent of equally potent ones, and the
  creature saves against them once per turn. Breaking: when the battle has
  another casting of the same spell that could affect the saver, the
  `persistentAreaSaveDamageSave` subject must carry `sameSpellAreaMembership`
  (whether each other casting's area holds the saver), and a Cloudkill
  movement fill carries it per affected creature; without it the save is
  refused. A fact about a casting that has since ended is set aside. Cloudkill and Insect Plague executions now carry the spell's
  `spellCombiningKey`, so retained executions saved before this change no
  longer decode.

- Sight is one shared decision (`resolveObserverSight`,
  `resolveObserverLocation`, `combatantSightOfTarget`). Conjure Woodland
  Beings' save trigger goes through it: a Blinded caster with Blindsight, or a
  caster whose Truesight reaches an Invisible target, now sees the target, and
  Darkvision reads the light at the target. The `persistentAreaSaveDamageSave`
  subject takes optional `casterSightFacts` (distance, cover, sight line,
  light, magical Darkness or Heavy Obscurement, shared surface contact); when
  only a special sense could decide and those facts are missing, the trigger
  is refused with a request for them. Tremorsense alone never authorizes the
  save. Attack rolls: Truesight within range now takes away an Invisible
  creature's attack benefit against that observer. Breaking: the resolution
  input's `battleBlindsight` callback is replaced by `battleObserverSenses`,
  which returns the observer's senses. A character's passive species traits
  now add their senses (such as Darkvision) to its perception projection.

- Conjure Woodland Beings checks that its caster can see the target before
  offering a triggered save. Its authored save gates, admitted lifecycle and
  active effect carry `targetVisibility: "caster_can_see"`; Spirit Guardians
  has no such restriction. Existing saved Conjure Woodland Beings executions
  and active effects need that field added by hand before reuse. No saved
  sessions are migrated automatically.

- Breaking: Hit Point maximum drains. Harm is supported in battle: a failed
  Constitution save takes its Necrotic damage and reduces the target's Hit
  Point maximum by the damage taken (Temporary Hit Points' share included),
  not below 1; a success takes half damage only. A save-gated damage spell's
  `failedSavePostDamageRiders` may hold `hitPointMaximumDecrease`
  (`amount: "damageTaken"`, `floor` 0 or 1). Battle creatures gain
  `hitPointMaximumReduction`, what drains took in this battle: Hit Points
  above the new maximum drop to it, and a creature whose maximum reaches 0
  dies. Aura of Life now keeps the maximum of the creatures it protects. A
  character's settlement adds the battle's reduction to its sheet's
  `hitPointMaximumReduction`; a dead character's sheet may keep a maximum of 0
  (the reduction equals its normal maximum), and Raise Dead refuses to revive
  it. Reincarnate's result clears the target sheet's reduction. Saved battles
  and Play Session continuations need `hitPointMaximumReduction: 0` on each
  creature, by hand.

- Breaking: a spell's damage on a weapon attack takes a spell damage roll
  modifier. A weapon attack's damage roll hole (the attack's own, an
  Opportunity Attack's, Cleave's or Horde Breaker's) now offers
  `spellDamageRollAbilityModifiers` on each roll group that is a spell's own
  damage: a smite's, Divine Favor's, Hex's or Hunter's Mark's, or Conjure
  Minor Elementals' extra damage, when the caster's Elemental Affinity or
  Empowered Evocation admits that spell. Each casting takes one modifier, on
  this roll or a later one (a smite's burning). A spell that makes the attack
  (True Strike) doesn't record the other spells' modifiers for its own
  casting. The `spellWeaponDamageRider`, `spellMarkedDamageRider` and
  `spellEmanationAura` effects and the `spellEmanationTargetDamageRider` gain
  `castOn`, the turn the spell was cast on (a transferred mark keeps its
  own), and a damage roll hole's `spellWeaponDamageRiders` entries gain
  `castOn`, null for Enlarge/Reduce's change to the weapon's damage; saved
  battles and Play Session continuations that hold one must be migrated by
  hand.

- Breaking: another spell's damage on a spell attack takes a spell damage
  roll modifier. A spell attack's damage roll hole (a cast or released single
  attack, each Scorching Ray ray, Ice Knife's attack) now offers
  `spellDamageRollAbilityModifiers` on the Hex, Hunter's Mark or Conjure Minor
  Elementals roll its hit carries, as that rider casting's one use, after the
  attacking spell's own. Such an option, and the damage roll fill's choice of
  it, carries `riderSourceProcedureRef`, the rider's casting; a choice without
  it names the attacking spell's own roll. Chromatic Orb adds no riders to its
  hits yet, so it offers none. Ice Knife's attack damage roll no longer fails
  when its hit carries a rider.

- Breaking: Conjure Minor Elementals. The spell is supported in battle as a
  15-foot Emanation the table reports creatures in, its caster only if it
  decides to be in it. Any attack the caster makes that hits a reported
  creature asks a `damageTypeChoice` hole labelled "Emanation attack damage
  type" (Acid, Cold, Fire or Lightning) before the damage roll, and adds 2d8
  of the picked type (1d8 more per slot level above 4). Damage roll holes'
  and attack roll records' `spellMarkedDamageRiders` is now
  `spellTargetDamageRiders`, a union of the existing marked rider and the new
  `spellEmanationTargetDamageRider`; saved battles and Play Session
  continuations that hold one must be migrated by hand. The spell aura's
  member grants gain `originAttackHitDamage`. As with a Hunter's Mark or Hex
  rider, a spell attack's damage roll that carries the Emanation's extra
  damage offers no Empowered Spell reroll. The Difficult Terrain for the
  caster's enemies stays with the table.
- Breaking: Conjure Woodland Beings. The spell is supported in battle as a
  moving Emanation like Spirit Guardians. Its record now lists its three save
  triggers with `saveApplication = caster_may_force_target_save`, and a
  fourth operation that lets the caster take the Disengage action as a Bonus
  Action while the spell lasts. The cast takes a `selfEmanationArea` area
  fill and no damage type; the table runs `persistentAreaSaveDamageSave` for
  each save the caster forces, once per creature per turn, for 5d8 Force
  damage (1d8 more per slot level above 4), half on a success. The
  `spellDashBonusAction` active effect is now `spellBonusActionStandardAction`
  with an `action` of `dash` or `disengage`, and a `bonusActionStandardAction`
  Disengage subject can carry the `sourceEffectRef` of that effect. The
  moving Emanation's invocation now carries its `lifecycle`
  (`unaffectedCreatures`, `memberSpeed`, and `saveApplication`:
  `forcedOnEveryTrigger` or `casterMayForce`), its `damage` (a casting choice or
  a fixed type) and its `casterBonusAction`, and its damage roll hole's
  `damageType` is any damage type.
- Wild Resurgence in battle. A character whose record has a no-action
  resource exchange that, once on each of its own turns, spends a Spell Slot
  to give one use of a use-count resource with no uses left (Druid Wild
  Resurgence for Wild Shape) brings it into battle. On its own turn, while
  it can act and the resource has no uses left (ASSUMPTIONS.md A103), Battle
  offers the runtime command
  `exchangeSpellSlotForFeatureUse` once for each Spell Slot level with an
  unexpended slot; it costs no action or movement, is offered while Command's
  Halt applies, expends the slot, gives one use and can't be made again
  until the character's next turn. Settlement writes the slot and the use
  back to the Character Sheet. The record's Long Rest exchange stays on the
  Character Sheet. The ChatGPT surface offers it as
  `spend_spell_slot_for_feature_use`.

- Holy Aura. The spell joins the SRD unit catalog and is supported in battle
  as a `spellEmanationAura` like Aura of Life. The creatures the table
  reports in it with `reportEmanationAuraMembers` are the ones the caster
  chose; the report may include the caster. They have Advantage on saving
  throws, Death Saving Throws included, and attack rolls against them have
  Disadvantage unless the attacker is reported in the same aura
  (ASSUMPTIONS.md A101). The record's `holy_aura` Surface effect for that
  Disadvantage now says `affects = rolls_against_self`. A Fiend or Undead
  that hits a chosen creature with a melee attack roll, a weapon, Stat Block
  or melee spell attack, makes a Constitution saving throw against the
  caster's spell save DC at that hit, ordered with the hit's other effects;
  on a failure it has the Blinded condition until the end of its next turn,
  and the table can't decline the save. The save happens even when that
  hit's damage ends the spell, and the Blinded condition outlasts the spell
  (ASSUMPTIONS.md A102).

- Aura of Life. The spell joins the SRD unit catalog and is supported in
  battle: casting it starts a `spellEmanationAura` active effect on the
  caster, listed with the battle's `emanationAuras`, and the creatures the
  table reports in it with `reportEmanationAuraMembers` have Resistance to
  Necrotic damage, as does the caster. A reported creature that starts its
  turn with 0 Hit Points can regain 1 Hit Point; this is a start-of-turn
  occurrence (`spellAuraTurnStartHealing`), so the table can order it before
  the death saving throw. Two castings of the spell don't combine. The record's
  protection for the Hit Point maximum stays unsupported, since no battle
  mechanic reduces a creature's Hit Point maximum yet.

- Spirit Guardians. An area attachment can carry `unaffectedCreatures`
  (designated by the caster at casting), and Spirit Guardians' record now
  lists its save triggers: the Emanation entering a creature's space, a
  creature entering it, and a creature ending its turn there. Battle supports
  the spell: the cast takes a `casterDesignatedSelfEmanationArea` area fill
  with the designated creatures, and the damage type (Radiant or Necrotic).
  The table submits each Wisdom save with the `persistentAreaSaveDamageSave`
  command, once per creature per turn, for full damage on a failure and half
  on a success; the caster and designated creatures make none, and casting
  calls for no save (ASSUMPTIONS.md A99). The Emanation is listed with the
  battle's `emanationAuras`, and the creatures the table reports in it with
  `reportEmanationAuraMembers` have their Speed halved while there: each foot
  they move costs 2 feet, so the movement they have left halves on entering
  and doubles on leaving (ASSUMPTIONS.md A100); two castings of the spell
  double it once. The table splits a move at the Emanation's edge and reports
  the members in between.

- Breaking: conditions read the battle. A combatant's conditions now depend on
  the auras it benefits from, so `combatantConditions(battle, creature)` takes
  the battle state first (`CombatantConditionsBattle`, the battle's
  `combatants` and `emanationAuraMembers`). Pass `BATTLE_WITHOUT_AURAS` for a
  creature outside a battle, as when its character takes conditions back to
  its sheet. The battle queries built on conditions take the battle state as
  their first argument too, among them `combatantD20AbilityModifier`,
  `combatantCanTakeActions` and `combatantHasActiveDruidWildShape`.

- Breaking: Emanation aura Immunities. An Emanation aura member grant can be
  `condition_immunity` with a list of conditions, and a feature augment can add
  `emanation_aura_member_grant` to another feature's aura. Paladin's Aura of
  Courage (level 10, Frightened) is now such an augment of Aura of Protection
  instead of a passive feature, and Oath of Devotion's Aura of Devotion (level
  7, Charmed) is installed. While the aura is active, its Paladin and the
  creatures reported benefiting from it can't be given those conditions, and
  those they already have don't affect them; the conditions are kept and hold
  again once the creature leaves the aura. Whether an aura is active reads its
  Paladin's conditions apart from aura Immunities (ASSUMPTIONS.md A98).

- Breaking: Emanation auras. The new `emanation_aura` class feature family
  (`EmanationAuraMechanicsSchema`) gives a radius, the members it reaches
  (`self_and_allies`), the condition that makes it inactive (`incapacitated`),
  that a creature benefits from one aura of the feature at a time, and member
  grants (`saving_throw_bonus` of the origin's ability modifier with a
  minimum). A feature augment can add `emanation_aura_radius`. Paladin's Aura
  of Protection (level 6) and Aura Expansion (level 18, 30 feet) are installed
  and supported in battle. The battle doesn't measure Emanations: the
  `reportEmanationAuraMembers` runtime command (MCP tool
  `report_aura_members`), offered between subjects, reports the creatures
  that benefit from an aura, and reporting a creature in one Paladin's aura
  removes it from another's (ASSUMPTIONS.md A97). A Paladin benefits from its
  own aura unless reported in another. Saving throw, Concentration and death
  save holes show each active aura's bonus as an `emanationAura` term.
  `BattleState` gains `emanationAuraMembers` and the battle snapshot gains
  `emanationAuras`; saved battles and Play Session continuations must add
  `emanationAuraMembers: []` by hand.
- Battle runs Sear Undead. A level-5 Cleric's Turn Undead asks, with its
  saves, whether to roll Sear Undead (`unitFeatureDecision`, use or decline);
  on use it asks for the Wisdom-modifier d8s (at least one, `rolledDice`) and
  deals the total as Radiant damage to each creature that failed the save,
  before giving the Frightened and Incapacitated effect, so the damage doesn't
  end it. A creature the damage destroys isn't turned.

- `feature_augment` additions gain `optional_damage_roll_on_failed_save`: a
  roll of `dice` (a `count` from an ability modifier with a `minimum`, and a
  `dieSize`) the user may make when using the named feature, dealt as
  `damageType` damage to each creature that fails its save against that use
  without ending the feature's effect on it. Clerics gain Sear Undead
  (`cleric_sear_undead`) at level 5, adding Wisdom-modifier d8s (minimum 1) of
  Radiant damage to Turn Undead.

- Breaking: the `abjure_foes` mechanics family is now
  `magic_action_save_gated_condition`. Its `targetSelection` is either
  `{ kind: "visible_creatures_within_range", rangeFeet, count }` (Abjure Foes)
  or `{ kind: "chosen_creatures_of_type_within_range", rangeFeet,
creatureTypes }`; `onFail` names its `conditions`, a `duration` with the
  events that end it early (`endsOn`), and a `turnBehavior`
  (`choose_only_one` of move, action or Bonus Action, or
  `move_away_from_source`). Clerics gain Turn Undead (`cleric_turn_undead`) at
  level 2, spending a Channel Divinity use: each Undead of the Cleric's choice
  within 30 feet makes a Wisdom save or has the Frightened and Incapacitated
  conditions for 1 minute and moves away.

- Battle runs Turn Undead as a Magic action that spends a Channel Divinity
  use: its saving throw hole offers every Undead, seen or not, and asks the
  table for `unitFeatureTargetWithinRange` evidence (within 30 feet, no sight
  needed) instead of Abjure Foes' `unitFeatureVisibleTargetWithinRange`. A
  failed save gives Frightened and Incapacitated for 1 minute through a
  condition effect ending `anyDamageOrSourceIncapacitatedOrDead`: it ends when
  the creature takes damage, or once the Cleric has the Incapacitated
  condition or is dead. The effect carries the new `moveAwayFromSource` turn
  restriction: on each of its turns the creature is offered only
  `executeCompelledFlee`, whose Movement fill gives the table's route as far
  from the Cleric as it can get (any length up to its remaining movement, or
  no fill when it can get no farther), and its turn then ends. Damage that
  ends the effect mid-route, such as an Opportunity Attack, lets the creature
  finish the route and keep the rest of its turn. A turned creature that also
  has a Command order follows the order that turn where its Frightened
  condition allows: the table's Approach or Flee route may be shorter or none,
  and after an Approach that doesn't end its turn it moves away with the
  movement it has left. ASSUMPTIONS.md A96 records
  these readings. Dead creatures are no longer offered as targets of either
  feature.

- Breaking: the `spell_damage_roll_ability_modifier` family names the spells
  it applies to as a `spellFilter`: `{ kind: "class_spell_school",
spellSourceClassName, school }` (Empowered Evocation) or `{ kind:
"deals_damage_type", damageType }`, and its `ability` may be any ability.
  Draconic Sorcery gains Elemental Affinity (`sorcerer_elemental_affinity`) at
  Sorcerer level 6: the `elemental_affinity` choice picks Acid, Cold, Fire,
  Lightning or Poison, and each option is a `composite` of Resistance to that
  type and that filter with Charisma. A class feature acquisition option may
  now be a `composite`; the build retains it as a selected class choice and
  folds in its passive parts' grants.

- Battle admits a class feature's passive damage Resistance (its own passive
  grants, or a composite's passive parts without an equipment condition or a
  suppressor), as it already did a species trait's. A Draconic Sorcerer's
  Elemental Affinity Resistance applies in battle.

- A spell's damage roll hole (`rolledDice` with `sourceProcedureRef`) may
  offer `spellDamageRollAbilityModifiers`: each names a feature procedure, the
  `groupIndex` of the spell's damage roll it adds to, its ability, damage type
  and current modifier. A `rolledDice` fill may add a feature's modifier to one
  of the offered rolls once with `spellDamageRollAbilityModifiers: [{
procedureRef, groupIndex }]`; the modifier is added to that roll once, not
  doubled by a Critical Hit. Battle offers Elemental Affinity's Charisma
  modifier on the initial damage roll of a cast spell attack that deals the
  chosen type (Fire Bolt for Fire, also when a readied one is released), and
  on either damage roll of a cast area
  save spell that deals it (Fireball's one roll, which every creature in the
  area takes; Flame Strike's Fire or Radiant roll), and on one attack's damage
  roll of a spell attack sequence (one Scorching Ray ray: later rays stop
  offering it once a roll takes it), on either damage roll of an
  attack-then-burst spell (Ice Knife's Piercing attack roll or Cold burst
  roll, once a Cold caster's spell deals Cold), and on one attack's damage
  roll of a chained spell attack (Chromatic Orb's first orb or a leap; a leap
  doesn't offer what an earlier orb's roll took). Elemental Affinity is now
  supported as a profile subset; the entries below add more damage-roll
  owners. ASSUMPTIONS.md A95 records which rolls count as the casting's.

- Breaking: an offered `spellDamageRollAbilityModifiers` option no longer
  carries `damageType`. Battle admits Empowered Evocation: a Wizard 10 Evoker
  can add the Intelligence modifier to one damage roll of an Evocation spell
  cast through the Wizard's Spellcasting feature (Cone of Cold, Fireball), on
  the same damage-roll owners as Elemental Affinity. A spell of another school,
  or one cast through another class's Spellcasting, offers nothing. Spell rule
  facts carry the spell's `school`; saved battles and Play Session
  continuations that hold a spell procedure execution must be migrated by hand
  (add the spell's `school` to its spell rule facts).

- Battle offers the spell damage roll modifiers (Elemental Affinity,
  Empowered Evocation) on more damage rolls of a casting: a spell attack's
  roll against an object (Fire Bolt at a crate), a Reaction save spell's roll
  (Hellish Rebuke), one target's darts of an allocated-dice spell (Magic
  Missile: the modifier joins that target's roll once, not once per dart), and
  an object-contact spell's roll at casting (Heat Metal). The allocated-dice
  damage roll hole (`allocatedDamageDice`) may now carry
  `spellDamageRollAbilityModifiers`, one per feature for each target group. A persistent area's
  per-creature rolls and a lasting spell's later-turn rolls still offer none.

- Breaking: a persistent area's save damage rolls offer the spell damage roll
  modifiers as damage rolls of its casting (ASSUMPTIONS.md A95): Cloudkill's
  and Insect Plague's rolls when the area appears and on later turns, and
  Spirit Guardians' rolls. Their `rolledDice` holes (`persistentAreaSaveDamage`
  with the `stationary`, `translating` and `originAttached` topologies) may
  carry `spellDamageRollAbilityModifiers`, and a roll that takes one records
  the casting's use. Spirit Guardians' `persistentAreaSaveDamage` effect
  (`originAttached`) carries `castOn`, the turn it was cast on; saved battles
  that hold one must be migrated by hand.
- Breaking: Moonbeam's and Flaming Sphere's save damage rolls (at the end of a
  turn, when the area moves into a creature or a creature enters it, and a
  Flaming Sphere ram) and Spike Growth's movement damage roll offer the spell
  damage roll modifiers the same way. Their `rolledDice` holes (`movableZone`,
  `areaMovementDistanceDamage`) may carry `spellDamageRollAbilityModifiers`.
  The `movableZone` damage roll holes now encode their `damage` (their codec
  wrongly required a `save` and dropped the hole's facts on a round trip), and
  Moonbeam's damage roll hole has a codec of its own. Their effects
  (`persistentAreaSaveDamage` with the `collisionReposition` and
  `directedReposition` lifecycles, and `areaMovementDistanceDamage`) carry
  `castOn`; saved battles that hold one must be migrated by hand.
- Breaking: each exhalation Dragon's Breath grants is a damage roll of the
  casting that granted it, so its roll offers the caster's spell damage roll
  modifiers until one exhalation takes one; the modifier is added before a
  successful save halves the damage. Its `rolledDice` hole
  (`grantedAreaSaveDamageAction`) may carry `spellDamageRollAbilityModifiers`,
  and its `grantedAreaSaveDamageAction` effect carries `castOn`; saved battles
  that hold one must be migrated by hand. Glyph of Warding's explosive rune,
  Spiritual Weapon's later attacks, a spell condition's start-of-turn damage
  and a spell's damage added to a weapon attack's roll still offer none.

- Breaking: the spell damage roll modifiers go on any one damage roll of a
  casting, including a lasting spell's rolls on later turns (ASSUMPTIONS.md
  A95 rewritten). Heat Metal's damage on a later turn, Acid Arrow's
  end-of-turn damage and Searing Smite's start-of-turn damage offer a
  feature's modifier until one of the casting's rolls takes it; their
  `rolledDice` holes (`spellTurnEndDamage`, `spellTurnStartDamage`) may carry
  `spellDamageRollAbilityModifiers`. A character's battle state records each
  casting's use (`spellDamageRollAbilityModifierUses`: the feature procedure,
  the spell procedure and the turn it was cast on), and the
  `spellTurnEndDamage` and `spellTurnStartDamageAndSave` effects carry
  `castOn`, the turn their spell was cast on. Saved battles that hold a
  character or one of those effects must be migrated by hand (an empty
  `spellDamageRollAbilityModifierUses`; the effect's `castOn`). A persistent
  area's rolls and the other later-turn owners still offer none.

- Breaking: Potent Cantrip's record names its trigger as two Spell Outcome
  Triggers, `{ kind: "spell_outcome", on: "attack_missed" }` and
  `{ kind: "spell_outcome", on: "saving_throw_succeeded" }`, each with the
  filter `{ spellLevel: 0, target: "creature" }`, in a `triggers` list that
  replaces `trigger` and `outcomes`; its damage is `half_spell_damage_if_any`.
  Battle reads the triggers instead of fixed values, and Potent Cantrip now
  also halves the damage of a missed Eldritch Blast beam (each attack of a
  spell attack sequence), which before dealt nothing. A trigger whose filter
  doesn't name a creature target is unsupported. The persisted Potent Cantrip
  procedure execution becomes `{ triggers: [{ on, filter }],
damage: "halfSpellDamageIfAny", additionalEffect }`; saved battles and Play
  Session continuations that hold one must be migrated by hand.

- Breaking: feature-owned resource exchanges. A `ResourceExchange` record
  (`ResourceExchangeSchema`) names a no-action trade: the spend (a Spell Slot,
  or one use of a named use-count resource), the gain (one expended use of a
  named use-count resource, optionally only when none are unexpended, or a
  created Spell Slot of a named level that vanishes on a Long Rest) and an
  optional limit (once on each of the character's own turns, or once until a
  Long Rest). Font of Inspiration's `spellSlotExchange` becomes `exchanges`,
  and the new `resource_exchanges` family carries Druid Wild Resurgence
  (level 5, ASSUMPTIONS.md A93). `exchangeCharacterSheetResource` replaces
  `restoreUseCountResourceWithSpellSlot`: the caller names the spend
  (`{ tag: "spellSlot", spellLevel, spellSlotSource? }` or
  `{ tag: "classFeatureUse", resourceUnitId }`), which selects the exchange,
  and passes `ownTurn: { exchangedThisTurn }` for an exchange limited to the
  character's own turns. A Long Rest limit is kept as a `resourceExchange` rest
  feature use. Created Spell Slot state now accepts any level an earned
  feature can create, not only Font of Magic's; a level that only a Long
  Rest-limited exchange creates is capped at that exchange's recorded uses.
  Because created slots are no longer only Font of Magic's,
  `FONT_OF_MAGIC_SPELL_SLOT_SOURCE_VALUES` and
  `CharacterSheetFontOfMagicSpellSlotSource` are renamed
  `SPELL_SLOT_SOURCE_VALUES` and `CharacterSheetSpellSlotSource`.

- Breaking: Font of Magic's conversions are resource exchanges. The
  `resource_pool` family's `operations` become `exchanges`, the shared
  `ResourceExchange` list, and `SpellSlotToPointPoolOperationSchema`,
  `PointPoolToSpellSlotOperationSchema`, `ResourcePoolOperationSchema` and the
  `ResourcePoolOperation` type are removed. An exchange's `actionCost` may now
  be `"bonus_action"`; its spend may be `{ kind: "class_feature_points",
resourceUnitId }`; and its gain may be `{ kind: "class_feature_points",
resourceUnitId, points: { kind: "equal_to_spent_spell_slot_level" } }` or
  `{ kind: "created_spell_slot_by_point_cost", createdSlotExpiry, costs }`,
  where each cost names a Spell Slot level, its point cost and the class level
  it needs. Points gained for a level need a spent Spell Slot, and spent points
  need a cost table. `exchangeCharacterSheetResource` makes both of Font of
  Magic's exchanges; the caller spends points with `{ tag:
"classFeaturePoints", resourceUnitId, createdSpellSlotLevel }` and owns the
  Bonus Action. `convertFontOfMagicSpellSlotToSorceryPoints` and
  `convertFontOfMagicSorceryPointsToSpellSlot` keep their inputs and call it,
  so their failure messages are the shared exchange's.
  `CharacterBuildSorcererFontOfMagicFacts` drops `spellSlotCreation`, and
  `fontOfMagicSpellSlotCreationOption` is removed: the cost table is read from
  the record. Saved battles and Play Session continuations hold Font of Magic's
  record in their Sorcery Point resource, so ones saved with `operations` must
  be migrated by hand to the two `exchanges`.

- Breaking: one resource recovery record. A `ResourceRecovery`
  (`ResourceRecoverySchema`) names when a feature recovers (a finished rest,
  rolling Initiative, or a one-minute rite), whether the recovery is
  optional, what it recovers (all expended uses of a named resource, expended
  points up to half the class level, expended Spell Slots up to a combined
  level of half the class level and below a named slot level, or expended Pact
  Magic slots up to half the maximum, or all of them from a named class level)
  and an optional once-until-a-Long-Rest limit. The new `resource_recovery`
  family replaces `use_count_resource_recovery`, `rest_spell_slot_recovery`,
  `sorcery_point_short_rest_recovery` and `pact_slot_recovery` (Font of
  Inspiration, Arcane Recovery, Sorcerous Restoration, Magical Cunning), and
  `circle_spell_recovery` (Natural Recovery) and `initiative_focus_recovery`
  (Uncanny Metabolism) carry the same `recovery`. The Character Sheet reads
  the caps and the limit from the record instead of fixed values. The
  `spellSlotRecovery`, `magicalCunning`, `uncannyMetabolism` and
  `sorcerousRestoration` rest feature uses become one
  `{ tag: "resourceRecovery", featureUnitId, usedSinceLongRest }`; saved
  Character Sheets that hold the old tags must be migrated by hand. The
  removed record schemas and types are `RestSpellSlotRecoveryMechanicsSchema`,
  `SorcererSorcerousRestorationMechanicsSchema`,
  `UseCountResourceRecoveryMechanicsSchema`,
  `WarlockPactSlotRecoveryMechanicsSchema` and their types. Each feature keeps
  its own sheet operation.

- Breaking: feature augments. A `feature_augment` record
  (`FeatureAugmentMechanicsSchema`) names another feature by its Unit and
  lists what it adds to it (`FeatureAugmentAdditionSchema`, one of each kind):
  an `activation_alternate_cost` (activate it with no uses left by spending
  points from a named point pool), `condition_immunity_while_active`,
  `conditions_end_on_activation`, or `metamagic_options_per_spell_while_active`.
  It replaces the `activation_alternate_cost` and
  `ongoing_feature_condition_immunity` families and their schemas.
  Barbarian Mindless Rage augments Rage (immune to and ends Charmed and
  Frightened). Sorcerer Sorcery Incarnate (level 7) augments Innate Sorcery:
  with no uses left, its Bonus Action activation spends 2 Sorcery Points
  instead, and while it is active a spell can use two Metamagic options.
  Character Battle init carries the cost as
  `activationAlternateCosts: [{ featureUnitId, pointResourceUnitId, points }]`,
  admitted only when the character has both resources; battle offers the
  activation only while the pool has enough points, and spends a use first
  when one is left. Empowered Spell and Seeking Spell no longer count toward
  the Metamagic options on a spell (ASSUMPTIONS.md A94), so either can join a
  spell that already used another option even when two are allowed. Careful
  Spell and Heightened Spell can now apply to the same save together (their
  selections were exclusive before). The persisted procedure execution `ongoingFeatureConditionImmunity`
  becomes `{ kind: "ongoingFeatureAugment", ongoingFeatureRef, additions }`;
  saved battles and Play Session continuations that hold one must be migrated
  by hand.

- Two Metamagic options chosen when a spell is cast now combine when a feature
  allows two on each spell (Sorcery Incarnate during Innate Sorcery). Each
  selected option is checked by its own support for the spell, so for example
  Quickened Spell with Careful Spell (as a Bonus Action cast), Transmuted
  Spell with Heightened Spell, or Careful Spell with Subtle Spell. Subtle,
  Transmuted, Distant, Extended, and Twinned Spell, and Careful and
  Heightened Spell, also accept the Bonus Action cast that Quickened Spell
  makes. Battle discovery offers each admitted pair as its own act: each
  discovered single-option cast with each other option the caster could add,
  so a Quickened cast pairs even once the Magic action is spent. A pair asks
  for the holes resolution asks for first and the spell-cast holes discovery
  adds to any cast (such as the Reaction facts that open a Counterspell
  window). Before, each of those options was admitted only on a spell that
  used it alone.

- Rest-triggered features fire at the rest their record names. The
  `finish_rest` trigger of `rest_triggered_exhaustion_reduction` (Tireless) and
  `rest_triggered_heroic_inspiration` (Resourceful) accepts either rest
  (`RestFinishedTriggerSchema`), and both Short and Long Rest completion read
  it, so a record naming a Long Rest reduces Exhaustion at a Long Rest and one
  naming a Short Rest grants Heroic Inspiration at a Short Rest. A Short Rest
  now reads the character's species traits, so it reports a missing species
  trait Unit as a Long Rest already did.

- A `class_cantrip_damage_ability_modifier` mechanic's `improvement` may also
  be of kind `cantrip_damage_temporary_hit_points`: from `atClassLevel`, when
  a cantrip of the class deals damage to a creature, the caster can grant
  Temporary Hit Points equal to `abilityModifierMultiplier` times the
  ability's modifier to themselves or another creature within
  `recipientRangeFeet`. Cleric Blessed Strikes' Potent Spellcasting carries it
  from Cleric level 14 (Improved Blessed Strikes: twice the Wisdom modifier,
  60 feet). Battle asks the caster once per cast with a new
  `cantripDamageTemporaryHitPointsRecipient` hole (decline, self, or another
  creature with the table's distance), then a `temporaryHitPointChoice` hole
  when the recipient already has Temporary Hit Points. The Battle profile
  carries either improvement as `improvement`, with a `kind`.

- A `class_cantrip_damage_ability_modifier` mechanic may carry an
  `improvement` of kind `cantrip_range_increase`: from `atClassLevel`, the
  class's cantrips with a range of at least `minimumRangeFeet` have their range
  increased by `rangeIncreaseFeet`. Druid Elemental Fury's Potent Spellcasting
  carries it from Druid level 15 (Improved Elemental Fury: +300 feet for
  ranges of 10 feet or greater), and Battle admits those cantrips at the
  increased range. A range that grows with level (Spare the Dying) grows at
  every tier.

- SRD Druid Elemental Fury (`druid_elemental_fury`, level 7) is in the Unit
  catalog, with choice key `elemental_fury`: Potent Spellcasting (Wisdom
  modifier added to Druid cantrip damage) or Primal Strike (an optional
  once-per-turn rider of 1d8 Cold, Fire, Lightning or Thunder damage, 2d8 from
  Druid level 15, on a hit with a weapon or with a Wild Shape Beast form's
  attack). Drafts of a Druid at level 7 or above report the new open choice; a
  build finalized before this change must be rebuilt, or advanced again from
  level 6, to choose one.

- An attack outcome filter may name `attackSource: "wild_shape_form_attack"`:
  the attack of the Beast form its attacker assumed with Wild Shape, which has
  no weapon facets. Battle's attack outcome facts report such an attack as
  `wildShapeFormAttack`, apart from another creature's `statBlockAttack`. An
  attack damage rider of the attack's own damage type still needs a trigger
  that fires only for weapon attacks.

- SRD Cleric Blessed Strikes (`cleric_blessed_strikes`, level 7) is in the
  Unit catalog, with choice key `blessed_strikes`: Divine Strike (an optional
  once-per-turn weapon-hit rider of 1d8 Necrotic or Radiant damage, 2d8 from
  Cleric level 14) or Potent Spellcasting (Wisdom modifier added to Cleric
  cantrip damage). Character creation offers both options, and a class level
  gain now admits a class feature acquisition choice whose options are all
  retained in the build, so the Cleric level 7 gain must choose one. Drafts of a
  Cleric at level 7 or above report the new open choice. A build finalized
  before this change carries neither option and nothing reports it: rebuild
  it, or advance it again from level 6, to choose one.

- New class feature mechanics `class_cantrip_damage_ability_modifier`
  (`cantripSourceClassName`, `ability`): add the ability's modifier to the
  damage a class's cantrips deal (Potent Spellcasting). It may be a
  `class_feature_acquisition_choice` option's mechanics, retained and run in
  battle like an on-hit option. Battle runs it as the `classCantripDamageModifier`
  unit feature profile: a cantrip cast through that class's spellcasting adds
  the caster's modifier to the flat of its primary damage, for attack, save,
  held-light and multi-beam damage cantrips. The character-level cantrip
  scaling facts gain `classCantripDamageBonus`.

- A `class_feature_acquisition_choice` option's `mechanics` may be an
  `on_hit_trigger` as well as `passive`. A character build retains such a
  chosen option as a `selectedClassChoice` of the feature itself, with
  `selectedOption: { kind: "classFeatureOption", optionId }`; a passive option
  is folded into the build as before and retains nothing. Battle admission
  runs the chosen on-hit option in place of the choice, and rejects an option
  id its record does not have. `classFeatureAcquisitionOptionPassiveGrants`
  reads an option's passive grants.

- An optional attack damage rider (`on_hit_trigger` with class level dice)
  may leave out Sneak Attack's roll `eligibility`, and its `damageType` may be
  `{ kind: "choose_one_from", options }` with two or more distinct types.
  Admission requires such a rider's trigger to fire only for a weapon hit on a
  creature on its owner's turn. The hit offers it as a `triggeredUseDecision` hole whose choices
  are its damage types and `decline`; the chosen type is the rider's damage
  type. The attack damage rider execution profile gains `damageType`
  (`sameAsAttack` or `chosenAtHit`) and an `anyMatchingHit` eligibility, and a
  hit's saved work after its damage keeps each damage use's offered choices
  (`damageUses` replaces `damageUseRefs`). Saved battles, character
  executions and continuations that store `damageUseRefs`, or an optional
  attack damage rider profile without `damageType`, must be migrated by hand.
- Preserve object damage, ignition and dropped-object outcomes while an attack
  resumes after a Reaction, including a further question or saved continuation.
  Conflicting Reaction visibility facts for one procedure and range are now
  rejected instead of selecting an arbitrary observation.

- A creature failing the saving throw of a Cunning Strike effect (Poison or
  Trip) at a weapon attack's hit now opens a `saveFailed` Reaction window, so a spell
  Readied for a failed save can be released there (ASSUMPTIONS.md A90). The
  effect "occurs immediately after the attack's damage is dealt", so the
  window opens right after it, before a Reaction to the damage and the hit's
  uses after the damage, which come once it closes. Its continuation is the
  damage's `afterDamageSequenceWithPrimaryAttackFollowUp`. As with the other
  uses at a hit, a Reaction attack's Cunning Strike opens none.

- Breaking: the host fact `spellCastInterruptionTriggerCasterVisibleWithinRange`
  is replaced by `spellCasterWithinReactionRange`: the caster is within the
  range of the reactor's spell-cast Reaction (`sourceProcedureRef`,
  `rangeFeet`), with `reactorCanSeeCaster`. A spell-cast interruption Reaction
  now reads from its record whether the caster must be seen: Counterspell's
  trigger says `requiresVisibleCaster`, so it is offered only when the reactor
  can see the caster. A spell-cast interruption invocation carries
  `triggerRequiresVisibleCaster`; saved battles and Play Session continuations
  that hold such an invocation or the old fact must be migrated by hand.

- Breaking: the host facts `retaliationDamagerWithinFiveFeet` and
  `reactionSpellDamagerVisibleWithinRange` are replaced by one
  `damageSourceWithinReactionRange` fact: the damage source is within the
  range of the reactor's damage-taken Reaction (`sourceProcedureRef`,
  `rangeFeet`), with `reactorCanSeeSource`. Each Reaction now checks the
  trigger from its own record: Retaliation reads its 5-foot range (no sight
  needed) instead of a fixed 5, and Hellish Rebuke needs the source seen.
  A Reaction spell whose trigger is damage from a creature within a stated
  range no greater than the spell's range is now supported, not only one at
  60 feet. Persisted shapes change too: Retaliation's procedure execution
  `trigger` is now `{ kind: "takesDamageFromCreature", rangeFeet,
requiresVisibleSource }`, and a Reaction save-gated damage `castingTime`
  carries its `trigger`. Saved battles and Play Session continuations that
  hold a Retaliation binding, a Reaction save-gated damage spell, or either
  old fact must be migrated by hand.

- MCP tool guidance omits repeated schema and validation instructions while
  retaining task, ownership and discovery guidance. Accepted arguments and
  runtime behavior remain unchanged.

- SDK package documentation derives installation requirements, exports and import
  examples from the package manifest and executable packed-consumer example.
  MCP client setup derives its package argument and Node requirement from the
  manifest; documentation links the executable encounter instead of duplicating
  its numeric results in a dialogue.

- MCP argument errors now report independent invalid fields and array entries
  together, including malformed creation fills. Error codes and accepted input
  schemas remain unchanged.

- A hit's order continues after a Reaction incapacitates its attacker, so
  the damage of the established hit can still be resolved. Starting a smite
  or Ensnaring Strike later in that order checks the attacker's ability to
  cast and available resources again, before asking for Counterspell facts
  or opening a casting window. An Incapacitated attacker cannot start that
  Bonus Action spell.

- Ensnaring Strike (cast with a "Bonus Action, which you take immediately
  after hitting a creature") is now a use at a weapon attack's hit that acts
  on the creature hit, ordered with the hit's other things (ASSUMPTIONS.md
  A88). It is offered as a `triggeredUseDecision` hole labelled "Cast a spell
  on the creature this hit struck" and decided when its turn comes. The
  `castAttackHitBonusActionSpell` interrupt command, its `attackHit` Reaction
  window choice and the `castAttackHitBonusActionSpell` interrupt selection
  are removed. Its casting goes like a smite's: the table's facts for the
  `spellCast` window when a creature could cast Counterspell, that window
  before the spell takes effect, then the target's Strength save as the use's
  own `savingThrowOutcome` hole (Advantage for a Large or larger target), the
  window for a spell Readied for a casting once it is cast, and the
  `saveFailed` window on a failed save (ASSUMPTIONS.md A90). A countered
  Ensnaring Strike wastes its Bonus Action and keeps its Spell Slot. One
  ordered after the attack's damage resumes in its casting from the work
  after the damage (`hitUsesAfterDamage`, whose hit now records
  `hitEffectSpellUses`). A hit takes one spell cast with the attacker's one
  Bonus Action: a smite and Ensnaring Strike both taken at one hit are
  refused.

- Divine Smite, Searing Smite and Shining Smite (cast with a "Bonus Action,
  which you take immediately after hitting a target", their damage "from the
  attack") are now uses at a weapon attack's hit that join its damage, like
  Sneak Attack (ASSUMPTIONS.md A88). They are offered as `triggeredUseDecision`
  holes labelled "Use with this hit's damage roll" and decided when the
  damage's turn comes; they are no longer `castAttackHitBonusActionSpell`
  choices in the hit's `attackHit` Reaction window. Taking one casts it there: when a creature could cast Counterspell, the
  attack first asks the table's facts with its own hole,
  `ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID` (`targetSpatialFacts`, apart
  from the facts for the casting that made the attack, such as True
  Strike's), then the `spellCast` window opens before the spell takes effect,
  and a window for a spell Readied for a casting opens once it is cast
  (ASSUMPTIONS.md A90). The hit's order resumes in that casting with a new
  `spellCastUse` resume point on `attackHitOrderProgress`; a countered smite
  leaves the attack to go on from that point without it, wasting its Bonus
  Action, keeping its Spell Slot and adding no damage. Two such spells taken
  at one hit are refused. A True Strike attack offers them too, and now takes
  the uses at its hit and its own casting's Reaction facts. The replay
  continuation's `attackDamageAdditions` and the interrupt procedure's
  `pendingAttackDamageAdditions` are gone, since the smite's damage is decided
  with the attack's. Restoring a saved Battle refuses a `spellCastUse`
  progress for a spell its hit did not offer or its replay fills did not take.

- A creature failing the saving throw of a use at a weapon attack's hit
  (Stunning Strike, Topple, Open Hand Technique, Punch and Grab's grapple) now
  opens a `saveFailed` Reaction window right after that use, so a spell
  Readied for a failed save can be released there (ASSUMPTIONS.md A90).
  Previously only spells opened that window. The hit's order then goes on from
  the next thing in it, also when that use was ordered before the damage. The
  replay after such a window keeps the hit as its attack roll settled it (the
  roll, hit and Critical Hit, and what the hit offers its damage) in a new
  `attackHitOrderProgress` on the `replay` continuation, with what the uses so
  far did, and a hit's order can resume after a `triggeredUse`
  (`BattleHitOrderResumePoint`). Restoring a saved Battle refuses an
  `attackHitOrderProgress` whose replay fills hold no attack roll or no order
  listing its use before the damage. A use still ordered before the damage is
  skipped when the Reaction killed a creature it acts on, and the damage is
  still dealt. The uses at a Reaction attack's hit (an Opportunity Attack) or a
  follow-up attack's (Cleave, Horde Breaker) open no such window yet.

- Cunning Strike ("you can add one of the following Cunning Strike effects
  ... You remove the die before rolling") is now its own question: once a
  hit's Sneak Attack is taken, a new `cunningStrikeOption` hole asks the rogue
  for one of the effects it offers, or none, before the damage roll. Answer it
  with a `cunningStrikeOption` fill whose `value` is `{ kind: "decline" }` or
  `{ kind: "use", option: { procedureRef, optionId } }`. The damage hole then
  lists the Sneak Attack less the chosen effect's dice, so its `damageDice`
  are always fixed: `damageDice` loses `kind` (it is just `groups`), the
  damage hole loses `cunningStrikeOptions`, and the damage roll fill loses
  `cunningStrikeOption`. Saved battles and continuations that chose the
  effect in the damage roll fill must be migrated by hand.

- Great Weapon Fighting ("you can treat any 1 or 2 on a damage die as a 3")
  is now chosen die by die. `attackDamageDieFloorChoice` replaces its one
  `selection` with `dice`: one "apply" or "decline" for each rolled die, group
  by group as the fill's `value` lists them. "apply" is accepted only on a die
  showing 1 or 2 that adds to the damage (not a die that takes damage away,
  such as Reduce's), so a roll of [1, 2] can become [3, 2]. Saved battles and
  continuations with the old shape must be migrated by hand.

- Savage Attacker's "you can roll the weapon's damage dice twice" is now a
  use the hit offers too, decided with a `triggeredUseDecision` fill when the
  damage's turn comes. Taken, the damage hole lists it in
  `weaponDamageDiceRollChoiceProcedureRefs` and the damage roll fill must give
  `weaponDamageDiceRollChoice` (both rolls and the roll chosen); declined, the
  hole offers no choice and a fill that makes one is refused. The label of
  every use that joins a hit's damage is now "Use with this hit's damage
  roll". Saved battles and continuations that left the choice to the damage
  roll fill must be migrated by hand.

- An optional damage rider (Sneak Attack, Colossus Slayer) is now a use the
  hit offers, labelled "Use with this hit's damage roll", instead of a
  choice in the damage roll fill. It is decided with a `triggeredUseDecision`
  fill when the damage's turn comes in the hit's order, and the taken riders'
  dice join the damage roll; mandatory riders still apply on their own. The
  damage roll fill loses `selectedAttackDamageRiderProcedureRefs`, the damage
  hole lists only the riders the hit gets, Cunning Strike is offered only
  when the hit's Sneak Attack is taken, and a hit's after-damage continuation carries the
  offered uses in `damageUseRefs`. Saved battles and continuations that store
  the old fill field must be migrated by hand.

- Spells now say when they fire during an attack with an Attack Outcome
  Trigger too. Divine Smite, Searing Smite and Shining Smite are cast after an
  `attack_hit` with a Melee weapon or an Unarmed Strike (Shining Smite's on a
  creature), Ensnaring Strike after an `attack_hit` on a creature with a
  weapon, Divine Favor's damage comes on an `attack_hit` with a weapon, and
  Hunter's Mark's and Hex's on any `attack_hit`. This replaces the
  bonus-action trigger kind `after_hit_with` and its `attack` field, and the
  ongoing trigger kind `on_caster_attack_hit`. Conjure Minor Elementals' extra
  damage is an `attack_hit` on a creature. Battle admits the smites, Ensnaring
  Strike and Divine Favor only for a trigger no broader than the attacks their
  text names (a narrower one is admitted), and Hunter's Mark and Hex only for
  one that fires at every hit. The after-hit invocations and Divine Favor's
  `spellWeaponDamageRider` effect carry the parsed `trigger`, and the spell is
  offered or its damage added only for a hit that trigger's filter matches. The attack-hit Reaction window's `attackHitTriggerKind` is replaced
  by the hit's `attackOutcomeFacts`, and an attack's own `attackSource` may
  also be `spellAttack`, which no filter names. Surface also exports
  `AttackOutcomeFilter`. Records, saved battles, character executions and
  continuations that store the old triggers or fields must be migrated by
  hand.

- Sneak Attack and Frenzy now say when they fire with an Attack Outcome
  Trigger. Sneak Attack's is `attack_hit` on a creature with a weapon that has
  the Finesse property or a Ranged weapon; Frenzy's is `attack_hit` with a
  Strength-based attack on your turn, on any target. This replaces the trigger
  kind `hit_with_attack_roll` and its `weaponFilter` and `attackFilter`
  fields. Sneak Attack's `eligibility` and Frenzy's `prerequisite` and
  `hitLimit` move from the trigger to the mechanics. Battle's
  `attackDamageRider` support profiles and procedure codec carry the parsed
  trigger in place of the trigger literals, the Frenzy profile gains
  `prerequisite` and `hitLimit`, each rider admits only a trigger that fires
  for the attacks its rule names, and it acts only for an attack its
  trigger's filter matches. An attack's own `attackSource` may also be
  `statBlockAttack`, for an attack from a stat block (such as a Wild Shape
  form's), which no filter names, so Frenzy still applies to it. Saved
  battles, character executions and continuations that store the old
  profiles must be migrated by hand.

- Cleave and Horde Breaker now share one Surface shape for their extra
  attack, `follow_up_attack`: another attack with the same weapon, its
  `attackRange` (`melee` or `any`), its `target` (a different creature within
  `withinFeetOfFirstTarget` feet of the first target, `alsoWithin` your reach
  or the weapon's range, and whether it must not have been attacked this
  turn) and its `damageAbilityModifier` (`added`, or `negative_only`). It
  replaces Cleave's `grant_weapon_attack` effect (with its `secondaryTarget`
  and `onHit`) and Horde Breaker's `extraAttack`. The runtime reads the
  damage rule from the record instead of from which mastery it is.

- A Reaction attack (an Opportunity Attack, a Readied attack or a
  Retaliation attack) now names the reacting creature as its attacker
  throughout its damage. A Reaction that answers that damage and needs to see
  the attacker checks the reacting creature, not the creature whose turn it
  is, and the hit's uses and their order are rebuilt for the reacting
  creature once the damage is dealt.

- Two or more things that happen at the same time at one Outcome Point of an
  attack are now ordered by the creature whose turn it is (Simultaneous
  Effects), also on a turn another creature attacks, with one new
  `simultaneousEffectOrder` hole. It lists the `effects`: each a
  `triggeredUse` (`useRef`, owner and label) or, at a weapon attack's hit (the
  Attack action's attacks and Reaction attacks), the `attackDamage` ("The
  attack's damage"). Its fill lists each of them once in `effects`. A weapon
  hit with one offered use asks for this order too; a hit with none, or
  another point with one use, asks for none, and an order there, or one naming
  another hole of the point, is invalid (ASSUMPTIONS.md A88). Manually
  migrate saved continuations that contain the former `triggeredUseOrder`
  hole or fill.

  Each use's `triggeredUseDecision` is then asked when its turn in that order
  comes, and a chosen use runs in full, its follow-ups included, before the
  next is asked; previously every decision at the point was asked first and
  the uses ran in a fixed order. Uses ordered before the damage run before it
  is dealt. A Reaction to the damage (for example Hellish Rebuke) is offered
  right after it is dealt (A90). The effects ordered after the damage then
  resolve in order, including any Cleave and Horde Breaker attacks, followed
  by Slow on the original attack. The order is preserved across pauses for
  Concentration saves and Reactions to the damage. A use ordered after the
  damage is skipped when its owner or target is dead.
  Brutal Strike's extra die stays in the damage roll.

  When a use ordered before Punch and Grab or Push moved or pushed the
  attacker or the target, that use first asks a `targetChoice` follow-up
  naming the target again for fresh table facts. Punch and Grab reads them as
  the hit's facts are read; out of reach, the grapple can't happen but Punch
  and Grab is spent for the turn (A89). Push needs a fresh
  `weaponMasteryPushDisposition` fact.

- While an attack's work after its damage (the uses ordered after it, Slow,
  Cleave and Horde Breaker) asks a question once a Reaction to the damage has
  had its turn, the battle keeps that work on the interrupt stack, so the
  answers resume it. Previously answering, for example, Cleave's decision
  after a declined Reaction to the damage was rejected, because the attack
  had already been spent.

- Remarkable Athlete's move after a Critical Hit is now a Triggered Use at
  the hit of the attack roll that scored it, offered with the
  `triggeredUseDecision` hole (`use` or `decline`, label "Remarkable
  Athlete"); a chosen use asks for its movement as a follow-up keyed by the
  use. Spell attack rolls (single, sequence parts, chained steps, released
  and object-target spells) and Cleave's attack now have an Outcome Point at
  their hit, where Remarkable Athlete is offered and where a triggered use
  fill naming another point is invalid. On a weapon attack it takes its
  chosen place in the hit's order. The fixed Remarkable Athlete decision and
  movement hole ids, and their attack and spell fill slots, go: Remarkable Athlete's
  decision is no longer a `unitFeatureDecision`. Saved battles and
  continuations that hold a Remarkable Athlete decision or movement must be
  migrated by hand.

- Bonus Action attacks (the Light property attack and the Martial Arts Bonus
  Unarmed Strike) now run the attack procedure every other attack runs, so
  they reach the same Outcome Points and offer the same Triggered Uses:
  Stunning Strike, the Weapon Mastery uses of their weapon and the rest.
  They also offer what an attack roll on your turn offers, such as Brutal
  Strike's choice and Horde Breaker, where the feature's own trigger admits
  the attack; Punch and Grab, which needs the Attack action, is not offered.
  An attack made with the same weapon after a Light property attack (Horde
  Breaker, Cleave) uses the weapon's ordinary attack, not the Light
  property's, so Horde Breaker's attack adds the ability modifier the Light
  property withholds from its own attack. They no longer
  reject every triggered use fill, and their invalid-fill messages are now
  the attack procedure's.

- Brutal Strike's effect and Grappler's Punch and Grab are now Triggered Uses
  at the attack's hit, offered with the `triggeredUseDecision` hole beside
  Stunning Strike, Open Hand Technique and the Weapon Mastery uses. Brutal
  Strike's hole offers `forceful_blow`, `hamstring_blow` and `decline`;
  Punch and Grab's offers `use` and `decline`. Forceful Blow's follow-up
  movement decision (a `unitFeatureDecision`, `use` or `decline`), its
  movement and Punch and Grab's grapple outcome are follow-ups keyed by the
  use, so their fill slots and fixed hole ids go. Both now run before the
  attack's damage, in the hit's order: Stunning Strike, Open Hand Technique,
  Push, Topple, Punch and Grab, Brutal Strike's effect, then Sap. Brutal
  Strike's extra damage is still rolled with the attack's damage.
  `unitFeatureDecision` no longer carries `forceful_blow` or
  `hamstring_blow`. Saved battles and continuations that hold a Brutal Strike
  effect, Forceful Blow or Punch and Grab decision, movement or grapple
  outcome must be migrated by hand.

- Stunning Strike and Open Hand Technique are now Triggered Uses at the
  attack's hit, offered with the `triggeredUseDecision` hole beside the Weapon
  Mastery uses. The hole's `choices` are now the use's own: `use` and
  `decline`, or Open Hand Technique's `denyOpportunityAttacks`,
  `pushAwayOnFailedSave`, `applyConditionOnFailedSave` and `decline`; a fill
  with any other value is invalid. Their decisions move from
  `unitFeatureDecision` holes (Stunning Strike's `attempt` is now `use`), and
  their saves are follow-ups keyed by the use. Every use offered at the hit is
  decided first, then the chosen ones run in turn: Stunning Strike, Open Hand
  Technique, Push, Topple, then Sap. Opportunity Attacks, readied attacks and
  other Reaction attacks now offer Stunning Strike too. `unitFeatureDecision`
  no longer carries `attempt` or Open Hand Technique's choices. Saved battles
  and continuations that hold a Stunning Strike or Open Hand Technique
  decision or save must be migrated by hand.

- Weapon Mastery properties are now Triggered Uses, asked at the point of the
  attack where they fire. Push, Topple and Slow, whose text says "you can", are
  each offered with a new `triggeredUseDecision` hole (choices `use` and
  `decline`, the use's `useRef` and `actorId`, and its `point`: the attack
  roll hole and the outcome `attackHit`, `attackMissed` or
  `attackDamageDealt`); Sap just happens. Graze's decision moves from a
  `unitFeatureDecision` hole to this hole. A chosen Topple then asks for its
  Constitution saving throw, which must have the target's outcome: a Topple is
  declined with the decision, no longer with an empty save. Push and Slow,
  which applied whenever they could, are now asked. Opportunity Attacks,
  readied attacks and other Reaction attacks now apply Push, Topple, Sap and
  Slow as well as Graze. Push is offered only against a creature that is
  Large or smaller. A decision or save that no Outcome Point of the attack
  asked for is an invalid fill. Saved battles and continuations that hold a
  Graze decision or a Topple save must be migrated by hand.

- Open Hand Technique now says when it fires with an Attack Outcome Trigger:
  `attack_hit` on a creature with an attack granted by Flurry of Blows. This
  replaces the trigger kind `hit_with_attack_granted_by` and its
  `resourceOptionUnitId` and `optionId` fields. The trigger gains the facet
  `grantedBy`, the act that granted the attack: `attack_action`,
  `light_weapon_extra_attack`, `martial_arts_bonus_unarmed_strike`,
  `flurry_of_blows`, `opportunity_attack`, `readied_attack`, `spell`,
  `retaliation_attack`, `additional_weapon_attack` (another attack with the
  same weapon that an earlier attack grants, such as Cleave's or Horde
  Breaker's) or `companion_attack`. Battle's `openHandTechnique` support
  profile and procedure codec carry the parsed trigger in place of the
  Focus-pool trigger, every procedure codec's trigger may name `grantedBy`,
  Open Hand Technique admits only a trigger that fires for those hits, and it
  acts only for a hit its trigger's filter matches. Saved battles, character
  executions and continuations that store the old profile must be migrated by
  hand.

- Stunning Strike now says when it fires with an Attack Outcome Trigger:
  `attack_hit` on a creature with an Unarmed Strike, a Simple Melee weapon or
  a Martial Melee weapon with the Light property. This replaces the trigger
  kind `hit_creature_with_monk_weapon_or_unarmed_strike`, and its
  `usageLimit` moves from the trigger to the mechanics as
  `{ kind: "once_per_turn" }`, the shape other once-per-turn features use.
  The trigger gains the
  facets `weaponCategory` (`simple` or `martial`), `weaponUsage` (`melee` or
  `ranged`, the weapon's own usage) and `weaponProperties` (a non-empty list,
  all of which the weapon must have); none of them matches an attack made
  without a weapon. Battle's `stunningStrike` support profile and procedure
  codec carry the parsed trigger and `usageLimit` in place of the trigger
  literal, Stunning Strike admits only a trigger that fires for those attacks,
  and it acts only for an attack its trigger's filter matches. Saved battles,
  character executions and continuations that store the old profile must be
  migrated by hand.

- Brutal Strike, Tactical Master, Hunter's Prey, Remarkable Athlete and Boon of
  Combat Prowess now say when they fire with an Attack Outcome Trigger too. The
  trigger gains the events `attack_made` and `critical_hit` and the facets
  `attackAbility` (an ability), `turn` (`your_turn` or `another_turn`) and
  `weaponMastery` (`usable` or `none`). This replaces the trigger kinds
  `reckless_attack_strength_attack_hit`,
  `attack_with_weapon_mastery_property_you_can_use`,
  `hit_creature_with_weapon`, `make_weapon_attack`, `score_critical_hit` and
  `miss_with_attack_roll`. Brutal Strike's Reckless Attack prerequisite and
  its `advantageForgone` and `attackMustNotHaveDisadvantage` move to a new
  `chosenAttackRoll` field, so the trigger's `prerequisiteUnitId` dependency
  path is now `mechanics.chosenAttackRoll.prerequisiteUnitId`, and its
  `timing` field is gone (the filter's `turn` says it).
  Battle reads the trigger: the `brutalStrike`, `tacticalMasterReplacement`
  and `huntersPrey` support profiles carry the parsed trigger in place of
  their trigger literals, Brutal Strike's profile gains `chosenAttackRoll`,
  and each feature acts only for an attack its trigger's filter matches. An
  attack's own `attackAbility` may also be `spellcasting`, for an attack roll
  that uses the spellcasting ability (Alter Self's Natural Weapons), which no
  filter names. A trigger's `filter` is now optional: a trigger without one
  fires for every attack at its event, and each `anyOf` alternative must name
  at least one facet. Remarkable Athlete and Boon of Combat Prowess act on any
  attack, a spell attack too, so their records have no filter, and they admit
  only a trigger that fires for every attack.
  Saved battles, character executions and continuations that store the old
  profiles must be migrated by hand.

- Weapon Mastery records and Savage Attacker now say when they fire with one
  Attack Outcome Trigger:
  `trigger: { kind: "attack_outcome", on, filter: { anyOf } }`, where `on` is
  `attack_hit`, `attack_missed` or `attack_damage_dealt` and each `anyOf`
  alternative may name an `attackSource` (`weapon` or `unarmed_strike`), an
  `attackRange` (`melee` or `ranged`) and a `target` (`creature` or `object`).
  Each mastery's schema pins the event its effect acts at. This replaces the trigger kinds
  `weapon_hit`, `weapon_hit_melee_only`, `weapon_hit_with_damage` and
  `weapon_attack_miss`.
  Battle reads the trigger: the support profiles `weaponMasterySap`,
  `weaponMasteryTopple`, `weaponMasteryCleave`, `weaponMasteryPush`,
  `weaponMasterySlow`, `weaponMasteryGraze` and `weaponDamageDiceRollChoice`
  are now objects `{ kind, trigger }`, the unit-feature
  `weaponDamageDiceRollChoice` execution's `damageDiceChoice` drops its
  `trigger` field (the support profile carries it), and the new export
  `battleWeaponMasteryGrazeSupportForUnit` admits Graze. Saved battles,
  character executions and continuations that store the old profiles must be
  migrated by hand.

- Hypnotic Pattern, Sleep and Hideous Laughter now give their conditions
  through the `condition` active effect, which can give more than one
  condition: its `condition` field is now a non-empty `conditions` list, and it
  gains a `speed` field (`null` or `{ kind: "zero" }`). This replaces the
  `saveGatedAreaControl`, `stagedSaveConditionApplied`,
  `stagedSaveConditionPendingRepeat` and `saveGatedConditionWithRepeat` kinds.
  Two ending clauses are new: `shake`, ended by another creature's shake
  action within its `shakerReach` or by any damage, with an optional
  `followUpSave` that swaps the conditions on a failed save at the end of the
  target's next turn (Sleep), and a `damageSave` on `endTurnSave`, offered
  each time the target takes damage (Hideous Laughter). The turn restriction
  `cannotEndProneOnItself` stops the target standing up. Hideous Laughter's
  end-of-turn save now asks through the `conditionEndTurnSave` hole, and the
  damage save hole's `saveGatedConditionRepeatSave` no longer carries a
  `trigger`; its save, and the staged condition repeat save, take any ability.
  Condition end-turn save hole keys now include the effect. The end-turn and
  counted end-turn save holes carry `conditions` instead of `condition`, as
  does the `spellTurnStartDamage` trigger. The saving-throw modifier input `avoidsCondition` is now
  `avoidsConditions`, and the Speed-zero source `areaControlEffect` is
  `conditionEffect`. Sleep now ends the caster's Concentration when its last
  effect ends, as Hypnotic Pattern already did. Saved battles and
  continuations that store the old kinds, fields, holes or hole keys must be
  migrated by hand.

- Conditions that an effect gives now share one active effect kind,
  `condition`, whose `end` clause says what ends it early: nothing before it
  expires (`expiry`), an escape, any damage, the target's own action, a
  repeated save, a save at the end of each turn, or a counted series of such
  saves. This replaces the `spellCondition`, `unitFeatureCondition`,
  `unitFeatureConditionEndTurnSave`, `targetActionEndedSpellCondition`,
  `spellConditionRepeatSave`, `spellConditionEndTurnSave` and
  `spellConditionCountedEndTurnSave` kinds. Spell and class-feature end-of-turn
  saves now ask through one `conditionEndTurnSave` saving-throw hole (the
  counted series through `conditionCountedEndTurnSave`), and
  `BattleSpellConditionEndTurnSavingThrowOutcomeHole` is renamed
  `BattleConditionEndTurnSavingThrowOutcomeHole`. Their hole keys now start
  `battle:condition-end-turn-save` and `battle:condition-counted-end-turn-save`
  (were `battle:spell-condition-…`; the `battle:unit-feature-condition-end-turn-save`
  key is gone), and the start-turn occurrence `spellConditionTurnStartDamage` is
  `conditionTurnStartDamage`. Saved battles and continuations that store the old
  kinds, holes, hole keys or occurrence must be migrated by hand.

- A creature's conditions now derive from what gives each one. Battle state
  stores only a creature's standalone conditions, as
  `BattleCreatureState.standaloneConditions` (renamed from `conditions`), and
  the new `combatantConditions` export adds the conditions its active effects
  give, less any it is immune to (ASSUMPTIONS.md A83). An effect's condition
  ends when the effect ends, unless a standalone source also gives it. A
  knocked-out creature now gets the conditions of effects applied to it while
  it is knocked out. Saved battles that store `conditions` must be migrated by
  hand.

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

- Add the Goliath's Large Form. From character level 5 a Goliath can use a
  Bonus Action, once per Long Rest, to become Large for 10 minutes, with
  Advantage on Strength checks and 10 more feet of Speed. It ends with the
  `endOngoingFeature` command, which takes no action. Starting it asks the
  table whether the space is big enough: a `targetSpatialFacts` hole with a
  `sizeChangeSpaceRequest`, answered by an `ongoingFeatureSizeChangeSpace`
  fact. In too small a space the act is refused and nothing is spent. A
  spell's one-category size change applies to the size Large Form sets
  (ASSUMPTIONS.md A76). Taking a Wild Shape form ends it, and it can't be
  started in a form (A77). The MCP fill guidance pins the space answer to the
  requested creature and size. A new `set_size_category` Surface effect
  carries the size. `combatantEffectiveSize` now takes the `BattleState` before the
  combatant, so an ongoing feature that a condition or worn armor has ended
  no longer counts.

- Add the Dragonborn's Draconic Flight. From character level 5 a Dragonborn
  can use a Bonus Action, once per Long Rest, for a Fly Speed equal to its
  Speed for 10 minutes. A new `endOngoingFeature` runtime command retracts the
  wings with no action. Whenever an ongoing feature's Fly Speed ends
  (retracted, Incapacitated or expired), the battle asks whether the creature
  falls, as it does for a Fly spell: `BattleFlySpeedGrantEndFallCleanupFrame`
  now carries `endedGrant`, an `EndedFlySpeedGrantSource` that is the ended
  spell effect or the ended ongoing feature. MCP exposes the fall disposition
  as `resolve_granted_flight_end` and the landing after Slow Fall or Feather
  Fall as `resolve_fall_damage_landing`. The landing reports effective damage
  and records whether the creature lands Prone. Species traits can now be gated
  by `acquiredAtCharacterLevel`.

- Apply species traits to a character built from a character sheet. A sheet
  binds its species traits as support profiles, and Halfling Luck, Brave,
  Dwarven Resilience's save Advantage, Gnomish Cunning and Goliath Powerful
  Build read only Unit feature bindings, so a sheet-built character lost them.
  They now read either binding.

- Add the Elf's Fey Ancestry, Keen Senses and Trance. Fey Ancestry gives
  Advantage on saves to avoid or end Charmed. Keen Senses is a skill
  proficiency choice of Insight, Perception or Survival. Trance is a new
  `sleepless_trance` species trait shape: a character with it succeeds on
  Sleep's saves automatically. The saving throw request lists known automatic
  successes, and their outcomes are omitted. Wild Shape uses the Beast form's
  traits. Trance's 4-hour Long Rest is recorded for future sheet support.

- Add the Elf's Elven Lineage and the Tiefling's Fiendish Legacy and
  Otherworldly Presence. Both lineage traits use the `species_lineage_choice`
  shape Gnomish Lineage uses, each with its own choice key (`elven_lineage`,
  `fiendish_legacy`), and add character level 3 and 5 spell tiers. The
  lineage spellcasting ability choice key is now
  `species_lineage_spellcasting_ability` (was
  `gnomish_lineage_spellcasting_ability`), and
  `CharacterBuild.speciesChoiceFacts.gnomishLineage` is now `speciesLineage`.
  The character sheet lists each lineage's spells, with one free cast per Long
  Rest for the leveled ones, and Otherworldly Presence's Thaumaturgy. In
  battle, a Fiendish Legacy gives its damage Resistance and a Wood Elf has a
  35-foot Speed. The High Elf's Long Rest cantrip replacement is not yet
  supported. A species free cast spent on the sheet stays spent through a
  battle. Manually migrate affected Elf, Tiefling and Gnome saves and drafts
  before loading them. Gnome builds use `speciesLineage`, drafts use the
  renamed spellcasting ability choice, and older Elf and Tiefling builds need
  a lineage selection.

- Cast species trait spells in battle. `CharacterBattleSpellAccessInit` is
  now a union of `CharacterBattleFeatSpellAccessInit` (Magic Initiate, as
  before) and `CharacterBattleSpeciesTraitSpellAccessInit`, which carries a
  species trait's cantrips and always-prepared spells, the ability chosen
  for its lineage, and its `grantSelection` (the selected lineage option, or
  the fixed spells of a trait cast with the lineage's ability). Battle admits
  exactly the spells and free casts that selection gives at the character's
  level. A supported prepared spell can be cast with its free casts or with
  a Spell Slot of its level or higher. Forest Gnome's Minor Illusion and Speak
  with Animals are admitted at battle start, and their execution is outside
  this increment. A character whose only spells come from a species trait
  now gets Spell-Access-only casting in battle. The rules-kernel obligation
  `BATTLE.SPELL_ACCESS.MAGIC_INITIATE_CASTING` is now
  `BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING`.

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
