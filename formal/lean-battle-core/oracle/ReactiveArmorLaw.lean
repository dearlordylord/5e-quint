import Dnd.Features.Basic

namespace Dnd.ReactiveArmorLaw

variable {rs : RuleSet} {s : State} {ctx : Ctx} {r : AttackRecord} {c d : Creature}

/-- A retained ordinary weapon roll uses the target's current AC. Critical-hit
promotion and protection do not change whether the hit guard holds. -/
theorem retained_hit_guard
    (hr : ctx.attack = some r) (hd : s.creature? ctx.target = some d)
    (hw : r.weapon.isSome = true) (hsure : r.sure = false) (hstray : r.stray = false)
    (hlo : r.face.val ≠ 1) (hhi : r.face.val ≠ 20) :
    rs.holds s ctx .hit =
      decide (rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target ≤
        (r.face.val : Int) + r.bonus) := by
  obtain ⟨w, hw⟩ := Option.isSome_iff_exists.mp hw
  by_cases h : rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target ≤
      (r.face.val : Int) + r.bonus
  · simp [RuleSet.holds, RuleSet.outcomeOf, hr, hd, hw, hsure, hstray,
      attackOutcome, hlo, hhi, h, AttackOutcome.sharpen, AttackOutcome.blunt]
    split <;> split <;> simp_all
  · simp [RuleSet.holds, RuleSet.outcomeOf, hr, hd, hw, hsure, hstray,
      attackOutcome, hlo, hhi, h, AttackOutcome.sharpen, AttackOutcome.blunt]

/-- The actual Basic attack tail asks for weapon damage exactly at the effective
AC threshold. On a miss, automatic execution consumes the tail without changing
the state or retained attack facts. -/
theorem basic_damage_frontier
    (hr : ctx.attack = some r) (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (ht : d.life ≠ .dead)
    (hw : r.weapon.isSome = true) (hsure : r.sure = false) (hstray : r.stray = false)
    (hlo : r.face.val ≠ 1) (hhi : r.face.val ≠ 20)
    (hp : rs.potent ctx c = false) :
    let reaches := rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target ≤
      (r.face.val : Int) + r.bonus
    Frame.need rs s (.proc ctx (Basic.weaponHit.drop 1)) =
      (if reaches then some (.dice (rs.groups s ctx c d [.weapon])) else none) ∧
    runAuto rs ctx (Basic.weaponHit.drop 1) s =
      (if reaches then (s, ctx, Basic.weaponHit.drop 1) else (s, ctx, [])) := by
  have hh := retained_hit_guard (rs := rs) hr hd hw hsure hstray hlo hhi
  dsimp only
  by_cases h : rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target ≤
      (r.face.val : Int) + r.bonus
  · have hh : rs.holds s ctx .hit = true := by simpa [h] using hh
    have hn := need_damage (ps := [.weapon]) (half := false) hc hd hh ht (by decide : Guard.hit ≠ .miss)
    simp [h, Basic.weaponHit, Frame.need, hn, runAuto]
  · have hh : rs.holds s ctx .hit = false := by simpa [h] using hh
    simp [h, Basic.weaponHit, Frame.need, need, hc, hd, hh, ht,
      RuleSet.grazes, hp, runAuto, exec, Ctx.skip]

/-- A fresh plain AC contribution composes with the pending Basic attack tail.
The post-Reaction target and retained context are explicit premises; this law
does not assert that an arbitrary Reaction preserves them. -/
theorem fresh_effect_damage_frontier {k : EffectKind} {x t : CreatureId} {paid : Creature}
    (hr : ctx.attack = some r) (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some (paid.gainEffect k x t))
    (ht : paid.life ≠ .dead)
    (hw : r.weapon.isSome = true) (hsure : r.sure = false) (hstray : r.stray = false)
    (hlo : r.face.val ≠ 1) (hhi : r.face.val ≠ 20) (hp : rs.potent ctx c = false)
    (hnew : paid.Fresh k) (himm : k.conditionImmunities = [])
    (hown : rs.passivesOf (paid.gainEffect k x t) = rs.passivesOf paid)
    (hb : ∀ e ∈ paid.effects,
      e.kind.ownContribution (paid.gainEffect k x t) = e.kind.ownContribution paid)
    (ha : paid.plainArmor) (hk : k.armorBase = none ∧ k.armorFloor = none) :
    let reaches := rs.ac paid + (k.ownContribution (paid.gainEffect k x t)).acBonus +
      ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target ≤ (r.face.val : Int) + r.bonus
    Frame.need rs s (.proc ctx (Basic.weaponHit.drop 1)) =
      (if reaches then some (.dice (rs.groups s ctx c (paid.gainEffect k x t) [.weapon])) else none) ∧
    runAuto rs ctx (Basic.weaponHit.drop 1) s =
      (if reaches then (s, ctx, Basic.weaponHit.drop 1) else (s, ctx, [])) := by
  have h := basic_damage_frontier hr hc hd (by exact ht) hw hsure hstray hlo hhi hp
  simpa only [ac_gainEffect hnew himm hown hb ha hk] using h

#print axioms retained_hit_guard
#print axioms basic_damage_frontier
#print axioms fresh_effect_damage_frontier

end Dnd.ReactiveArmorLaw
