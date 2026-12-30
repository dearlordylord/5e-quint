// A Cleric's Sanctuary on the Goblin that a Fighter's Reaction attacks.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackTargetDistanceSpatialFact,
  characterBattleFeatureInitForTest,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  movementFeet,
  spellRecord,
  reactionModifierUnitRef,
  testGrazeWeaponUnitRef,
  uncannyDodgeUnit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { classLevel } from "@dnd/shared/types";
import { combatantId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  CombatantId,
} from "./index.ts";
import { grazeSeed } from "./reaction-attack.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

export const sanctuaryClericId = combatantId("sanctuary-cleric");

export const sanctuaryCleric = () =>
  characterSeed({
    combatantId: sanctuaryClericId,
    displayName: "Cleric",
    initiative: 1,
    spellcasting: wizardSpellcasting({
      className: "cleric",
      cantrips: [],
      preparedSpells: [spellRecord("sanctuary")],
    }),
  });

export const uncannyDodgeRogueId = combatantId("uncanny-dodge-rogue");

/** A Rogue whose Uncanny Dodge answers a hit on it. */
export const uncannyDodgeRogue = () =>
  characterSeed({
    combatantId: uncannyDodgeRogueId,
    displayName: "Rogue",
    initiative: 2,
    classLevels: [{ className: "rogue", level: 5 }],
    attack: null,
    unitFeatures: [
      characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
        { className: "rogue", level: classLevel(5) },
      ]),
    ],
    characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
  });

export const rebukerId = combatantId("hellish-rebuke-caster");

/** A caster whose Hellish Rebuke answers damage dealt to it. */
export const hellishRebukeCaster = () =>
  characterSeed({
    combatantId: rebukerId,
    displayName: "Warlock",
    initiative: 3,
    attack: null,
    classLevels: [{ className: "warlock", level: 3 }],
    spellcasting: {
      ...wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("hellish_rebuke")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "warlock",
        abilityModifier: 3,
      },
    },
  });

/** A creature warded by the caster's Sanctuary, cast ahead of the fight. */
export function withSanctuaryOn(
  state: BattleState,
  wardedId: CombatantId = goblinId,
  casterId: CombatantId = sanctuaryClericId,
): BattleState {
  const caster = requireCombatant(state, casterId);
  if (caster.origin.kind !== "character") {
    throw new Error("Expected the Cleric.");
  }
  const sourceProcedureRef = caster.origin.execution.procedureBindings.find(
    (binding) =>
      binding.procedure.kind === "spellInvocation" &&
      binding.procedure.execution.procedure === "targetingSaveInterdiction",
  )?.procedureRef;
  if (sourceProcedureRef === undefined) {
    throw new Error("Expected the Cleric's Sanctuary.");
  }
  const warded = requireCombatant(state, wardedId);
  const ward = allocateBattleEffectOccurrenceForCreature({
    owner: warded,
    effect: {
      kind: "targetingSaveInterdiction",
      sourceProcedureRef,
      sourceCombatantId: casterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(wardedId, {
      ...ward.owner,
      activeEffects: [...warded.activeEffects, ward.effect],
    }),
  };
}

/** The Fighter and the Goblin, with the Cleric in the battle and the Goblin warded. */
export function wardedGoblinBattle(): BattleState {
  return withSanctuaryOn(
    fighterVsGoblinBattle({ ...grazeSeed, others: [sanctuaryCleric()] }),
  );
}

type WardHole = Extract<
  BattleHole,
  { readonly kind: "targetingSaveInterdictionOutcome" }
>;
type WardFill = Extract<
  BattleFill,
  { readonly kind: "targetingSaveInterdictionOutcome" }
>;

/** The attacker's Wisdom save against the ward, passed or failed. */
export function wardSaveFill(
  hole: WardHole,
  outcome:
    | "passes"
    | "losesTheAttack"
    | "failsWithoutOutcome"
    | {
        readonly newTargetId: CombatantId;
        readonly spatialFacts?: Extract<
          BattleFill,
          { readonly kind: "targetChoice" }
        >["spatialFacts"];
      },
): WardFill {
  const failed = { succeeded: false, withoutRoll: true } as const;
  const value: WardFill["value"] =
    outcome === "passes"
      ? { succeeded: true, withoutRoll: true }
      : outcome === "failsWithoutOutcome"
        ? failed
        : outcome === "losesTheAttack"
          ? { ...failed, failedOutcome: { kind: "loseAttackOrSpell" } }
          : {
              ...failed,
              failedOutcome: {
                kind: "newTarget",
                targetId: outcome.newTargetId,
                spatialFacts: outcome.spatialFacts ?? [],
                replacementTargetKind: "attackRoll",
              },
            };
  return {
    kind: "targetingSaveInterdictionOutcome",
    holeId: hole.holeId,
    value,
  };
}

/** The creature stands within the Fighter's reach. */
export function withinFighterReach(
  state: BattleState,
  targetId: CombatantId = sanctuaryClericId,
  weapon: string = String(testGrazeWeaponUnitRef().unit.id),
) {
  return attackTargetDistanceSpatialFact(
    fighterId,
    targetId,
    attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(state, weapon),
    ),
    movementFeet(5),
  );
}
