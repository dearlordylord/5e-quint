import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
import type { CombatantId } from "../identity.ts";
import { stateAfterConcentrationCastingStarts } from "./concentration-procedures.ts";
import { revealHidden } from "./hole-helpers.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";

type SpellCasting = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
};

/** A Verbal component gives a hidden caster away. */
export function stateAfterVerbalComponent({
  state,
  casterId,
  invocation,
}: SpellCasting): BattleState {
  return spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
    ? revealHidden(state, casterId)
    : state;
}

/** The battle that everything after the start of a casting reads. */
export function stateAfterCastingStarts(casting: SpellCasting): BattleState {
  return stateAfterConcentrationCastingStarts(
    stateAfterVerbalComponent(casting),
    casting.casterId,
    casting.invocation,
  );
}

/**
 * The battle that decides whom and what this act can reach. What must be true
 * for a casting to start is judged on the battle before it; what the spell then
 * does is judged on the battle after, in which the caster's old Concentration
 * spell has ended. "You lose Concentration on an effect the moment you start
 * casting a spell that requires Concentration" (rules-glossary.md:455).
 */
export function battleThatActReaches(
  state: BattleState,
  subject: BattleSubject,
): BattleState {
  const caster = state.combatants.get(subject.actorId);
  const invocation =
    caster === undefined || !isSpellAct(subject)
      ? undefined
      : creatureSpellProcedure(caster, subject.procedureRef);
  return invocation === undefined
    ? state
    : stateAfterConcentrationCastingStarts(state, subject.actorId, invocation);
}

type SpellActSubject = Extract<
  BattleSubject,
  {
    readonly tag:
      | "actionSpell"
      | "bonusActionSpell"
      | "bonusActionDashSpell"
      | "spawnedCompanionTouchSpellProxy";
  }
>;

function isSpellAct(subject: BattleSubject): subject is SpellActSubject {
  return (
    subject.tag === "actionSpell" ||
    subject.tag === "bonusActionSpell" ||
    subject.tag === "bonusActionDashSpell" ||
    subject.tag === "spawnedCompanionTouchSpellProxy"
  );
}

export function stateAfterSpellCastDeclared(
  casting: SpellCasting,
): BattleState {
  return stateAfterCastingStarts({
    ...casting,
    state: battleStateAfterTargetActionEarlyEndForActor(
      casting.state,
      casting.casterId,
    ),
  });
}
