import { effectiveHeldOwnedItem } from "./battle-reducer/character-effective-loadout.ts";
import {
  monkFocusResourceForActor,
  monkFocusFlurryOfBlowsStrikeCount,
} from "./battle-reducer/monk-focus-discovery.ts";
import type { PersistentAreaReportSubject } from "./battle-reducer/persistent-area-reports.ts";
import { admittedSpellInvocationCastingFacts } from "./battle-reducer/spell-procedure-profiles/profile.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleActPresentation,
  BattleState,
  BattleCreatureState,
  CharacterBattleCreatureState,
  AvailableBattleAct,
} from "./battle-state-execution.ts";
import type { AuthoredSelectedSpellInvocation } from "./character-execution-admission.ts";
import type { BattleUnitRef } from "./battle-init.ts";
import { Match, Result } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  ESCAPE_GRAPPLE_SKILL_NAMES,
  isCharacterProcedureBattleSubject,
  isOffHandExtraAttackSubject,
  type OffHandExtraAttackSubjectShape,
  spellEffectInvocationRef,
} from "./battle-subjects.ts";
import { discoverBattleActCandidates } from "./battle-execution-composition.ts";
import { battleObserverSensesForContext } from "./creature-perception-communication.ts";
import { illusoryImages } from "./battle-reducer/illusory-image.ts";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";
import { supportedSpellInvocationRef } from "./battle-reducer/spells-invocation-ref.ts";
import { spellCastingCost } from "./spell-casting-cost.ts";
import { spellEffectProcedureSource } from "./identity.ts";
import type {
  BattleAreaId,
  BattleObjectId,
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  BattleStatBlockExecutionScopeRef,
  CombatantId,
} from "./identity.ts";
import {
  spellActiveEffectForExecutionRef,
  type ReplayAddressableActiveEffect,
} from "./effect-execution-ref.ts";
import {
  boundAttackExecutionSelectionMatchesOption,
  type BattleTraitLight,
  type BoundSupportedAttackActionOption,
} from "./battle-action-options.ts";
import {
  attackActionOptionsAfterWeaponChange,
  attackActionOptionsForActor,
  offHandAttackActionOptionsForActor,
} from "./battle-reducer/attack-damage-apply.ts";
import {
  attackActionOptionPresentationName,
  unarmedStrikePresentationName,
} from "./stat-block-presentation.ts";
import { maxFixedCostMovementReplacementDistanceFeet } from "./battle-reducer/fixed-cost-movement-replacement.ts";
import { boundFixedCostMovementReplacementEffect } from "./battle-reducer/spell-modifier-binding.ts";
import {
  statBlockProcedurePresentationsForActor,
  statBlockProjectionIssuesForActor,
} from "./stat-block-presentation.ts";
import type {
  BattleSubject,
  AttackWeaponChange,
  CharacterProcedureBattleSubject,
  SpellInvocationRef,
} from "./battle-subjects.ts";
import type {
  BattleRuntimeContext,
  BattleRuntimeSession,
  BattleStatBlockPresentationSource,
} from "./battle-runtime-context.ts";
import type { StatBlockProjectionIssue } from "./stat-block-execution-state.ts";
import {
  BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY,
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  DRUID_WILD_SHAPE_PROCEDURE_QUERY,
  MONK_FOCUS_PROCEDURE_QUERY,
  characterSpellProcedure,
  characterSpellProcedureExecution,
  characterRetainedSpellProcedureExecution,
  spellInvocationMatchesExecution,
  type BattleSpellProcedureExecution,
} from "./character-execution-admission.ts";
import { characterUnitProcedureRefsForAuthoredSelection } from "./battle-composition-admission.ts";
import {
  creatureSpellProcedure,
  spellAttackHasSiphoningRepeat,
} from "./creature-spell-procedure.ts";
import { creatureInTrueForm } from "./active-effect/assumed-form.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state.ts";
import { characterBoundWeaponAttacks } from "./battle-reducer/creature-state-queries.ts";
import { ownedWeaponChangeAttackQuery } from "./battle-reducer/owned-weapon-custody.ts";
import { characterEffectiveLoadoutFromOrigin } from "./battle-reducer/character-effective-loadout.ts";
import { battleObjectIsOnGround } from "./battle-reducer/object-custody-queries.ts";
import type {
  OngoingFeatureLifecycleProfile,
  OngoingFeatureSenseGrant,
} from "./unit-feature-execution-constants.ts";
import {
  characterHeldItemProcedureRef,
  characterProcedureBinding,
} from "./character-execution-queries.ts";
import type { UnitId } from "@dnd/shared/game-facts";
import type { BattleActiveEffect } from "./active-effect/types.ts";

const byTag = Match.discriminator("tag");

type IntrinsicBattleSubject = Exclude<
  BattleSubject,
  CharacterProcedureBattleSubject
>;

export function battleActSpellPresentation(
  act: AvailableBattleAct,
): Extract<BattleActPresentation, { readonly kind: "spell" }> | undefined {
  return act.presentation.kind === "spell" ? act.presentation : undefined;
}

export function battleActSpellSlotPresentation(act: AvailableBattleAct):
  | (Extract<BattleActPresentation, { readonly kind: "spell" }> & {
      readonly invocation: Extract<
        SpellInvocationRef,
        { readonly tag: "spellSlot" }
      >;
    })
  | undefined {
  const presentation = battleActSpellPresentation(act);
  if (presentation?.invocation.tag !== "spellSlot") return undefined;
  return { ...presentation, invocation: presentation.invocation };
}

export function battleActUnitPresentation(
  act: AvailableBattleAct,
): Extract<BattleActPresentation, { readonly kind: "unit" }> | undefined {
  return act.presentation.kind === "unit" ? act.presentation : undefined;
}

export function battleActDruidWildShapePresentation(
  act: AvailableBattleAct,
):
  | Extract<BattleActPresentation, { readonly kind: "druidWildShapeForm" }>
  | undefined {
  return act.presentation.kind === "druidWildShapeForm"
    ? act.presentation
    : undefined;
}

export function discoverBattleActs(
  session: BattleRuntimeSession,
): readonly AvailableBattleAct[] {
  return presentBattleActs(
    session,
    discoverBattleActCandidates(
      session.state,
      battleObserverSensesForContext(session.context),
    ),
  );
}

export type BattleStatBlockActDiscovery = {
  readonly acts: readonly AvailableBattleAct[];
  readonly statBlockProjectionIssues: readonly {
    readonly combatantId: CombatantId;
    readonly issues: ReadonlyNonEmptyArray<StatBlockProjectionIssue>;
  }[];
};

export function discoverBattleActsWithStatBlockProjectionIssues(
  session: BattleRuntimeSession,
): BattleStatBlockActDiscovery {
  const statBlockProjectionIssues = [...session.state.combatants].flatMap(
    ([combatantId]) => {
      const issues = statBlockProjectionIssuesForActor(
        session.state,
        session.context,
        combatantId,
      );
      if (issues === null) return [];
      const [firstIssue, ...remainingIssues] = issues;
      if (firstIssue === undefined) return [];
      const nonEmptyIssues: ReadonlyNonEmptyArray<StatBlockProjectionIssue> = [
        firstIssue,
        ...remainingIssues,
      ];
      return [{ combatantId, issues: nonEmptyIssues }];
    },
  );
  return {
    acts: discoverBattleActs(session),
    statBlockProjectionIssues,
  };
}

export function presentBattleActs(
  session: BattleRuntimeSession,
  candidates: readonly BattleActDiscoveryCandidate[],
): readonly AvailableBattleAct[] {
  const { state, context } = session;
  const acts = admitProcedureDiscoveryActs(state, context, candidates);
  return actsWithCastingSummaries(
    session,
    battleActsWithReducerRouteEvents(state, acts),
  );
}

type CastingSummaryInvocation = NonNullable<
  ReturnType<typeof battleActSpellPresentation>
>["invocation"];

/**
 * Castings of one spell read the same whichever slot or class they use, and an
 * Act's key says nothing, so the summary of each of those also names what it
 * casts through.
 */
function actsWithCastingSummaries(
  session: BattleRuntimeSession,
  acts: readonly AvailableBattleAct[],
): readonly AvailableBattleAct[] {
  const text = ({ label, summary }: AvailableBattleAct) =>
    JSON.stringify([label, summary]);
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const key of acts.map(text)) (seen.has(key) ? repeated : seen).add(key);
  return acts.map((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    if (invocation === undefined) return act;
    const parts = [
      ...(repeated.has(text(act)) ? castingParts(invocation) : []),
      ...movableLightFormSummary(session, act),
    ];
    return parts.length === 0
      ? act
      : { ...act, summary: [act.summary, ...parts].join(" ") };
  });
}

function movableLightFormSummary(
  session: BattleRuntimeSession,
  act: AvailableBattleAct,
): readonly string[] {
  const presentation = battleActSpellPresentation(act);
  if (presentation === undefined || !("actorId" in act.subject)) return [];
  const invocation = spellPresentationInvocationForProcedure(
    session.state,
    session.context,
    act.subject.actorId,
    presentation.procedureRef,
  );
  if (
    invocation?.procedure !== "movableLightManifestation" ||
    invocation.operation !== "create"
  )
    return [];
  return [
    invocation.form === "separateLights"
      ? "Create separate lights."
      : "Create one combined Medium form.",
  ];
}

/** The class is named only where the caster has several, as the pool is. */
function castingParts(invocation: CastingSummaryInvocation): readonly string[] {
  const className =
    "source" in invocation && invocation.source.tag === "classSpellcasting"
      ? invocation.source.className
      : undefined;
  const paidWith = spellCastingCost(invocation);
  return [
    ...(className === undefined
      ? []
      : [`${className.charAt(0).toUpperCase()}${className.slice(1)} spell.`]),
    ...(paidWith === undefined ? [] : [`${paidWith}.`]),
  ];
}

export function battleActsWithReducerRouteEvents<
  TAct extends BattleActDiscoveryCandidate,
>(state: BattleState, acts: readonly TAct[]): readonly TAct[] {
  return acts.map((act) => {
    const routeEvents = battleReducerRouteEventsForDiscoveredAct(state, act);
    return routeEvents === undefined ? act : { ...act, routeEvents };
  });
}

export function battleSubjectPresentation(
  session: BattleRuntimeSession,
  subject: BattleSubject,
): BattleActPresentation | undefined {
  if (isCharacterProcedureBattleSubject(subject)) {
    return procedurePresentationJoin(session.state, session.context, subject)
      ?.presentation;
  }
  return intrinsicActPresentation(session.state, session.context, subject)
    ?.presentation;
}

export function battleAdmittedSpellPresentations(
  session: BattleRuntimeSession,
): readonly Extract<BattleActPresentation, { readonly kind: "spell" }>[] {
  return [...session.context.characters, ...session.context.statBlocks].flatMap(
    ([actorId, context]) =>
      context.spellPresentationSources.flatMap((source) => {
        const correlated = spellPresentationSourceForProcedure(
          session.state,
          session.context,
          actorId,
          source.procedureRef,
        );
        if (correlated === undefined) return [];
        if (correlated.invocation.procedure === "spawnedCompanionLifecycle") {
          return [];
        }
        const presentation: Extract<
          BattleActPresentation,
          { readonly kind: "spell" }
        > = {
          kind: "spell",
          procedureRef: correlated.procedureRef,
          invocation: supportedSpellInvocationRef(
            correlated.invocation,
            session.state.combatants.get(actorId),
          ),
        };
        return [presentation];
      }),
  );
}

function admitProcedureDiscoveryActs(
  state: BattleState,
  context: BattleRuntimeContext,
  acts: readonly BattleActDiscoveryCandidate[],
): readonly AvailableBattleAct[] {
  return acts.flatMap((act) => {
    const subject = act.subject;
    if (!isCharacterProcedureBattleSubject(subject)) {
      const composed = composeIntrinsicAct(state, context, act, subject);
      return composed === undefined ? [] : [composed];
    }
    const joined = procedurePresentationJoin(state, context, subject);
    return joined === undefined ? [] : [{ ...act, ...joined, subject }];
  });
}

function composeIntrinsicAct(
  state: BattleState,
  context: BattleRuntimeContext,
  act: BattleActDiscoveryCandidate,
  subject: IntrinsicBattleSubject,
): AvailableBattleAct | undefined {
  const presentation = intrinsicActPresentation(state, context, subject);
  if (presentation === undefined) return undefined;
  return {
    ...act,
    ...presentation,
    subject,
  };
}

function intrinsicActPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  if (isRuntimeInterruptSpellCommandSubject(subject)) {
    const spellOwnerId =
      subject.command === "releaseReadiedSpell"
        ? subject.readiedSpellCasterId
        : subject.reactorId;
    const spell = procedureSpellPresentation(
      state,
      context,
      spellOwnerId,
      subject.procedureRef,
    );
    if (spell === undefined) return undefined;
    const { name, presentation } = spell;
    const release = subject.command === "releaseReadiedSpell";
    return {
      label: `${release ? "Release " : "Cast "}${name}`,
      summary: `${release ? "Release" : "Cast"} ${name} with ${release ? "a Reaction" : "the available interrupt"}.`,
      presentation,
    };
  }
  if (isLongCastingSubject(subject)) {
    return longCastingPresentation(state, context, subject);
  }
  const presentation = intrinsicSubjectPresentation(state, context, subject);
  if (presentation === undefined) return undefined;
  if (presentation.kind === "attack" && isWeaponAttackActSubject(subject)) {
    const weapon = thrownCopyRolePhrase(
      state,
      subject,
      attackWeaponPhrase(subject, presentation.name),
    );
    return withWeaponChangeSummary(state, context, subject, {
      ...attackActText(subject.tag, weapon),
      presentation,
    });
  }
  return withWeaponChangeSummary(state, context, subject, {
    ...intrinsicActPresentationText(state, context, subject),
    presentation,
  });
}

function thrownCopyRolePhrase(
  state: BattleState,
  subject: WeaponAttackActSubject,
  phrase: string,
): string {
  const options = attackOptionsOfSubject(state, subject);
  const attack = options.find((candidate) =>
    boundAttackExecutionSelectionMatchesOption(subject, candidate),
  );
  if (attack?.kind !== "weapon" || attack.weaponDelivery?.kind !== "thrown")
    return phrase;
  if (!hasAnotherThrownCopy(options, attack)) return phrase;
  return `${phrase} (${thrownCopyCustodyRole(state, subject, attack)})`;
}

function hasAnotherThrownCopy(
  options: readonly BoundSupportedAttackActionOption[],
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
): boolean {
  return options.some(
    (candidate) =>
      candidate.kind === "weapon" &&
      candidate.weaponDelivery?.kind === "thrown" &&
      candidate.weapon.weaponUnitId === attack.weapon.weaponUnitId &&
      candidate.weaponObjectId !== attack.weaponObjectId,
  );
}

function thrownCopyCustodyRole(
  state: BattleState,
  subject: WeaponAttackActSubject,
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
): string {
  const change = "weaponChange" in subject ? subject.weaponChange : undefined;
  if (change === undefined)
    return currentThrownCopyCustodyRole(
      state,
      subject.actorId,
      attack.weaponObjectId,
    );
  const query = ownedWeaponChangeAttackQuery(state, subject.actorId, change);
  if (query.tag !== "projected") return "carried weapon";
  if (change.kind === "stow" && change.objectId === attack.weaponObjectId)
    return "weapon just stowed";
  const loadout = characterEffectiveLoadoutFromOrigin(
    query.equipment,
    subject.actorId,
    query.actor.origin,
  );
  const held = effectiveLoadoutHoldsCopy(loadout, attack.weaponObjectId);
  return held ? "equipped weapon" : "another carried copy";
}

function currentThrownCopyCustodyRole(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
): string {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !isCharacterBattleCreatureState(actor))
    return "carried weapon";
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actorId,
    actor.origin,
  );
  return effectiveLoadoutHoldsCopy(loadout, objectId)
    ? "held weapon"
    : "another carried copy";
}

function effectiveLoadoutHoldsCopy(
  loadout: ReturnType<typeof characterEffectiveLoadoutFromOrigin>,
  objectId: BattleObjectId,
): boolean {
  return (
    loadout.weapon?.itemId === objectId ||
    loadout.offHandWeapon?.itemId === objectId
  );
}

function withWeaponChangeSummary(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
  text: Pick<AvailableBattleAct, "label" | "summary" | "presentation">,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> {
  if (
    !("weaponChange" in subject) ||
    subject.weaponChange === undefined ||
    (subject.tag === "runtimeCommand" &&
      subject.command !== "changeWeaponAfterAttack")
  )
    return text;
  const change = subject.weaponChange;
  const name = changedWeaponPresentationName(
    state,
    context,
    subject.actorId,
    change,
  );
  if (Result.isFailure(name))
    return {
      ...text,
      presentation: { kind: "presentationIssue", issue: name.failure },
    };
  const phrase = weaponChangePhrase(
    state,
    subject.actorId,
    change,
    name.success,
  );
  if (subject.tag === "runtimeCommand")
    return {
      ...text,
      label: phrase,
      summary: `${phrase} after the attack.`,
    };
  const before =
    subject.action === "attack" ? "the attack" : "the Unarmed Strike";
  return {
    ...text,
    summary: `${text.summary} ${phrase} before ${before}.`,
  };
}

/** A turn of a casting that takes longer than one, which names its spell. */
function longCastingPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: LongCastingSubject,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  const spell = procedureSpellPresentation(
    state,
    context,
    subject.actorId,
    subject.procedureRef,
  );
  if (spell === undefined) return undefined;
  const { name, presentation } = spell;
  const { invocation } = presentation;
  // The spell can be begun at the level of each slot, which nothing else tells.
  const level =
    invocation.tag === "spellSlot" ? ` at level ${invocation.slotLevel}` : "";
  const progress =
    subject.command === "startSpellCasting" ? "Start" : "Continue";
  return {
    label: `${progress} Casting ${name}`,
    summary: `${progress} casting ${name}${level} with this turn's Magic action.`,
    presentation,
  };
}

/** The spell a procedure of this creature casts, by name and as a host reads it. */
function procedureSpellPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  ownerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly name: string;
      readonly presentation: Extract<
        BattleActPresentation,
        { readonly kind: "spell" }
      >;
    }
  | undefined {
  const source = spellPresentationSourceForProcedure(
    state,
    context,
    ownerId,
    procedureRef,
  );
  if (
    source === undefined ||
    source.invocation.procedure === "spawnedCompanionLifecycle"
  ) {
    return undefined;
  }
  return {
    name: source.invocation.spell.name,
    presentation: {
      kind: "spell",
      procedureRef,
      invocation: supportedSpellInvocationRef(
        source.invocation,
        state.combatants.get(ownerId),
      ),
    },
  };
}

type LongCastingSubject = Extract<
  RuntimeCommandSubject,
  { readonly command: "startSpellCasting" | "continueSpellCasting" }
>;

function isLongCastingSubject(
  subject: IntrinsicBattleSubject,
): subject is LongCastingSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "startSpellCasting" ||
      subject.command === "continueSpellCasting")
  );
}

function changedWeaponPresentationName(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  change: AttackWeaponChange,
) {
  const actor = state.combatants.get(actorId);
  const weapon = isCharacterBattleCreatureState(actor)
    ? characterBoundWeaponAttacks(actor).find(
        (attack) => attack.weaponObjectId === change.objectId,
      )
    : undefined;
  return weapon === undefined
    ? Result.fail({
        tag: "attackPresentationJoinIssue" as const,
        reason: "weaponPresentationMissing" as const,
      })
    : attackActionOptionPresentationName(state, context, actorId, weapon);
}

function weaponChangePhrase(
  state: BattleState,
  actorId: CombatantId,
  change: AttackWeaponChange,
  name: string,
): string {
  if (change.kind !== "equip")
    return `${change.kind === "stow" ? "Stow" : "Drop"} ${heldWeaponChangeName(state, actorId, change.objectId, name)}`;
  const hand = change.slot === "offWeapon" ? "off" : "main";
  const source = equipWeaponSourcePhrase(state, actorId, change.objectId, name);
  return `${source} in the ${hand} hand`;
}

function heldWeaponChangeName(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
  name: string,
): string {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !isCharacterBattleCreatureState(actor))
    return name;
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actorId,
    actor.origin,
  );
  if (loadout.weapon?.itemId === objectId)
    return `${name} held in the main hand`;
  if (loadout.offHandWeapon?.itemId === objectId)
    return `${name} held in the off hand`;
  return name;
}

function equipWeaponSourcePhrase(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
  name: string,
): string {
  if (battleObjectIsOnGround(state, actorId, objectId))
    return `Pick up the grounded ${name} and equip it`;
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !isCharacterBattleCreatureState(actor))
    return `Equip ${name}`;
  if (
    !characterBoundWeaponAttacks(actor).some(
      (weapon) => weapon.weaponObjectId === objectId,
    )
  )
    return `Equip ${name}`;
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actorId,
    actor.origin,
  );
  return effectiveLoadoutHoldsCopy(loadout, objectId)
    ? `Equip ${name}`
    : `Draw the carried ${name} and equip it`;
}

function isRuntimeInterruptSpellCommandSubject(
  subject: IntrinsicBattleSubject,
): subject is Extract<
  IntrinsicBattleSubject,
  { readonly tag: "runtimeCommand" }
> & {
  readonly command: "releaseReadiedSpell" | "castTriggeredReactionSpell";
} {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "releaseReadiedSpell" ||
      subject.command === "castTriggeredReactionSpell")
  );
}

function intrinsicSubjectPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): BattleActPresentation | undefined {
  if (isUsedItemSubject(subject)) {
    return usedItemPresentation(state, subject);
  }
  if (
    subject.tag === "runtimeCommand" &&
    (subject.command === "opportunityAttack" ||
      subject.command === "retaliationAttack")
  ) {
    return reactionAttackPresentation(state, context, subject);
  }
  const attackSubject = isWeaponAttackActSubject(subject) ? subject : undefined;
  if (attackSubject !== undefined) {
    const attack = attackOptionsOfSubject(state, attackSubject).find(
      (candidate) =>
        boundAttackExecutionSelectionMatchesOption(attackSubject, candidate),
    );
    if (attack !== undefined) {
      const name = attackActionOptionPresentationName(
        state,
        context,
        attackSubject.actorId,
        attack,
      );
      if (Result.isFailure(name)) {
        return { kind: "presentationIssue", issue: name.failure };
      }
      return {
        kind: "attack",
        procedureRef: attackSubject.procedureRef,
        name: name.success,
      };
    }
    return undefined;
  }
  return statBlockProcedureOrIntrinsicPresentation(state, context, subject);
}

function reactionAttackPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: Extract<
    IntrinsicBattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "opportunityAttack" | "retaliationAttack";
    }
  >,
): BattleActPresentation | undefined {
  const attack = attackActionOptionsForActor(state, subject.reactorId).find(
    (candidate) =>
      boundAttackExecutionSelectionMatchesOption(subject, candidate),
  );
  if (attack === undefined) return undefined;
  const name = attackActionOptionPresentationName(
    state,
    context,
    subject.reactorId,
    attack,
  );
  return Result.isFailure(name)
    ? { kind: "presentationIssue", issue: name.failure }
    : {
        kind: "attack",
        procedureRef: subject.procedureRef,
        name: name.success,
      };
}

type HeldPotionSubject = Extract<
  RuntimeCommandSubject,
  { readonly command: "consumeHeldPotion" }
>;

function heldPotionPresentation(
  state: BattleState,
  subject: HeldPotionSubject,
): BattleActPresentation | undefined {
  const actor = state.combatants.get(subject.actorId);
  if (actor === undefined || !isCharacterBattleCreatureState(actor))
    return undefined;
  const held = effectiveHeldOwnedItem(state, actor);
  const consumable = actor.origin.heldConsumable;
  if (held?.instanceId !== subject.instanceId || consumable === undefined)
    return undefined;
  const procedureRef = characterHeldItemProcedureRef(actor.origin.execution, {
    kind: "heldConsumable",
    instanceId: subject.instanceId,
  });
  return procedureRef === undefined
    ? undefined
    : { kind: "unit", procedureRef, unitId: consumable.definitionId };
}

type WornItemThrowSubject = Extract<
  RuntimeCommandSubject,
  { readonly command: "throwWornItemCharges" }
>;

type WeaponBoltSubject = Extract<
  RuntimeCommandSubject,
  { readonly command: "throwWeaponAsBolt" }
>;

type UsedItemSubject =
  | HeldPotionSubject
  | WornItemThrowSubject
  | WeaponBoltSubject;

function isUsedItemSubject(
  subject: IntrinsicBattleSubject,
): subject is UsedItemSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "consumeHeldPotion" ||
      subject.command === "throwWornItemCharges" ||
      subject.command === "throwWeaponAsBolt")
  );
}

function usedItemPresentation(
  state: BattleState,
  subject: UsedItemSubject,
): BattleActPresentation | undefined {
  return Match.value(subject).pipe(
    Match.when({ command: "consumeHeldPotion" }, (potion) =>
      heldPotionPresentation(state, potion),
    ),
    Match.when({ command: "throwWornItemCharges" }, (thrown) =>
      wornItemThrowPresentation(state, thrown),
    ),
    Match.when({ command: "throwWeaponAsBolt" }, (bolt) =>
      weaponBoltPresentation(state, bolt),
    ),
    Match.exhaustive,
  );
}

/** Names the record of the magic that turns the weapon into a bolt. */
function weaponBoltPresentation(
  state: BattleState,
  { actorId, weaponObjectId }: WeaponBoltSubject,
): BattleActPresentation | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const attack = characterBoundWeaponAttacks(actor).find(
    (weapon) => weapon.weaponObjectId === weaponObjectId,
  );
  const magic = attack?.weapon.magic;
  return attack === undefined || magic?.kind !== "thrownBoltTemplate"
    ? undefined
    : {
        kind: "unit",
        procedureRef: attack.procedureRef,
        unitId: magic.templateUnitId,
      };
}

/** Names the record of the worn item whose charges are thrown. */
function wornItemThrowPresentation(
  state: BattleState,
  { actorId, instanceId }: WornItemThrowSubject,
): BattleActPresentation | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const { execution, selectedLoadout } = actor.origin;
  const worn = selectedLoadout.wornItems?.find(
    (item) => item.instanceId === instanceId,
  );
  const procedureRef = characterHeldItemProcedureRef(execution, {
    kind: "wornChargedItem",
    instanceId,
  });
  return worn === undefined || procedureRef === undefined
    ? undefined
    : { kind: "unit", procedureRef, unitId: worn.unitId };
}

/** The attacks the act can be among: those after its weapon change, if any. */
function attackOptionsOfSubject(
  state: BattleState,
  subject: WeaponAttackActSubject,
): readonly BoundSupportedAttackActionOption[] {
  if (subject.tag !== "action")
    return offHandAttackActionOptionsForActor(state, subject.actorId);
  return "weaponChange" in subject && subject.weaponChange !== undefined
    ? attackActionOptionsAfterWeaponChange(
        state,
        subject.actorId,
        subject.weaponChange,
      )
    : attackActionOptionsForActor(state, subject.actorId);
}

function statBlockProcedureOrIntrinsicPresentation(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): BattleActPresentation {
  if (!isStatBlockProcedurePresentationSubject(subject)) {
    return { kind: "intrinsic" };
  }
  const presentations = statBlockProcedurePresentationsForActor(
    state,
    context,
    statBlockProcedureHolderId(subject),
  );
  if (presentations === null) {
    return {
      kind: "presentationIssue",
      issue: {
        tag: "attackPresentationJoinIssue",
        reason: "statBlockAdmissionMissing",
      },
    };
  }
  if (Result.isSuccess(presentations)) {
    return { kind: "intrinsic" };
  }
  return {
    kind: "presentationIssue",
    issue: {
      tag: "attackPresentationJoinIssue",
      reason: "statBlockProcedurePresentationJoin",
      issues: presentations.failure,
    },
  };
}

type WeaponAttackActSubject = Extract<
  IntrinsicBattleSubject,
  | { readonly tag: "action"; readonly action: "attack" }
  | OffHandExtraAttackSubjectShape
>;

/**
 * An Attack action attack, or the Light property's extra attack as a Bonus
 * Action or, with Nick, as part of the Attack action.
 */
function isWeaponAttackActSubject(
  subject: IntrinsicBattleSubject,
): subject is WeaponAttackActSubject {
  return (
    (subject.tag === "action" && subject.action === "attack") ||
    isOffHandExtraAttackSubject(subject)
  );
}

/** The label and summary of an Attack action attack or a Light extra attack. */
function attackActText(
  tag: "action" | "attackActionOffHandAttack" | "bonusAction",
  weapon: string,
): { readonly label: string; readonly summary: string } {
  if (tag === "bonusAction")
    return {
      label: "Light Property Bonus Action Attack",
      summary: `Make the Light property Bonus Action attack ${weapon}.`,
    };
  if (tag === "attackActionOffHandAttack")
    return {
      label: "Nick Extra Attack",
      summary: `Make the Light property extra attack ${weapon} as part of the Attack action (Nick).`,
    };
  return { label: "Attack", summary: `Take the Attack action ${weapon}.` };
}

/**
 * A thrown attack shares its weapon's name with the melee attack, so its
 * summary names the throw. So do the two types of a stat block's "Melee or
 * Ranged" attack, so the summary names the type.
 */
function attackWeaponPhrase(
  subject: IntrinsicBattleSubject,
  name: string,
): string {
  const weapon =
    "weaponDelivery" in subject && subject.weaponDelivery === "thrown"
      ? `by throwing ${name}`
      : "statBlockAttackType" in subject &&
          subject.statBlockAttackType !== undefined
        ? `with ${name} as a ${subject.statBlockAttackType} attack`
        : `with ${name}`;
  if (
    !("statBlockDamageSelection" in subject) ||
    subject.statBlockDamageSelection === undefined
  )
    return weapon;
  const damage = subject.statBlockDamageSelection
    .map(({ notation }) =>
      notation === "rolled" ? "roll damage" : "listed damage",
    )
    .join(", ");
  return `${weapon} (${damage})`;
}

function intrinsicActPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): { readonly label: string; readonly summary: string } {
  if (subject.tag === "action" && subject.action === "escapeSpellRestraint") {
    const presentation = escapeSpellRestraintPresentationText(
      state,
      context,
      subject,
    );
    if (presentation !== undefined) return presentation;
  }
  if (isIllusoryImageSubject(subject)) {
    return illusoryImagePresentationText(state, context, subject);
  }
  if (subject.tag === "runtimeCommand") {
    const presentation = runtimeCommandPresentationText(
      state,
      context,
      subject,
    );
    if (presentation !== undefined) return presentation;
  }
  const statBlockText = statBlockProcedurePresentationText(
    state,
    context,
    subject,
  );
  if (statBlockText !== undefined) return statBlockText;
  return intrinsicFallbackPresentationText(state, context, subject);
}

function intrinsicFallbackPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): { readonly label: string; readonly summary: string } {
  if (
    subject.tag === "action" &&
    subject.action === "dash" &&
    subject.speedKind !== "walk"
  ) {
    const movement = {
      climb: { label: "Climbing", speed: "climbing" },
      swim: { label: "Swimming", speed: "swimming" },
      fly: { label: "Flying", speed: "flying" },
    }[subject.speedKind];
    return {
      label: `Dash (${movement.label})`,
      summary: `Dash using your ${movement.speed} Speed.`,
    };
  }
  const label = intrinsicActPresentationLabel(state, subject);
  return {
    label,
    summary: tableReportSummary(state, context, subject) ?? `Use ${label}.`,
  };
}

const TRAIT_LIGHT_NAMES = {
  sunlight: "sunlight",
  brightLight: "Bright Light",
} as const satisfies Record<BattleTraitLight, string>;

/** Which steed the act is about, and whose. */
function steedActSummary(
  state: BattleState,
  subject: RuntimeCommandSubject,
): string | undefined {
  if (subject.command === "saveToStayMounted")
    return `Resolve ${subject.actorId}'s Dexterity saving throw to stay mounted.`;
  if (subject.command === "mountCreature") return `Mount ${subject.mountId}.`;
  if (subject.command !== "shareRegainedHitPoints") return undefined;
  const summonerId = state.combatants.get(subject.actorId)?.summoning
    ?.summonerId;
  return `Report how far ${subject.actorId} is from ${summonerId}, to share the Hit Points that ${summonerId} regained.`;
}

/** Which creature, aura or area the table reports on, and what it last reported. */
function tableReportSummary(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): string | undefined {
  if (subject.tag !== "runtimeCommand") return undefined;
  if (subject.command === "reportLightExposure") {
    return `Report whether ${subject.creatureId} is in ${TRAIT_LIGHT_NAMES[subject.light]}. Last report: ${subject.inLight ? "it is" : "it isn't"}.`;
  }
  if (subject.command === "reportEmanationAuraMembers") {
    const { originId, auraRef, memberIds } = subject;
    const aura = emanationAuraPresentationName(
      state,
      context,
      originId,
      auraRef,
    );
    return `Report which creatures the ${aura} of ${originId} reaches. Last report: ${reportedCreatures(memberIds)}.`;
  }
  if (subject.command === "reportSoundlessAreaOccupants") {
    return `Report which creatures are entirely inside the soundless area of ${subject.effectOwnerId}. Last report: ${reportedCreatures(subject.insideIds)}.`;
  }
  return steedActSummary(state, subject);
}

function reportedCreatures(ids: readonly CombatantId[]): string {
  return ids.length === 0 ? "none" : ids.join(", ");
}

/** The spell or feature an aura comes from; a Stat Block's aura is unnamed. */
function emanationAuraPresentationName(
  state: BattleState,
  context: BattleRuntimeContext,
  originId: CombatantId,
  auraRef: BattleProcedureExecutionRef,
): string {
  const origin = state.combatants.get(originId);
  const spell = spellPresentationSourceForProcedure(
    state,
    context,
    originId,
    auraRef,
  )?.invocation.spell;
  if (spell !== undefined) return spell.name;
  const unit = isCharacterBattleCreatureState(origin)
    ? unitForProcedureRef(
        origin,
        context,
        auraRef,
        CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
      )
    : undefined;
  return unit === undefined ? "aura" : battleUnitPresentationName(unit);
}

/** The name of the spell, feature or Stat Block action behind a procedure. */
export function battleProcedureSourceName(
  state: BattleState,
  context: BattleRuntimeContext,
  sourceId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): string | undefined {
  const spell = spellPresentationInvocationForProcedure(
    state,
    context,
    sourceId,
    procedureRef,
  )?.spell;
  if (spell !== undefined) return spell.name;
  return (
    creatureProcedureName(state, context, sourceId, procedureRef) ??
    creatureProcedureName(
      battleWithCreatureInTrueForm(state, sourceId),
      context,
      sourceId,
      procedureRef,
    )
  );
}

function creatureProcedureName(
  state: BattleState,
  context: BattleRuntimeContext,
  sourceId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): string | undefined {
  const source = state.combatants.get(sourceId);
  return isCharacterBattleCreatureState(source)
    ? characterFeatureName(source, context, procedureRef)
    : statBlockProcedureName(state, context, sourceId, procedureRef);
}

/** What a creature started before a spell changed its form keeps its name. */
function battleWithCreatureInTrueForm(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = state.combatants.get(creatureId);
  return creature?.trueForm === undefined
    ? state
    : {
        ...state,
        combatants: new Map(state.combatants).set(
          creatureId,
          creatureInTrueForm(creature),
        ),
      };
}

/**
 * The name of the source behind a use, and for a spell also what this casting
 * spends, so two castings of one spell never read the same.
 */
export function battleUseSourceName(
  { state, context }: BattleRuntimeSession,
  actorId: CombatantId,
  useRef: BattleProcedureExecutionRef,
): string | undefined {
  const name = battleProcedureSourceName(state, context, actorId, useRef);
  const invocation = spellPresentationInvocationForProcedure(
    state,
    context,
    actorId,
    useRef,
  );
  if (
    name === undefined ||
    invocation === undefined ||
    invocation.procedure === "spawnedCompanionLifecycle"
  )
    return name;
  const cost = spellCastingCost(
    supportedSpellInvocationRef(invocation, state.combatants.get(actorId)),
  );
  return cost === undefined ? name : `${name} (${cost})`;
}

/** The item in somebody's hand whose own activation this procedure is, such as a potion. */
export function battleHeldItemDefinitionId(
  { combatants }: BattleState,
  sourceId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): UnitId | undefined {
  const creature = combatants.get(sourceId);
  if (creature === undefined) return undefined;
  const source = creatureInTrueForm(creature);
  if (!isCharacterBattleCreatureState(source)) return undefined;
  const { execution, heldConsumable, heldItemChargePool } = source.origin;
  const kind = characterProcedureBinding(execution, procedureRef)?.procedure
    .kind;
  if (kind === "heldConsumable") return heldConsumable?.definitionId;
  return kind === "heldChargedItem"
    ? heldItemChargePool?.definitionId
    : undefined;
}

function characterFeatureName(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  procedureRef: BattleProcedureExecutionRef,
): string | undefined {
  for (const query of [
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
    DRUID_WILD_SHAPE_PROCEDURE_QUERY,
    BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY,
    MONK_FOCUS_PROCEDURE_QUERY,
  ] as const) {
    const unit = unitForProcedureRef(actor, context, procedureRef, query);
    if (unit !== undefined) return battleUnitPresentationName(unit);
  }
  return undefined;
}

function statBlockProcedureName(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): string | undefined {
  const presentations = statBlockProcedurePresentationsForActor(
    state,
    context,
    actorId,
  );
  if (presentations === null || Result.isFailure(presentations))
    return undefined;
  const presentation = presentations.success.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  return presentation?.kind === "attack"
    ? presentation.name
    : presentation?.label;
}

/** The words of a command that need more than its label, if any. */
function runtimeCommandPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: RuntimeCommandSubject,
): { readonly label: string; readonly summary: string } | undefined {
  if (
    subject.command === "persistentAreaSaveDamageSave" ||
    subject.command === "persistentAreaSaveCompositeSave" ||
    subject.command === "persistentAreaSaveConditionEscapeSave"
  ) {
    return areaReportPresentationText(state, context, subject);
  }
  if (
    subject.command === "reportCreatureTypeWardedAreaOccupants" ||
    subject.command === "creatureTypeWardedAreaCrossingSave"
  ) {
    return wardedAreaPresentationText(state, context, subject);
  }
  if (subject.command === "completeSuggestedActivity") {
    return suggestedActivityPresentationText(state, context, subject);
  }
  return singleCommandPresentationText(state, context, subject);
}

function singleCommandPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: RuntimeCommandSubject,
): { readonly label: string; readonly summary: string } | undefined {
  if (subject.command === "throwWornItemCharges") {
    return wornItemThrowPresentationText(subject);
  }
  if (subject.command === "throwWeaponAsBolt") {
    return weaponBoltPresentationText(subject);
  }
  return subject.command === "fixedCostMovementReplacement"
    ? fixedCostMovementReplacementPresentationText(state, subject)
    : runtimeSpellCommandPresentationText(state, context, subject);
}

/** One throw is offered for each number of charges, so the summary counts them. */
function wornItemThrowPresentationText({
  charges,
  command,
  instanceId,
}: WornItemThrowSubject): { readonly label: string; readonly summary: string } {
  return {
    label: INTRINSIC_RUNTIME_COMMAND_LABELS[command],
    summary: `Throw ${charges} ${Number(charges) === 1 ? "charge" : "charges"} from ${instanceId}.`,
  };
}

/** One bolt is offered for each weapon that has it left, so the summary names it. */
function weaponBoltPresentationText({
  command,
  weaponObjectId,
}: WeaponBoltSubject): {
  readonly label: string;
  readonly summary: string;
} {
  return {
    label: INTRINSIC_RUNTIME_COMMAND_LABELS[command],
    summary: `Throw ${weaponObjectId} as a bolt.`,
  };
}

function statBlockProcedurePresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IntrinsicBattleSubject,
): { readonly label: string; readonly summary: string } | undefined {
  if (!isStatBlockProcedurePresentationSubject(subject)) return undefined;
  const presentations = statBlockProcedurePresentationsForActor(
    state,
    context,
    statBlockProcedureHolderId(subject),
  );
  if (presentations === null || Result.isFailure(presentations)) {
    return undefined;
  }
  const presentation = presentations.success.find(
    (candidate) => candidate.procedureRef === subject.procedureRef,
  );
  return presentation === undefined || presentation.kind === "attack"
    ? undefined
    : {
        label: presentation.label,
        summary:
          subject.tag === "runtimeCommand" && subject.mountId !== undefined
            ? `Have the mount use ${presentation.label}.`
            : `Use ${presentation.label}.`,
      };
}

/** The creature whose Stat Block has the procedure. */
function statBlockProcedureHolderId(
  subject: StatBlockProcedurePresentationSubject,
): CombatantId {
  return "mountId" in subject
    ? (subject.mountId ?? subject.actorId)
    : subject.actorId;
}

type StatBlockProcedurePresentationSubject =
  | Extract<
      IntrinsicBattleSubject,
      { readonly tag: "action"; readonly action: "multiattack" }
    >
  | Extract<
      IntrinsicBattleSubject,
      {
        readonly tag: "bonusAction";
        readonly action: "statBlockActionOption";
      }
    >
  | Extract<
      IntrinsicBattleSubject,
      { readonly command: "takeStatBlockBonusAction" }
    >;

function isStatBlockProcedurePresentationSubject(
  subject: IntrinsicBattleSubject,
): subject is StatBlockProcedurePresentationSubject {
  return (
    (subject.tag === "action" && subject.action === "multiattack") ||
    (subject.tag === "bonusAction" &&
      subject.action === "statBlockActionOption") ||
    (subject.tag === "runtimeCommand" &&
      subject.command === "takeStatBlockBonusAction")
  );
}

type RuntimeCommandSubject = Extract<
  IntrinsicBattleSubject,
  { readonly tag: "runtimeCommand" }
>;

type RuntimeSpellCommandPresentation =
  | { readonly kind: "savingThrow" }
  | { readonly kind: "disperse" }
  | { readonly kind: "leaveArea" }
  | { readonly kind: "removeArea" }
  | { readonly kind: "changeDirection" }
  | { readonly kind: "chooseDirection" }
  | { readonly kind: "directedMove" }
  | { readonly kind: "moveArea" }
  | { readonly kind: "ram" }
  | { readonly kind: "endEffect" }
  | { readonly kind: "prefixOperation"; readonly operation: string }
  | { readonly kind: "suffixOperation"; readonly operation: string };

const RUNTIME_SPELL_COMMAND_PRESENTATIONS = new Map<
  RuntimeCommandSubject["command"],
  RuntimeSpellCommandPresentation
>([
  ["persistentAreaSaveConditionSave", { kind: "savingThrow" }],
  ["directionalPersistentAreaSave", { kind: "savingThrow" }],
  ["movableZoneSave", { kind: "savingThrow" }],
  ["endPersistentAreaSaveDamageForEnvironment", { kind: "disperse" }],
  ["endPersistentAreaTraitForEnvironment", { kind: "disperse" }],
  ["endPersistentAreaSaveConditionEscapeForDeparture", { kind: "leaveArea" }],
  ["persistentAreaSaveDamageExit", { kind: "leaveArea" }],
  [
    "endPersistentAreaSaveConditionEscapeForAreaRemoval",
    { kind: "removeArea" },
  ],
  ["directionalPersistentAreaDirectionChange", { kind: "changeDirection" }],
  ["movableZoneReposition", { kind: "moveArea" }],
  ["movableZoneRam", { kind: "ram" }],
  ["linkedDefenseResistanceDamageShareSeparation", { kind: "endEffect" }],
  [
    "grantedAreaSaveDamageAction",
    { kind: "prefixOperation", operation: "Exhale" },
  ],
  ["executeCompelledGrovel", { kind: "suffixOperation", operation: "Grovel" }],
  ["executeCompelledDrop", { kind: "suffixOperation", operation: "Drop" }],
  [
    "executeCompelledApproach",
    { kind: "suffixOperation", operation: "Approach" },
  ],
  ["executeCompelledFlee", { kind: "suffixOperation", operation: "Flee" }],
  ["designateDirectedMove", { kind: "chooseDirection" }],
  ["executeDirectedMove", { kind: "directedMove" }],
  [
    "controlledVerticalSuspensionAltitudeControl",
    { kind: "suffixOperation", operation: "Altitude Control" },
  ],
]);

function runtimeSpellCommandPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: RuntimeCommandSubject,
): { readonly label: string; readonly summary: string } | undefined {
  const presentation = RUNTIME_SPELL_COMMAND_PRESENTATIONS.get(subject.command);
  if (presentation === undefined) return undefined;
  const source = spellPresentationSourceForRuntimeCommand(
    state,
    context,
    subject,
  );
  if (source === undefined) return undefined;
  const spellName = source.invocation.spell.name;
  const label = Match.value(presentation).pipe(
    Match.discriminatorsExhaustive("kind")({
      savingThrow: () => `${spellName} Saving Throw`,
      disperse: () => `Disperse ${spellName}`,
      leaveArea: () => `Leave ${spellName} Area`,
      removeArea: () => `Remove ${spellName} Area`,
      changeDirection: () => `Change ${spellName} Direction`,
      chooseDirection: () => `Direct ${spellName}`,
      directedMove: () =>
        "route" in subject && subject.route === "nowhereToGo"
          ? `${spellName}: Nowhere to Go`
          : `${spellName}: Directed Move`,
      moveArea: () => `Move ${spellName}`,
      ram: () => `Ram with ${spellName}`,
      endEffect: () => `End ${spellName}`,
      prefixOperation: ({ operation }) => `${operation} ${spellName}`,
      suffixOperation: ({ operation }) => `${spellName}: ${operation}`,
    }),
  );
  const areaId = runtimeCommandAreaId(subject);
  return {
    label,
    // The id the table gave the area tells two castings of one spell apart.
    summary: Match.value(presentation.kind).pipe(
      Match.when("disperse", () => dispersalSummary(state, spellName, areaId)),
      Match.when("moveArea", () => `Use ${label} (${areaId}).`),
      Match.orElse(() => `Use ${label}.`),
    ),
  };
}

function dispersalSummary(
  state: BattleState,
  spellName: string,
  areaId: BattleAreaId | undefined,
): string {
  const area = `the area of ${spellName} (${areaId})`;
  return activeSpellEffectForAreaId(state, areaId)?.kind ===
    "magicalDarknessPointOrigin"
    ? `Report that a spell's sunlight now reaches ${area}, which dispels it.`
    : `Report that ${area} was dispersed.`;
}

/**
 * The text of the report that a creature did what a spell suggested to it. It
 * names the creature and the caster, since two casters can each have a creature
 * under the same spell.
 */
function suggestedActivityPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: Extract<
    RuntimeCommandSubject,
    { readonly command: "completeSuggestedActivity" }
  >,
): { readonly label: string; readonly summary: string } | undefined {
  const effect = spellActiveEffectInBattle(state, subject.effectRef);
  if (effect === undefined) return undefined;
  const spell =
    spellPresentationSourceForRuntimeCommand(state, context, subject)
      ?.invocation.spell.name ?? "a Spell";
  const creature = subject.targetId;
  return {
    label: `${creature} Completes the Activity of ${spell}`,
    summary: `Report that ${creature} has done what ${effect.sourceCombatantId} suggested to it with ${spell}. The spell ends.`,
  };
}

function areaReportMoment(subject: PersistentAreaReportSubject) {
  return "trigger" in subject
    ? subject.trigger
    : subject.areaMembershipTrigger.kind;
}

/**
 * The text of a report about a standing area. Some hosts see nothing of an act
 * but its text, so it names the creature and says when the report applies.
 */
function areaReportPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: PersistentAreaReportSubject,
): { readonly label: string; readonly summary: string } {
  const invocation = spellPresentationSourceForRuntimeCommand(
    state,
    context,
    subject,
  )?.invocation;
  const spell = invocation?.spell.name ?? "a Spell Area";
  const creature = subject.actorId;
  // Entering a wall means the wall itself; one side also reaches a creature
  // that ends its turn near it (ASSUMPTIONS.md A152).
  const wallReachFeet =
    invocation?.procedure === "persistentAreaSaveDamage" &&
    invocation.targeting.kind === "pointOriginWall"
      ? invocation.targeting.damagingSideReachFeet
      : null;
  // The id the table gave the area tells two castings of one spell apart.
  const casting = `${spell} (${runtimeCommandAreaId(subject)})`;
  const area =
    wallReachFeet === null ? `the area of ${casting}` : `${casting} itself`;
  const entry = {
    label: `${creature} Enters ${spell}`,
    summary: `Report that ${creature} entered ${area} for the first time this turn, by its own move or another's.`,
  };
  const turnStart = {
    label: `${creature} Starts Its Turn in ${spell}`,
    summary: `Report that ${creature} started this turn in ${area}.`,
  };
  const onlyEnemies = "Only an enemy of its caster is affected.";
  return Match.value(areaReportMoment(subject)).pipe(
    Match.when("appearsInArea", () => ({
      label: `${spell} Appears on ${creature}`,
      summary: `Report that ${creature} was in ${area} when it appeared this turn.`,
    })),
    Match.when("areaMovesIntoSpace", () => ({
      label: `${spell} Moves onto ${creature}`,
      summary: `Report that ${area} moved into the space of ${creature} this turn.`,
    })),
    Match.whenOr("firstEntryOnTurn", "entersArea", () => entry),
    Match.whenOr("turnStartInArea", "startsTurnInArea", () => turnStart),
    Match.when("enemyFirstEntryOnTurn", () => ({
      ...entry,
      summary: `${entry.summary} ${onlyEnemies}`,
    })),
    Match.when("turnEndInArea", () => ({
      label: `${creature} Ends Its Turn in ${spell}`,
      summary: `Report, before ending the turn, that ${creature} ends it in ${area}${wallReachFeet === null ? "" : ` or within ${wallReachFeet} feet of its damaging side`}.`,
    })),
    Match.when("enemyTurnStartInArea", () => ({
      ...turnStart,
      summary: `${turnStart.summary} ${onlyEnemies}`,
    })),
    Match.exhaustive,
  );
}

/** The text of a ward's two acts, which names the ward and who crosses it. */
function wardedAreaPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: Extract<
    RuntimeCommandSubject,
    {
      readonly command:
        | "reportCreatureTypeWardedAreaOccupants"
        | "creatureTypeWardedAreaCrossingSave";
    }
  >,
): { readonly label: string; readonly summary: string } | undefined {
  const ward = activeSpellEffectForRuntimeCommand(state, subject);
  const spell = spellPresentationSourceForRuntimeCommand(
    state,
    context,
    subject,
  )?.invocation.spell.name;
  if (ward?.kind !== "creatureTypeWardedArea" || spell === undefined) {
    return undefined;
  }
  // The id the table gave the area tells two castings of one spell apart.
  const casting = `${spell} (${ward.areaId})`;
  if (subject.command === "creatureTypeWardedAreaCrossingSave") {
    return {
      label: `${subject.actorId} Crosses ${spell} by Magic`,
      summary: `Resolve the saving throw ${subject.actorId} makes before it teleports or travels between planes across the edge of ${casting}.`,
    };
  }
  const { insideIds } = subject;
  // The table moves the creatures, so it has to know whom the ward stops.
  const barred = `Creatures of type ${ward.creatureTypes.join(", ")} can't willingly walk ${ward.direction === "keepsOut" ? "in" : "out"}, but can be pushed.`;
  return {
    label: `Report Creatures in ${spell}`,
    summary: `Report every creature inside ${casting}, whatever its type. ${barred} Last report: ${insideIds.length === 0 ? "none" : insideIds.join(", ")}.`,
  };
}

function spellPresentationSourceForRuntimeCommand(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: RuntimeCommandSubject,
) {
  const effect = activeSpellEffectForRuntimeCommand(state, subject);
  if (
    effect === undefined ||
    !("sourceCombatantId" in effect) ||
    !("sourceProcedureRef" in effect)
  ) {
    return undefined;
  }
  return spellPresentationSourceForProcedure(
    state,
    context,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
  );
}

function activeSpellEffectForRuntimeCommand(
  state: BattleState,
  subject: RuntimeCommandSubject,
): BattleActiveEffect | undefined {
  const effect = activeSpellEffectForExecutionRef(
    state,
    runtimeCommandEffectRef(subject),
  );
  return (
    effect ?? activeSpellEffectForAreaId(state, runtimeCommandAreaId(subject))
  );
}

function runtimeCommandEffectRef(
  subject: RuntimeCommandSubject,
): BattleActiveEffect["effectRef"] | undefined {
  if ("effectRef" in subject) return subject.effectRef;
  return "areaMembershipTrigger" in subject
    ? subject.areaMembershipTrigger.effectRef
    : undefined;
}

function activeSpellEffectForExecutionRef(
  state: BattleState,
  effectRef: BattleActiveEffect["effectRef"] | undefined,
): BattleActiveEffect | undefined {
  if (effectRef === undefined) return undefined;
  for (const combatant of state.combatants.values()) {
    const effect = spellActiveEffectForExecutionRef(
      combatant.activeEffects,
      effectRef,
    );
    if (effect !== undefined) return effect;
  }
  return undefined;
}

function runtimeCommandAreaId(
  subject: RuntimeCommandSubject,
): BattleAreaId | undefined {
  if ("areaId" in subject) return subject.areaId;
  return "areaMembershipTrigger" in subject
    ? subject.areaMembershipTrigger.areaId
    : undefined;
}

function activeSpellEffectForAreaId(
  state: BattleState,
  areaId: BattleAreaId | undefined,
): BattleActiveEffect | undefined {
  if (areaId === undefined) return undefined;
  for (const combatant of state.combatants.values()) {
    const effect = combatant.activeEffects.find(
      (candidate) => "areaId" in candidate && candidate.areaId === areaId,
    );
    if (effect !== undefined) return effect;
  }
  return undefined;
}

type EscapeSpellRestraintSubject = Extract<
  IntrinsicBattleSubject,
  { readonly tag: "action"; readonly action: "escapeSpellRestraint" }
>;

function escapeSpellRestraintPresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: EscapeSpellRestraintSubject,
): { readonly label: string; readonly summary: string } | undefined {
  const effect = spellActiveEffectInBattle(state, subject.effectRef);
  if (effect === undefined || !("sourceProcedureRef" in effect)) {
    return undefined;
  }
  const source = spellPresentationSourceForProcedure(
    state,
    context,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
  );
  if (source === undefined) return undefined;
  const help = subject.actorId !== subject.targetId;
  const label = `${help ? "Help escape" : "Escape"} ${source.invocation.spell.name}`;
  return {
    label,
    summary: help
      ? `Use an action while within reach of the target to attempt to end ${source.invocation.spell.name}.`
      : `Use an action to attempt to end ${source.invocation.spell.name}.`,
  };
}

type IllusoryImageSubject = Extract<
  IntrinsicBattleSubject,
  | { readonly tag: "action"; readonly action: "studyIllusoryImage" }
  | {
      readonly tag: "runtimeCommand";
      readonly command: "moveIllusoryImage" | "reportIllusoryImageDiscerners";
    }
>;

function isIllusoryImageSubject(
  subject: IntrinsicBattleSubject,
): subject is IllusoryImageSubject {
  return subject.tag === "action"
    ? subject.action === "studyIllusoryImage"
    : subject.tag === "runtimeCommand" &&
        (subject.command === "moveIllusoryImage" ||
          subject.command === "reportIllusoryImageDiscerners");
}

function imageName(
  state: BattleState,
  context: BattleRuntimeContext,
  image: ReturnType<typeof illusoryImages>[number],
): string {
  return (
    spellPresentationSourceForProcedure(
      state,
      context,
      image.sourceCombatantId,
      image.sourceProcedureRef,
    )?.invocation.spell.name ?? "Image"
  );
}

/**
 * The text of what a creature does with an image. A caster can keep up several,
 * so it says which: whose it is, and the id the table gave its area.
 */
function illusoryImagePresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: IllusoryImageSubject,
): { readonly label: string; readonly summary: string } {
  const image = illusoryImages(state).find(
    ({ effectRef }) => effectRef === subject.effectRef,
  );
  const spell =
    image === undefined ? "Image" : imageName(state, context, image);
  if (subject.tag === "action") {
    return {
      label: `See Through ${spell}`,
      summary: `Study ${spell} (${image?.areaId}) of ${subject.effectOwnerId} to discern that it is an illusion.`,
    };
  }
  return subject.command === "moveIllusoryImage"
    ? {
        label: `Move ${spell}`,
        summary: `Use a Magic action to move ${spell} (${subject.areaId}) to another spot within ${image?.rangeFeet} feet of you.`,
      }
    : {
        label: `Report Who Sees Through ${spell}`,
        summary: `Report the creatures to which physical interaction reveals that ${spell} (${image?.areaId}) of ${subject.effectOwnerId} is an illusion. Last report: ${reportedCreatures(subject.discernedByIds)}.`,
      };
}

type FixedCostMovementReplacementSubject = Extract<
  IntrinsicBattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "fixedCostMovementReplacement";
  }
>;

function fixedCostMovementReplacementPresentationText(
  state: BattleState,
  subject: FixedCostMovementReplacementSubject,
): { readonly label: string; readonly summary: string } | undefined {
  const actor = state.combatants.get(subject.actorId);
  const effect = spellActiveEffectForExecutionRef(
    actor?.activeEffects ?? [],
    subject.effectRef,
  );
  if (effect?.kind !== "fixedCostMovementReplacement") return undefined;
  const boundEffect = boundFixedCostMovementReplacementEffect(state, effect);
  if (boundEffect === undefined) return undefined;
  return {
    label: "Jump",
    summary: `Spend ${boundEffect.movementCostFeet} feet of Movement to jump up to ${maxFixedCostMovementReplacementDistanceFeet(state, subject.actorId, boundEffect)} feet using table-supplied landing facts.`,
  };
}

function spellActiveEffectInBattle(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
): ReplayAddressableActiveEffect | undefined {
  for (const combatant of state.combatants.values()) {
    const effect = spellActiveEffectForExecutionRef(
      combatant.activeEffects,
      effectRef,
    );
    if (effect !== undefined) return effect;
  }
  return undefined;
}

const INTRINSIC_ACTION_LABELS = {
  attack: "Attack",
  dash: "Dash",
  disengage: "Disengage",
  dodge: "Dodge",
  helpAttack: "Help",
  helpAbilityCheck: "Help (Ability Check)",
  hide: "Hide",
  multiattack: "Multiattack",
  ready: "Ready",
  search: "Search",
  grapple: "Unarmed Strike (Grapple)",
  shove: "Unarmed Strike (Shove)",
  escapeGrapple: "Escape Grapple",
  escapeSpellRestraint: "Escape Spell Restraint",
  shakeAwakeFromStagedCondition: "Shake Awake",
  shakeAwakeFromAreaControl: "Shake Awake",
  stanchWound: "Stanch Wound",
  studyPhantasm: "See Through Phantasm",
  studyIllusoryImage: "See Through Image",
  detachCreature: "Detach Monster",
  extinguishFire: "Extinguish Fire",
  endMistCloudForm: "End Misty Form",
  rollEnclosingBarrier: "Roll Enclosing Barrier",
} as const satisfies Record<
  Extract<BattleSubject, { readonly tag: "action" }>["action"],
  string
>;

const INTRINSIC_RUNTIME_COMMAND_LABELS = {
  startTurn: "Start Turn",
  endTurn: "End Turn",
  endConcentration: "End Concentration",
  endOngoingFeature: "End Feature",
  endMistCloudFormWithBonusAction: "End Misty Form (Bonus Action)",
  startSpellCasting: "Start Casting",
  continueSpellCasting: "Continue Casting",
  move: "Move",
  standFromProne: "Stand",
  detachFromCreature: "Detach",
  dropProne: "Drop Prone",
  mountCreature: "Mount",
  dismount: "Dismount",
  moveMount: "Move Mount",
  directMount: "Direct Mount",
  standMountFromProne: "Stand Mount Up",
  saveToStayMounted: "Stay Mounted Saving Throw",
  takeStatBlockBonusAction: "Bonus Action",
  shareRegainedHitPoints: "Share Regained Hit Points",
  escapeGrappleWithMovement: "Escape Grapple with Movement",
  interactWithObject: "Interact with an Object",
  pickUpHeldWeapon: "Pick Up Weapon",
  pickUpWeaponToCarry: "Pick Up Weapon to Carry",
  changeWeaponAfterAttack: "Equip or Unequip Weapon",
  consumeHeldPotion: "Use Held Potion",
  activateHeldItemCharge: "Activate Held Magic Item",
  throwWornItemCharges: "Throw Worn Item's Charges",
  throwWeaponAsBolt: "Throw Weapon as a Bolt",
  rollHeldItemDestruction: "Roll for the Item's Last Charge",
  changeWeaponGrip: "Change Grip",
  exchangeSpellSlotForFeatureUse: "Expend a Spell Slot to Regain a Use",
  releaseReadiedSpell: "Release Readied Spell",
  releaseReadiedMovement: "Release Readied Movement",
  reportReadyTrigger: "Report Ready Trigger",
  reportEmanationAuraMembers: "Report Aura Members",
  reportLightExposure: "Report Light Exposure",
  reportCreatureTypeWardedAreaOccupants: "Report Creatures in Warded Area",
  creatureTypeWardedAreaCrossingSave: "Crossing Saving Throw",
  reportSoundlessAreaOccupants: "Report Creatures in the Soundless Area",
  reportIllusoryImageDiscerners: "Report Who Sees Through an Image",
  releaseReadiedAction: "Release Readied Action",
  releaseReadiedAttack: "Release Readied Attack",
  castTriggeredReactionSpell: "Cast Reaction Spell",
  releaseGrapple: "Release Grapple",
  opportunityAttack: "Opportunity Attack",
  retaliationAttack: "Retaliation Attack",
  retaliationDamage: "Reaction Damage",
  persistentAreaSaveConditionSave: "Area Saving Throw",
  persistentAreaSaveConditionEscapeSave: "Area Saving Throw",
  persistentAreaSaveCompositeSave: "Area Saving Throw",
  persistentAreaSaveDamageSave: "Area Saving Throw",
  endPersistentAreaSaveDamageForEnvironment: "Disperse Area",
  endPersistentAreaSaveConditionEscapeForDeparture: "Leave Area",
  endPersistentAreaSaveConditionEscapeForAreaRemoval: "Remove Area",
  directionalPersistentAreaSave: "Area Saving Throw",
  directionalPersistentAreaDirectionChange: "Change Area Direction",
  movableZoneSave: "Movable Zone Saving Throw",
  persistentAreaSaveDamageExit: "Leave Area",
  movableZoneReposition: "Move Movable Zone",
  movableZoneRam: "Ram with Movable Zone",
  releaseSpellCreatedHeldObject: "Release spell-created held object",
  protectionRelevantEffectSave: "Protection Saving Throw",
  creatureTypeProtectionConditionAttempt: "Protected Condition Attempt",
  creatureTypeProtectionPossessionAttempt: "Protected Possession Attempt",
  endPersistentAreaTraitForEnvironment: "Disperse Area",
  endBurningForEnvironment: "Fire Goes Out",
  dealPhantasmDamage: "Phantasm Deals Damage",
  orderSummonedCreatures: "Order Your Creatures",
  moveIllusoryImage: "Move Image",
  endAttachment: "Attached Monster Comes Off",
  linkedDefenseResistanceDamageShareSeparation: "End Linked Effect",
  completeSuggestedActivity: "Suggested Activity Completed",
  fixedCostMovementReplacement: "Jump",
  grantedAreaSaveDamageAction: "Use Granted Area Effect",
  replaceSelfTransformationMode: "Replace Self Transformation Mode",
  executeCompelledGrovel: "Grovel",
  executeCompelledDrop: "Drop",
  executeCompelledApproach: "Approach",
  executeCompelledFlee: "Flee",
  designateDirectedMove: "Choose Movement Direction",
  executeDirectedMove: "Directed Move",
  controlledVerticalSuspensionAltitudeControl: "Altitude Control",
  resolveFallDamageLanding: "Resolve the fall landing",
  resolveGrantedFlightEnd: "Resolve the end of a granted Fly Speed",
  resolveMeleeHitRetaliatoryDamage: "Resolve the damage dealt back for a hit",
  creatureFalls: "Fall",
} as const satisfies Record<
  Extract<BattleSubject, { readonly tag: "runtimeCommand" }>["command"],
  string
>;

function intrinsicActPresentationLabel(
  state: BattleState,
  subject: IntrinsicBattleSubject,
): string {
  return Match.value(subject).pipe(
    byTag("action", (value) =>
      value.action === "escapeGrapple"
        ? `${INTRINSIC_ACTION_LABELS.escapeGrapple} (${ESCAPE_GRAPPLE_SKILL_NAMES[value.skill]})`
        : INTRINSIC_ACTION_LABELS[value.action],
    ),
    byTag("runtimeCommand", (value) =>
      value.command === "directMount"
        ? `${INTRINSIC_RUNTIME_COMMAND_LABELS.directMount}: ${INTRINSIC_ACTION_LABELS[value.mountAction]}`
        : INTRINSIC_RUNTIME_COMMAND_LABELS[value.command],
    ),
    byTag("bonusAction", (value) =>
      value.action === "offHandAttack"
        ? "Light Property Bonus Action Attack"
        : value.action === "martialArtsUnarmedStrike"
          ? `Martial Arts Bonus ${unarmedStrikePresentationName(state, value.actorId, value.attackDamageType)}`
          : "Bonus Action",
    ),
    byTag("companionLifecycle", (value) =>
      value.action === "reappear"
        ? "Reappear Familiar"
        : value.action === "temporarilyDismiss"
          ? "Dismiss Familiar"
          : "Dismiss Familiar Forever",
    ),
    byTag("spawnedCompanionSharedSenses", () => "Share Familiar Senses"),
    byTag("companionAttack", () => "Pact Familiar Attack"),
    byTag("attackActionOffHandAttack", () => "Nick Extra Attack"),
    byTag(
      "monkFocusFlurryOfBlowsStrike",
      (value) =>
        `Flurry of Blows ${unarmedStrikePresentationName(state, value.actorId, value.attackDamageType)}`,
    ),
    Match.exhaustive,
  );
}

function presentedSpellProcedureJoin(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  subject: Extract<
    CharacterProcedureBattleSubject,
    {
      readonly tag:
        | "actionSpell"
        | "bonusActionSpell"
        | "bonusActionDashSpell"
        | "spawnedCompanionTouchSpellProxy";
    }
  >,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  if (subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon") {
    return presentedSiphoningSpellRepeat(state, context, subject);
  }
  const procedureRef = subject.procedureRef;
  const invocation = spellPresentationInvocationForProcedure(
    state,
    context,
    actorId,
    procedureRef,
  );
  if (invocation === undefined) return undefined;
  if (invocation.procedure === "spawnedCompanionLifecycle") return undefined;
  const presentationText = spellProcedurePresentationText(
    state,
    context,
    invocation,
    subject,
  );
  if (presentationText === undefined) return undefined;
  return {
    ...presentationText,
    presentation: {
      kind: "spell",
      procedureRef,
      invocation: supportedSpellInvocationRef(
        invocation,
        state.combatants.get(actorId),
      ),
    },
  };
}

function presentedSiphoningSpellRepeat(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: Extract<
    CharacterProcedureBattleSubject,
    { readonly tag: "actionSpell" }
  >,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  const actor = state.combatants.get(subject.actorId);
  const effectSource = spellEffectProcedureSource(subject.procedureRef);
  if (actor === undefined || effectSource === undefined) return undefined;
  const execution = creatureSpellProcedure(actor, subject.procedureRef);
  if (
    execution === undefined ||
    !spellAttackHasSiphoningRepeat(execution) ||
    execution.access.tag !== "spellEffect"
  )
    return undefined;
  const cast = spellPresentationSourceForProcedure(
    state,
    context,
    subject.actorId,
    effectSource.sourceProcedureRef,
  );
  if (cast === undefined || !spellAttackHasSiphoningRepeat(cast.invocation))
    return undefined;
  const spell = cast.invocation.spell;
  return {
    label: `${spell.name} attack`,
    summary: `Repeat the ${spell.name} attack with a Magic action.`,
    presentation: {
      kind: "spell",
      procedureRef: subject.procedureRef,
      invocation: spellEffectInvocationRef(
        spell.id,
        subject.actorId,
        "spellSiphoningAttack",
      ),
    },
  };
}

function procedurePresentationJoin(
  state: BattleState,
  context: BattleRuntimeContext,
  subject: CharacterProcedureBattleSubject,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  const actor = state.combatants.get(subject.actorId);
  if (actor === undefined) return undefined;
  const procedureRef = subject.procedureRef;
  if (isPresentedSpellProcedureSubject(subject)) {
    return presentedSpellProcedureJoin(
      state,
      context,
      actor.combatantId,
      subject,
    );
  }
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  if (subject.tag === "druidWildShape" && subject.action === "assumeForm") {
    return druidWildShapeFormPresentationJoin(actor, context, subject);
  }
  if (
    subject.tag === "bonusActionStandardAction" &&
    subject.sourceEffectRef !== undefined
  ) {
    const source = spellPresentationSourceForProcedure(
      state,
      context,
      actor.combatantId,
      procedureRef,
    );
    if (source === undefined) return undefined;
    const invocation = source.invocation;
    if (invocation.procedure === "spawnedCompanionLifecycle") return undefined;
    const actionName = alternateActionPresentationName(subject.action);
    return {
      label: invocation.spell.name,
      summary: `${actionName} as a Bonus Action.`,
      presentation: {
        kind: "spell",
        procedureRef,
        invocation: supportedSpellInvocationRef(invocation, actor),
      },
    };
  }
  const query =
    subject.tag === "druidWildShape"
      ? DRUID_WILD_SHAPE_PROCEDURE_QUERY
      : subject.tag === "bonusActionStandardAction"
        ? BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY
        : subject.tag === "monkFocusOption"
          ? MONK_FOCUS_PROCEDURE_QUERY
          : CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY;
  const unit = unitForProcedureRef(actor, context, procedureRef, query);
  if (unit === undefined) return undefined;
  const name = battleUnitPresentationName(unit);
  const presentation: Extract<
    BattleActPresentation,
    { readonly kind: "unit" }
  > = {
    kind: "unit",
    procedureRef,
    unitId: unit.id,
  };
  if (subject.tag === "monkFocusOption") {
    if (subject.option === "flurryOfBlows") {
      const focus = monkFocusResourceForActor(
        state,
        subject.actorId,
        procedureRef,
      );
      if (focus === null) return undefined;
      const count = monkFocusFlurryOfBlowsStrikeCount(focus);
      return {
        label: `${name}: Flurry of Blows`,
        summary: `Spend 1 Focus Point and a Bonus Action to gain ${count} follow-up Unarmed Strike actions. Each strike is resolved separately.`,
        presentation,
      };
    }
    if (subject.option === "patientDefense") {
      return subject.mode === "freeDisengage"
        ? {
            label: `${name}: Disengage`,
            summary: "Take the Disengage action as a Bonus Action.",
            presentation,
          }
        : {
            label: `${name}: Disengage and Dodge`,
            summary:
              "Spend 1 Focus Point and a Bonus Action to take the Disengage and Dodge actions.",
            presentation,
          };
    }
    return subject.mode === "freeDash"
      ? {
          label: `${name}: Dash`,
          summary: "Take the Dash action as a Bonus Action.",
          presentation,
        }
      : {
          label: `${name}: Disengage and Dash`,
          summary:
            "Spend 1 Focus Point and a Bonus Action to take the Disengage and Dash actions.",
          presentation,
        };
  }
  if (subject.tag === "bonusActionStandardAction") {
    const actionName = alternateActionPresentationName(subject.action);
    return {
      label: `${name}: ${actionName}`,
      summary: `${actionName} as a Bonus Action.`,
      presentation,
    };
  }
  return { ...unitActText(actor, subject, name), presentation };
}

/** Its name, and for Giant Ancestry's Cloud's Jaunt the benefit's name too (Giant Ancestry: Cloud's Jaunt). */
function unitActText(
  actor: CharacterBattleCreatureState,
  subject: CharacterProcedureBattleSubject,
  name: string,
): { readonly label: string; readonly summary: string } {
  const procedure = characterProcedureBinding(
    actor.origin.execution,
    subject.procedureRef,
  )?.procedure;
  return procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "giantAncestryTeleport"
    ? {
        label: `${name}: ${procedure.execution.name}`,
        summary: `Teleport up to ${procedure.execution.maxDistanceFeet} feet with ${procedure.execution.name} as a Bonus Action.`,
      }
    : { label: name, summary: unitActSummary(actor, subject, name) };
}

/**
 * What the act of a Unit's procedure does, as far as its name doesn't say it.
 * One that starts the Attack action (ASSUMPTIONS A186) says so, which also sets
 * it apart from the act that ends the feature.
 */
function unitActSummary(
  actor: CharacterBattleCreatureState,
  subject: CharacterProcedureBattleSubject,
  name: string,
): string {
  if (subject.tag === "unitFeatureHeldWeaponActivation")
    return `Start the Attack action with ${name}.`;
  const procedure = characterProcedureBinding(
    actor.origin.execution,
    subject.procedureRef,
  )?.procedure;
  const grant =
    procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "ongoingFeature"
      ? senseGrantSummary(procedure.execution)
      : undefined;
  return grant ?? `Use ${name}.`;
}

/** A round is about 6 seconds (SRD 5.2.1 playing-the-game.md). */
const ROUNDS_PER_MINUTE = 10;

/**
 * What a feature that grants a sense gives, and what the table judges: no
 * question of a battle uses a granted Tremorsense yet.
 */
function senseGrantSummary({
  lifecycle,
  senseGrants,
}: {
  readonly lifecycle: OngoingFeatureLifecycleProfile;
  readonly senseGrants?: readonly OngoingFeatureSenseGrant[];
}): string | undefined {
  const grant = senseGrants?.[0];
  if (grant === undefined || lifecycle.kind !== "fixedDuration")
    return undefined;
  const contact =
    grant.requiresContactWith === undefined
      ? ""
      : `, while on or touching ${grant.requiresContactWith}`;
  return `Gain Tremorsense with a range of ${grant.rangeFeet} feet for ${lifecycle.maximumDurationRounds / ROUNDS_PER_MINUTE} minutes${contact}. It isn't sight, and no question in a Battle uses it yet: the table judges which creatures touching the same surface it pinpoints.`;
}

function isPresentedSpellProcedureSubject(
  subject: CharacterProcedureBattleSubject,
): subject is Extract<
  CharacterProcedureBattleSubject,
  {
    readonly tag:
      | "actionSpell"
      | "bonusActionSpell"
      | "bonusActionDashSpell"
      | "spawnedCompanionTouchSpellProxy";
  }
> {
  return (
    subject.tag === "actionSpell" ||
    subject.tag === "bonusActionSpell" ||
    subject.tag === "bonusActionDashSpell" ||
    subject.tag === "spawnedCompanionTouchSpellProxy"
  );
}

function druidWildShapeFormPresentationForScope(
  context: BattleRuntimeContext,
  actorId: CombatantId,
  scopeRef: BattleStatBlockExecutionScopeRef,
): BattleStatBlockPresentationSource | undefined {
  return context.characters
    .get(actorId)
    ?.druidWildShapeFormPresentations?.get(scopeRef);
}

function druidWildShapeFormPresentationJoin(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  subject: Extract<
    CharacterProcedureBattleSubject,
    { readonly tag: "druidWildShape"; readonly action: "assumeForm" }
  >,
): Pick<AvailableBattleAct, "label" | "summary" | "presentation"> | undefined {
  const procedureRef = subject.procedureRef;
  const form = actor.origin.druidWildShapeAvailableForms?.find(
    (candidate) => candidate.execution.scopeRef === subject.formExecutionRef,
  );
  const unit = unitForProcedureRef(
    actor,
    context,
    procedureRef,
    DRUID_WILD_SHAPE_PROCEDURE_QUERY,
  );
  if (form === undefined || unit === undefined) return undefined;
  const formPresentation = druidWildShapeFormPresentationForScope(
    context,
    actor.combatantId,
    form.execution.scopeRef,
  );
  if (formPresentation === undefined) return undefined;
  const label = `${battleUnitPresentationName(unit)}: ${formPresentation.displayName}`;
  return {
    label,
    summary: `Use ${label}.`,
    presentation: {
      kind: "druidWildShapeForm",
      procedureRef,
      formExecutionRef: subject.formExecutionRef,
      unitId: unit.id,
      formStatBlockId: form.statBlock.id,
    },
  };
}

function spellProcedurePresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  invocation: AuthoredSelectedSpellInvocation,
  subject: Extract<
    CharacterProcedureBattleSubject,
    {
      readonly tag:
        | "actionSpell"
        | "bonusActionSpell"
        | "bonusActionDashSpell"
        | "spawnedCompanionTouchSpellProxy";
    }
  >,
): { readonly label: string; readonly summary: string } | undefined {
  return subject.tag === "spawnedCompanionTouchSpellProxy"
    ? spawnedCompanionDeliveryPresentationText(invocation)
    : directSpellProcedurePresentationText(state, context, invocation, subject);
}

function selectedSpellPresentationName(
  invocation: AuthoredSelectedSpellInvocation,
): string {
  return invocation.procedure === "movableLightManifestation" &&
    invocation.operation === "create" &&
    invocation.access.tag === "statBlockCantrip"
    ? `${invocation.spell.name} (${invocation.form === "separateLights" ? "separate lights" : "combined Medium form"})`
    : invocation.spell.name;
}

function directSpellProcedurePresentationText(
  state: BattleState,
  context: BattleRuntimeContext,
  invocation: AuthoredSelectedSpellInvocation,
  subject: Extract<
    CharacterProcedureBattleSubject,
    {
      readonly tag: "actionSpell" | "bonusActionSpell" | "bonusActionDashSpell";
    }
  >,
): { readonly label: string; readonly summary: string } | undefined {
  const spellName = selectedSpellPresentationName(invocation);
  if (subject.tag === "actionSpell" && subject.mode.tag === "ready") {
    const label = `Ready ${spellName}`;
    return {
      label,
      summary: `${label} for ${readiedSpellTriggerPresentationName(subject.mode.trigger)}.`,
    };
  }
  if (
    (invocation.procedure === "spatialMeleeSpellAttackProxy" &&
      invocation.operation === "repositionAndAttack") ||
    invocation.procedure === "spellCreatedHeldObjectAttack"
  ) {
    const label = `${spellName} attack`;
    return { label, summary: `Make the ${label}.` };
  }
  if (invocation.procedure === "spellHostedWeaponAttack") {
    const weaponName = attackActionOptionPresentationName(
      state,
      context,
      subject.actorId,
      invocation.componentWeapon.attack,
    );
    if (Result.isFailure(weaponName)) return undefined;
    return {
      label: `${spellName} (${weaponName.success})`,
      summary: `Cast ${spellName} as a cantrip using ${weaponName.success}.`,
    };
  }
  if (invocation.procedure === "spellCreatedHeldObjectReEvoke") {
    const label = `Re-evoke ${spellName}`;
    return { label, summary: `${label}.` };
  }
  if (
    invocation.procedure === "markedDamageRider" &&
    invocation.action === "transfer"
  ) {
    const label = `Transfer ${spellName}`;
    return { label, summary: `${label} to a new target.` };
  }
  if (subject.tag === "bonusActionDashSpell") {
    return {
      label: spellName,
      summary: `Use ${spellName} and Dash.`,
    };
  }
  if (subject.metamagic !== undefined) {
    const metamagic = subject.metamagic
      .map(metamagicSelectionPresentationName)
      .join(" and ");
    return {
      label: `${spellName} — ${metamagic}`,
      summary: `Use ${spellName} with ${metamagic}.`,
    };
  }
  return {
    label: spellName,
    summary: `Use ${spellName}.`,
  };
}

function spawnedCompanionDeliveryPresentationText(
  invocation: AuthoredSelectedSpellInvocation,
): { readonly label: string; readonly summary: string } {
  const label = `Familiar Delivery: ${invocation.spell.name}`;
  return {
    label,
    summary: `Deliver ${invocation.spell.name} through the selected familiar.`,
  };
}

function metamagicSelectionPresentationName(
  selection: NonNullable<
    Extract<
      CharacterProcedureBattleSubject,
      { readonly tag: "actionSpell" }
    >["metamagic"]
  >[number],
): string {
  return Match.value(selection).pipe(
    Match.when(
      { effectKind: "saving_throw_protection" },
      () => "Careful Spell",
    ),
    Match.when({ effectKind: "spell_range_increase" }, () => "Distant Spell"),
    Match.when({ effectKind: "damage_dice_reroll" }, () => "Empowered Spell"),
    Match.when(
      { effectKind: "duration_extension_and_concentration_save_advantage" },
      () => "Extended Spell",
    ),
    Match.when(
      { effectKind: "saving_throw_disadvantage" },
      () => "Heightened Spell",
    ),
    Match.when(
      {
        effectKind: "action_casting_time_to_bonus_action_with_spell_turn_limit",
      },
      () => "Quickened Spell",
    ),
    Match.when(
      { effectKind: "missed_spell_attack_reroll" },
      () => "Seeking Spell",
    ),
    Match.when({ effectKind: "component_suppression" }, () => "Subtle Spell"),
    Match.when(
      { effectKind: "damage_type_substitution" },
      ({ targetDamageType }) => `Transmuted Spell (${targetDamageType})`,
    ),
    Match.when(
      { effectKind: "effective_spell_level_increase_for_extra_target" },
      () => "Twinned Spell",
    ),
    Match.exhaustive,
  );
}

function readiedSpellTriggerPresentationName(
  trigger: "attackHit" | "spellCast" | "saveFailed" | "afterDamage",
): string {
  return Match.value(trigger).pipe(
    Match.when("attackHit", () => "an attack hit"),
    Match.when("spellCast", () => "a spell cast"),
    Match.when("saveFailed", () => "a failed save"),
    Match.when("afterDamage", () => "damage"),
    Match.exhaustive,
  );
}

function alternateActionPresentationName(
  action: "dash" | "disengage" | "hide",
): string {
  return Match.value(action).pipe(
    Match.when("dash", () => "Dash"),
    Match.when("disengage", () => "Disengage"),
    Match.when("hide", () => "Hide"),
    Match.exhaustive,
  );
}

function battleUnitPresentationName(unit: BattleUnitRef["unit"]): string {
  return "syntheticLabel" in unit ? unit.syntheticLabel : unit.name;
}

function spellPresentationSourceForProcedure(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
) {
  const creature = state.combatants.get(actorId);
  if (creature === undefined) return undefined;
  // Only its true form casts spells, and those it cast go on.
  const actor = creatureInTrueForm(creature);
  if (isCharacterBattleCreatureState(actor))
    return spellPresentationSourceForCharacter(actor, context, procedureRef);
  const execution = creatureSpellProcedure(actor, procedureRef);
  if (execution === undefined) return undefined;
  const matches = context.statBlocks
    .get(actorId)
    ?.spellPresentationSources.filter(
      (source) =>
        source.procedureRef ===
          (execution.procedure === "movableLightManifestation" &&
          execution.operation === "reposition"
            ? execution.sourceManifestationProcedureRef
            : execution.procedure === "spatialMeleeSpellAttackProxy" &&
                execution.operation === "repositionAndAttack"
              ? execution.activeEffect.sourceProcedureRef
              : procedureRef) &&
        source.invocation.procedure === execution.procedure,
    );
  return matches?.length === 1 ? matches[0] : undefined;
}

function spellPresentationSourceForCharacter(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  procedureRef: BattleProcedureExecutionRef,
) {
  const execution = characterSpellProcedureExecution(
    actor.origin.execution,
    procedureRef,
  );
  if (execution === undefined) return undefined;
  const matches = context.characters
    .get(actor.combatantId)
    ?.spellPresentationSources.filter(
      (source) =>
        source.procedureRef === procedureRef &&
        spellInvocationMatchesExecution(source.invocation, execution),
    );
  return matches?.length === 1 ? matches[0] : undefined;
}

export function battleSelectedSpellInvocationForProcedure(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): AuthoredSelectedSpellInvocation | undefined {
  return spellPresentationInvocationForProcedure(
    session.state,
    session.context,
    actorId,
    procedureRef,
  );
}

function selectedEffectContinuation(
  execution: BattleSpellProcedureExecution | undefined,
) {
  if (execution === undefined) return undefined;
  switch (execution.procedure) {
    case "spatialMeleeSpellAttackProxy":
      return execution.operation === "repositionAndAttack"
        ? execution
        : undefined;
    case "movableLightManifestation":
      return execution.operation === "reposition" ? execution : undefined;
  }
  return undefined;
}

function directSpellPresentationInvocation(
  actor: BattleCreatureState | undefined,
  direct: NonNullable<ReturnType<typeof spellPresentationSourceForProcedure>>,
  procedureRef: BattleProcedureExecutionRef,
): AuthoredSelectedSpellInvocation | undefined {
  if (actor?.origin.kind === "statBlock") {
    const execution = selectedEffectContinuation(
      creatureSpellProcedure(actor, procedureRef),
    );
    if (execution !== undefined) {
      const candidate = {
        ...execution,
        spell: direct.invocation.spell,
        sourceProcedureRef: procedureRef,
      };
      return admittedSpellInvocationCastingFacts(candidate)
        ? candidate
        : undefined;
    }
  }
  return { ...direct.invocation, sourceProcedureRef: procedureRef };
}

function spellPresentationInvocationForProcedure(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): AuthoredSelectedSpellInvocation | undefined {
  const creature = state.combatants.get(actorId);
  const actor =
    creature === undefined ? undefined : creatureInTrueForm(creature);
  const direct = spellPresentationSourceForProcedure(
    state,
    context,
    actorId,
    procedureRef,
  );
  if (direct !== undefined) {
    return directSpellPresentationInvocation(actor, direct, procedureRef);
  }
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const execution = characterSpellProcedure(
    actor.origin.execution,
    procedureRef,
    actor,
  );
  if (
    execution === undefined ||
    !isDynamicSpellPresentationExecution(execution)
  ) {
    return undefined;
  }
  return dynamicSpellPresentationInvocation(
    actor,
    context,
    procedureRef,
    execution,
  );
}

type DynamicSpellPresentationExecution =
  | Extract<
      BattleSpellProcedureExecution,
      {
        readonly procedure:
          | "heldLightHurl"
          | "spellCreatedHeldObjectAttack"
          | "spellCreatedHeldObjectReEvoke"
          | "objectContactDamageRepeat";
      }
    >
  | Extract<
      BattleSpellProcedureExecution,
      {
        readonly procedure: "movableLightManifestation";
        readonly operation: "reposition";
      }
    >
  | Extract<
      BattleSpellProcedureExecution,
      {
        readonly procedure: "spatialMeleeSpellAttackProxy";
        readonly operation: "repositionAndAttack";
      }
    >
  | Extract<
      BattleSpellProcedureExecution,
      { readonly procedure: "markedDamageRider"; readonly action: "transfer" }
    >;

const DIRECT_DYNAMIC_SPELL_PRESENTATION_PROCEDURES: ReadonlySet<
  BattleSpellProcedureExecution["procedure"]
> = new Set([
  "heldLightHurl",
  "spellCreatedHeldObjectAttack",
  "spellCreatedHeldObjectReEvoke",
  "objectContactDamageRepeat",
]);

function isDynamicSpellPresentationExecution(
  execution: BattleSpellProcedureExecution,
): execution is DynamicSpellPresentationExecution {
  return (
    DIRECT_DYNAMIC_SPELL_PRESENTATION_PROCEDURES.has(execution.procedure) ||
    (execution.procedure === "movableLightManifestation" &&
      execution.operation === "reposition") ||
    (execution.procedure === "spatialMeleeSpellAttackProxy" &&
      execution.operation === "repositionAndAttack") ||
    (execution.procedure === "markedDamageRider" &&
      execution.action === "transfer")
  );
}

function dynamicSpellPresentationInvocation(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  procedureRef: BattleProcedureExecutionRef,
  execution: DynamicSpellPresentationExecution,
): AuthoredSelectedSpellInvocation | undefined {
  const spell = dynamicSpellPresentationSourceSpell(actor, context, execution);
  if (spell === undefined) return undefined;
  const candidate = { ...execution, spell, sourceProcedureRef: procedureRef };
  return admittedSpellInvocationCastingFacts(candidate) ? candidate : undefined;
}

function dynamicSpellPresentationSourceSpell(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  execution: DynamicSpellPresentationExecution,
): AuthoredSelectedSpellInvocation["spell"] | undefined {
  return Match.value(execution).pipe(
    Match.discriminatorsExhaustive("procedure")({
      heldLightHurl: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.sourceHeldLightProcedureRef,
          (source) => source.procedure === "heldLight",
        ),
      movableLightManifestation: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.sourceManifestationProcedureRef,
          (source) =>
            source.procedure === "movableLightManifestation" &&
            source.operation === "create",
        ),
      spellCreatedHeldObjectAttack: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.sourceHeldObjectProcedureRef,
          (source) => source.procedure === "spellCreatedHeldObject",
        ),
      spellCreatedHeldObjectReEvoke: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.sourceHeldObjectProcedureRef,
          (source) => source.procedure === "spellCreatedHeldObject",
        ),
      spatialMeleeSpellAttackProxy: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.activeEffect.sourceProcedureRef,
          (source) =>
            source.procedure === "spatialMeleeSpellAttackProxy" &&
            source.operation === "createAndAttack",
        ),
      objectContactDamageRepeat: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.activeEffect.sourceProcedureRef,
          (source) => source.procedure === "objectContactDamage",
        ),
      markedDamageRider: (value) =>
        spellPresentationSourceSpell(
          actor,
          context,
          value.activeEffect.sourceProcedureRef,
          (source) =>
            source.procedure === "markedDamageRider" &&
            source.action === "cast",
        ),
    }),
  );
}

function spellPresentationSourceSpell(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceMatches: (source: AuthoredSelectedSpellInvocation) => boolean,
): AuthoredSelectedSpellInvocation["spell"] | undefined {
  const execution = characterRetainedSpellProcedureExecution(
    actor.origin.execution,
    sourceProcedureRef,
  );
  if (execution === undefined) return undefined;
  const matches = context.characters
    .get(actor.combatantId)
    ?.spellPresentationSources.filter(
      (source) =>
        source.procedureRef === sourceProcedureRef &&
        spellInvocationMatchesExecution(source.invocation, execution) &&
        sourceMatches(source.invocation),
    );
  if (matches?.length !== 1) {
    return undefined;
  }
  return matches[0]?.invocation.spell;
}

function unitForProcedureRef(
  actor: CharacterBattleCreatureState,
  context: BattleRuntimeContext,
  procedureRef: BattleProcedureExecutionRef,
  query:
    | typeof CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY
    | typeof DRUID_WILD_SHAPE_PROCEDURE_QUERY
    | typeof BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY
    | typeof MONK_FOCUS_PROCEDURE_QUERY,
): BattleUnitRef["unit"] | undefined {
  const characterContext = context.characters.get(actor.combatantId);
  if (characterContext === undefined) return undefined;
  const matches = characterContext.unitPresentationSources.filter((candidate) =>
    characterUnitProcedureRefsForAuthoredSelection(
      characterContext,
      actor,
      candidate.unit.id,
      query,
    ).includes(procedureRef),
  );
  return matches.length === 1 ? matches[0]?.unit : undefined;
}
