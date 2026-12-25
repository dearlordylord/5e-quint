import Dnd.Spellcasting
import Dnd.Features.HoldPerson
import Dnd.Features.Fireball
import Dnd.Features.Counterspell
import Dnd.Features.Shield

/-! # Mage and Cultist Fanatic: stat blocks that cast spells

Only the spells that exist as records here. -/

namespace Dnd.SpellMonsters

/-- SRD "Mage", "Spellcasting": Intelligence, spell save DC 14. "2/Day Each: Fireball (level 4
version), …". -/
def mage : SpellList where
  owner := ⟨320⟩
  first := 320
  groups := [{ uses := .each 2, spells := [Fireball.burst 161 Fireball.fireballFeature 4 9] }]

/-- SRD "Mage", "Protective Magic (3/Day)": "The mage casts Counterspell or Shield in response to
that spell's trigger". One pool. -/
def protection : Resource := ⟨329⟩

def reactions : List ReactionSpec :=
  [Counterspell.reaction.innate 321 mage.owner (some protection),
   Shield.reaction.innate 322 mage.owner (some protection)]

/-- SRD "Cultist Fanatic", "Spellcasting": Wisdom, spell save DC 12, +4 to hit. "1/Day: Hold
Person". -/
def fanatic : SpellList where
  owner := ⟨330⟩
  first := 330
  groups := [{ uses := .each 1, spells := [HoldPerson.action] }]

def grantMage (c : Creature) : Creature :=
  let c := c.learnSpells mage { ability := .int, saveDc := some 14 }
  { c with resources := (protection, 3) :: c.resources }

def module : Module where
  rules :=
    { actions := mage.actions ++ fanatic.actions, reactions }
  borrows := [HoldPerson.effect, Shield.effect]
  verbs := [("mage:fireball", .action ⟨320⟩), ("mage:counterspell", .reaction ⟨321⟩),
    ("mage:shield", .reaction ⟨322⟩), ("fanatic:hold-person", .action ⟨330⟩)]
  grants := [("mage", grantMage),
    ("cultist-fanatic", Creature.learnSpells fanatic
      { ability := .wis, saveDc := some 12, attackBonus := some 4 })]

end Dnd.SpellMonsters
