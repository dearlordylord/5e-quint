import Dnd.Features.Shield

/-! Ordinary attack totals after Shield. These examples apply the price and effect
separately so a lost effect is observable even if the payment is correct. -/
namespace Dnd.ShieldBoundary

theorem ordinary_hit (face : D20) (bonus ac : Int)
    (lo : face.val ≠ 1) (hi : face.val ≠ 20) :
    attackOutcome face bonus (ac + Shield.effect.contribution.acBonus) =
      if ac + 5 ≤ (face.val : Int) + bonus then .hit else .miss := by
  change attackOutcome face bonus (ac + 5) = _
  simp [attackOutcome, lo, hi]

private def defender : Creature := {
  team := .foes, type := .humanoid, level := 1, abilities := ⟨10,10,10,16,10,10⟩,
  maxHp := 10, hp := 10, armorClass := 10, features := [Shield.feature],
  resources := [(.spellSlot1, 2)],
  weapon := { diceCount := 1, diceSides := 8, ability := .str, damageType := .slashing } }

private def snapshot (c : Creature) (first second : D20) :=
  let rs := Shield.module.rules
  let s : State := { roster := [{defender with team := .party}, c], order := [0,1], turn := 0 }
  let roll := fun (face : D20) =>
    let ctx : Ctx := {
      source := 0, target := 1,
      attack := some { face, bonus := 5, ability := .str, weapon := some defender.weapon } }
    (rs.outcomeOf s ctx, eligible rs s ctx 1 Shield.reaction)
  (rs.ac c, c.budget.reactions, c.uses .spellSlot1, roll first, roll second)

private def paid := defender.pay Shield.reaction.price
private def shielded := paid.gainEffect Shield.effect 1 1
private def pair (c : Creature) := snapshot c ⟨9, by decide⟩ ⟨10, by decide⟩

-- With a fixed +5, faces 9/10 give 14/15. The last pair gives 16/17.
#guard pair defender == (10, 1, 2, (some .hit, true), (some .hit, true))
#guard pair shielded == (15, 0, 1, (some .miss, false), (some .hit, false))
#guard pair paid == (10, 0, 1, (some .hit, false), (some .hit, false))

private def higherAC := ({defender with armorClass := 12}.pay Shield.reaction.price).gainEffect Shield.effect 1 1
#guard snapshot higherAC ⟨11, by decide⟩ ⟨12, by decide⟩ ==
  (17, 0, 1, (some .miss, false), (some .hit, false))

end Dnd.ShieldBoundary
