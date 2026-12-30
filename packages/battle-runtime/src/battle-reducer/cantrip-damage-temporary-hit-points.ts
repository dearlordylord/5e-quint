// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.class-cantrip-damage-modifier
// Temporary Hit Points a caster's feature grants when a cantrip of their class
// deals damage to a creature (SRD 5.2.1 classes.md: Improved Blessed Strikes,
// Potent Spellcasting): "When you cast a Cleric cantrip and deal damage to a
// creature with it, you can give vitality to yourself or another creature
// within 60 feet of yourself, granting a number of Temporary Hit Points equal
// to twice your Wisdom modifier."
//
// One grant per cast, whatever the number of creatures damaged; no grant when
// the cast deals no damage to a creature (ASSUMPTIONS.md A92).

import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { creatureWithOtherTemporaryHitPoints } from "../active-effect/assumed-form.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleCantripDamageTemporaryHitPointsRecipientFill,
  BattleCantripDamageTemporaryHitPointsRecipientHole,
  BattleCreatureState,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleTemporaryHitPointChoiceFill,
  BattleTemporaryHitPointChoiceHole,
} from "../battle-state-execution.ts";
import { classCantripModifierBindings } from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellRuleExecutionFacts } from "../procedure-execution/spell-rule-facts.ts";
import { findCharacterClassLevel } from "../character-class-level.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { scoreModifier } from "./domain-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";

/**
 * The spell procedures whose damage routes settle the grant. A cast through
 * any other procedure grants nothing, so its fills for the grant are rejected
 * as fills no hole asked for.
 */
const CANTRIP_DAMAGE_TEMPORARY_HIT_POINTS_PROCEDURES = [
  "saveGatedDamage",
  "spellAttackDamage",
  "spellAttackSequence",
] as const satisfies readonly RuntimeSpellProcedureExecution["procedure"][];

/** The fills a cast received for its cantrip damage Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsFills = {
  readonly recipients: readonly BattleCantripDamageTemporaryHitPointsRecipientFill[];
  readonly choices: readonly BattleTemporaryHitPointChoiceFill[];
};

/** No fills for cantrip damage Temporary Hit Points. */
export const NO_CANTRIP_DAMAGE_TEMPORARY_HIT_POINTS_FILLS: CantripDamageTemporaryHitPointsFills =
  { recipients: [], choices: [] };

const KEY_PREFIX = "battle:cantrip-damage-temporary-hit-points:";
const RECIPIENT_KEY_PREFIX = `${KEY_PREFIX}recipient:`;
const CHOICE_KEY_PREFIX = `${KEY_PREFIX}choice:`;

/**
 * Takes the cantrip damage Temporary Hit Point fills out of a cast's fills,
 * leaving the others for the spell's own procedure.
 */
export function partitionCantripDamageTemporaryHitPointsFills(
  fills: readonly BattleFill[],
  caster: CantripDamageTemporaryHitPointsCaster,
): {
  readonly ordinaryFills: readonly BattleFill[];
  readonly cantripDamageTemporaryHitPoints: CantripDamageTemporaryHitPointsFills;
} {
  if (castGrants(caster).length === 0) {
    return {
      ordinaryFills: fills,
      cantripDamageTemporaryHitPoints:
        NO_CANTRIP_DAMAGE_TEMPORARY_HIT_POINTS_FILLS,
    };
  }
  const ordinaryFills: BattleFill[] = [];
  const recipients: BattleCantripDamageTemporaryHitPointsRecipientFill[] = [];
  const choices: BattleTemporaryHitPointChoiceFill[] = [];
  for (const fill of fills) {
    if (fill.kind === "cantripDamageTemporaryHitPointsRecipient") {
      recipients.push(fill);
    } else if (
      fill.kind === "temporaryHitPointChoice" &&
      String(fill.holeId).startsWith(CHOICE_KEY_PREFIX)
    ) {
      choices.push(fill);
    } else {
      ordinaryFills.push(fill);
    }
  }
  return {
    ordinaryFills,
    cantripDamageTemporaryHitPoints: { recipients, choices },
  };
}

/** Whether the cast received any fill for cantrip damage Temporary Hit Points. */
export function cantripDamageTemporaryHitPointsFillsReceived(
  fills: CantripDamageTemporaryHitPointsFills,
): boolean {
  return fills.recipients.length > 0 || fills.choices.length > 0;
}

/** The creatures a cast dealt more than 0 damage to. */
export function creaturesDealtDamage(
  damages: readonly {
    readonly targetId: CombatantId;
    readonly damageAmount: number;
  }[],
): readonly CombatantId[] {
  return damages
    .filter(({ damageAmount }) => damageAmount > 0)
    .map(({ targetId }) => targetId);
}

type CantripDamageTemporaryHitPointsGrant = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly temporaryHitPoints: Hp;
  readonly recipientRangeFeet: number;
};

/** The caster and spell of a cast whose damage may grant Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsCaster = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly procedure: RuntimeSpellProcedureExecution["procedure"];
  readonly spellRuleFacts: Pick<
    SpellRuleExecutionFacts,
    "castingSource" | "level"
  >;
};

/** The cast whose damage may grant Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsCast =
  CantripDamageTemporaryHitPointsCaster & {
    /**
     * The state the cast's resolution started from. A hole or a rejection hands
     * it back, so the cast replays from it with the answer.
     */
    readonly checkpointState: BattleState;
    readonly subject: BattleSubject;
    /** The creatures the cast dealt more than 0 damage to. */
    readonly damagedCreatureIds: readonly CombatantId[];
    readonly fills: CantripDamageTemporaryHitPointsFills;
  };

export type CantripDamageTemporaryHitPointsSettlement =
  | { readonly tag: "settled"; readonly state: BattleState }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/**
 * Grants the Temporary Hit Points the caster's features give for the cast's
 * damage, asking the caster whether and to whom to give each, and whether the
 * recipient keeps Temporary Hit Points they already have.
 */
export function settleCantripDamageTemporaryHitPoints(
  cast: CantripDamageTemporaryHitPointsCast,
): CantripDamageTemporaryHitPointsSettlement {
  const grants = cast.damagedCreatureIds.length === 0 ? [] : castGrants(cast);
  const answered = new Set<string>();
  let state = cast.state;
  for (const grant of grants) {
    const settled = settleGrant({ ...cast, state }, grant, answered);
    if (settled.tag === "result") return settled;
    state = settled.state;
  }
  const unanswered = [...cast.fills.recipients, ...cast.fills.choices].some(
    (fill) => !answered.has(String(fill.holeId)),
  );
  return unanswered
    ? {
        tag: "result",
        result: invalidResult(
          cast.checkpointState,
          "invalidFill",
          "Cantrip damage Temporary Hit Point fills must answer an emitted grant.",
        ),
      }
    : { tag: "settled", state };
}

function castGrants(
  cast: CantripDamageTemporaryHitPointsCaster,
): readonly CantripDamageTemporaryHitPointsGrant[] {
  const caster = cast.state.combatants.get(cast.casterId);
  const source = cast.spellRuleFacts.castingSource;
  if (
    !settlingProcedure(cast.procedure) ||
    cast.spellRuleFacts.level !== 0 ||
    source.tag !== "classSpellcasting" ||
    !isCharacterBattleCreatureState(caster)
  ) {
    return [];
  }
  const classLevel =
    findCharacterClassLevel(caster.origin.classLevels, source.className) ?? 0;
  const abilityScores = characterAbilityScores(caster.origin);
  return classCantripModifierBindings(
    caster.origin.execution,
    source.className,
  ).flatMap(({ procedureRef, modifier }) => {
    const improvement = modifier.improvement;
    if (
      improvement?.kind !== "damageTemporaryHitPoints" ||
      classLevel < improvement.atClassLevel
    ) {
      return [];
    }
    const temporaryHitPoints =
      improvement.abilityModifierMultiplier *
      scoreModifier(abilityScores[modifier.ability]);
    return temporaryHitPoints > 0
      ? [
          {
            procedureRef,
            temporaryHitPoints: Hp(temporaryHitPoints),
            recipientRangeFeet: improvement.recipientRangeFeet,
          },
        ]
      : [];
  });
}

function settlingProcedure(
  procedure: RuntimeSpellProcedureExecution["procedure"],
): boolean {
  return CANTRIP_DAMAGE_TEMPORARY_HIT_POINTS_PROCEDURES.some(
    (settling) => settling === procedure,
  );
}

function settleGrant(
  cast: CantripDamageTemporaryHitPointsCast,
  grant: CantripDamageTemporaryHitPointsGrant,
  answered: Set<string>,
): CantripDamageTemporaryHitPointsSettlement {
  const hole = recipientHole(cast, grant);
  const fill = cast.fills.recipients.find(
    (candidate) => candidate.holeId === hole.holeId,
  );
  if (fill === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(cast.checkpointState, cast.subject, [hole]),
    };
  }
  answered.add(String(hole.holeId));
  const recipientId = admittedRecipientId(hole, fill.value);
  if (recipientId === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        cast.checkpointState,
        "invalidFill",
        "Temporary Hit Points go to the caster or another offered creature within range.",
      ),
    };
  }
  if (recipientId === null) return { tag: "settled", state: cast.state };
  const recipient = cast.state.combatants.get(recipientId);
  /* v8 ignore start -- @preserve -- The recipient was offered from this state's combatants. */
  if (recipient === undefined) return { tag: "settled", state: cast.state };
  /* v8 ignore stop -- @preserve */
  return grantToRecipient(cast, grant, recipient, answered);
}

function recipientHole(
  cast: CantripDamageTemporaryHitPointsCast,
  grant: CantripDamageTemporaryHitPointsGrant,
): BattleCantripDamageTemporaryHitPointsRecipientHole {
  const key =
    RECIPIENT_KEY_PREFIX + JSON.stringify([cast.casterId, grant.procedureRef]);
  return {
    kind: "cantripDamageTemporaryHitPointsRecipient",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label:
      "Give Temporary Hit Points to yourself or another creature within range, or decline",
    casterId: cast.casterId,
    sourceProcedureRef: grant.procedureRef,
    grantedTemporaryHitPoints: grant.temporaryHitPoints,
    recipientRangeFeet: movementFeet(grant.recipientRangeFeet),
    otherCreatureChoices: combatantsReachableBy(cast.state, cast.casterId)
      .filter(
        (combatant) =>
          combatant.combatantId !== cast.casterId &&
          !zeroHpLifecycleIsTerminal(combatant),
      )
      .map((combatant) => combatant.combatantId),
  };
}

/** The recipient the fill names; null when declined. */
function admittedRecipientId(
  hole: BattleCantripDamageTemporaryHitPointsRecipientHole,
  value: BattleCantripDamageTemporaryHitPointsRecipientFill["value"],
): CombatantId | null | "invalid" {
  return Match.value(value).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: () => null,
      self: () => hole.casterId,
      otherCreature: ({ targetId, distanceFeet }) =>
        hole.otherCreatureChoices.includes(targetId) &&
        distanceFeet <= hole.recipientRangeFeet
          ? targetId
          : ("invalid" as const),
    }),
  );
}

function grantToRecipient(
  cast: CantripDamageTemporaryHitPointsCast,
  grant: CantripDamageTemporaryHitPointsGrant,
  recipient: BattleCreatureState,
  answered: Set<string>,
): CantripDamageTemporaryHitPointsSettlement {
  const granted = (): CantripDamageTemporaryHitPointsSettlement => ({
    tag: "settled",
    state: battleWithCreature(
      cast.state,
      creatureWithOtherTemporaryHitPoints(recipient, grant.temporaryHitPoints),
    ),
  });
  if (recipient.tempHp === 0) return granted();
  const hole = temporaryHitPointChoiceHole(cast, grant, recipient);
  const choice = cast.fills.choices.find(
    (candidate) => candidate.holeId === hole.holeId,
  );
  if (choice === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(cast.checkpointState, cast.subject, [hole]),
    };
  }
  answered.add(String(hole.holeId));
  return choice.value === "replaceWithGranted"
    ? granted()
    : { tag: "settled", state: cast.state };
}

function temporaryHitPointChoiceHole(
  cast: CantripDamageTemporaryHitPointsCast,
  grant: CantripDamageTemporaryHitPointsGrant,
  recipient: BattleCreatureState,
): BattleTemporaryHitPointChoiceHole {
  const key =
    CHOICE_KEY_PREFIX +
    JSON.stringify([cast.casterId, grant.procedureRef, recipient.combatantId]);
  return {
    kind: "temporaryHitPointChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose which Temporary Hit Points to keep",
    sourceCombatantId: cast.casterId,
    sourceProcedureRef: grant.procedureRef,
    recipientId: recipient.combatantId,
    existingTemporaryHitPoints: recipient.tempHp,
    grantedTemporaryHitPoints: grant.temporaryHitPoints,
  };
}
