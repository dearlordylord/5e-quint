// What an interrupted act goes on with. A Reaction takes back nothing of what
// has begun (ASSUMPTIONS.md A190), though it can end what the act comes from:
// Wild Shape under the form's Bite, the spell under an attack with the Flame
// Blade it created or under the next touch of Vampiric Touch.
import { Match } from "effect";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAcceptedSubjectReplayEvidence,
  BattleActSource,
  BattleActiveEffect,
  BattleCreatureState,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleSubjectBoundExecutionReferences,
  type BattleSubject,
} from "../battle-subjects.ts";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
import { optionalProperty } from "../optional-property.ts";
import { attackActionOptionForSubject } from "./attack-damage-apply.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { reactionAttackOption } from "./reaction-attack-option.ts";
import { spellInvocationCasterPrerequisiteIsMet } from "./spells-discovery.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

type SpellSubject = Extract<
  BattleSubject,
  { readonly tag: "actionSpell" | "bonusActionSpell" }
>;

/** What a Reaction could take from this act, as it is before the Reaction. */
export function interruptedActEvidence(
  state: BattleState,
  subject: BattleSubject,
): Pick<
  BattleAcceptedSubjectReplayEvidence,
  "acceptedAttack" | "acceptedActSource"
> {
  return {
    ...optionalProperty("acceptedAttack", attackOfSubject(state, subject)),
    ...optionalProperty("acceptedActSource", actSource(state, subject)),
  };
}

function attackOfSubject(
  state: BattleState,
  subject: BattleSubject,
): BoundSupportedAttackActionOption | undefined {
  return Match.value(subject).pipe(
    Match.when({ tag: "action", action: "attack" }, (attack) =>
      attackActionOptionForSubject(state, attack),
    ),
    Match.whenOr(
      { tag: "runtimeCommand", command: "opportunityAttack" },
      { tag: "runtimeCommand", command: "retaliationAttack" },
      { tag: "runtimeCommand", command: "releaseReadiedAttack" },
      (attack) => reactionAttackOption(state, attack),
    ),
    Match.orElse(() => undefined),
  );
}

/** The effect without which the act isn't there, on whichever creature it is. */
function actSource(
  state: BattleState,
  subject: BattleSubject,
): BattleActSource | undefined {
  return subject.tag === "actionSpell" || subject.tag === "bonusActionSpell"
    ? spellSource(state, subject)
    : namedActSource(state, subject);
}

function namedActSource(
  state: BattleState,
  subject: BattleSubject,
): BattleActSource | undefined {
  const named = battleSubjectBoundExecutionReferences(subject).flatMap(
    (reference) =>
      reference.kind === "statBlockScope" ? [] : [reference.effectRef],
  );
  if (named.length === 0) return undefined;
  for (const holder of state.combatants.values()) {
    const effect = holder.activeEffects.find(({ effectRef }) =>
      named.includes(effectRef),
    );
    if (effect !== undefined) return sourceOn(holder, effect);
  }
  return undefined;
}

function spellSource(
  state: BattleState,
  subject: SpellSubject,
): BattleActSource | undefined {
  const caster = state.combatants.get(subject.actorId);
  if (caster === undefined || !casterHasSpell(caster, subject))
    return undefined;
  const effect = caster.activeEffects.find(
    (candidate) =>
      !casterHasSpell(
        {
          ...caster,
          activeEffects: caster.activeEffects.filter(
            (other) => other !== candidate,
          ),
        },
        subject,
      ),
  );
  return effect && sourceOn(caster, effect);
}

function casterHasSpell(
  caster: BattleCreatureState,
  { procedureRef }: SpellSubject,
): boolean {
  const spell = creatureSpellProcedure(caster, procedureRef);
  return (
    spell !== undefined && spellInvocationCasterPrerequisiteIsMet(caster, spell)
  );
}

const sourceOn = (
  { combatantId, concentration }: BattleCreatureState,
  effect: BattleActiveEffect,
): BattleActSource => ({ holderId: combatantId, effect, concentration });

/**
 * Goes on with an act as if its source hadn't ended, though the battle it
 * leaves doesn't have the source back.
 */
export function resolveWithActSource(
  state: BattleState,
  subject: BattleSubject,
  resolve: (state: BattleState) => BattleResolutionResult,
): BattleResolutionResult {
  const source = subjectContinuationPhaseFor(state, subject).acceptedActSource;
  const holder = source && state.combatants.get(source.holderId);
  if (
    source === undefined ||
    holder === undefined ||
    holder.activeEffects.some(
      ({ effectRef }) => effectRef === source.effect.effectRef,
    )
  )
    return resolve(state);
  const result = resolve(
    battleWithCreature(state, {
      ...holder,
      activeEffects: [...holder.activeEffects, source.effect],
      concentration: source.concentration,
    }),
  );
  if (result.tag === "invalid")
    return { ...result, snapshot: snapshotBattle(state) };
  const left = battleWithoutActSource(result.state, source, holder);
  return { ...result, state: left, snapshot: snapshotBattle(left) };
}

/** Without the source again, and with the holder's Concentration from before. */
function battleWithoutActSource(
  state: BattleState,
  { holderId, effect }: BattleActSource,
  { concentration }: BattleCreatureState,
): BattleState {
  const holder = state.combatants.get(holderId);
  return holder === undefined
    ? state
    : battleWithCreature(state, {
        ...battleCreatureWithSpellActiveEffects(
          holder,
          holder.activeEffects.filter(
            ({ effectRef }) => effectRef !== effect.effectRef,
          ),
        ),
        concentration: holder.concentration && concentration,
      });
}

const battleWithCreature = (
  state: BattleState,
  creature: BattleCreatureState,
): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(creature.combatantId, creature),
});
