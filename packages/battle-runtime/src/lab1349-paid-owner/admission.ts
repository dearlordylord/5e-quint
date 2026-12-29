import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { d20TestRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleAttackRollResult,
  BattleAttackHitContinuation,
  BattleFill,
  BattleState,
} from "../battle-state-execution.ts";
import {
  creatureSpellProcedure,
  spellAttackHasSiphoningRepeat,
} from "../creature-spell-procedure.ts";
import { spellTargetAdmission } from "../battle-reducer/spells-targeting.ts";
import {
  attackRollModeMatches,
  recordCurrentTurnAttackRoll,
} from "../battle-reducer/attack-roll.ts";
import { spellAttackRollHits } from "../battle-reducer/spell-attack-roll-hits.ts";
import { armorClassAgainstAttack } from "../battle-reducer/armor-class-collector.ts";
import { spendSpellCastResources } from "../battle-reducer/spells-resolve-resources.ts";
import { maybeOpenAttackHitReactionWindow } from "../battle-reducer/interrupt-execution.ts";
import { spellAttackOutcomeFacts } from "../battle-reducer/statblock-attacks.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import {
  admitSpellMetamagicApplications,
  metamagicActionCostOverride,
  QUICKENED_METAMAGIC_EFFECT_KIND,
  seekingSpellAttackRerollOption,
  seekingSpellRerollApplication,
} from "../battle-reducer/metamagic.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
  spellAttackRollAfterRollDecisions,
  type AttackRollAfterRollAsk,
} from "../battle-reducer/attack-roll-after-roll-decisions.ts";
import type { MissedSpellAttackRerollSource } from "../battle-reducer/attack-roll-d20-test-rerolls.ts";
import { d20TestRollReplacementKeepsModifier } from "../battle-reducer/d20-test-roll-reroll.ts";
import { metamagicOptionsPerSpell } from "../battle-reducer/ongoing-feature-augment.ts";
import { spellAttackRollHole } from "../battle-reducer/spells-damage-fills.ts";

type InitialSpellSubject = Extract<
  BattleSubject,
  { tag: "actionSpell" | "bonusActionSpell" }
>;

export function siphoningInvocation(
  state: BattleState,
  subject: InitialSpellSubject,
) {
  const actor = state.combatants.get(subject.actorId);
  const invocation =
    actor && creatureSpellProcedure(actor, subject.procedureRef);
  if (
    !invocation ||
    invocation.procedure !== "spellAttackDamage" ||
    invocation.damage.kind !== "fixedSpellAttackDamage" ||
    !spellAttackHasSiphoningRepeat(invocation)
  )
    return;
  return { ...invocation, damage: invocation.damage };
}

type SiphoningInvocation = NonNullable<ReturnType<typeof siphoningInvocation>>;
type TargetFill = Extract<BattleFill, { kind: "targetChoice" }>;
type AttackFill = Extract<BattleFill, { kind: "attackRoll" }>;

function admitInitialCast(state: BattleState, subject: InitialSpellSubject) {
  const actor = state.combatants.get(subject.actorId);
  const invocation = siphoningInvocation(state, subject);
  if (!actor || !invocation || subject.mode.tag !== "cast") return;
  const metamagic = admitSpellMetamagicApplications({
    state,
    actor,
    actorId: subject.actorId,
    invocation,
    subject,
  });
  if (
    metamagic.tag !== "ok" ||
    metamagic.applications.some(
      ({ effectKind }) => effectKind !== QUICKENED_METAMAGIC_EFFECT_KIND,
    )
  )
    return;
  const actionCostOverride = metamagicActionCostOverride(
    metamagic.applications,
  );
  if (
    (subject.tag === "bonusActionSpell") !==
    (actionCostOverride === "bonusAction")
  )
    return;
  return {
    actor,
    invocation,
    castOptions: {
      ...optionalProperty("actionCostOverride", actionCostOverride),
      metamagicApplications: metamagic.applications,
    },
  };
}

function admitAttackRoll(
  state: BattleState,
  subject: InitialSpellSubject,
  invocation: SiphoningInvocation,
  targetFill: TargetFill,
  attack: AttackFill,
) {
  const targetId = targetFill.value;
  const target = state.combatants.get(targetId);
  const admitted = spellTargetAdmission(
    state,
    subject.actorId,
    targetId,
    invocation,
    targetFill.spatialFacts ?? [],
  );
  if (!target || !admitted || !attackRollResultIsValid(attack.value)) return;
  const armorClass = armorClassAgainstAttack(state, target, admitted.cover);
  return (roll: BattleAttackRollResult) =>
    !spellAttackRollHits(target, roll, armorClass);
}

function seekingReroll(
  misses: (roll: BattleAttackRollResult) => boolean,
  application: ReturnType<typeof seekingSpellRerollApplication>,
): MissedSpellAttackRerollSource {
  return {
    offered: (roll) => misses(roll) && typeof application !== "string",
    decisionIssue(roll, decision) {
      if (!misses(roll)) return "Seeking Spell requires a missed spell attack.";
      if (typeof application === "string") return application;
      if (decision.kind === "decline") return null;
      const replacement = decision.replacement;
      return attackRollResultIsValid(replacement) &&
        attackRollModeMatches(replacement, d20TestRollMode(roll.d20TestRoll)) &&
        d20TestRollReplacementKeepsModifier(roll, replacement)
        ? null
        : "Seeking Spell must reroll the d20 with the original modifiers.";
    },
  };
}

function attackAfterRollHole(
  state: BattleState,
  cast: NonNullable<ReturnType<typeof admitInitialCast>>,
  attackerId: InitialSpellSubject["actorId"],
  ask: AttackRollAfterRollAsk,
) {
  const hole = spellAttackRollHole(state, attackerId, cast.invocation);
  const seeking = seekingSpellAttackRerollOption({ actor: cast.actor });
  const offered =
    ask.stage === "rerolls" && ask.options.missedSpellAttack && seeking !== null
      ? { ...hole, spellAttackRerolls: [seeking] }
      : hole;
  return attackRollHoleAskedAfterRoll(offered, ask);
}

function paySiphoningCast(
  state: BattleState,
  attackerId: InitialSpellSubject["actorId"],
  { invocation, castOptions }: NonNullable<ReturnType<typeof admitInitialCast>>,
  afterRoll: Extract<
    ReturnType<typeof spellAttackRollAfterRollDecisions>,
    { tag: "resolved" }
  >,
  seekingApplication: ReturnType<typeof seekingSpellRerollApplication>,
) {
  const metamagicApplications =
    afterRoll.uses.rerolls.missedSpellAttackRerollTaken &&
    typeof seekingApplication !== "string"
      ? [...castOptions.metamagicApplications, seekingApplication]
      : castOptions.metamagicApplications;
  const rolled = recordCurrentTurnAttackRoll(
    battleStateAfterAttackRollAfterRollUses(state, afterRoll.uses),
    attackerId,
    afterRoll.activation,
  );
  const paid = spendSpellCastResources({
    state: rolled,
    errorState: state,
    actorId: attackerId,
    invocation,
    ...castOptions,
    metamagicApplications,
  });
  if (paid.tag !== "resolved") return;
  const caster = paid.state.combatants.get(attackerId);
  if (!caster) return;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: caster,
    effect: {
      kind: "spellSiphoningAttack",
      sourceProcedureRef: invocation.sourceProcedureRef,
      sourceCombatantId: attackerId,
      expiresAt: {
        kind: "concentration",
        combatantId: attackerId,
        durationTicks: invocation.repeatSiphonDurationTicks,
      },
    },
  });
  return {
    ...paid.state,
    combatants: new Map(paid.state.combatants).set(attackerId, {
      ...owner,
      activeEffects: [...owner.activeEffects, effect],
    }),
  };
}

function openSiphoningHitWindow(
  state: BattleState,
  castWorld: BattleState,
  invocation: SiphoningInvocation,
  targetId: TargetFill["value"],
  attackRollHoleId: AttackFill["holeId"],
  roll: BattleAttackRollResult,
  continuation: Extract<BattleAttackHitContinuation, { kind: "resolved" }>,
) {
  const attackerId = continuation.subject.actorId;
  return maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: state,
    stateAfterRoll: castWorld,
    frame: {
      trigger: "attackHit",
      attackRollHoleId,
      attackRollDependentFillHoleIds: [],
      attackerId,
      targetId,
      attackRoll: roll,
      attackKind: spellAttackKindForRedirect(invocation.attackKind),
      attackOutcomeFacts: spellAttackOutcomeFacts(
        castWorld,
        attackerId,
        invocation.attackKind,
      ),
      damageTypes: [invocation.damage.damageType],
      continuation,
    },
    handledInterruptTrigger: undefined,
    battleObserverSenses: undefined,
  });
}

export function resolvePaidSiphoningAttack(
  state: BattleState,
  subject: InitialSpellSubject,
  targetFill: TargetFill,
  attack: AttackFill,
) {
  const cast = admitInitialCast(state, subject);
  if (!cast) return;
  const { actor, invocation, castOptions } = cast;
  const misses = admitAttackRoll(
    state,
    subject,
    invocation,
    targetFill,
    attack,
  );
  if (!misses) return;
  const attackerId = subject.actorId;
  const seekingApplication = seekingSpellRerollApplication({
    actor,
    optionsPerSpell: metamagicOptionsPerSpell(state, actor),
    castApplications: castOptions.metamagicApplications,
  });
  const afterRoll = spellAttackRollAfterRollDecisions({
    state,
    subject,
    attackerId,
    attackRollHoleId: attack.holeId,
    attackRoll: attack.value,
    requiredRollMode: undefined,
    misses,
    missedSpellAttackReroll: seekingReroll(misses, seekingApplication),
  });
  if (afterRoll.tag === "invalid") return;
  if (afterRoll.tag === "decisionsRequired")
    return {
      tag: "afterRollQuestion" as const,
      hole: attackAfterRollHole(state, cast, attackerId, afterRoll.ask),
    };
  const castWorld = paySiphoningCast(
    state,
    attackerId,
    cast,
    afterRoll,
    seekingApplication,
  );
  if (!castWorld) return;
  const { roll } = afterRoll;
  if (misses(roll)) return { tag: "miss" as const, state: castWorld };
  const window = openSiphoningHitWindow(
    state,
    castWorld,
    invocation,
    targetFill.value,
    attack.holeId,
    roll,
    {
      kind: "resolved",
      subject,
      ...(process.env.LAB_SKIP_TYPED_RETURN === "1"
        ? {}
        : { completion: { kind: "returnToInvocation" } }),
    },
  );
  return { tag: "hit" as const, window, roll };
}

export function openPaidHit(
  ...input: Parameters<typeof resolvePaidSiphoningAttack>
) {
  const resolved = resolvePaidSiphoningAttack(...input);
  return resolved?.tag === "hit" ? (resolved.window ?? undefined) : undefined;
}
