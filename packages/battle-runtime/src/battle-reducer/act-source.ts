// What an interrupted act goes on with. A Reaction takes back nothing of what
// has begun (ASSUMPTIONS.md A190), though it can end what the act comes from:
// Wild Shape under the form's Bite or strike, the spell under an attack with the Flame
// Blade it created or under the next touch of Vampiric Touch, Polymorph under the
// Beast's Bite. It can also end Haste, whose action pays for an attack only once
// the attack is over.
import { Match, Result } from "effect";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAcceptedSubjectReplayEvidence,
  BattleActSource,
  BattleActiveEffect,
  BattleCreatureState,
  BattleResolutionResult,
  BattleSpellEffectAction,
  BattleState,
} from "../battle-state-execution.ts";
import {
  type BattleRuntimeCommand,
  battleSubjectBoundExecutionReferences,
  type BattleSubject,
} from "../battle-subjects.ts";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
import { optionalProperty } from "../optional-property.ts";
import { attackActionOptionForSubject } from "./attack-damage-apply.ts";
import { spendAttackActionResource } from "./attack-action-resource.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import { extraAttackOption } from "./extra-attack-option.ts";
import { reactionAttackOption } from "./reaction-attack-option.ts";
import { spellInvocationCasterPrerequisiteIsMet } from "./spells-discovery.ts";
import {
  battleWithoutSpellShapeShift,
  battleWithShapeShiftOfAct,
  spellShapeShiftFormOfAct,
} from "./spell-shape-shift.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

type BattleActionResource =
  BattleState["currentTurnResources"]["actionResources"][number];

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
  | "acceptedAttack"
  | "acceptedActSource"
  | "acceptedActForm"
  | "acceptedEffectAction"
> {
  return {
    ...optionalProperty("acceptedAttack", attackOfSubject(state, subject)),
    ...optionalProperty("acceptedActSource", actSource(state, subject)),
    ...optionalProperty(
      "acceptedActForm",
      spellShapeShiftFormOfAct(state, subject),
    ),
    ...optionalProperty(
      "acceptedEffectAction",
      effectActionForAttack(state, subject),
    ),
  };
}

/** The action that pays for the attack once it is over, if a spell gives it. */
function effectActionForAttack(
  { currentTurnResources }: BattleState,
  subject: BattleSubject,
): BattleSpellEffectAction | undefined {
  if (subject.tag !== "action" || subject.action !== "attack") return undefined;
  const spent = spendAttackActionResource(currentTurnResources);
  return Result.isSuccess(spent) &&
    spent.success.spentResource.source === "spellEffect"
    ? spent.success.spentResource
    : undefined;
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
    Match.whenOr(
      { tag: "attackActionOffHandAttack" },
      { tag: "bonusAction", action: "offHandAttack" },
      { tag: "bonusAction", action: "martialArtsUnarmedStrike" },
      { tag: "monkFocusFlurryOfBlowsStrike" },
      (attack) => extraAttackOption(state, attack),
    ),
    Match.orElse(() => undefined),
  );
}

/**
 * The effect that the act can't do without: the spell's under a later attack
 * with it, or the area's once a creature has failed its save there. A move has
 * none, though it can name the effect that compels it: it goes on from the
 * battle as the Reaction left it, which can have freed the creature.
 */
function actSource(
  state: BattleState,
  subject: BattleSubject,
): BattleActSource | undefined {
  if (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell")
    return spellSource(state, subject);
  return isAreaSave(subject) ? areaSource(state, subject) : undefined;
}

const AREA_SAVE_COMMANDS = [
  "persistentAreaSaveConditionSave",
  "persistentAreaSaveConditionEscapeSave",
  "persistentAreaSaveCompositeSave",
  "persistentAreaSaveDamageSave",
  "directionalPersistentAreaSave",
  "movableZoneSave",
  "movableZoneRam",
] as const satisfies readonly BattleRuntimeCommand[];

const isAreaSave = (subject: BattleSubject): boolean =>
  subject.tag === "runtimeCommand" &&
  AREA_SAVE_COMMANDS.some((command) => command === subject.command);

function areaSource(
  state: BattleState,
  subject: BattleSubject,
): BattleActSource | undefined {
  const named = battleSubjectBoundExecutionReferences(subject).flatMap(
    (reference) =>
      reference.kind === "statBlockScope" ? [] : [reference.effectRef],
  );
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
 * Goes on with an act as if neither its source, the form it comes from nor the
 * action it began with had ended, though the battle it leaves has none back.
 */
export function resolveInterruptedAct(
  state: BattleState,
  subject: BattleSubject,
  resolve: (state: BattleState) => BattleResolutionResult,
): BattleResolutionResult {
  return resolveWithActForm(state, subject, (inForm) =>
    resolveWithEffectAction(inForm, subject, (withAction) =>
      resolveWithActSource(withAction, subject, resolve),
    ),
  );
}

function resolveWithActForm(
  state: BattleState,
  subject: BattleSubject,
  resolve: (state: BattleState) => BattleResolutionResult,
): BattleResolutionResult {
  const form = subjectContinuationPhaseFor(state, subject).acceptedActForm;
  const creature = form && state.combatants.get(form.creatureId);
  if (
    form === undefined ||
    creature === undefined ||
    creature.trueForm !== undefined
  )
    return resolve(state);
  const result = resolve(battleWithShapeShiftOfAct(state, creature, form));
  if (result.tag === "invalid")
    return { ...result, snapshot: snapshotBattle(state) };
  const left = battleWithoutSpellShapeShift(result.state, form.creatureId);
  return { ...result, state: left, snapshot: snapshotBattle(left) };
}

function resolveWithEffectAction(
  state: BattleState,
  subject: BattleSubject,
  resolve: (state: BattleState) => BattleResolutionResult,
): BattleResolutionResult {
  const action = subjectContinuationPhaseFor(
    state,
    subject,
  ).acceptedEffectAction;
  const { actionResources } = state.currentTurnResources;
  if (
    action === undefined ||
    actionResources.some((resource) => isEffectAction(resource, action))
  )
    return resolve(state);
  // First, so that the attack takes it before any other action that would pay.
  const result = resolve(
    battleWithActionResources(state, [action, ...actionResources]),
  );
  if (result.tag === "invalid")
    return { ...result, snapshot: snapshotBattle(state) };
  const left = battleWithActionResources(
    result.state,
    withoutEndedEffectAction(
      result.state.currentTurnResources.actionResources,
      action,
    ),
  );
  return { ...result, state: left, snapshot: snapshotBattle(left) };
}

/**
 * Castings of one spell add one action, so when one ends, another gives the
 * action in its place. An attack that took the ended one has taken that too.
 */
function withoutEndedEffectAction(
  left: readonly BattleActionResource[],
  ended: BattleSpellEffectAction,
): readonly BattleActionResource[] {
  const taken = !left.some((resource) => isEffectAction(resource, ended));
  return left.filter((resource) =>
    taken
      ? resource.source !== "spellEffect"
      : !isEffectAction(resource, ended),
  );
}

const isEffectAction = (
  resource: BattleActionResource,
  { sourceEffectRef }: BattleSpellEffectAction,
): boolean =>
  resource.source === "spellEffect" &&
  resource.sourceEffectRef === sourceEffectRef;

const battleWithActionResources = (
  state: BattleState,
  actionResources: readonly BattleActionResource[],
): BattleState => ({
  ...state,
  currentTurnResources: { ...state.currentTurnResources, actionResources },
});

function resolveWithActSource(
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
      // Only a spell's next attack looks for it. An area does without, so its
      // caster isn't asked to keep up a spell that has ended.
      ...(isAreaSave(subject) ? {} : { concentration: source.concentration }),
    }),
  );
  if (result.tag === "invalid")
    return { ...result, snapshot: snapshotBattle(state) };
  const left = battleWithoutActSource(result.state, source, holder);
  return { ...result, state: left, snapshot: snapshotBattle(left) };
}

/**
 * With the source ended again, and with it what the act left that lasts as long
 * as it: Web's Restrained goes, Sleet Storm's Prone stays.
 */
function battleWithoutActSource(
  state: BattleState,
  { holderId, effect, concentration: ended }: BattleActSource,
  { concentration }: BattleCreatureState,
): BattleState {
  const resolved = state.combatants.get(holderId);
  const left =
    concentration === null && resolved !== undefined
      ? breakBattleConcentration(
          battleWithCreature(state, { ...resolved, concentration: ended }),
          holderId,
        )
      : state;
  const holder = left.combatants.get(holderId);
  return holder === undefined
    ? left
    : battleWithCreature(
        left,
        battleCreatureWithSpellActiveEffects(
          holder,
          holder.activeEffects.filter(
            ({ effectRef }) => effectRef !== effect.effectRef,
          ),
        ),
      );
}
