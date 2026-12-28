import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleState, BattleFill } from "../battle-state-execution.ts";
import {
  creatureSpellProcedure,
  spellAttackHasSiphoningRepeat,
} from "../creature-spell-procedure.ts";
import { spellTargetAdmission } from "../battle-reducer/spells-targeting.ts";
import { recordCurrentTurnAttackRoll } from "../battle-reducer/attack-roll.ts";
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
} from "../battle-reducer/metamagic.ts";
import { optionalProperty } from "../optional-property.ts";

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

export function openPaidHit(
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
  if (
    !target ||
    !admitted ||
    !spellAttackRollHits(
      target,
      attack.value,
      armorClassAgainstAttack(state, target, admitted.cover),
    )
  )
    return;
  const rolled = recordCurrentTurnAttackRoll(state, attackerId, null);
  const paid = spendSpellCastResources({
    state: rolled,
    errorState: state,
    actorId: attackerId,
    invocation,
    ...castOptions,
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
  return (
    maybeOpenAttackHitReactionWindow({
      stateBeforeRoll: state,
      stateAfterRoll: castWorld,
      frame: {
        trigger: "attackHit",
        attackRollHoleId: attack.holeId,
        attackRollDependentFillHoleIds: [],
        attackerId,
        targetId,
        attackRoll: attack.value,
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
    }) ?? undefined
  );
}
