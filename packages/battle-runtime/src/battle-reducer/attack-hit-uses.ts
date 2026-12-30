// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
import { damageAmount } from "@dnd/shared/types";
import { Match } from "effect";
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
import type {
  AttackDamageRider,
  BattleAttackHitAfterDamage,
  BattleAttackHitUsesAfterDamage,
  BattleAttackOutcomePoint,
  BattleHitSpellCastResumePoint,
  BattleHoleId,
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleSpellCastReactionFact,
  BattleState,
  BattleTargetSpatialFact,
  OfferedAttackDamageRider,
  TriggeredUseDecisionChoices,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  brutalStrikeHitUseEntry,
  type BrutalStrikeSelection,
} from "./brutal-strike-effect.ts";
import { openHandTechniqueHitUseEntry } from "./open-hand-technique.ts";
import { ATTACK_DAMAGE_USE_LABEL } from "./attack-damage-use-label.ts";
import {
  attackHitBonusActionSpellCastingRefusal,
  ONE_ATTACK_HIT_BONUS_ACTION_SPELL_MESSAGE,
} from "./attack-hit-bonus-action-spell-caster.ts";
import { attackHitDamageSpellInvocation } from "./attack-hit-damage-spells.ts";
import {
  attackHitEffectSpellInvocation,
  attackHitEffectSpellUseEntries,
} from "./attack-hit-effect-spells.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { punchAndGrabHitUseEntry } from "./punch-and-grab.ts";
import { remarkableAthleteHitUseEntry } from "./remarkable-athlete-critical-movement.ts";
import {
  cantripHitPushUseEntry,
  type CantripHitPushOffer,
} from "./cantrip-hit-push.ts";
import { invalidResult } from "./result-helpers.ts";
import { emanationAuraMeleeHitSaveEntries } from "./emanation-aura-melee-hit-save.ts";
import { statBlockAttackHitSaveEntry } from "./stat-block-hit-saving-throw.ts";
import {
  weaponAttackMeleeHit,
  type MeleeHitOnCreature,
} from "./melee-hit-on-creature.ts";
import { stateWithMeleeHitRetaliatoryDamageNoted } from "./melee-hit-retaliatory-damage.ts";
import { stunningStrikeHitUseEntry } from "./stunning-strike.ts";
import {
  followUpAttackEntry,
  NO_REACTION_WINDOWS,
  offeredTriggeredUse,
  resolveTriggeredUsesAtPoint,
  resolveTriggeredUsesAtPointWithDamageUses,
  resolveTriggeredUsesBeforeAttackDamage,
  resolveTriggeredUsesBeforeAttackDamageAtUse,
  resolveTriggeredUsesAtAttackDamage,
  triggeredUseDecisionHoleId,
  triggeredUsesAfterAttackDamageFromOrder,
  type ChosenAttackDamageUse,
  type EarlierTriggeredUses,
  type OfferedFollowUpAttack,
  type OfferedTriggeredUse,
  type TriggeredUseBodyEntry,
  type TriggeredUseEntry,
  type TriggeredUseQuestion,
  type TriggeredUseReactionWindow,
  type TriggeredUseReactionWindows,
  type TriggeredUsesAfterAttackDamage,
  type TriggeredUsesRunResult,
} from "./triggered-use-stage.ts";
import {
  weaponMasteryDamageDealtUseOffered,
  weaponMasteryHitUseEntries,
  weaponMasterySapOnHit,
  type WeaponMasteryUseInput,
} from "./weapon-mastery-uses.ts";

/** The input of the uses at a weapon attack's hit point. */
export type AttackHitUsesInput = WeaponMasteryUseInput & {
  readonly attack: BoundSupportedAttackActionOption;
  readonly hit: boolean;
  readonly criticalHit: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  /** The Brutal Strike its owner chose for this attack's roll, if any. */
  readonly brutalStrike: BrutalStrikeSelection | null;
  /** Whether the attack is part of the Attack action. */
  readonly attackAction: boolean;
  /** The follow-up attacks the hit offers (Cleave's, Horde Breaker's). */
  readonly followUpAttacks: readonly OfferedFollowUpAttack[];
  /**
   * The spells the hit offers to cast on the creature it hit (Ensnaring
   * Strike), as its roll settled it.
   */
  readonly hitEffectSpellUses: readonly BattleProcedureExecutionRef[];
  /** The table's facts for the Reaction window on a casting at the hit, once asked. */
  readonly hitSpellCastReactionFacts:
    | readonly BattleSpellCastReactionFact[]
    | undefined;
  /** Where the hit's order resumes in a spell's casting, if it does. */
  readonly spellCastResume: BattleHitSpellCastResumePoint | null;
};

/**
 * The casting at a hit that offers no spell to cast on the creature it hit (a
 * Reaction attack's, a follow-up attack's).
 */
export const NO_HIT_SPELL_CASTING = {
  hitEffectSpellUses: [],
  hitSpellCastReactionFacts: undefined,
  spellCastResume: null,
} as const satisfies Pick<
  AttackHitUsesInput,
  "hitEffectSpellUses" | "hitSpellCastReactionFacts" | "spellCastResume"
>;

/**
 * Where a hit's order runs from, and what a step of it that sets off a
 * Reaction trigger does: from the start, or from right after the use whose
 * step opened a Reaction window, or within the use whose spell's casting
 * opened one, once that window has closed (with what the uses before it did).
 */
export type AttackHitOrder<Window extends TriggeredUseReactionWindow> = {
  readonly resumedAfter:
    | {
        readonly kind: "triggeredUse" | "withinUse";
        readonly useRef: BattleProcedureExecutionRef;
        readonly earlier: EarlierTriggeredUses;
      }
    | {
        /**
         * At the damage, its uses decided: a spell one of them cast opened a
         * Reaction window on its casting.
         */
        readonly kind: "attackDamageUses";
        readonly earlier: EarlierTriggeredUses;
      }
    | null;
  readonly reactionWindows: TriggeredUseReactionWindows<Window>;
};

/**
 * The hit's order of an attack whose procedure opens no Reaction window at a
 * step of it (a Reaction attack's, a follow-up attack's): it runs from the
 * start, and a step's Reaction trigger opens no window.
 */
export const HIT_ORDER_WITHOUT_REACTION_WINDOWS: AttackHitOrder<never> = {
  resumedAfter: null,
  reactionWindows: NO_REACTION_WINDOWS,
};

/**
 * What a weapon attack's hit offers to join its damage (ASSUMPTIONS.md A88):
 * each damage rider that just happens joins it, and each one its owner "can"
 * deal (Sneak Attack) is a use that joins it, as is each weapon damage dice
 * roll choice (Savage Attacker's "you can roll the weapon's damage dice
 * twice"). Those uses are decided when the damage's turn comes.
 */
type AttackHitDamageUseOffers = {
  readonly damageRiders: readonly OfferedAttackDamageRider[];
  readonly weaponDamageDiceRollChoices: readonly BattleProcedureExecutionRef[];
  /** The spells whose damage joins the attack's that the attacker can cast (a smite). */
  readonly damageSpellUses: readonly BattleProcedureExecutionRef[];
};

/** What the damage of a weapon attack's hit gets from its damage uses. */
type AttackHitDamageUsesTaken = {
  /**
   * The damage riders the damage gets: each one that just happens, and each
   * one its owner took.
   */
  readonly damageRiders: readonly AttackDamageRider[];
  /** The weapon damage dice roll choices their owners took. */
  readonly weaponDamageDiceRollChoices: readonly BattleProcedureExecutionRef[];
  /** The spell whose damage joins the attack's that its caster took, if any. */
  readonly damageSpellUse: BattleProcedureExecutionRef | null;
};

/**
 * A use that joins the attack's damage: an optional damage rider, whose dice
 * join the damage roll, or a weapon damage dice roll choice, which the damage
 * roll's fill then makes.
 */
function offeredAttackDamageUse(
  useRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  targetId: CombatantId,
  label: string = ATTACK_DAMAGE_USE_LABEL,
): OfferedTriggeredUse {
  return offeredTriggeredUse({
    useRef,
    actorId,
    actsOn: [targetId],
    label,
  });
}

/**
 * The damage riders a hit offers that their owners can deal, as uses: each
 * taken or declined, or dealt as one of its damage types or declined.
 */
function offeredAttackDamageRiderUses(
  damageRiders: readonly OfferedAttackDamageRider[],
  targetId: CombatantId,
): readonly OfferedTriggeredUse[] {
  return damageRiders
    .filter((rider) => rider.optional)
    .map((rider) => ({
      ...offeredAttackDamageUse(
        rider.procedureRef,
        rider.attackerId,
        targetId,
        rider.useLabel,
      ),
      choices: attackDamageRiderUseChoices(rider),
    }));
}

function attackDamageRiderUseChoices(
  rider: OfferedAttackDamageRider,
): TriggeredUseDecisionChoices {
  return rider.damageTypeOptions === undefined
    ? USE_OR_DECLINE_CHOICES
    : [...rider.damageTypeOptions, "decline"];
}

/** The things a hit offers to join its damage that its attacker can take, as uses. */
function offeredAttackDamageUses(
  offers: AttackHitUsesInput & AttackHitDamageUseOffers,
  point: BattleAttackOutcomePoint,
): readonly OfferedTriggeredUse[] {
  const attackerId = offers.attacker.combatantId;
  const targetId = offers.target.combatantId;
  return [
    ...offeredAttackDamageRiderUses(offers.damageRiders, targetId),
    ...offers.weaponDamageDiceRollChoices.map((procedureRef) =>
      offeredAttackDamageUse(procedureRef, attackerId, targetId),
    ),
    ...offers.damageSpellUses.map((procedureRef) =>
      asBonusActionSpell(
        offers,
        point,
        offeredAttackDamageUse(procedureRef, attackerId, targetId),
      ),
    ),
  ];
}

/** The damage riders the damage gets: each that just happens, and each one taken. */
function damageRidersTaken(
  damageRiders: readonly OfferedAttackDamageRider[],
  chosenDamageUses: readonly ChosenAttackDamageUse[],
): readonly AttackDamageRider[] {
  return damageRiders.flatMap((rider) => {
    const chosen = chosenDamageUses.find(
      (use) => use.useRef === rider.procedureRef,
    );
    return takenAttackDamageRider(rider, chosen);
  });
}

/**
 * The rider as the damage gets it: a rider that just happens, or one its owner
 * took, its damage of the type they chose when it offers a choice.
 */
function takenAttackDamageRider(
  rider: OfferedAttackDamageRider,
  chosen: ChosenAttackDamageUse | undefined,
): readonly AttackDamageRider[] {
  if (rider.damageTypeOptions === undefined) {
    const { useLabel: _useLabel, ...taken } = rider;
    return !rider.optional || chosen !== undefined ? [taken] : [];
  }
  // The decision offered only the rider's damage types (or decline).
  const damageType = rider.damageTypeOptions.find(
    (option) => option === chosen?.choice,
  );
  return damageType === undefined
    ? []
    : [
        {
          attackerId: rider.attackerId,
          procedureRef: rider.procedureRef,
          optional: true,
          damage: { ...rider.damage, damageType },
        },
      ];
}

/**
 * What the damage gets: each rider that just happens, and each use taken. Two
 * weapon damage dice roll choices are refused.
 */
function attackDamageUsesTaken(
  offers: AttackHitDamageUseOffers,
  chosenDamageUses: readonly ChosenAttackDamageUse[],
):
  | AttackHitDamageUsesTaken
  | { readonly tag: "invalid"; readonly message: string } {
  const taken = (offered: readonly BattleProcedureExecutionRef[]) =>
    offered.filter((procedureRef) =>
      chosenDamageUses.some((use) => use.useRef === procedureRef),
    );
  const weaponDamageDiceRollChoices = taken(offers.weaponDamageDiceRollChoices);
  /* v8 ignore start -- @preserve -- Two weapon damage dice roll choices taken at one hit: no admitted content binds two, and the damage roll fill carries only one, so the second use is refused where it is decided. */
  if (weaponDamageDiceRollChoices.length > 1) {
    return {
      tag: "invalid",
      message: "A hit can take only one weapon damage dice roll choice.",
    };
  }
  /* v8 ignore stop -- @preserve */
  // At most one spell is taken: each is cast with the attacker's one Bonus
  // Action (hitBonusActionSpellsIssue).
  const [damageSpellUse] = taken(offers.damageSpellUses);
  return {
    damageRiders: damageRidersTaken(offers.damageRiders, chosenDamageUses),
    weaponDamageDiceRollChoices,
    damageSpellUse: damageSpellUse ?? null,
  };
}

/**
 * The uses at a weapon attack's hit point, as one stage: Remarkable Athlete,
 * Stunning Strike, Open Hand Technique, Push, Topple, Punch and Grab and
 * Brutal Strike's effect are offered with their decisions, and with the
 * attack's damage and its follow-up attacks (Cleave's, Horde Breaker's) they
 * are the things that happen at the hit, in the order the turn's creature
 * gives them (ASSUMPTIONS.md A88). The uses ordered before the damage run
 * here; Sap, which just happens and acts on nothing another use reads, comes
 * after them. The things ordered after the damage come back, to run once the
 * damage is dealt. On a miss nothing is offered, so an order, decision or
 * follow-up for this point is invalid.
 */
export function resolveAttackHitUses<
  Window extends TriggeredUseReactionWindow = never,
>(
  input: AttackHitUsesInput &
    AttackHitDamageUseOffers & { readonly order: AttackHitOrder<Window> },
):
  | (Extract<TriggeredUsesRunResult, { readonly tag: "ok" }> &
      AttackHitDamageUsesTaken &
      Pick<AttackHitUsesInput, "hitEffectSpellUses"> & {
        readonly afterDamage: TriggeredUsesAfterAttackDamage;
      })
  | TriggeredUseQuestion
  | Window {
  const point = attackHitPoint(input.attackRollHoleId);
  if (!input.hit) {
    const missed = resolveTriggeredUsesAtPoint({
      state: input.state,
      fills: input.fills,
      point,
      entries: [],
    });
    return missed.tag === "ok"
      ? {
          ...missed,
          damageRiders: [],
          weaponDamageDiceRollChoices: [],
          damageSpellUse: null,
          hitEffectSpellUses: [],
          afterDamage: {
            point,
            entries: [],
            earlier: { relocatedCreatureIds: new Set() },
            damageUses: [],
          },
        }
      : missed;
  }
  const spellsIssue = hitBonusActionSpellsIssue(input, point);
  if (spellsIssue !== null) return spellsIssue;
  const stage = {
    state: input.state,
    fills: input.fills,
    point,
    entries: attackHitUseEntries(input, point),
    damageUses: offeredAttackDamageUses(input, point),
    reactionWindows: input.order.reactionWindows,
  };
  const result = resolveAttackHitOrderFrom(stage, input.order.resumedAfter);
  if (result.tag !== "ok") return result;
  const { chosenDamageUses, ...uses } = result;
  const taken = attackDamageUsesTaken(input, chosenDamageUses);
  if ("tag" in taken) return taken;
  const sapped = weaponMasterySapOnHit({ ...input, state: uses.state });
  return sapped.tag === "ok"
    ? {
        ...uses,
        ...taken,
        hitEffectSpellUses: input.hitEffectSpellUses,
        state: stateWithMeleeHitRetaliatoryDamageNoted({
          state: sapped.state,
          attackerId: input.attacker.combatantId,
          attackRollHoleId: input.attackRollHoleId,
          meleeHit: weaponAttackUsesMeleeHit(input),
        }),
      }
    : sapped;
}

function weaponAttackUsesMeleeHit(
  input: Pick<
    AttackHitUsesInput,
    "attack" | "attacker" | "target" | "targetSpatialFacts"
  >,
): MeleeHitOnCreature | null {
  return weaponAttackMeleeHit({
    attack: input.attack,
    attackerId: input.attacker.combatantId,
    targetId: input.target.combatantId,
    targetSpatialFacts: input.targetSpatialFacts,
  });
}

/** The hit's order from the start, or from where it stopped for a window. */
function resolveAttackHitOrderFrom<Window extends TriggeredUseReactionWindow>(
  stage: Parameters<typeof resolveTriggeredUsesBeforeAttackDamage<Window>>[0],
  resumedAfter: AttackHitOrder<Window>["resumedAfter"],
): ReturnType<typeof resolveTriggeredUsesBeforeAttackDamage<Window>> {
  if (resumedAfter === null)
    return resolveTriggeredUsesBeforeAttackDamage(stage);
  // The use the order resumes at, or none when it resumes at the damage.
  const atUse = Match.value(resumedAfter).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: ({ useRef }) => ({ kind: "afterUse" as const, useRef }),
      withinUse: ({ useRef }) => ({ kind: "withinUse" as const, useRef }),
      attackDamageUses: () => null,
    }),
  );
  return atUse === null
    ? resolveTriggeredUsesAtAttackDamage(stage, resumedAfter.earlier)
    : resolveTriggeredUsesBeforeAttackDamageAtUse(
        stage,
        resumedAfter.earlier,
        atUse,
      );
}

/** The spells a hit offers to cast, with what the hit's fills decide. */
type HitBonusActionSpells = Pick<
  AttackHitUsesInput,
  "attacker" | "fills" | "hitEffectSpellUses"
> &
  // Once the damage is dealt, a smite cast with it has spent the Bonus Action.
  Partial<Pick<AttackHitDamageUseOffers, "damageSpellUses">>;

/** The spells offered at the hit (a smite, Ensnaring Strike) its fills take. */
function hitBonusActionSpellsTaken(
  input: HitBonusActionSpells,
  point: BattleAttackOutcomePoint,
): readonly BattleProcedureExecutionRef[] {
  return [...(input.damageSpellUses ?? []), ...input.hitEffectSpellUses].filter(
    (useRef) =>
      input.fills.decisions.some(
        (fill) =>
          fill.holeId === triggeredUseDecisionHoleId(point, useRef) &&
          fill.value !== "decline",
      ),
  );
}

/**
 * Two spells taken at one hit, refused: each of them is cast with the
 * attacker's one Bonus Action. A spell ordered after the damage, taken once a
 * smite was cast with the damage, is refused where it is cast, its Bonus Action
 * already spent.
 */
function hitBonusActionSpellsIssue(
  input: HitBonusActionSpells,
  point: BattleAttackOutcomePoint,
): { readonly tag: "invalid"; readonly message: string } | null {
  return hitBonusActionSpellsTaken(input, point).length > 1
    ? {
        tag: "invalid",
        message: ONE_ATTACK_HIT_BONUS_ACTION_SPELL_MESSAGE,
      }
    : null;
}

/**
 * The use, which casts a spell with the attacker's one Bonus Action: it can't
 * be taken once another spell is taken at the hit, or once its casting would be
 * refused. "You can take only one Bonus Action on your turn" (SRD 5.2.1
 * playing-the-game.md:687).
 */
function asBonusActionSpell(
  input: HitBonusActionSpells,
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse,
): OfferedTriggeredUse {
  const casterId = input.attacker.combatantId;
  return {
    ...use,
    canStillBeTaken: (state) => {
      const invocation =
        attackHitDamageSpellInvocation(state, casterId, use.useRef) ??
        attackHitEffectSpellInvocation(state, casterId, use.useRef);
      return (
        invocation !== null &&
        hitBonusActionSpellsTaken(input, point).length === 0 &&
        attackHitBonusActionSpellCastingRefusal({
          state,
          casterId,
          invocation,
        }) === null
      );
    },
  };
}

/**
 * The things at a weapon attack's hit that its order put after `resumeAfter`
 * (the damage, or a follow-up attack after it), rebuilt on the battle as it
 * stands once a Reaction to the damage, or the follow-up attack, has had its
 * turn (ASSUMPTIONS.md A90). An order that does not list `resumeAfter` is
 * invalid.
 */
export function attackHitUsesAfterDamage(
  input: AttackHitUsesInput & Pick<BattleAttackHitAfterDamage, "damageUses">,
  earlier: EarlierTriggeredUses,
  resumeAfter: Parameters<typeof triggeredUsesAfterAttackDamageFromOrder>[2],
): ReturnType<typeof triggeredUsesAfterAttackDamageFromOrder> {
  const point = attackHitPoint(input.attackRollHoleId);
  return triggeredUsesAfterAttackDamageFromOrder(
    {
      state: input.state,
      fills: input.fills,
      point,
      entries: attackHitUseEntries(input, point),
      damageUses: input.damageUses.map(({ useRef, choices }) => ({
        ...offeredAttackDamageUse(
          useRef,
          input.attacker.combatantId,
          input.target.combatantId,
        ),
        choices,
      })),
    },
    earlier,
    resumeAfter,
  );
}

/**
 * What a weapon attack's hit leaves for once its damage is dealt: the uses its
 * order put after the damage, or a use at its damage-dealt point (Slow). None
 * when neither is offered.
 */
export function attackHitUsesAfterDamageWork(
  input: AttackHitAfterDamageInput & {
    readonly damageDealt: Parameters<
      typeof weaponMasteryDamageDealtUseOffered
    >[0];
  },
): BattleAttackHitUsesAfterDamage | undefined {
  return input.afterDamage.entries.length === 0 &&
    !weaponMasteryDamageDealtUseOffered(input.damageDealt)
    ? undefined
    : {
        ...attackHitAfterDamage(input),
        damageAmount: damageAmount(input.damageDealt.damageAmount),
        resumeAfter: { kind: "attackDamage" },
      };
}

type AttackHitAfterDamageInput = Pick<
  AttackHitUsesInput,
  "hitEffectSpellUses"
> & {
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
  readonly criticalHit: boolean;
  readonly brutalStrikeChosen: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/**
 * The facts of a weapon attack's hit that its work after the damage reads,
 * kept for when the attack waits before its damage is dealt.
 */
export function attackHitAfterDamage(
  input: AttackHitAfterDamageInput,
): BattleAttackHitAfterDamage {
  return {
    criticalHit: input.criticalHit,
    brutalStrikeChosen: input.brutalStrikeChosen,
    targetSpatialFacts: input.targetSpatialFacts,
    relocatedCreatureIds: [...input.afterDamage.earlier.relocatedCreatureIds],
    damageUses: input.afterDamage.damageUses.map(({ useRef, choices }) => ({
      useRef,
      choices,
    })),
    hitEffectSpellUses: input.hitEffectSpellUses,
  };
}

function attackHitPoint(
  attackRollHoleId: BattleHoleId,
): BattleAttackOutcomePoint {
  return { attackRollHoleId, outcome: "attackHit" };
}

function attackHitUseEntries(
  input: AttackHitUsesInput & HitBonusActionSpells,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseEntry[] {
  const classFeatureInput = {
    state: input.state,
    actorId: input.attacker.combatantId,
    targetId: input.target.combatantId,
    attack: input.attack,
    grantedBy: input.grantedBy,
    fills: input.fills,
  };
  return [
    ...anyAttackHitUseEntries(
      {
        state: input.state,
        actorId: input.attacker.combatantId,
        criticalHit: input.criticalHit,
        fills: input.fills,
        meleeHit: weaponAttackUsesMeleeHit(input),
      },
      point,
    ),
    stunningStrikeHitUseEntry(classFeatureInput, point),
    openHandTechniqueHitUseEntry(classFeatureInput, point),
    ...weaponMasteryHitUseEntries(input, point),
    punchAndGrabHitUseEntry(
      {
        state: input.state,
        attackerId: input.attacker.combatantId,
        targetId: input.target.combatantId,
        attack: input.attack,
        attackAction: input.attackAction,
        targetSpatialFacts: input.targetSpatialFacts,
        fills: input.fills,
      },
      point,
    ),
    input.brutalStrike === null
      ? null
      : brutalStrikeHitUseEntry(
          {
            selection: input.brutalStrike,
            targetId: input.target.combatantId,
            fills: input.fills,
          },
          point,
        ),
    ...attackHitEffectSpellUseEntries(
      {
        state: input.state,
        attackerId: input.attacker.combatantId,
        targetId: input.target.combatantId,
        useRefs: input.hitEffectSpellUses,
        fills: input.fills,
        reactionFacts: input.hitSpellCastReactionFacts,
        spellCastResume: input.spellCastResume,
      },
      point,
    ).map((entry) => ({
      ...entry,
      offered: asBonusActionSpell(input, point, entry.offered),
    })),
    statBlockAttackHitSaveEntry(
      {
        attack: input.attack,
        attackerId: input.attacker.combatantId,
        target: input.target,
        fills: input.fills,
      },
      point,
    ),
    ...input.followUpAttacks.map(followUpAttackEntry),
  ].flatMap((entry) => (entry === null ? [] : [entry]));
}

type AnyAttackHitUseInput = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly criticalHit: boolean;
  readonly fills: TriggeredUseFills;
  /** The hit on a creature, if it is a melee attack roll's. */
  readonly meleeHit: MeleeHitOnCreature | null;
  /** The push the cast cantrip's hit on a creature offers (Repelling Blast). */
  readonly cantripHitPush?: CantripHitPushOffer;
};

/**
 * The uses at a hit whose trigger admits any attack roll, not only a weapon
 * attack: Remarkable Athlete ("immediately after you score a Critical Hit"),
 * the saving throw a spell's aura gives an attacker whose melee attack roll
 * hits one of its members (Holy Aura), and the push of a cantrip's hit
 * (Repelling Blast).
 */
function anyAttackHitUseEntries(
  input: AnyAttackHitUseInput,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  const entry = remarkableAthleteHitUseEntry(input, point);
  const push =
    input.cantripHitPush === undefined
      ? null
      : cantripHitPushUseEntry({ ...input, push: input.cantripHitPush }, point);
  return [
    ...(entry === null ? [] : [entry]),
    ...(push === null ? [] : [push]),
    ...(input.meleeHit === null
      ? []
      : emanationAuraMeleeHitSaveEntries(
          {
            state: input.state,
            attackerId: input.actorId,
            targetId: input.meleeHit.targetId,
            fills: input.fills,
          },
          point,
        )),
  ];
}

/**
 * The hit point of an attack roll that the weapon attack procedure does not
 * make (a spell attack, Cleave's attack): it offers the uses whose trigger
 * admits any attack roll. On a miss nothing is offered, so a decision or
 * follow-up for this point is invalid.
 */
export function resolveAnyAttackHitUses(
  input: AnyAttackHitUseInput & {
    readonly attackRollHoleId: BattleHoleId;
    readonly hit: boolean;
  },
): TriggeredUsesRunResult {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const uses = resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? anyAttackHitUseEntries(input, point) : [],
  });
  return uses.tag === "ok"
    ? { ...uses, state: stateAfterAnyAttackHitUses(input, uses.state) }
    : uses;
}

/** What just happens at the hit, once the uses at it have run. */
function stateAfterAnyAttackHitUses(
  input: AnyAttackHitUseInput & {
    readonly attackRollHoleId: BattleHoleId;
    readonly hit: boolean;
  },
  state: BattleState,
): BattleState {
  return input.hit
    ? stateWithMeleeHitRetaliatoryDamageNoted({
        state,
        attackerId: input.actorId,
        attackRollHoleId: input.attackRollHoleId,
        meleeHit: input.meleeHit,
      })
    : state;
}

/**
 * The hit point of a follow-up attack (Cleave's): the uses whose trigger
 * admits any attack roll, and the damage riders its hit offers, each one its
 * owner can deal decided once those uses have run. On a miss nothing is
 * offered.
 */
export function resolveFollowUpAttackHitUsesForSubject(
  input: SubjectAttackHitUseInput &
    Pick<AttackHitDamageUseOffers, "damageRiders"> & {
      readonly targetId: CombatantId;
    },
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly damageRiders: readonly AttackDamageRider[];
    }
  | SubjectAttackHitUseQuestion {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const uses = resolveTriggeredUsesAtPointWithDamageUses({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? anyAttackHitUseEntries(input, point) : [],
    damageUses: input.hit
      ? offeredAttackDamageRiderUses(input.damageRiders, input.targetId)
      : [],
  });
  if (uses.tag !== "ok") return subjectAttackHitUseQuestion(input, uses);
  return {
    tag: "ok",
    state: stateAfterAnyAttackHitUses(input, uses.state),
    damageRiders: input.hit
      ? damageRidersTaken(input.damageRiders, uses.chosenDamageUses)
      : [],
  };
}

type SubjectAttackHitUseInput = Parameters<
  typeof resolveAnyAttackHitUses
>[0] & {
  readonly subject: BattleSubject;
  readonly invalidFillState: BattleState;
  /** Replay the interception roll against the original duplicate count until all hit uses settle. */
  readonly beforeDuplicateDestroyed?: BattleState;
};

type SubjectAttackHitUseQuestion = {
  readonly tag: "result";
  readonly result: Exclude<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
};

/** A hit point's question or invalid fill, as the subject's result. */
function subjectAttackHitUseQuestion(
  input: SubjectAttackHitUseInput,
  uses: TriggeredUseQuestion,
): SubjectAttackHitUseQuestion {
  return uses.tag === "invalid"
    ? {
        tag: "result",
        result: invalidResult(
          input.invalidFillState,
          "invalidFill",
          uses.message,
        ),
      }
    : {
        tag: "result",
        result: needsHolesResult(
          input.beforeDuplicateDestroyed ?? input.state,
          input.subject,
          uses.holes,
        ),
      };
}

/**
 * {@link resolveAnyAttackHitUses} for a subject: a question ends the command
 * with the subject's holes, and an invalid fill with `invalidFillState`, the
 * state the calling route reports for its other invalid fills at that step
 * (the state from before the command, or the state after the attack roll
 * where the route reports the roll it has recorded).
 */
export function resolveAnyAttackHitUsesForSubject(
  input: SubjectAttackHitUseInput,
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | SubjectAttackHitUseQuestion {
  const uses = resolveAnyAttackHitUses(input);
  return uses.tag === "ok"
    ? { tag: "ok", state: uses.state, shovePushes: uses.shovePushes }
    : subjectAttackHitUseQuestion(input, uses);
}
