// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
import { damageAmount } from "@dnd/shared/types";
import { Match } from "effect";
import type {
  AttackDamageRider,
  BattleAttackHitAfterDamage,
  BattleAttackHitUsesAfterDamage,
  BattleAttackOutcomePoint,
  BattleHoleId,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  brutalStrikeHitUseEntry,
  type BrutalStrikeSelection,
} from "./brutal-strike-effect.ts";
import { openHandTechniqueHitUseEntry } from "./open-hand-technique.ts";
import { ATTACK_DAMAGE_USE_LABEL } from "./attack-damage-use-label.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { punchAndGrabHitUseEntry } from "./punch-and-grab.ts";
import { remarkableAthleteHitUseEntry } from "./remarkable-athlete-critical-movement.ts";
import { invalidResult } from "./result-helpers.ts";
import { stunningStrikeHitUseEntry } from "./stunning-strike.ts";
import {
  followUpAttackEntry,
  NO_REACTION_WINDOWS,
  offeredTriggeredUse,
  resolveTriggeredUsesAtPoint,
  resolveTriggeredUsesAtPointWithDamageUses,
  resolveTriggeredUsesBeforeAttackDamage,
  resolveTriggeredUsesBeforeAttackDamageAfterUse,
  resolveTriggeredUsesAtAttackDamage,
  triggeredUsesAfterAttackDamageFromOrder,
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
  readonly hit: boolean;
  readonly criticalHit: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  /** The Brutal Strike its owner chose for this attack's roll, if any. */
  readonly brutalStrike: BrutalStrikeSelection | null;
  /** Whether the attack is part of the Attack action. */
  readonly attackAction: boolean;
  /** The follow-up attacks the hit offers (Cleave's, Horde Breaker's). */
  readonly followUpAttacks: readonly OfferedFollowUpAttack[];
};

/**
 * Where a hit's order runs from, and what a step of it that sets off a
 * Reaction trigger does: from the start, or from right after the use whose
 * step opened a Reaction window, once that window has closed (with what the
 * uses up to it did).
 */
export type AttackHitOrder<Window extends TriggeredUseReactionWindow> = {
  readonly resumedAfter:
    | {
        readonly kind: "triggeredUse";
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
  readonly damageRiders: readonly AttackDamageRider[];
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
): OfferedTriggeredUse {
  return offeredTriggeredUse({
    useRef,
    actorId,
    actsOn: [targetId],
    label: ATTACK_DAMAGE_USE_LABEL,
  });
}

/** The damage riders a hit offers that their owners can deal, as uses. */
function offeredAttackDamageRiderUses(
  damageRiders: readonly AttackDamageRider[],
  targetId: CombatantId,
): readonly OfferedTriggeredUse[] {
  return damageRiders
    .filter((rider) => rider.optional)
    .map((rider) =>
      offeredAttackDamageUse(rider.procedureRef, rider.attackerId, targetId),
    );
}

/** The things a hit offers to join its damage that its attacker can take, as uses. */
function offeredAttackDamageUses(
  offers: AttackHitDamageUseOffers,
  attackerId: CombatantId,
  targetId: CombatantId,
): readonly OfferedTriggeredUse[] {
  return [
    ...offeredAttackDamageRiderUses(offers.damageRiders, targetId),
    ...offers.weaponDamageDiceRollChoices.map((procedureRef) =>
      offeredAttackDamageUse(procedureRef, attackerId, targetId),
    ),
    ...offers.damageSpellUses.map((procedureRef) =>
      offeredAttackDamageUse(procedureRef, attackerId, targetId),
    ),
  ];
}

/** The damage riders the damage gets: each that just happens, and each one taken. */
function damageRidersTaken(
  damageRiders: readonly AttackDamageRider[],
  chosenDamageUses: readonly BattleProcedureExecutionRef[],
): readonly AttackDamageRider[] {
  return damageRiders.filter(
    (rider) => !rider.optional || chosenDamageUses.includes(rider.procedureRef),
  );
}

/**
 * What the damage gets: each rider that just happens, and each use taken. Two
 * weapon damage dice roll choices, or two spells (each cast with the
 * attacker's one Bonus Action), are refused.
 */
function attackDamageUsesTaken(
  offers: AttackHitDamageUseOffers,
  chosenDamageUses: readonly BattleProcedureExecutionRef[],
):
  | AttackHitDamageUsesTaken
  | { readonly tag: "invalid"; readonly message: string } {
  const taken = (offered: readonly BattleProcedureExecutionRef[]) =>
    offered.filter((procedureRef) => chosenDamageUses.includes(procedureRef));
  const weaponDamageDiceRollChoices = taken(offers.weaponDamageDiceRollChoices);
  /* v8 ignore start -- @preserve -- Two weapon damage dice roll choices taken at one hit: no admitted content binds two, and the damage roll fill carries only one, so the second use is refused where it is decided. */
  if (weaponDamageDiceRollChoices.length > 1) {
    return {
      tag: "invalid",
      message: "A hit can take only one weapon damage dice roll choice.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const [damageSpellUse, secondDamageSpellUse] = taken(offers.damageSpellUses);
  if (secondDamageSpellUse !== undefined) {
    return {
      tag: "invalid",
      message:
        "A hit can take only one spell whose damage joins the attack's: each is cast with the attacker's one Bonus Action.",
    };
  }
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
      AttackHitDamageUsesTaken & {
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
          afterDamage: {
            point,
            entries: [],
            earlier: { relocatedCreatureIds: new Set() },
            damageUses: [],
          },
        }
      : missed;
  }
  const stage = {
    state: input.state,
    fills: input.fills,
    point,
    entries: attackHitUseEntries(input, point),
    damageUses: offeredAttackDamageUses(
      input,
      input.attacker.combatantId,
      input.target.combatantId,
    ),
    reactionWindows: input.order.reactionWindows,
  };
  const result = resolveAttackHitOrderFrom(stage, input.order.resumedAfter);
  if (result.tag !== "ok") return result;
  const { chosenDamageUses, ...uses } = result;
  const taken = attackDamageUsesTaken(input, chosenDamageUses);
  if ("tag" in taken) return taken;
  const sapped = weaponMasterySapOnHit({ ...input, state: uses.state });
  return sapped.tag === "ok"
    ? { ...uses, ...taken, state: sapped.state }
    : sapped;
}

/** The hit's order from the start, or from where it stopped for a window. */
function resolveAttackHitOrderFrom<Window extends TriggeredUseReactionWindow>(
  stage: Parameters<typeof resolveTriggeredUsesBeforeAttackDamage<Window>>[0],
  resumedAfter: AttackHitOrder<Window>["resumedAfter"],
): ReturnType<typeof resolveTriggeredUsesBeforeAttackDamage<Window>> {
  if (resumedAfter === null)
    return resolveTriggeredUsesBeforeAttackDamage(stage);
  // The use the order resumes after, or none when it resumes at the damage.
  const afterUse = Match.value(resumedAfter).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: ({ useRef }) => useRef,
      attackDamageUses: () => null,
    }),
  );
  return afterUse === null
    ? resolveTriggeredUsesAtAttackDamage(stage, resumedAfter.earlier)
    : resolveTriggeredUsesBeforeAttackDamageAfterUse(
        stage,
        resumedAfter.earlier,
        afterUse,
      );
}

/**
 * The things at a weapon attack's hit that its order put after `resumeAfter`
 * (the damage, or a follow-up attack after it), rebuilt on the battle as it
 * stands once a Reaction to the damage, or the follow-up attack, has had its
 * turn (ASSUMPTIONS.md A90). An order that does not list `resumeAfter` is
 * invalid.
 */
export function attackHitUsesAfterDamage(
  input: AttackHitUsesInput & Pick<BattleAttackHitAfterDamage, "damageUseRefs">,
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
      damageUses: input.damageUseRefs.map((useRef) =>
        offeredAttackDamageUse(
          useRef,
          input.attacker.combatantId,
          input.target.combatantId,
        ),
      ),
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

type AttackHitAfterDamageInput = {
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
    damageUseRefs: input.afterDamage.damageUses.map((use) => use.useRef),
  };
}

function attackHitPoint(
  attackRollHoleId: BattleHoleId,
): BattleAttackOutcomePoint {
  return { attackRollHoleId, outcome: "attackHit" };
}

function attackHitUseEntries(
  input: AttackHitUsesInput,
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
    ...input.followUpAttacks.map(followUpAttackEntry),
  ].flatMap((entry) => (entry === null ? [] : [entry]));
}

type AnyAttackHitUseInput = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly criticalHit: boolean;
  readonly fills: TriggeredUseFills;
};

/**
 * The uses at a hit whose trigger admits any attack roll, not only a weapon
 * attack: Remarkable Athlete ("immediately after you score a Critical Hit").
 */
function anyAttackHitUseEntries(
  input: AnyAttackHitUseInput,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  const entry = remarkableAthleteHitUseEntry(input, point);
  return entry === null ? [] : [entry];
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
  return resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? anyAttackHitUseEntries(input, point) : [],
  });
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
    state: uses.state,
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
  | { readonly tag: "ok"; readonly state: BattleState }
  | SubjectAttackHitUseQuestion {
  const uses = resolveAnyAttackHitUses(input);
  return uses.tag === "ok"
    ? { tag: "ok", state: uses.state }
    : subjectAttackHitUseQuestion(input, uses);
}
