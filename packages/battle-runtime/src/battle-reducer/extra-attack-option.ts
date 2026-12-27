// The attacks a character makes beside the Attack action's own: the Light
// property's extra attack, the Martial Arts Bonus Unarmed Strike and the
// strikes of Flurry of Blows.
import { Match } from "effect";
import {
  boundAttackExecutionSelectionMatchesOption,
  type BoundSupportedAttackActionOption,
} from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type {
  BattleSubject,
  CharacterExtraAttackSubjectShape,
} from "../battle-subjects.ts";
import {
  martialArtsBonusUnarmedStrikeActionOptionsForActor,
  offHandAttackActionOptionsForActor,
  offHandAttackNickProcedureRef,
  offHandAttackPrerequisiteMet,
} from "./attack-damage-apply.ts";
import { flurryOfBlowsStrikesForActor } from "./monk-focus-discovery.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

export type ExtraAttackSubject = Extract<
  BattleSubject,
  | CharacterExtraAttackSubjectShape
  | { readonly tag: "monkFocusFlurryOfBlowsStrike" }
>;

/** The attack that the subject makes, also once what gave it has ended. */
export function extraAttackOption(
  state: BattleState,
  subject: ExtraAttackSubject,
): BoundSupportedAttackActionOption | undefined {
  // First, because a strike of Flurry of Blows doesn't name its ability: the
  // strike a Wild Shape form made would become the character's own.
  return (
    subjectContinuationPhaseFor(state, subject).acceptedAttack ??
    availableExtraAttackOption(state, subject)
  );
}

function availableExtraAttackOption(
  state: BattleState,
  subject: ExtraAttackSubject,
): BoundSupportedAttackActionOption | undefined {
  const { actorId } = subject;
  const offHandAttacks = () =>
    offHandAttackActionOptionsForActor(state, actorId).filter((attack) =>
      offHandAttackPrerequisiteMet(state, actorId, attack),
    );
  return Match.value(subject).pipe(
    Match.when({ tag: "bonusAction", action: "offHandAttack" }, (selection) =>
      offHandAttacks().find((attack) =>
        boundAttackExecutionSelectionMatchesOption(selection, attack),
      ),
    ),
    Match.when({ tag: "attackActionOffHandAttack" }, (selection) =>
      offHandAttacks().find(
        (attack) =>
          boundAttackExecutionSelectionMatchesOption(selection, attack) &&
          offHandAttackNickProcedureRef(state, actorId, attack) !== undefined,
      ),
    ),
    Match.when(
      { tag: "bonusAction", action: "martialArtsUnarmedStrike" },
      (selection) =>
        martialArtsBonusUnarmedStrikeActionOptionsForActor(state, actorId).find(
          (attack) =>
            boundAttackExecutionSelectionMatchesOption(selection, attack),
        ),
    ),
    Match.when(
      { tag: "monkFocusFlurryOfBlowsStrike" },
      ({ procedureRef, attackDamageType }) =>
        flurryOfBlowsStrikesForActor(state, actorId).find(
          ({ unarmedStrike, selection }) =>
            unarmedStrike.procedureRef === procedureRef &&
            selection.attackDamageType === attackDamageType,
        )?.unarmedStrike,
    ),
    Match.exhaustive,
  );
}
