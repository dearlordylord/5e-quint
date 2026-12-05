# Research — summons, polymorph, and companions (SRD 5.2.1)

Pre-design research for §C4 "stat-block projection" widening. Gathers
every SRD 5.2.1 unit that touches creature-spawn, shape-shift, or
companion control, and groups them by the sub-problem they pressure.
**No encoding decisions here** — this is inventory + pattern
classification so the later design tick sees the full pressure set at
once.

---

## 1. Full inventory (SRD 5.2.1 core)

### Spells

| Spell                    | Level | Family (by pattern — see §2)                                                           |
| ------------------------ | ----- | -------------------------------------------------------------------------------------- |
| Find Familiar            | 1     | D — templated-catalog companion                                                        |
| Find Steed               | 2     | A — level-parameterized stat block                                                     |
| Alter Self               | 2     | F — self-modify without stat-block swap                                                |
| Animate Dead             | 3     | B — catalog reanimation, control-multiple                                              |
| Conjure Animals          | 3     | _not a summon_ — movable damage emanation (§A15)                                       |
| Conjure Minor Elementals | 4     | _not a summon_ — caster-centric emanation (§A15)                                       |
| Conjure Woodland Beings  | 4     | _not a summon_ — caster-centric emanation (§A15)                                       |
| Polymorph                | 4     | C — target → Beast, retain HP/alignment                                                |
| Animate Objects          | 5     | D — templated object-companions (Animated Object stat block with size-branched damage) |
| Awaken                   | 5     | G — grant sentience to Beast/Plant (narrative)                                         |
| Conjure Elemental        | 5     | _not a summon_ — persistent damage spirit (§A15)                                       |
| Planar Binding           | 5     | H — bind already-summoned creature (narrative service)                                 |
| Summon Dragon            | 5     | A — level-parameterized inline stat block                                              |
| Awaken                   | 5     | G — Charmed 30d, then free-willed                                                      |
| Create Undead            | 6     | B — catalog reanimation with upcast tiers                                              |
| Conjure Celestial        | 7     | _not a summon_ — movable Bright Light cylinder (§A15)                                  |
| Conjure Fey              | 6     | _not a summon_ — teleporting spirit with melee attack                                  |
| Planar Ally              | 6     | H — narrative-contract summoning (DM-GM agenda)                                        |
| Shapechange              | 9     | C — self → any creature (keep mental stats)                                            |
| True Polymorph           | 9     | C + E — target → creature OR object, optionally permanent                              |

### Class features

| Feature          | Class / level            | Family                                                           |
| ---------------- | ------------------------ | ---------------------------------------------------------------- |
| Wild Shape       | Druid L2                 | C — self → Beast, catalog from "known forms"                     |
| Wild Companion   | Druid L2                 | D — templated companion (Find Familiar spawn)                    |
| Primal Strike    | Druid (while Wild Shape) | weapon-rider attached to shapeshift form                         |
| Nature's Wrath   | Druid subclass path      | free-standing emanation (§A15)                                   |
| Spiritual Weapon | (spell, Cleric)          | _summoned proxy attacker_ — caster-BA-controlled separate entity |

### Known deferred items already surfaced

- §A9 damage-triggered repeat save — also applies to Planar Binding's Cha save.
- §A10 permanent duration — True Polymorph (Concentration ≥1hr → permanent), Planar Binding upcast (366d at slot 9, effectively permanent), Clone (until you die).
- §C4 listed in DEFERRED as "stat-block projection" — this research feeds its scope.

---

## 2. Stat-block source patterns

Six distinct ways SRD 5.2.1 specifies the summoned/transformed creature's stats.

### A — Level-parameterized inline stat block

Stat block printed in the spell; fields reference `the spell's level`.

- **Find Steed**: `AC 10 + 1 per spell level`, `HP 5 + 10 per spell level`, `Rend damage 1d6 + 4 + spell level`.
- **Summon Dragon**: `AC 14 + spell's level`, `HP 50 + 10 per level above 5`, Multiattack count scales with level, Breath Weapon save = caster spell save DC.

Key modeling shapes:

- The spell IS the stat block source; no external catalog reference.
- Numeric fields (AC, HP, attack damage, DC) are formulas over spell level.
- Caster's stats enter: `spell attack modifier`, `spell save DC`, `Proficiency Bonus`, `spellcasting ability modifier` all thread into the summoned creature's stats.
- Caster makes choices at cast time (Steed type → damage type; Dragon → damage type from Resistances list).

### B — Named catalog reanimation

Caster animates a corpse/pile-of-bones → specific named Monster catalog entry.

- **Animate Dead** L3: Skeleton or Zombie.
- **Create Undead** L6: Ghoul (base), slot-tiered upgrades at L7 (4 Ghouls), L8 (5 Ghouls / 2 Ghasts / 2 Wights), L9 (6 Ghouls / 3 Ghasts-or-Wights / 2 Mummies).

Key shapes:

- References to external Monster catalog entries (Skeleton, Zombie, Ghoul, Ghast, Wight, Mummy — stat blocks live in "Monsters").
- Slot-tiered count + slot-tiered entry-list (Create Undead's L7/L8/L9 menus).
- Control model: "Bonus Action to mentally command, 24-hour control window, recast to maintain control, reasserts over N existing instead of spawning new".

### C — Target-replacement with retained fields

Target's stat block swapped for a new one; some fields retained.

- **Polymorph**: target → any Beast of CR ≤ target's CR/level. Retains: alignment, personality, creature type, HP, HD. Gains: Beast's temp HP pool (reverts to original on loss). Actions limited by anatomy.
- **Shapechange** (self): self → any non-Construct non-Undead CR ≤ caster level. Retains more: creature type, alignment, personality, INT/WIS/CHA, HP, HD, proficiencies, Spellcasting feature, communication.
- **True Polymorph** (target): creature → creature OR object (size ≤ original). Retains: HP, HD, alignment, personality. With maintained concentration for full hour → "lasts until dispelled" (effectively permanent).
- **Wild Shape** (Druid class feature): self → Beast from "known forms", plus temp HP = Druid level.

Key shapes:

- "Replace stat block, retain list: [...]" — retained-field selector grammar.
- Source-of-form: caster choice constrained by CR filter + form-legality predicate (Polymorph: Beast-only; Shapechange: not-Construct-not-Undead; Wild Shape: from learned roster).
- Dismissal/reversion: drop to 0 HP → revert (damage carries over in Polymorph); spell ends → revert.

### D — Templated ephemeral companion with caster-choice parameters

Stat block printed in the spell, customizable by caster choices.

- **Find Familiar**: choose from 12-name Beast roster OR any CR-0 Beast. Creature type declared Celestial/Fey/Fiend (your choice). No combat attack.
- **Animate Objects**: N objects = spellcasting ability modifier; each categorized Medium-or-smaller (1 cost) / Large (2 cost) / Huge (3 cost); Slam damage varies by size branch, upcast adds +dice per size branch (+1d4 / +1d6 / +1d12).
- **Wild Companion** (Druid L2): cast Find Familiar via Wild Shape use.

Key shapes:

- Catalog-of-forms (Familiar's 12-name list) OR predicate over game content (CR-0 Beast).
- Caster's spellcasting-ability-modifier as a _count_ parameter (Animate Objects N).
- Size-branched per-instance stat variants (Animate Objects Small/Large/Huge with 3 damage rows).
- No-attack creatures (Familiar) — combat-modelable but action-restricted.

### E — Object-target transform

True Polymorph: creature → object, or object → creature.

- Creature → object: object has creature's HP? (spec says "statistics become those of the object"). On spell end: creature returns with no memory of time-as-object.
- Object → creature: creature size ≤ object size, CR ≤ 9. "Friendly", obeys commands, takes turn after caster's.
- Unwilling-object clause: object can't be worn/carried (by someone).

Key shapes:

- Target attachment can be `object` (new Attachment kind per current surface — NOT yet present).
- Bidirectional transform: creature ↔ object.
- Memory/state preservation during transform (session-layer).

### F — Self-modification without full stat-block swap

- **Alter Self**: three mutually-exclusive modes, caster picks one at cast time, can SWAP between modes as a Magic action during duration.
  - Aquatic Adaptation — gain gills + Swim Speed = Speed (§A14 relative-to-stat).
  - Change Appearance — illusion-adjacent (§B DM agenda).
  - Natural Weapons — unarmed-strike override (new damage, spellcasting ability replaces STR).
- Stays as "you" mechanically — no stat-block swap, only atomic modifiers.

Key shapes:

- Mode-switch mid-duration as a Magic action (caster-choice persistent flag + switch atom).
- Add/override weapon property on Unarmed Strike (weapon-attack override).
- Relative-to-stat speed (§A14).

### G — Sentience / creature-type grant (Awaken)

Target gains Int 10 + language + Charmed condition (30 days / until damaged by caster+allies).

- Mostly narrative — "awakened creature chooses its attitude toward you".
- Beast/Plant creature-type change possible.

Key shapes:

- Creature-type mutation atom (Beast → Plant-creature).
- Ability-score floor (Int becomes 10).
- Language grant.
- Extended-duration Charmed with damage-ends trigger (`target_damaged_by_caster_or_ally` — already landed).

### H — Narrative summon (Planar Ally)

Pure DM agenda — "The being must be known to you: a god, a demon prince,
or some other being of cosmic power. [...] GM's choice." Task payment
in GP per minute/hour/day.

Classify §B on DEFERRED.

---

## 3. Conjure X spells — NOT summons in SRD 5.2.1

Important RAW update: the local SRD 5.2.1 describes the Conjure
family. They no longer spawn creatures you control. They're movable
damage emanations.

- **Conjure Animals**: "Large pack of spectral, intangible animals" — no stat block, caster moves pack 30 ft/turn, save-gate damage when entering creature spaces.
- **Conjure Celestial**: pillar of light cylinder, per-creature healing-or-damage choice per turn.
- **Conjure Elemental**: 8d8 elemental spirit with Restrained rider on failed save + repeat save.
- **Conjure Fey**: teleporting melee-spirit caster can direct as BA.
- **Conjure Minor Elementals**: caster-self 15-ft emanation, extra 2d8 damage on caster's attacks into emanation.
- **Conjure Woodland Beings**: caster-self 10-ft emanation, save-or-damage on entry.

These belong to **§A15 per-turn-trigger ongoing-op** cluster, NOT the
stat-block-projection cluster. They're area spells with movement and
per-turn save-gate resolution — no companion to control.

Only **Summon Dragon** is a proper creature summon in the Conjuration
school in SRD 5.2.1.

---

## 4. Sub-problems for §C4 design

Grouping the pressure into independently-designable pieces:

### C4a — Spawned-companion payload (spells: Find Familiar, Find Steed, Summon Dragon, Spiritual Weapon-like)

Creates a discrete companion creature parameterized by spell level.
Needs: stat-block grammar with level-indexed formulas, caster-derived
stats (spell attack mod, spell save DC, PB), cast-time caster choices
(damage type / creature type / action subset).

### C4b — Catalog-spawn with slot-tiered menus (Animate Dead, Create Undead)

Spawn creatures from a named Monster catalog entry. Needs: monster
catalog references + slot-tiered menus + count + control-window
grammar (24h refresh, BA-command, "reassert over N existing").

### C4c — Templated multi-spawn with per-instance size branches (Animate Objects, Find Familiar catalog mode)

Spawn N instances chosen from a branching template. Needs: count
parameterized by caster stat, per-instance category picker, per-category
stat row.

### C4d — Target stat-block replacement with retained fields (Polymorph, True Polymorph, Shapechange, Wild Shape)

Replace target's stat block with a caster-chosen form; retain a named
subset of the original's fields. Needs: form-legality predicate (CR
filter, type filter), retained-field selector, dismissal/reversion rules,
temp HP pool from new form.

### C4e — Self-modify without stat-block swap (Alter Self)

Multi-mode persistent effect with runtime mode-switch. Needs: mode
enum + mode-switch atom.

### C4f — Companion control mechanics (cross-cutting)

Every spawned-ally spell needs: initiative slot (shared with caster /
own turn / immediately-after-caster), BA-command vs auto-behave, range
limit on command (60 ft / 100 ft telepathy / 500 ft), what-happens-if-no-command (Dodge by default), on-0-HP dismissal, on-spell-end dismissal.

### C4g — Object-target transform (True Polymorph only)

Attachment kind `object`; size/CR constraint on target + new form; memory
preservation / reversion.

### C4h — Permanent-after-concentration (True Polymorph's "concentrate for full hour → until dispelled")

New Duration variant: concentration-for-full-duration upgrades to
permanent. Coalesces with §A10.

---

## 5. Synthetic extension questions

The following are independently constructed test shapes, not catalog entries,
rule claims, or correspondence records. Local SRD passages remain the rules
authority for admitted SRD behavior. The standing publication boundary is owned
by [the authoring policy](../docs/mushroom-playbook/AUTHORING.md).

A synthetic **Lanterncap Attendant** fixture could vary a stat-block field with
an explicitly supplied rank and choose between invented `glow` and `mist`
modes. A synthetic **Pebble Choir** fixture could create several separately
identified companions from one activation. These names and shapes do not
identify another source record or prescribe game behavior.

Questions for a future typed payload design:

- Which fields are fixed, rank-derived, or derived from the controlling actor?
- Which mode choices affect executable fields, and when is a choice fixed?
- How are individual spawned actors related to the activation and controller?
- Which owner handles command eligibility, turn placement, and dismissal?
- Can a single activation produce several independently tracked actors without
  duplicating the canonical source or controller facts?

Use synthetic fixtures to test these representational distinctions separately
from admission of any authored record. A fixture demonstrates a type shape;
it does not establish RAW support or authorize publication of private material.

---

## 6. Coalescing with already-known widenings

- §A9 (damage-triggered repeat save) — Planar Binding reinforces the damage-breaks-Charm family.
- §A10 (permanent Duration) — True Polymorph's concentrate-full-hour → permanent; Clone's until-you-die; Planar Binding upcast 366d; Animate Dead's 24h-reassert loop is a distinct cadence.
- §A14 (relative-to-stat amount) — Alter Self's "Swim Speed = Speed"; Wild Shape's "temp HP = Druid level"; Summon Dragon's "AC 14 + spell's level".
- §A15 (per-turn-trigger ongoing-op) — all non-summon Conjure spells collapse into this cluster.
- §B (DM agenda) — Planar Ally; Change Appearance mode of Alter Self; Awaken's post-Charmed behavior.

---

## 7. Design questions to carry forward

The local SRD inventory above motivates investigating the spawned-companion
payload before dependent replacement and reanimation shapes. This is a research
ordering proposal, not an accepted implementation contract.

A design should distinguish stat-block parameterization, retained fields,
caster-derived fields, mode choices, and per-instance lifecycle ownership.
Compare the local SRD cases with the synthetic shapes in §5, and record any
unrepresented distinction before choosing a grammar. Keep ongoing area effects
separate from spawned actors when the local rule describes no companion.
