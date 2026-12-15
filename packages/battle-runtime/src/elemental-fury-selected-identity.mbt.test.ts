// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.class-cantrip-damage-modifier
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay U581-582 druid_elemental_fury
// UNIT-IDENTITY-REPLAY: U581-582 druid_elemental_fury doPrimalStrikeFireFormHit doPrimalStrikeDeclinedWeaponHit doPotentSpellcastingCantrip
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  findHole,
  goblinId,
  requireResolved,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import {
  assumeRidingHorseForm,
  chosenElementalFury,
  currentHp,
  ELEMENTAL_FURY_CLASS_LEVELS,
  primalStrikeDruidBattle,
  primalStrikeHit,
  wildShapeFormAttackSubject,
} from "./elemental-fury.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type ElementalFuryLastResult =
  | "init"
  | "primalStrikeFireFormHit"
  | "primalStrikeDeclinedWeaponHit"
  | "potentSpellcastingCantrip";
type ElementalFuryProjection = {
  readonly targetHpLost: number;
  readonly riderUsesThisTurn: number;
  readonly lastResult: ElementalFuryLastResult;
};

const TARGET_HP = 30;
const POISON_SPRAY_UNIT_ID = "poison_spray";

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Elemental Fury selected identity replay",
  taskId: "U581-582",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-elemental-fury.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      PrimalStrikeFireFormHit: "primalStrikeFireFormHit",
      PrimalStrikeDeclinedWeaponHit: "primalStrikeDeclinedWeaponHit",
      PotentSpellcastingCantrip: "potentSpellcastingCantrip",
    },
  },
  projectionSchema: {
    targetHpLost: "int",
    riderUsesThisTurn: "int",
    lastResult: "variant",
  },
  initialProjection: {
    targetHpLost: 0,
    riderUsesThisTurn: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "druid_elemental_fury",
      procedures: [
        {
          actionName: "doPrimalStrikeFireFormHit",
          discover: primalStrikeFireFormHit,
        },
        {
          actionName: "doPrimalStrikeDeclinedWeaponHit",
          discover: primalStrikeDeclinedWeaponHit,
        },
        {
          actionName: "doPotentSpellcastingCantrip",
          discover: potentSpellcastingCantrip,
        },
      ],
    },
  ],
});

/** Riding Horse form Hooves (1d8 + 3, rolled as 2) with a Fire Primal Strike (rolled as 4). */
function primalStrikeFireFormHit(): ElementalFuryProjection {
  const formState = assumeRidingHorseForm(primalStrikeDruidBattle());
  return riderProjection(
    formState,
    primalStrikeHit(formState, wildShapeFormAttackSubject(formState), "fire", [
      [2],
      [4],
    ]),
    "primalStrikeFireFormHit",
  );
}

/** A longsword hit (1d8 + 3, rolled as 2) whose Primal Strike use is declined. */
function primalStrikeDeclinedWeaponHit(): ElementalFuryProjection {
  const state = primalStrikeDruidBattle().state;
  return riderProjection(
    state,
    primalStrikeHit(state, fighterAttackSubject(state), "decline", [[2]]),
    "primalStrikeDeclinedWeaponHit",
  );
}

function riderProjection(
  before: BattleState,
  after: BattleState,
  lastResult: ElementalFuryLastResult,
): ElementalFuryProjection {
  return {
    targetHpLost: currentHp(before, goblinId) - currentHp(after, goblinId),
    riderUsesThisTurn:
      after.currentTurnResources.attackDamageRidersUsedThisTurn.length,
    lastResult,
  };
}

/** Poison Spray (2d12 rolled as 5 + 5) hitting its target, cast with Wisdom 16. */
function potentSpellcastingCantrip(): ElementalFuryProjection {
  const potency = chosenElementalFury("potent_spellcasting");
  const session = spellBattle({
    cantrips: [spellRecord(POISON_SPRAY_UNIT_ID)],
    casterClassLevels: ELEMENTAL_FURY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "druid",
    casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
    casterUnitRefs: [potency.unitRef],
    casterUnitFeatures: [potency.feature],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: POISON_SPRAY_UNIT_ID });
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const targetFill = spellTargetFill(
    findHole(act.initialHoles, "targetChoice"),
    POISON_SPRAY_UNIT_ID,
    spellCasterId,
    spellTargetId,
  );
  const attackRoll = attackRollFill(
    requireResultHole(resolve([targetFill]), "attackRoll"),
    { total: 25, naturalD20: 15 },
  );
  const damageRoll = requireResultHole(
    resolve([targetFill, attackRoll]),
    "rolledDice",
  );
  const resolved = requireResolved(
    resolve([
      targetFill,
      attackRoll,
      damageRollFillWithGroups(damageRoll, [[5, 5]]),
    ]),
  );
  return {
    targetHpLost: TARGET_HP - currentHp(resolved.state, spellTargetId),
    riderUsesThisTurn: 0,
    lastResult: "potentSpellcastingCantrip",
  };
}
