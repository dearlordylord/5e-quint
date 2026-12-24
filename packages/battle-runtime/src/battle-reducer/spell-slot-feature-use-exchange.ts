// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-slot-feature-use-exchange
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.SPELL_SLOT_FOR_FEATURE_USE_EXCHANGE
//
// A character spends a Spell Slot to give itself a use of a feature that has
// none left, once on each of its own turns.
//
// SRD 5.2.1 classes/druid.md "Wild Resurgence": "Once on each of your turns,
// if you have no uses of Wild Shape left, you can give yourself one use by
// expending a spell slot (no action required)." The exchange costs no action,
// so Battle offers it on the character's own turn whatever else the turn
// holds, including while Command's Halt applies, as long as the character can
// act (ASSUMPTIONS.md A103). The character's record of its
// exchanges keeps the round it last made each one in, so a second exchange in
// the same turn is refused and the next turn allows it again.
import { Array as Arr, Result } from "effect";
import { resourceCount, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  canExpendSpellSlotCapacity,
  type SpellSlotSelection,
} from "@dnd/shared-algebras/spell-slot-expenditure-algebra";

import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import type {
  CharacterBattleResourceState,
  CharacterBattleSpellSlotForFeatureUseExchange,
} from "../character-battle-resource-execution.ts";
import type { BattleResourcePoolExecutionRef } from "../identity.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { expendSpellSlot } from "./spell-effects.ts";

export const SPELL_SLOT_FEATURE_USE_EXCHANGE_COMMANDS = [
  "exchangeSpellSlotForFeatureUse",
] as const satisfies readonly BattleRuntimeCommand[];

export type SpellSlotFeatureUseExchangeSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: (typeof SPELL_SLOT_FEATURE_USE_EXCHANGE_COMMANDS)[number];
  }
>;

export function isSpellSlotFeatureUseExchangeSubject(
  subject: BattleSubject,
): subject is SpellSlotFeatureUseExchangeSubject {
  return (
    subject.tag === "runtimeCommand" &&
    SPELL_SLOT_FEATURE_USE_EXCHANGE_COMMANDS.some(
      (command) => command === subject.command,
    )
  );
}

/** The exchange Battle admits: the character, and what it restores. */
type SpellSlotFeatureUseExchangeAdmission = {
  readonly actor: CharacterBattleCreatureState;
  readonly exchanges: ReadonlyNonEmptyArray<CharacterBattleSpellSlotForFeatureUseExchange>;
  readonly exchange: CharacterBattleSpellSlotForFeatureUseExchange;
  readonly slot: SpellSlotSelection;
};

/**
 * Whether the actor can spend `slot` now to give itself one use of the
 * resource: on its own turn while it can act, not yet this turn, while the
 * resource has no uses left and the slot is unexpended.
 */
export function spellSlotFeatureUseExchangeAdmission(
  state: BattleState,
  actor: BattleCreatureState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  slot: SpellSlotSelection,
): Result.Result<SpellSlotFeatureUseExchangeAdmission, string> {
  return Result.flatMap(exchangingCharacter(state, actor), (character) => {
    const exchanges = character.origin.spellSlotForFeatureUseExchanges;
    const exchange = exchanges?.find(
      (candidate) => candidate.resourcePoolRef === resourcePoolRef,
    );
    if (exchanges === undefined || exchange === undefined) {
      return Result.fail("The character has no such Spell Slot exchange.");
    }
    return Result.map(
      exchangeAvailableThisTurn(state, character, exchange, slot),
      () => ({ actor: character, exchanges, exchange, slot }),
    );
  });
}

/** The actor as a character that can make an exchange now: on its own turn, able to act. */
function exchangingCharacter(
  state: BattleState,
  actor: BattleCreatureState,
): Result.Result<CharacterBattleCreatureState, string> {
  if (actor.combatantId !== currentActorId(state)) {
    return Result.fail("A creature makes this exchange on its own turn.");
  }
  if (!combatantCanTakeActions(state, actor)) {
    return Result.fail("A creature that can't act can't make this exchange.");
  }
  return isCharacterBattleCreatureState(actor)
    ? Result.succeed(actor)
    : Result.fail("Only a character has a Spell Slot exchange.");
}

/**
 * Whether the exchange can be made this turn: not made yet this turn, the
 * feature has no uses left and the slot level has an unexpended slot.
 */
function exchangeAvailableThisTurn(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  exchange: CharacterBattleSpellSlotForFeatureUseExchange,
  slot: SpellSlotSelection,
): Result.Result<void, string> {
  if (exchange.madeInRound === state.initiative.round) {
    return Result.fail("The character already made this exchange this turn.");
  }
  if (
    !resourceHasNoUsesLeft(actor.origin.resources, exchange.resourcePoolRef)
  ) {
    return Result.fail("The exchange needs the feature to have no uses left.");
  }
  return hasUnexpendedSpellSlot(actor, slot)
    ? Result.void
    : Result.fail("The character has no unexpended Spell Slot of that level.");
}

function resourceHasNoUsesLeft(
  resources: readonly CharacterBattleResourceState[],
  resourcePoolRef: BattleResourcePoolExecutionRef,
): boolean {
  const resource = resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  return resource?.usesRemaining === 0;
}

function hasUnexpendedSpellSlot(
  actor: CharacterBattleCreatureState,
  slot: SpellSlotSelection,
): boolean {
  return (actor.origin.spellcasting?.spellSlots ?? []).some((capacity) =>
    canExpendSpellSlotCapacity(capacity, slot),
  );
}

/** The exchanges the current actor can make now, one for each slot level of each pool. */
export function spellSlotFeatureUseExchangeActs(
  state: BattleState,
  actor: BattleCreatureState,
): BattleActDiscoveryCandidate[] {
  if (!isCharacterBattleCreatureState(actor)) return [];
  const slots = (actor.origin.spellcasting?.spellSlots ?? []).map(
    ({ slotPool, spellLevel }) => ({ slotPool, slotLevel: spellLevel }),
  );
  return (actor.origin.spellSlotForFeatureUseExchanges ?? []).flatMap(
    ({ resourcePoolRef }) =>
      slots
        .filter((slot) =>
          Result.isSuccess(
            spellSlotFeatureUseExchangeAdmission(
              state,
              actor,
              resourcePoolRef,
              slot,
            ),
          ),
        )
        .map(({ slotPool, slotLevel }) => ({
          subject: {
            tag: "runtimeCommand",
            actorId: actor.combatantId,
            command: "exchangeSpellSlotForFeatureUse",
            resourcePoolRef,
            spellSlotPool: slotPool,
            spellSlotLevel: slotLevel,
          },
          initialHoles: [],
        })),
  );
}

export function resolveSpellSlotFeatureUseExchange(
  input: BattleResolutionInput & {
    readonly subject: SpellSlotFeatureUseExchangeSubject;
  },
): BattleResolutionResult {
  const actor = input.state.combatants.get(input.subject.actorId);
  if (actor === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The creature is no longer in the battle.",
    );
  }
  const admission = spellSlotFeatureUseExchangeAdmission(
    input.state,
    actor,
    input.subject.resourcePoolRef,
    {
      slotPool: input.subject.spellSlotPool,
      slotLevel: input.subject.spellSlotLevel,
    },
  );
  if (Result.isFailure(admission)) {
    return invalidResult(input.state, "staleSubject", admission.failure);
  }
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "A Spell Slot exchange takes no fills.",
    );
  }
  return resolvedResult(exchangeMade(input.state, admission.success));
}

/**
 * The slot expended, the resource given one use, and the exchange marked as
 * made in this round's turn of the character.
 */
function exchangeMade(
  state: BattleState,
  { actor, exchanges, exchange, slot }: SpellSlotFeatureUseExchangeAdmission,
): BattleState {
  const round = state.initiative.round;
  const changed: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((resource) =>
        resource.resourcePoolRef === exchange.resourcePoolRef &&
        resource.usesRemaining !== undefined
          ? { ...resource, usesRemaining: resourceCount(1) }
          : resource,
      ),
      spellSlotForFeatureUseExchanges: Arr.map(exchanges, (candidate) =>
        candidate === exchange
          ? { ...exchange, madeInRound: round }
          : candidate,
      ),
    },
  };
  const withUse: BattleState = {
    ...state,
    combatants: new Map(state.combatants).set(actor.combatantId, changed),
  };
  return expendSpellSlot(withUse, actor.combatantId, slot);
}
