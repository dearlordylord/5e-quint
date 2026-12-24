import {
  BattleFillSchema,
  BattleFallingCreatureMitigationTriggerFactSchema,
  BattleSubjectSchema,
  combatantId,
  type BattleAttackExecutionSelection,
  type BattleFill,
  type BattleSubject,
  type BattleFallingCreatureMitigationTriggerFact,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  StatBlockId,
  type StatBlockId as StatBlockIdType,
} from "@dnd/shared/game-facts";
import { Match, Result, Schema } from "effect";

import {
  McpEmptyArgumentsSchema,
  mcpObjectJsonSchema,
  mcpObjectJsonSchemaWithCopiedObjects,
  type ToolError,
} from "./schema-codec.ts";
import { errorContent } from "./tool-content.ts";
import {
  decodeStartBattleArgs,
  type StartBattleToolInput,
} from "./start-battle-tool-input.ts";
import {
  decodeBattleLifecycleArgs,
  type BattleLifecycleToolInput,
} from "./battle-lifecycle-tool-input.ts";

import {
  COMPELLED_ROUTE_INSTRUCTION,
  DAMAGE_TAKEN_REACTION_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION,
  IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
  NOT_TAKEN_INSTRUCTION,
  NO_TARGET_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
  SPELL_LEAP_INSTRUCTION,
  STOPPED_WALK_INSTRUCTION,
  STRAIGHT_MOVEMENT_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import { CancelBattleActionArgsSchema } from "./battle-action-selection-id.ts";

const CombatantIdTextSchema = Schema.Trimmed.check(Schema.isNonEmpty()).pipe(
  Schema.annotate({
    description:
      "Combatant id from the current battle checkpoint/frontier envelope.",
  }),
);
const SelectStatBlockArgsSchema = Schema.Struct({
  statBlockId: StatBlockId.pipe(
    Schema.annotate({
      description: "SRD Stat Block id from list_stat_blocks.",
    }),
  ),
});
const FillBattleHoleArgsSchema = Schema.Struct({
  subject: BattleSubjectSchema,
  fill: BattleFillSchema,
});
const ResolveBattleActArgsSchema = Schema.Struct({
  subject: BattleSubjectSchema,
  reactionSpellTargetFacts: Schema.optionalKey(
    Schema.Array(BattleFallingCreatureMitigationTriggerFactSchema),
  ).pipe(
    Schema.annotate({
      description:
        "For a creatureFalls subject, provide the table's falling-creature mitigation trigger facts, including reacting combatants, procedure references, and visibility/distance witnesses. Omit when none apply. Other subjects do not use this field.",
    }),
  ),
});
const EndTurnArgsSchema = Schema.Struct({
  actorId: CombatantIdTextSchema.pipe(
    Schema.annotate({
      description:
        "Combatant id of the current actor in this Play Session's Battle state, returned by read_battle_state or discover_battle_acts; not a Character Session id.",
    }),
  ),
});

export const selectStatBlockInputSchema = mcpObjectJsonSchema(
  SelectStatBlockArgsSchema,
);
export const readBattleStateInputSchema = mcpObjectJsonSchema(
  McpEmptyArgumentsSchema,
);
export const discoverBattleActsInputSchema = mcpObjectJsonSchema(
  McpEmptyArgumentsSchema,
);
export const fillBattleHoleInputSchema = mcpObjectJsonSchemaWithCopiedObjects(
  FillBattleHoleArgsSchema,
  {
    subject:
      "Copy the exact subject object returned by discover_battle_acts or the preceding needsHoles result. Only a report for one of an act's otherActorIds changes it: send that id as actorId.",
    fill: [
      'Build one fill object from the current returned hole, preserving its kind and holeId. For an attack targetChoice, use the branch identified by hole.attack.selection: Character attacks require attackAbility and attackDamageType, copy weaponDelivery and ammunitionMagicBonus when the selection has them, and omit statBlockDamageSelection; Stat Block attacks require the complete statBlockDamageSelection, copy statBlockAttackType (the chosen type of a "Melee or Ranged" attack) and attackDamageType (the chosen damage type) when the selection has them, and omit attackAbility. Copy actorId from hole.attack.actorId and the branch fields from hole.attack.selection. For a ranged spell target hole whose spellTargetSpatialFactRequest.requiresExactDistance is true, include one spellTarget fact with distanceFeet set to the exact caster-to-target distance. A chained Spell Attack leap hole also requires the spellLeapTargetWithinRange fact named by spellLeapTargetSpatialFactRequest. When requiresEnemyProximityQualification is true, or an attack targetChoice\'s hole.attack.targetConstraint.kind is rangedRange, include one rangedAttackEnemyProximity fact scoped by attackerId (casterId or hole.attack.actorId) and procedureRef (sourceProcedureRef or hole.attack.selection.procedureRef) with enemies entries {enemyId, distanceFeet, enemyCanSeeAttacker}. Check contextual enemies independently of the target, including object targets and sequence parts. Supply enemies: [] only after checking none qualify; omission is rejected. The engine checks Incapacitated. When hole.attack.requiresThrownWeaponLanding is true, the attack throws its weapon: include one thrownWeaponLanding fact {attackerId: hole.attack.actorId, procedureRef: hole.attack.selection.procedureRef, positionId} naming the table position where the weapon comes to rest, hit or miss; the weapon then lies on the ground there until its owner picks it up.',
      STRAIGHT_MOVEMENT_INSTRUCTION,
      "An Opportunity Attack doesn't ask for that move: send the fact in choice.fills, as a targetSpatialFacts fill with holeId battle:attack:target.",
      FORCED_MOVEMENT_INSTRUCTION,
      PROJECTILE_DEFLECTION_INSTRUCTION,
      DAMAGE_TAKEN_REACTION_INSTRUCTION,
      IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION,
      IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
      SPELL_LEAP_INSTRUCTION,
      NO_TARGET_INSTRUCTION,
      "Copy a hole's helperReachRequest or attachedMonsterReachRequest into spatialFacts when the table confirms it; without it the fill is refused.",
      STOPPED_WALK_INSTRUCTION,
      COMPELLED_ROUTE_INSTRUCTION,
      NOT_TAKEN_INSTRUCTION,
    ].join(" "),
  },
);
export const resolveBattleActInputSchema = mcpObjectJsonSchemaWithCopiedObjects(
  ResolveBattleActArgsSchema,
  {
    subject:
      "Copy the exact subject object returned by discover_battle_acts for an act whose initialHoles is empty. For a table-reported fall, use the creatureFalls runtime-command variant and the falling combatant id.",
  },
);
export const endTurnInputSchema = mcpObjectJsonSchema(EndTurnArgsSchema);
export const cancelBattleActionInputSchema = mcpObjectJsonSchema(
  CancelBattleActionArgsSchema,
);
export const endBattleInputSchema = mcpObjectJsonSchema(
  McpEmptyArgumentsSchema,
);

export const battleToolNames = {
  selectStatBlock: "select_stat_block",
  startBattle: "start_battle",
  battleLifecycle: "battle_lifecycle",
  readBattleState: "read_battle_state",
  discoverBattleActs: "discover_battle_acts",
  fillBattleHole: "fill_battle_hole",
  resolveBattleAct: "resolve_battle_act",
  endTurn: "end_turn",
  endBattle: "end_battle",
  cancelBattleAction: "cancel_battle_action",
} as const;
export const BATTLE_TOOL_NAMES = [
  battleToolNames.selectStatBlock,
  battleToolNames.startBattle,
  battleToolNames.battleLifecycle,
  battleToolNames.readBattleState,
  battleToolNames.discoverBattleActs,
  battleToolNames.fillBattleHole,
  battleToolNames.resolveBattleAct,
  battleToolNames.endTurn,
  battleToolNames.endBattle,
  battleToolNames.cancelBattleAction,
] as const;
export type BattleToolName = (typeof BATTLE_TOOL_NAMES)[number];

type SelectStatBlockToolInput = {
  readonly statBlockId: StatBlockIdType;
};

type BattleActorToolInput = {
  readonly actorId: CombatantId;
};

type FillBattleHoleToolInput = {
  readonly subject: BattleSubject;
  readonly fill: BattleFill;
};

type ResolveBattleActToolInput = {
  readonly subject: BattleSubject;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
};

type EmptyToolInput = Record<string, never>;

export type BattleToolCall =
  | {
      readonly name: typeof battleToolNames.cancelBattleAction;
      readonly args: typeof CancelBattleActionArgsSchema.Type;
    }
  | {
      readonly name: typeof battleToolNames.selectStatBlock;
      readonly args: SelectStatBlockToolInput;
    }
  | {
      readonly name: typeof battleToolNames.startBattle;
      readonly args: StartBattleToolInput;
    }
  | {
      readonly name: typeof battleToolNames.battleLifecycle;
      readonly args: BattleLifecycleToolInput;
    }
  | {
      readonly name: typeof battleToolNames.readBattleState;
      readonly args: EmptyToolInput;
    }
  | {
      readonly name: typeof battleToolNames.discoverBattleActs;
      readonly args: EmptyToolInput;
    }
  | {
      readonly name: typeof battleToolNames.fillBattleHole;
      readonly args: FillBattleHoleToolInput;
    }
  | {
      readonly name: typeof battleToolNames.resolveBattleAct;
      readonly args: ResolveBattleActToolInput;
    }
  | {
      readonly name: typeof battleToolNames.endTurn;
      readonly args: BattleActorToolInput;
    }
  | {
      readonly name: typeof battleToolNames.endBattle;
      readonly args: EmptyToolInput;
    };

export function decodeBattleToolCall(input: {
  readonly name: BattleToolName;
  readonly args: unknown;
}): Result.Result<BattleToolCall, ToolError> {
  return Match.value(input.name).pipe(
    Match.when(battleToolNames.selectStatBlock, () =>
      Result.map(decodeSelectStatBlockArgs(input.args), (args) => ({
        name: battleToolNames.selectStatBlock,
        args,
      })),
    ),
    Match.when(battleToolNames.startBattle, () =>
      Result.map(decodeStartBattleArgs(input.args), (args) => ({
        name: battleToolNames.startBattle,
        args,
      })),
    ),
    Match.when(battleToolNames.battleLifecycle, () =>
      Result.map(decodeBattleLifecycleArgs(input.args), (args) => ({
        name: battleToolNames.battleLifecycle,
        args,
      })),
    ),
    Match.when(battleToolNames.readBattleState, () =>
      Result.map(
        decodeEmptyArgs(input.args, battleToolNames.readBattleState),
        (args) => ({
          name: battleToolNames.readBattleState,
          args,
        }),
      ),
    ),
    Match.when(battleToolNames.discoverBattleActs, () =>
      Result.map(
        decodeEmptyArgs(input.args, battleToolNames.discoverBattleActs),
        (args) => ({
          name: battleToolNames.discoverBattleActs,
          args,
        }),
      ),
    ),
    Match.when(battleToolNames.fillBattleHole, () =>
      Result.map(decodeFillBattleHoleArgs(input.args), (args) => ({
        name: battleToolNames.fillBattleHole,
        args,
      })),
    ),
    Match.when(battleToolNames.resolveBattleAct, () =>
      Result.map(decodeResolveBattleActArgs(input.args), (args) => ({
        name: battleToolNames.resolveBattleAct,
        args,
      })),
    ),
    Match.when(battleToolNames.endTurn, () =>
      Result.map(decodeEndTurnArgs(input.args), (args) => ({
        name: battleToolNames.endTurn,
        args,
      })),
    ),
    Match.when(battleToolNames.cancelBattleAction, () =>
      Result.map(
        decodeBattleToolArgs(
          CancelBattleActionArgsSchema,
          input.args,
          battleToolNames.cancelBattleAction,
        ),
        (args) => ({ name: battleToolNames.cancelBattleAction, args }),
      ),
    ),
    Match.when(battleToolNames.endBattle, () =>
      Result.map(
        decodeEmptyArgs(input.args, battleToolNames.endBattle),
        (args) => ({
          name: battleToolNames.endBattle,
          args,
        }),
      ),
    ),
    Match.exhaustive,
  );
}

function decodeSelectStatBlockArgs(
  args: unknown,
): Result.Result<SelectStatBlockToolInput, ToolError> {
  const record = decodeBattleToolArgs(
    SelectStatBlockArgsSchema,
    args,
    battleToolNames.selectStatBlock,
  );
  return Result.map(record, (value) => ({
    statBlockId: value.statBlockId,
  }));
}

function decodeFillBattleHoleArgs(
  args: unknown,
): Result.Result<FillBattleHoleToolInput, ToolError> {
  const record = decodeBattleToolArgs(
    FillBattleHoleArgsSchema,
    args,
    battleToolNames.fillBattleHole,
  );
  if (Result.isFailure(record)) {
    const branchMessage = attackTargetDistanceBranchMessage(args);
    return Result.fail(
      branchMessage === undefined
        ? record.failure
        : errorContent(
            `${battleToolNames.fillBattleHole} expects valid arguments.`,
            {
              code: "INVALID_ARGUMENTS",
              message: branchMessage,
            },
          ),
    );
  }

  return Result.succeed(record.success);
}

function attackTargetDistanceBranchMessage(args: unknown): string | undefined {
  if (!isRecord(args)) return undefined;
  const decodedSubject = Schema.decodeUnknownResult(
    Schema.toType(BattleSubjectSchema),
    { onExcessProperty: "error" },
  )(args.subject);
  if (Result.isFailure(decodedSubject)) return undefined;
  const subject = decodedSubject.success;
  const fill = args.fill;
  if (
    subject.tag !== "action" ||
    subject.action !== "attack" ||
    !isAttackTargetDistanceFill(fill)
  ) {
    return undefined;
  }
  return attackTargetDistanceMessageForSelection(subject);
}

export function attackTargetDistanceMessageForSelection(
  selection: BattleAttackExecutionSelection,
): string | undefined {
  if (Array.isArray(selection.statBlockDamageSelection)) {
    return "The supplied Stat Block attack target fill does not match its required branch. Copy fill.holeId from the current target hole; set value and targetId to the chosen combatantId; copy actorId from hole.attack.actorId and procedureRef, the complete statBlockDamageSelection, and any statBlockAttackType and attackDamageType from hole.attack.selection; provide nonnegative distanceFeet; omit attackAbility.";
  }
  if (
    typeof selection.attackAbility === "string" &&
    typeof selection.attackDamageType === "string"
  ) {
    return "The supplied Character attack target fill does not match its required branch. Copy fill.holeId from the current target hole; set value and targetId to the chosen combatantId; copy actorId from hole.attack.actorId and procedureRef, attackAbility, attackDamageType, and any weaponDelivery and ammunitionMagicBonus from hole.attack.selection; provide nonnegative distanceFeet; omit statBlockDamageSelection.";
  }
  return undefined;
}

function isAttackTargetDistanceFill(fill: unknown): boolean {
  if (!isRecord(fill) || fill.kind !== "targetChoice") return false;
  if (!Array.isArray(fill.spatialFacts)) return false;
  return fill.spatialFacts.some(
    (fact) => isRecord(fact) && fact.kind === "attackTargetDistance",
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeResolveBattleActArgs(
  args: unknown,
): Result.Result<ResolveBattleActToolInput, ToolError> {
  const record = decodeBattleToolArgs(
    ResolveBattleActArgsSchema,
    args,
    battleToolNames.resolveBattleAct,
  );
  if (Result.isFailure(record)) return Result.fail(record.failure);
  return Result.succeed({
    subject: record.success.subject,
    reactionSpellTargetFacts: record.success.reactionSpellTargetFacts ?? [],
  });
}

function decodeEndTurnArgs(
  args: unknown,
): Result.Result<BattleActorToolInput, ToolError> {
  const record = decodeBattleToolArgs(
    EndTurnArgsSchema,
    args,
    battleToolNames.endTurn,
  );
  return Result.map(record, (value) => ({
    actorId: combatantId(value.actorId),
  }));
}

type EmptyBattleToolName =
  | typeof battleToolNames.readBattleState
  | typeof battleToolNames.discoverBattleActs
  | typeof battleToolNames.endBattle;

function decodeEmptyArgs(
  args: unknown,
  toolName: EmptyBattleToolName,
): Result.Result<EmptyToolInput, ToolError> {
  const decoded = decodeBattleToolArgs(McpEmptyArgumentsSchema, args, toolName);
  return Result.map(decoded, () => ({}));
}

function decodeBattleToolArgs<A>(
  schema: Schema.Codec<A, unknown, never>,
  args: unknown,
  toolName: string,
): Result.Result<A, ToolError> {
  const decoded = Schema.decodeUnknownResult(Schema.toType(schema), {
    onExcessProperty: "error",
  })(args === undefined ? {} : args);
  return Result.isFailure(decoded)
    ? Result.fail(
        errorContent(`${toolName} expects valid arguments.`, {
          code: "INVALID_ARGUMENTS",
          message: decoded.failure.message,
        }),
      )
    : Result.succeed(decoded.success);
}
