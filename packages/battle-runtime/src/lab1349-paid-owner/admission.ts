import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { d20TestRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleState, BattleFill } from "../battle-state-execution.ts";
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
} from "../battle-reducer/attack-roll-after-roll-decisions.ts";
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

function initialCastOptions(
  state: BattleState,
  subject: InitialSpellSubject,
  invocation: NonNullable<ReturnType<typeof siphoningInvocation>>,
) {
  const actor = state.combatants.get(subject.actorId);
  if (actor === undefined || subject.mode.tag !== "cast") return;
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
    ...optionalProperty("actionCostOverride", actionCostOverride),
    metamagicApplications: metamagic.applications,
  };
}

export function resolvePaidSiphoningAttack(
  state: BattleState,
  subject: InitialSpellSubject,
  targetFill: Extract<BattleFill, { kind: "targetChoice" }>,
  attack: Extract<BattleFill, { kind: "attackRoll" }>,
) {
  const invocation = siphoningInvocation(state, subject);
  if (!invocation) return;
  const castOptions = initialCastOptions(state, subject, invocation);
  if (castOptions === undefined) return;
  const attackerId = subject.actorId;
  const targetId = targetFill.value;
  const target = state.combatants.get(targetId);
  const admitted = spellTargetAdmission(
    state,
    attackerId,
    targetId,
    invocation,
    targetFill.spatialFacts ?? [],
  );
  if (!target || !admitted || !attackRollResultIsValid(attack.value)) return;
  const armorClass = armorClassAgainstAttack(state, target, admitted.cover);
  const misses = (roll: typeof attack.value) =>
    !spellAttackRollHits(target, roll, armorClass);
  const actor = state.combatants.get(attackerId);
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
    missedSpellAttackReroll: {
      offered: (roll) => misses(roll) && typeof seekingApplication !== "string",
      decisionIssue: (roll, decision) => {
        if (!misses(roll))
          return "Seeking Spell requires a missed spell attack.";
        if (typeof seekingApplication === "string") return seekingApplication;
        if (decision.kind === "decline") return null;
        const replacement = decision.replacement;
        return attackRollResultIsValid(replacement) &&
          attackRollModeMatches(
            replacement,
            d20TestRollMode(roll.d20TestRoll),
          ) &&
          d20TestRollReplacementKeepsModifier(roll, replacement)
          ? null
          : "Seeking Spell must reroll the d20 with the original modifiers.";
      },
    },
  });
  if (afterRoll.tag === "invalid") return;
  if (afterRoll.tag === "decisionsRequired") {
    const hole = spellAttackRollHole(state, attackerId, invocation);
    const seeking = seekingSpellAttackRerollOption({ actor });
    const offered =
      afterRoll.ask.stage === "rerolls" &&
      afterRoll.ask.options.missedSpellAttack &&
      seeking !== null
        ? { ...hole, spellAttackRerolls: [seeking] }
        : hole;
    return {
      tag: "afterRollQuestion" as const,
      hole: attackRollHoleAskedAfterRoll(offered, afterRoll.ask),
    };
  }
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
  const castWorld = {
    ...paid.state,
    combatants: new Map(paid.state.combatants).set(attackerId, {
      ...owner,
      activeEffects: [...owner.activeEffects, effect],
    }),
  };
  if (invocation.damage.kind !== "fixedSpellAttackDamage") return;
  if (misses(afterRoll.roll)) return { tag: "miss" as const, state: castWorld };
  const window = maybeOpenAttackHitReactionWindow({
    stateBeforeRoll: state,
    stateAfterRoll: castWorld,
    frame: {
      trigger: "attackHit",
      attackRollHoleId: attack.holeId,
      attackRollDependentFillHoleIds: [],
      attackerId,
      targetId,
      attackRoll: afterRoll.roll,
      attackKind: spellAttackKindForRedirect(invocation.attackKind),
      attackOutcomeFacts: spellAttackOutcomeFacts(
        castWorld,
        attackerId,
        invocation.attackKind,
      ),
      damageTypes: [invocation.damage.damageType],
      continuation: {
        kind: "resolved",
        subject,
        ...(process.env.LAB_SKIP_TYPED_RETURN === "1"
          ? {}
          : { completion: { kind: "returnToInvocation" as const } }),
      },
    },
    handledInterruptTrigger: undefined,
    battleObserverSenses: undefined,
  });
  return { tag: "hit" as const, window, roll: afterRoll.roll };
}

export function openPaidHit(
  ...input: Parameters<typeof resolvePaidSiphoningAttack>
) {
  const resolved = resolvePaidSiphoningAttack(...input);
  return resolved?.tag === "hit" ? (resolved.window ?? undefined) : undefined;
}
