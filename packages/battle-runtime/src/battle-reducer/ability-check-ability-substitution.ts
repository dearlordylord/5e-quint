// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ability-check-ability-substitution
// RAW: .references/srd-5.2.1/classes.md, "Level 3: Primal Knowledge": "while
// your Rage is active, ... whenever you make an ability check using one of the
// following skills, you can make it as a Strength check even if it normally
// uses a different ability: Acrobatics, Intimidation, Perception, Stealth, or
// Survival." The answer is the total; ASSUMPTIONS.md A184 says how its rerolls
// are read.
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type {
  BattleAbilityCheckAbilitySubstitution,
  BattleAbilityCheckHole,
  BattleState,
} from "../battle-state-execution.ts";
import { abilityCheckAbilitySubstitutionBindings } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  abilityCheckRollContributions,
  abilityCheckRollModeFromContributions,
  type SkillAbilityCheckContext,
} from "./ability-check-roll-mode-collector.ts";
import { activeOngoingFeatureOccurrencesForCombatant } from "./creature-state-queries.ts";
import type { D20TestAbilityCheckValue } from "./d20-test-rolls-that-stand.ts";

/**
 * The other abilities the roller can make the skill check with now, each with
 * the roll mode the check has with that ability.
 */
export function abilityCheckAbilitySubstitutionsField(
  state: BattleState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): Pick<BattleAbilityCheckHole, "abilitySubstitutions"> {
  const roller = state.combatants.get(rollerId);
  if (roller?.origin.kind !== "character") return {};
  const bindings = abilityCheckAbilitySubstitutionBindings(
    roller.origin.execution,
  ).filter(
    ({ substitution }) =>
      substitution.ability !== check.ability &&
      substitution.skills.includes(check.skill),
  );
  if (bindings.length === 0) return {};
  const active = activeOngoingFeatureOccurrencesForCombatant(state, roller);
  const substitutions = bindings.flatMap(
    ({
      procedureRef,
      substitution,
    }): BattleAbilityCheckAbilitySubstitution[] =>
      active.has(substitution.whileOngoingFeatureRef)
        ? [
            {
              ability: substitution.ability,
              ...optionalProperty(
                "rollMode",
                abilityCheckRollModeFromContributions(
                  abilityCheckRollContributions(state, rollerId, {
                    ...check,
                    ability: substitution.ability,
                  }),
                ),
              ),
              sourceProcedureRef: procedureRef,
            },
          ]
        : [],
  );
  return isReadonlyArrayNonEmpty(substitutions)
    ? { abilitySubstitutions: substitutions }
    : {};
}

function reportedRollMode(value: D20TestAbilityCheckValue): AttackRollMode {
  return value.d20TestRoll?.tag === "multiple"
    ? value.d20TestRoll.rollMode
    : "normal";
}

/**
 * The roll mode a check's rerolls must keep: the hole's own, or that of the
 * other ability whose roll mode the reported roll shows. The answer doesn't
 * name the ability, so a roll that fits either is taken.
 */
export function abilityCheckRequiredRollMode(
  hole: BattleAbilityCheckHole | undefined,
  value: D20TestAbilityCheckValue,
): AttackRollMode | undefined {
  if (hole?.abilitySubstitutions === undefined) return hole?.rollMode;
  const reported = reportedRollMode(value);
  if ((hole.rollMode ?? "normal") === reported) return hole.rollMode;
  return (
    hole.abilitySubstitutions.find(
      ({ rollMode }) => (rollMode ?? "normal") === reported,
    )?.rollMode ?? hole.rollMode
  );
}
