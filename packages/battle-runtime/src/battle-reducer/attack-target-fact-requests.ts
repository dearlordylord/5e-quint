// What the target question of an attack or a spell attack asks the table beyond the
// target's distance:
// who sees whom, and whether an ally of the attacker is beside the target. The
// engine has no positions, so without these facts it assumes none of them.
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAttackTargetFactRequest,
  BattleAttackTargetRequest,
  BattleExecutableSpellInvocation,
  BattleSpellAttackFactRequest,
  BattleState,
  BattleTargetChoiceHole,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import {
  combatantCanTakeActions,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import {
  combatantStateSenses,
  resolveCombatantSight,
} from "./observer-senses.ts";
import { attackTurnsOnAllyBesideTarget } from "./statblock-attacks.ts";

/** The facts that could change this attack against one of its targets. */
export function attackTargetFactRequests(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  choices: readonly CombatantId[],
): Pick<BattleAttackTargetRequest, "factRequests"> {
  const targetIds = targetsNotDead(state, choices);
  const asksForAlly =
    attackTurnsOnAllyBesideTarget(state, attackerId, attack) &&
    targetIds.some((targetId) =>
      someoneCouldStandBeside(state, attackerId, targetId),
    );
  const requests: readonly BattleAttackTargetFactRequest[] = [
    ...(asksForAlly
      ? [{ kind: "attackerAllyWithin5FeetOfTarget" as const }]
      : []),
    { kind: "attackTargetDistance", field: "cover" },
    ...(targetIds.some((targetId) => couldSee(state, attackerId, targetId))
      ? [
          {
            kind: "attackTargetDistance" as const,
            field: "targetSightFacts" as const,
          },
        ]
      : []),
    ...(targetIds.some((targetId) => couldHaveBlindsight(state, targetId))
      ? [
          {
            kind: "attackTargetDistance" as const,
            field: "attackerCover" as const,
          },
        ]
      : []),
    ...(targetIds.some((targetId) => couldSee(state, targetId, attackerId))
      ? [{ kind: "attackTargetCannotSeeAttacker" as const }]
      : []),
  ];
  return nonEmptyArrayProperty("factRequests", requests);
}

type SpellTargetField = Extract<
  BattleSpellAttackFactRequest,
  { readonly kind: "spellTarget" }
>["field"];

/** The facts that could change this spell's attack roll against one of its targets. */
export function spellAttackFactRequests(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  choices: readonly CombatantId[],
  { leaps = false }: { readonly leaps?: boolean } = {},
): Pick<BattleTargetChoiceHole, "spellAttackFactRequests"> {
  if (!("attackKind" in invocation) || choices.length === 0) return {};
  // A leap's cover counts from the previous target, and that of Spiritual
  // Weapon's target from the force: each has a fact of its own for it.
  const coverIsFromCaster =
    !leaps && invocation.procedure !== "spatialMeleeSpellAttackProxy";
  const needsCover = couldHaveBlindsight(state, casterId);
  const targetIds = targetsNotDead(state, choices);
  const spellTarget = {
    kind: "spellTarget" as const,
    casterId,
    sourceProcedureRef: invocation.sourceProcedureRef,
  };
  const requestIf = (
    asks: boolean,
    field: SpellTargetField,
  ): readonly BattleSpellAttackFactRequest[] =>
    asks ? [{ ...spellTarget, field }] : [];
  const requests: readonly BattleSpellAttackFactRequest[] = [
    ...requestIf(
      invocation.attackKind === "melee_spell_attack",
      "distanceFeet",
    ),
    ...requestIf(
      targetIds.some((targetId) => couldSee(state, casterId, targetId)),
      "targetSightFacts",
    ),
    ...(needsCover
      ? [{ ...spellTarget, field: "cover" as const, required: true as const }]
      : requestIf(coverIsFromCaster, "cover")),
    ...requestIf(
      choices.some(
        (targetId) =>
          targetCanSenseCaster(state, casterId, targetId) &&
          couldHaveBlindsight(state, targetId),
      ),
      "attackerCover",
    ),
    ...(targetIds.some((targetId) => couldSee(state, targetId, casterId))
      ? [
          {
            kind: "attackTargetCannotSeeAttacker" as const,
            attackerId: casterId,
          },
        ]
      : []),
  ];
  return nonEmptyArrayProperty("spellAttackFactRequests", requests);
}

/** A dead target senses nobody, and the caster needs no sense for itself. */
export function targetCanSenseCaster(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
): boolean {
  return targetId !== casterId && targetsNotDead(state, [targetId]).length > 0;
}

/**
 * The special senses that a question allows for. It counts Blindsight and
 * Truesight for every character, though the battle records which it has, so it
 * can ask more than it needs.
 */
const possibleSenses: BattleObserverSenses = (state, id) => {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) return [];
  const known = combatantStateSenses(state, combatant);
  return combatant.origin.kind === "character"
    ? [
        ...known,
        { kind: "blindsight", rangeFeet: ANY_RANGE_FEET },
        { kind: "truesight", rangeFeet: ANY_RANGE_FEET },
      ]
    : known;
};
/** Without a place of the target, only the sense itself counts. */
const ANY_RANGE_FEET = 5;

const couldHaveBlindsight = (state: BattleState, id: CombatantId): boolean =>
  possibleSenses(state, id).some(({ kind }) => kind === "blindsight");

/** Nothing about an attack on a dead creature turns on these facts. */
const targetsNotDead = (
  state: BattleState,
  choices: readonly CombatantId[],
): readonly CombatantId[] =>
  choices.filter((targetId) => {
    const target = state.combatants.get(targetId);
    return target !== undefined && !zeroHpLifecycleIsTerminal(target);
  });

/** Someone else is in the battle who isn't dead or Incapacitated. */
function someoneCouldStandBeside(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return [...state.combatants.values()].some(
    (combatant) =>
      combatant.combatantId !== attackerId &&
      combatant.combatantId !== targetId &&
      combatantCanTakeActions(state, combatant),
  );
}

/**
 * Whether the table's facts can still decide the observer's sight. A monster
 * that is Blinded, or whose target is hidden from it, already doesn't see unless
 * it has a sense for that, and the roll counts that without them.
 */
function couldSee(
  state: BattleState,
  observerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return (
    resolveCombatantSight({
      state,
      observerId,
      targetId,
      battleObserverSenses: possibleSenses,
      spatial: undefined,
    }).tag !== "doesNotSee"
  );
}
