// -*- mode: Bluespec; -*-

module battleRuntimeBrutalStrikeBridgeExamples {
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"
  import unitFeatureBrutalStrikeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-brutal-strike-core"
  import battleRuntimeBrutalStrikeBridge.* from "./battle-runtime-brutal-strike-bridge"

  run test_brutal_strike_runtime_projection_uses_level_nine_rule_core = {
    val selectionFacts = {
      recklessAttackUsed: true,
      onOwnTurn: true,
      strengthBasedAttack: true,
      forgoesAdvantage: true,
      preForfeitRollMode: AdvantageD20TestRoll,
    }
    val selection = battleRuntimeChooseBrutalStrikeRoll(
      BrutalStrikeAvailable,
      selectionFacts,
    )
    val canceled = d20TestRollModeFromSources({ advantage: true, disadvantage: true })
    val damageOnly = battleRuntimeBrutalStrikeOutcome(
      NoHamstring,
      ChosenBrutalStrikeHit({
        damageType: SlashingDamage,
        effectChoice: NoBrutalStrikeEffect,
      }),
    )
    val forceful = battleRuntimeBrutalStrikeOutcome(
      NoHamstring,
      ChosenBrutalStrikeHit({
        damageType: SlashingDamage,
        effectChoice: ForcefulBlowChoice({
          movementSegments: List({ speedFeet: 30, movementFeet: 10 }),
        }),
      }),
    )
    val hamstring = battleRuntimeBrutalStrikeOutcome(
      ActiveHamstring({ source: 1 }),
      ChosenBrutalStrikeHit({
        damageType: SlashingDamage,
        effectChoice: HamstringBlowChoice({ source: 2 }),
      }),
    )
    all {
      assert(selection == BrutalStrikeRollChosen),
      assert(brutalStrikeRollModeAfterSelection(selection) == NormalD20TestRoll),
      assert(
        battleRuntimeChooseBrutalStrikeRoll(
          BrutalStrikeAvailable,
          selectionFacts.with("preForfeitRollMode", canceled),
        ) == BrutalStrikeRollNotChosen({
          turnState: BrutalStrikeAvailable,
          rollMode: NormalD20TestRoll,
        })
      ),
      assert(brutalStrikeTurnStateAfterSelection(selection) == BrutalStrikeChosenThisTurn),
      assert(
        battleRuntimeChooseBrutalStrikeRoll(
          brutalStrikeTurnStateAfterSelection(selection),
          selectionFacts,
        ) == BrutalStrikeRollNotChosen({
          turnState: BrutalStrikeChosenThisTurn,
          rollMode: AdvantageD20TestRoll,
        })
      ),
      assert(
        damageOnly == BrutalStrikeDamageResolved({
          damage: { dice: 1, dieSize: 10, damageType: SlashingDamage },
        })
      ),
      assert(
        match forceful {
          | ForcefulBlowResolved(outcome) => all {
              outcome.damage.damageType == SlashingDamage,
              outcome.effect.pushFeet == 15,
              outcome.effect.movementFeet == 10,
            }
          | _ => false
        }
      ),
      assert(
        match hamstring {
          | HamstringBlowResolved(outcome) =>
              outcome.hamstring == ActiveHamstring({ source: 2 })
          | _ => false
        }
      ),
    }
  }
}
