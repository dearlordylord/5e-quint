// A Cleric's Sanctuary on the Goblin that a Fighter's Reaction attacks.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import {
  characterSeed,
  fighterVsGoblinBattle,
  goblinId,
  spellRecord,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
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
