import Dnd.Compose
import Dnd.Features.Basic
import Dnd.Features.AttackAction
import Dnd.Features.Bless
import Dnd.Features.Dodge
import Dnd.Features.Reckless
import Dnd.Features.ExtraAttack
import Dnd.Features.GuidingBolt
import Dnd.Features.Shield
import Dnd.Features.ActionSurge
import Dnd.Features.Bane
import Dnd.Features.HealingWord
import Dnd.Features.Opportunity
import Dnd.Features.HellishRebuke
import Dnd.Features.Concentration
import Dnd.Features.Rage
import Dnd.Features.HuntersMark
import Dnd.Features.HoldPerson
import Dnd.Features.Fireball
import Dnd.Features.Counterspell
import Dnd.Features.Regression
import Dnd.Features.Summon
import Dnd.Features.Shapeshift
import Dnd.Features.BrownBear
import Dnd.Content.Registry
import Dnd.Features.Ape
import Dnd.Features.AdultRedDragon
import Dnd.Features.SpellMonsters
import Dnd.Features.HitChoices
import Dnd.Features.AdultWhiteDragon
import Dnd.Features.Grapple
import Dnd.Features.Specter
import Dnd.Features.Moonbeam
import Dnd.Features.Burning
import Dnd.Features.Erratic
import Dnd.Features.Circumstances

/-!
# The features in play

To register a feature, add one import and one line to `modules`.
-/

namespace Dnd

def modules : List Module :=
  [ Basic.module
  , AttackAction.module
  , Dodge.module
  , Shield.module
  , Bless.module
  , Reckless.module
  , ExtraAttack.module
  , ActionSurge.module
  , GuidingBolt.module
  , Bane.module
  , HealingWord.module
  , Opportunity.module
  , HellishRebuke.module
  , Concentration.module
  , Rage.module
  , HuntersMark.module
  , HoldPerson.module
  , Fireball.module
  , Counterspell.module
  , Regression.module
  , Summon.module
  , Shapeshift.module
  , BrownBear.module
  , Ape.module
  , AdultRedDragon.module
  , SpellMonsters.module
  , HitChoices.module
  , AdultWhiteDragon.module
  , Grapple.module
  , Specter.module
  , Moonbeam.module
  , Burning.module
  , Erratic.module
  , Circumstances.module
  ] ++ Content.modules

def allRules : RuleSet := merge modules

/-- Every feature is well-formed by itself (`Module.wf`). If this fails, two features share an id:
`#eval allRules.clashes` below names it. -/
theorem allRules_wf : allRules.WF := merge_wf (by decide +kernel)

/-- Castings of one spell whose effects have different ids lie side by side, as those with one id do, and so one of them counts
(`Creature.leads`). The ids that others name are the bits of one number, so it is one pass. -/
def RuleSet.oneSpell (rs : RuleSet) : Bool :=
  let named := rs.effects.foldl (fun n k => match k.sameAs with | some x => n ||| (1 <<< x.id) | none => n) 0
  rs.effects.all fun k => k.perSource || k.sameAs.isNone && !named.testBit k.id.id

theorem allRules_oneSpell : allRules.oneSpell = true := by decide +kernel

/-- So `blow_needs_attack` holds for the features in play. -/
theorem allRules_singleBlows : allRules.SingleBlows := merge_singleBlows modules

end Dnd
