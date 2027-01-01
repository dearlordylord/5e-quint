let Step =
      < endTurn | endEffect | useReactionToMove | attackNewTarget
      | unconscious | stunned | damageCasterByAmountTaken | releaseBoundSpell
      | offerReaction | offerMove | setHPToTwiceLevel | spendUse
      | offerRedirect | halveSpeed | advantageNext | dexSave
      | grantTemporaryHP | offerAttack | offerDamage | offerPush
      | disadvantageNext | offerSlow | offerConSave | offerTwoRolls
      | bind >
let none = [] : List Step
let when = λ(b : Bool) → λ(xs : List Step) → if b then xs else none
let onHit = λ(r : { hit : Bool }) → when r.hit
let onFailure = λ(r : { success : Bool }) → when (r.success == False)
let onDamage = λ(r : { taken : Natural }) → when (Natural/isZero r.taken == False)
let same = λ(x : Natural) → λ(y : Natural) →
      Natural/isZero (Natural/subtract x y) && Natural/isZero (Natural/subtract y x)
let pair = λ(d : { x : Natural, y : Natural, z : Natural }) →
      same d.x d.y || same d.x d.z || same d.y d.z
in  { same, pair, Step, none, when, onHit, onFailure, onDamage }
