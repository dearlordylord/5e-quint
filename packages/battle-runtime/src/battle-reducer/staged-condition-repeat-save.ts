// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-domination
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DOMINATION
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { savingThrowTargetModifiersWhenStateKnown } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import { Brand, Match } from "effect";
import type {
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleSaveGatedConditionRepeatSavingThrowOutcomeHole,
  BattleSavingThrowRollModeProjection,
  BattleSavingThrowOutcomeValue,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleProcedureExecutionRef,
  BattleStartTurnOccurrenceId,
  CombatantId,
} from "../identity.ts";
import type { Index, ReadonlyNonEmptyArray, Round } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { STAGED_CONDITION_DAMAGE_REPEAT_SAVE_HOLE_KEY_PREFIX } from "./domain-constants.ts";
import { uniqueSavingThrowRollModeProjections } from "./saving-throw-roll-mode-projections.ts";
import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import type {
  ConditionActiveEffectEndingBy,
  ConditionEffectEndTurnSaveEnd,
} from "../active-effect/types.ts";
/** A condition effect whose save is offered at the end of each turn and on damage. */
type EndTurnAndDamageSaveEffect = Omit<
  ConditionActiveEffectEndingBy<"endTurnSave">,
  "end"
> & {
  readonly end: ConditionActiveEffectEndingBy<"endTurnSave">["end"] & {
    readonly damageSave: NonNullable<
      ConditionEffectEndTurnSaveEnd["damageSave"]
    >;
  };
};

/** A condition effect whose save is offered each time its creature takes damage. */
export type SaveGatedConditionWithRepeatEffect =
  | EndTurnAndDamageSaveEffect
  | ConditionActiveEffectEndingBy<"damageSave">;

export type SaveGatedConditionDamageOccurrenceKey = string &
  Brand.Brand<"SaveGatedConditionDamageOccurrenceKey">;

const SaveGatedConditionDamageOccurrenceKey =
  Brand.nominal<SaveGatedConditionDamageOccurrenceKey>();

type SaveGatedConditionDamageOccurrenceIdentity =
  | { readonly kind: "hole"; readonly holeId: BattleHoleId }
  | {
      readonly kind: "holeTarget";
      readonly holeId: BattleHoleId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "chainedSpellStep";
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly stepIndex: Index;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "startTurn";
      readonly actorId: CombatantId;
      readonly round: Round;
      readonly occurrenceId: BattleStartTurnOccurrenceId;
    }
  | {
      readonly kind: "attackResume";
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly targetId: CombatantId;
    };

function framedDamageOccurrencePart(value: string | number): string {
  const text = String(value);
  return `${text.length}:${text}`;
}

function saveGatedConditionDamageOccurrenceKey(
  identity: SaveGatedConditionDamageOccurrenceIdentity,
): SaveGatedConditionDamageOccurrenceKey {
  const parts = Match.value(identity).pipe(
    Match.when({ kind: "hole" }, ({ holeId }) => ["hole", holeId]),
    Match.when({ kind: "holeTarget" }, ({ holeId, targetId }) => [
      "holeTarget",
      holeId,
      targetId,
    ]),
    Match.when(
      { kind: "chainedSpellStep" },
      ({ sourceProcedureRef, stepIndex, targetId }) => [
        "chainedSpellStep",
        sourceProcedureRef,
        stepIndex,
        targetId,
      ],
    ),
    Match.when({ kind: "startTurn" }, ({ actorId, round, occurrenceId }) => [
      "startTurn",
      actorId,
      Number(round),
      occurrenceId,
    ]),
    Match.when({ kind: "attackResume" }, ({ sourceProcedureRef, targetId }) => [
      "attackResume",
      sourceProcedureRef,
      targetId,
    ]),
    Match.exhaustive,
  );
  return SaveGatedConditionDamageOccurrenceKey(
    parts.map(framedDamageOccurrencePart).join(""),
  );
}

export function saveGatedConditionDamageOccurrenceKeyForHole(
  holeId: BattleHoleId,
): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKey({ kind: "hole", holeId });
}

export function saveGatedConditionDamageOccurrenceKeyForHoleTarget(input: {
  readonly holeId: BattleHoleId;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKey({
    kind: "holeTarget",
    ...input,
  });
}

export function saveGatedConditionDamageOccurrenceKeyForChainedSpellStep(input: {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly stepIndex: Index;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKey({
    kind: "chainedSpellStep",
    ...input,
  });
}

export function saveGatedConditionDamageOccurrenceKeyForStartTurn(input: {
  readonly actorId: CombatantId;
  readonly round: Round;
  readonly occurrenceId: BattleStartTurnOccurrenceId;
}): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKey({ kind: "startTurn", ...input });
}

export function saveGatedConditionDamageOccurrenceKeyForAttackResume(input: {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey {
  return saveGatedConditionDamageOccurrenceKey({
    kind: "attackResume",
    ...input,
  });
}

type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;
type SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult =
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleSaveGatedConditionRepeatSavingThrowOutcomeHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

const STAGED_CONDITION_DAMAGE_REPEAT_SAVE_FILL_HOLE_MISMATCH_MESSAGE =
  "save-gated condition damage repeat save fills must match every requested damaged target exactly once.";

/** Whether an active effect is a condition effect that the target may shake off by saving when damaged. */
export function isSaveGatedConditionWithRepeatEffect(
  effect: BattleCreatureState["activeEffects"][number],
): effect is BattleCreatureState["activeEffects"][number] &
  SaveGatedConditionWithRepeatEffect {
  return (
    isConditionActiveEffectEndingBy(effect, "damageSave") ||
    (isConditionActiveEffectEndingBy(effect, "endTurnSave") &&
      effect.end.damageSave !== null)
  );
}

export function saveGatedConditionWithRepeatEffects(
  combatant: BattleCreatureState | undefined,
): readonly SaveGatedConditionWithRepeatEffect[] {
  return combatant === undefined
    ? []
    : combatant.activeEffects.filter(isSaveGatedConditionWithRepeatEffect);
}

function repeatSaveKeyPart(value: string): string {
  return encodeURIComponent(value);
}

export function saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: SaveGatedConditionWithRepeatEffect,
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
  state?: BattleState,
): BattleSaveGatedConditionRepeatSavingThrowOutcomeHole {
  const key = [
    STAGED_CONDITION_DAMAGE_REPEAT_SAVE_HOLE_KEY_PREFIX,
    [targetId, effect.effectRef, occurrenceKey]
      .map(repeatSaveKeyPart)
      .join(":"),
  ].join("");
  return {
    kind: "savingThrowOutcome",
    damageOccurrence: { kind: "untrackedDamage" },
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Repeat ${effect.end.save.ability.toUpperCase()} save`,
    saveGatedConditionRepeatSave: {
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      save: effect.end.save,
    },
    ability: effect.end.save.ability,
    dc: saveDcForQuestion(state, effect, effect.end.save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      {
        ability: effect.end.save.ability,
        against: { kind: "activeEffect", effect },
        avoidsConditions: effect.conditions,
        procedureSources: {
          rollModes:
            saveGatedConditionWithRepeatRepeatSavingThrowRollModeProjections(
              targetId,
              effect,
            ),
          automaticSuccessTargetIds: [],
          bonuses: [],
        },
      },
      [targetId],
    ),
  };
}

function saveGatedConditionWithRepeatRepeatSavingThrowRollModeProjections(
  targetId: CombatantId,
  effect: SaveGatedConditionWithRepeatEffect,
): readonly BattleSavingThrowRollModeProjection[] {
  return uniqueSavingThrowRollModeProjections([
    ...(effect.end.kind === "damageSave"
      ? []
      : [{ targetId, rollMode: effect.end.damageSave.rollMode }]),
    ...(effect.end.heightenedSpellTargetDisadvantage === null
      ? []
      : [{ targetId, rollMode: "disadvantage" as const }]),
  ]);
}

export function saveGatedConditionWithRepeatDamageRepeatSaveHoles(
  state: BattleState,
  target: BattleCreatureState,
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
): BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[] {
  return saveGatedConditionWithRepeatEffects(target).map((effect) =>
    saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
      target.combatantId,
      effect,
      occurrenceKey,
      state,
    ),
  );
}

export function isSaveGatedConditionWithRepeatDamageRepeatSaveFill(
  fill: SavingThrowOutcomeFill,
): boolean {
  return String(fill.holeId).startsWith(
    STAGED_CONDITION_DAMAGE_REPEAT_SAVE_HOLE_KEY_PREFIX,
  );
}

export function saveGatedConditionWithRepeatDamageRepeatSaveFillsForTarget(
  state: BattleState,
  target: BattleCreatureState,
  fills: readonly SavingThrowOutcomeFill[],
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
): readonly SavingThrowOutcomeFill[] {
  const holeIds = new Set(
    saveGatedConditionWithRepeatDamageRepeatSaveHoles(
      state,
      target,
      occurrenceKey,
    ).map((hole) => hole.holeId),
  );
  return fills.filter((fill) => holeIds.has(fill.holeId));
}

export function saveGatedConditionWithRepeatDamageRepeatSaveFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly occurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult {
  const holes =
    input.damageAmount > 0
      ? saveGatedConditionWithRepeatDamageRepeatSaveHoles(
          input.state,
          input.target,
          input.occurrenceKey,
        )
      : [];
  return checkSaveGatedConditionWithRepeatDamageRepeatSaveFills({
    holes,
    fills: input.fills,
  });
}

export function checkSaveGatedConditionWithRepeatDamageRepeatSaveFills(input: {
  readonly holes: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
  readonly fills: readonly SavingThrowOutcomeFill[];
}): SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult {
  const { holes } = input;
  const missingHoles = holes.filter(
    (hole) => !input.fills.some((fill) => fill.holeId === hole.holeId),
  );
  if (isReadonlyArrayNonEmpty(missingHoles)) {
    return { tag: "needsHoles", holes: missingHoles };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length !== holes.length) {
    return {
      tag: "invalid",
      message: STAGED_CONDITION_DAMAGE_REPEAT_SAVE_FILL_HOLE_MISMATCH_MESSAGE,
    };
  }
  /* v8 ignore stop -- @preserve */
  const invalidFillIssue = input.fills
    .map((fill) =>
      saveGatedConditionWithRepeatDamageRepeatSaveFillIssue(fill, holes),
    )
    .find((issue): issue is string => issue !== null);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (invalidFillIssue !== undefined) {
    return {
      tag: "invalid",
      message: invalidFillIssue,
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", holes };
}

function saveGatedConditionWithRepeatDamageRepeatSaveFillIssue(
  fill: SavingThrowOutcomeFill,
  holes: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[],
): string | null {
  const hole = holes.find((candidate) => candidate.holeId === fill.holeId);
  return hole === undefined
    ? STAGED_CONDITION_DAMAGE_REPEAT_SAVE_FILL_HOLE_MISMATCH_MESSAGE
    : validateSaveGatedConditionWithRepeatRepeatSavingThrowOutcome(
        fill.value,
        hole.saveGatedConditionRepeatSave.targetId,
      );
}

export function validateSaveGatedConditionWithRepeatRepeatSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  if ("area" in value) {
    return "save-gated condition repeat Saving Throw outcome must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "save-gated condition repeat Saving Throw outcome must match the affected target exactly once.";
}
