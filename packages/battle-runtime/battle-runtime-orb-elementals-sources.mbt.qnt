// SRD spells.md:977-981: only Orb's d8s grant its leap; one leap at slot 1.
// SRD spells.md:1270: Elementals adds its own 2d8 to this hit.
// Bounded witness: maintained level-4 Elementals, ordinary level-1 Orb hit,
// both sources Cold, no reductions or Reactions. The next attack misses.
module orbElementalsSources {
  type State = { phase: int, hp: int, nextHp: int, leap: bool, attack: bool, complete: bool }
  var s: State
  pure def total(dice: List[int]): int = dice.foldl(0, (a, b) => a + b)
  pure def ownPair(orb: List[int]): bool = orb.foldl(Set(), (seen, die) => seen.union(Set(die))).size() < orb.length()
  pure def afterHit(orb: List[int], extra: List[int], phase: int): State = {
    phase: phase, nextHp: 60, hp: 60 - total(orb) - total(extra), leap: ownPair(orb),
    attack: false, complete: not(ownPair(orb))
  }
  action init = s' = { phase: 0, nextHp: 60, hp: 60, leap: false, attack: false, complete: false }
  action doCrossSourcePair = all { s.phase == 0, s' = afterHit(List(1,2,3), List(1,4), 1) }
  action doOwnPair = all { s.phase == 1, s' = afterHit(List(1,1,4), List(2,3), 2) }
  action doSelectLeap = all { s.phase == 2, s.leap, s' = { ...s, phase: 3, leap: false, attack: true } }
  action doFinishMiss = all { s.phase == 3, s.attack, s' = { ...s, phase: 4, attack: false, complete: true } }
  action step = any { doCrossSourcePair, doOwnPair, doSelectLeap, doFinishMiss }
  val equalDamage = s.phase == 0 or s.hp == 49
}
