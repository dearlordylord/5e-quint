// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP
//
// Which casting of one spell makes a creature save when the creature is in the
// areas of more than one casting at the same moment. RAW:
// .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects of
// the same spell cast multiple times don't combine. Instead, the most potent
// effect ... from those castings applies while their durations overlap. The
// most recent effect applies if the castings are equally potent and their
// durations overlap."
//
// The runtime owns no positions: the table says, for each other casting of the
// spell, whether its area holds the creature when the trigger happens. A
// casting the table doesn't speak to is never assumed empty (ASSUMPTIONS.md
// A107). Castings whose areas hold the creature at once act as one effect: the
// most potent applies, and the creature saves against them once per turn.
import { Match } from "effect";
import type { MovementFeet } from "@dnd/shared/types";
import { trueFormOrigin } from "../active-effect/assumed-form.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  casterSightOfTarget,
  casterSightSpatialIssue,
} from "./caster-sight.ts";
import { optionalProperty } from "../optional-property.ts";
import { initiativeOrder } from "@dnd/shared-algebras/initiative-algebra";
import type {
  BattleTurnAnchor,
  DamagedWithoutSaveThisTurn,
  DamageWithoutSaveTrigger,
} from "../active-effect/types.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { SameSpellAreaMembership } from "../battle-subjects.ts";
import {
  type BattleAreaId,
  type BattleEffectExecutionRef,
  battleEffectExecutionRefOrdinalIsBefore,
  type CombatantId,
} from "../identity.ts";
import {
  sameSpellCombiningKey,
  type SpellCombiningKey,
} from "../procedure-execution/spell-combining-key.ts";
import { spellCastingEffectApplies } from "./combining-spell-effects.ts";
import {
  boundPersistentAreaSaveDamageEffect,
  type BoundPersistentAreaSaveDamageEffect,
} from "./persistent-area-save-damage-binding.ts";

/** One casting's damage area, as overlap selection compares castings. */
type AreaCasting = {
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly castOn: BattleTurnAnchor;
  readonly damage: {
    readonly dice: number;
    readonly dieSize: number;
    readonly flat?: number;
  };
  /** Set when only creatures its caster sees save against it. */
  readonly sightRequirement?: {
    readonly casterId: CombatantId;
    /** The radius of an area around the caster itself; none around a pack it moves. */
    readonly casterRadiusFeet: MovementFeet | null;
  };
  readonly savedThisTurn: readonly CombatantId[];
  /** Missing for an area that only damages on a save. */
  readonly damagedWithoutSaveThisTurn?: DamagedWithoutSaveThisTurn;
  /** Its origin and the creatures its caster left unaffected: it never affects them. */
  readonly unaffectedIds: readonly CombatantId[];
};

// The casting a bound membership-triggered area belongs to; nothing for an
// area that doesn't save on membership.
function areaCastingOf(
  bound: BoundPersistentAreaSaveDamageEffect,
): Omit<AreaCasting, "areaId"> | undefined {
  return Match.value(bound).pipe(
    Match.discriminatorsExhaustive("kind")({
      stationary: ({ effect, facts }) => ({
        effectRef: effect.effectRef,
        spellCombiningKey: facts.spellCombiningKey,
        castOn: effect.appearanceOccurrence,
        damage: facts.damage.expr,
        savedThisTurn: effect.savedThisTurn,
        damagedWithoutSaveThisTurn: effect.damagedWithoutSaveThisTurn,
        unaffectedIds: [],
      }),
      sourceTurnTranslation: ({ effect, facts }) => ({
        effectRef: effect.effectRef,
        spellCombiningKey: facts.spellCombiningKey,
        castOn: effect.appearanceOccurrence,
        damage: facts.damage.expr,
        savedThisTurn: effect.savedThisTurn,
        unaffectedIds: [],
      }),
      // The Emanation's origin isn't in it, and the creatures its caster
      // designated are unaffected by it.
      originAttached: ({ effect, facts }) => ({
        effectRef: effect.effectRef,
        spellCombiningKey: facts.spellCombiningKey,
        castOn: effect.castOn,
        ...(effect.targetVisibility === "caster_can_see"
          ? {
              sightRequirement: {
                casterId: effect.sourceCombatantId,
                casterRadiusFeet: facts.targeting.radiusFeet,
              },
            }
          : {}),
        damage: facts.damage.expr,
        savedThisTurn: effect.savedThisTurn,
        unaffectedIds: [
          effect.sourceCombatantId,
          ...effect.unaffectedCreatureIds,
        ],
      }),
      casterMoveReposition: ({ effect, facts }) => ({
        effectRef: effect.effectRef,
        spellCombiningKey: facts.spellCombiningKey,
        castOn: effect.castOn,
        sightRequirement: {
          casterId: effect.sourceCombatantId,
          casterRadiusFeet: null,
        },
        damage: facts.damage.expr,
        savedThisTurn: effect.savedThisTurn,
        unaffectedIds: [],
      }),
      // Its caster is never its own enemy. The table says whether another
      // casting's area holds the creature as an enemy of that caster.
      spatialManifestation: ({ effect, facts }) => ({
        effectRef: effect.effectRef,
        spellCombiningKey: facts.spellCombiningKey,
        castOn: effect.castOn,
        damage: { dice: 0, dieSize: 1, flat: facts.damage.amount },
        savedThisTurn: effect.savedThisTurn,
        unaffectedIds: [effect.sourceCombatantId],
      }),
      // It strikes a creature it picks, so nothing about membership decides its
      // save: `sourceTurnStrikeHole` leaves out a creature another casting struck.
      sourceTurnStrike: () => undefined,
      collisionReposition: () => undefined,
      directedReposition: () => undefined,
    }),
  );
}

// Every membership-triggered damage area the battle has, by its casting.
function areaCastings(state: BattleState): readonly AreaCasting[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      const owner = state.combatants.get(effect.sourceCombatantId);
      const bound =
        owner === undefined
          ? undefined
          : boundPersistentAreaSaveDamageEffect(owner, effect);
      const casting = bound === undefined ? undefined : areaCastingOf(bound);
      return casting === undefined
        ? []
        : [{ ...casting, areaId: effect.areaId }];
    }),
  );
}

// Twice a casting's average damage: more dice, or bigger dice, is more potent.
function areaCastingPotency({ damage }: AreaCasting): number {
  return damage.dice * (damage.dieSize + 1) + 2 * (damage.flat ?? 0);
}

// Which casting began later, by the round and the turn order of the turns
// they were cast on; zero when they share a turn or the order is unknown.
function areaCastingRecency(
  state: BattleState,
): (casting: AreaCasting, other: AreaCasting) => number {
  const order = initiativeOrder(state.initiative);
  return (casting, other) => {
    const rounds = Number(casting.castOn.round) - Number(other.castOn.round);
    if (rounds !== 0) return rounds;
    const castingTurn = order.indexOf(casting.castOn.actorId);
    const otherTurn = order.indexOf(other.castOn.actorId);
    return castingTurn < 0 || otherTurn < 0 ? 0 : castingTurn - otherTurn;
  };
}

// A casting that has ended since the table spoke: no effect has its ref any
// more, though a creature of the battle allocated it. A Concentration broken
// earlier in a moving area's saves ends one before later creatures save.
function endedCastingRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
): boolean {
  const combatants = [...state.combatants.values()];
  return (
    !combatants.some(({ activeEffects }) =>
      activeEffects.some((effect) => effect.effectRef === effectRef),
    ) &&
    combatants.some((combatant) =>
      battleEffectExecutionRefOrdinalIsBefore(
        effectRef,
        trueFormOrigin(combatant).execution.scopeRef,
        combatant.nextEffectOrdinal,
      ),
    )
  );
}

type HoldingRival = {
  readonly rival: AreaCasting;
  readonly fact: RivalMembership;
};

// Match every observation to its own caster before applying either the
// shared save limit or the caster's visibility requirement.
function holdingRivals(
  rivals: readonly AreaCasting[],
  membership: SameSpellAreaMembership,
): readonly HoldingRival[] | string {
  const named = membership.map(({ effectRef }) => effectRef);
  if (named.some((ref) => !rivals.some(({ effectRef }) => effectRef === ref))) {
    return "Same-spell area facts name an area that isn't another casting of this spell that can affect this creature.";
  }
  if (new Set(named).size !== named.length) {
    return "Same-spell area facts name a casting more than once.";
  }
  const holding: HoldingRival[] = [];
  for (const rival of rivals) {
    const fact = membership.find(
      (entry) => entry.effectRef === rival.effectRef,
    );
    if (fact === undefined) {
      return "Another casting of this spell may hold this creature too: supply sameSpellAreaMembership for every other casting of it.";
    }
    const issue = rivalSightIssue(rival, fact);
    if (issue !== null) return issue;
    if (fact.holdsSaver) holding.push({ rival, fact });
  }
  return holding;
}

/**
 * Whether this casting's area makes the saver save now, given the other
 * castings of its spell, or damages it when the area does that without a save.
 * `factsMissing`: the table hasn't said, or said
 * wrongly, whether their areas hold the creature. `setAside`: one of the
 * areas that holds it already made it save this turn, or one of them is more
 * potent, or as potent and more recent, so this casting makes no save. A
 * casting applies whenever no other casting of its spell can affect the
 * creature.
 */
export type SameSpellAreaOverlap =
  | { readonly tag: "applies" }
  | { readonly tag: "factsMissing"; readonly message: string }
  | { readonly tag: "setAside"; readonly message: string };

type OverlapInput = {
  readonly state: BattleState;
  readonly effectRef: BattleEffectExecutionRef;
  readonly saverId: CombatantId;
  readonly membership: SameSpellAreaMembership | undefined;
  /**
   * What makes the area damage the creature without a save now (Wall of Fire
   * after it appeared): each such trigger has its own limit a turn, apart from
   * the saves'.
   */
  readonly withoutSaveTrigger?: DamageWithoutSaveTrigger;
  readonly battleObserverSenses?: BattleObserverSenses;
};

type RivalMembership = SameSpellAreaMembership[number];

function rivalSightIssue(
  rival: AreaCasting,
  fact: RivalMembership,
): string | null {
  if (fact.casterSightFacts === undefined) return null;
  if (!fact.holdsSaver || rival.sightRequirement === undefined) {
    return "Rival caster sight facts require an Emanation holding the saver whose caster must see it.";
  }
  const { casterRadiusFeet } = rival.sightRequirement;
  return casterRadiusFeet === null
    ? null
    : casterSightSpatialIssue(fact.casterSightFacts, casterRadiusFeet);
}

function rivalEligibility(
  input: OverlapInput,
  rival: AreaCasting,
  fact: RivalMembership,
): "eligible" | "unseen" | "unknown" {
  if (rival.sightRequirement === undefined) return "eligible";
  const location = casterSightOfTarget({
    state: input.state,
    casterId: rival.sightRequirement.casterId,
    saverId: input.saverId,
    ...optionalProperty("battleObserverSenses", input.battleObserverSenses),
    sightFacts: fact.casterSightFacts,
  });
  if (location.tag === "needsSpatialFacts") return "unknown";
  return location.tag === "bySight" ? "eligible" : "unseen";
}

// Which creatures a casting already affected this turn, by what the trigger
// does: ask for a save, or damage the creature without one.
function affectedThisTurn(
  casting: AreaCasting,
  withoutSaveTrigger: DamageWithoutSaveTrigger | undefined,
): readonly CombatantId[] {
  return withoutSaveTrigger === undefined
    ? casting.savedThisTurn
    : (casting.damagedWithoutSaveThisTurn?.[withoutSaveTrigger] ?? []);
}

// The other castings of the spell that could hold the saver.
function rivalCastings(
  castings: readonly AreaCasting[],
  casting: AreaCasting,
  saverId: CombatantId,
): readonly AreaCasting[] {
  return castings.filter(
    (other) =>
      other.effectRef !== casting.effectRef &&
      sameSpellCombiningKey(
        other.spellCombiningKey,
        casting.spellCombiningKey,
      ) &&
      !other.unaffectedIds.includes(saverId),
  );
}

/**
 * The other castings of this casting's spell whose areas could hold the saver:
 * the table says of each whether it does, in `sameSpellAreaMembership`.
 */
export function sameSpellAreaRivals(
  state: BattleState,
  input: {
    readonly effectRef: BattleEffectExecutionRef;
    readonly saverId: CombatantId;
  },
): readonly {
  readonly areaId: BattleAreaId;
  readonly effectRef: BattleEffectExecutionRef;
}[] {
  const castings = areaCastings(state);
  const casting = castings.find(
    ({ effectRef }) => effectRef === input.effectRef,
  );
  return casting === undefined
    ? []
    : rivalCastings(castings, casting, input.saverId).map(
        ({ areaId, effectRef }) => ({ areaId, effectRef }),
      );
}

export function sameSpellAreaOverlap(
  input: OverlapInput,
): SameSpellAreaOverlap {
  const castings = areaCastings(input.state);
  const casting = castings.find(
    ({ effectRef }) => effectRef === input.effectRef,
  );
  if (casting === undefined) return { tag: "applies" };
  const rivals = rivalCastings(castings, casting, input.saverId);
  // A fact about a casting that has since ended says nothing any more.
  const membership = (input.membership ?? []).filter(
    ({ effectRef }) => !endedCastingRef(input.state, effectRef),
  );
  const holding = holdingRivals(rivals, membership);
  if (typeof holding === "string")
    return { tag: "factsMissing", message: holding };
  // A107 counts a previous save while the creature remains in that area,
  // even if its caster no longer sees the creature.
  if (
    holding.some(({ rival }) =>
      affectedThisTurn(rival, input.withoutSaveTrigger).includes(input.saverId),
    )
  ) {
    return {
      tag: "setAside",
      message:
        input.withoutSaveTrigger === undefined
          ? "This creature already saved this turn against another casting of this spell whose area still holds it."
          : "Another casting of this spell whose area still holds this creature already damaged it for the same reason this turn.",
    };
  }
  return compareEligibleRivals(input, casting, holding);
}

function compareEligibleRivals(
  input: OverlapInput,
  casting: AreaCasting,
  holding: readonly HoldingRival[],
): SameSpellAreaOverlap {
  const recency = areaCastingRecency(input.state);
  let missingSight = false;
  for (const { rival, fact } of holding) {
    // Missing sight can matter only if this rival could displace the casting.
    if (
      spellCastingEffectApplies(casting, [rival], areaCastingPotency, recency)
    )
      continue;
    const eligibility = rivalEligibility(input, rival, fact);
    if (eligibility === "eligible") {
      return {
        tag: "setAside",
        message:
          "A more potent, or as potent and more recent, casting of this spell also holds this creature: only that casting makes it save.",
      };
    }
    if (eligibility === "unknown") missingSight = true;
  }
  return missingSight
    ? {
        tag: "factsMissing",
        message:
          "Supply casterSightFacts in sameSpellAreaMembership for the rival caster whose sight could decide this save.",
      }
    : { tag: "applies" };
}
