import {
  BATTLE_TOOL_NAMES,
  cancelBattleActionInputSchema,
  battleToolNames,
  discoverBattleActsInputSchema,
  endBattleInputSchema,
  endTurnInputSchema,
  fillBattleHoleInputSchema,
  readBattleStateInputSchema,
  resolveBattleActInputSchema,
  selectStatBlockInputSchema,
  type BattleToolName,
} from "./battle-tool-input.ts";
import {
  BattleActionCancelledOutputSchema,
  BattleResolutionOutputSchema,
  BattleLifecycleOutputSchema,
  BattleSessionOutputSchema,
  EndBattleOutputSchema,
  SelectStatBlockOutputSchema,
  StartBattleOutputSchema,
} from "./battle-tool-output.ts";
import { LASTING_EFFECTS_LEFT_TO_TABLE } from "./character-departure.ts";
import { MODEL_OUTPUT_SCHEMA_MAX_DEPTH } from "./model-output-json-schema.ts";
import {
  mcpModelOutputJsonSchema,
  mcpOutputJsonSchema,
} from "./schema-codec.ts";
import { battleLifecycleInputSchema } from "./battle-lifecycle-tool-input.ts";
import { startBattleInputSchema } from "./start-battle-tool-input.ts";
import {
  DESTRUCTIVE_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
  DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
  READ_ONLY_CLOSED_WORLD_TOOL_ANNOTATIONS,
  type ProtocolToolDefinition,
} from "./tool-definition-contract.ts";

const BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS = {
  maxDepth: MODEL_OUTPUT_SCHEMA_MAX_DEPTH,
} as const;

export const battleToolDefinitionsByName = {
  [battleToolNames.selectStatBlock]: {
    name: battleToolNames.selectStatBlock,
    title: "Select Stat Block",
    description: "Select an SRD Stat Block for the battle session.",
    inputSchema: selectStatBlockInputSchema,
    annotations: DESTRUCTIVE_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpOutputJsonSchema(SelectStatBlockOutputSchema),
  },
  [battleToolNames.startBattle]: {
    name: battleToolNames.startBattle,
    title: "Start Battle",
    description:
      "Start a battle session from finalized Character Builds and selected SRD Stat Blocks. Choose initialSetup to keep Initiative setup open for battle_lifecycle; otherwise use direct.",
    inputSchema: startBattleInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      StartBattleOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.battleLifecycle]: {
    name: battleToolNames.battleLifecycle,
    title: "Update Battle Lifecycle",
    description: `Apply one Battle lifecycle operation: swap Initiative with a willing ally or finalize initial setup, or atomically add/remove a supported Character Session or installed Stat Block combatant while the Battle is active. For removeCombatant: ${LASTING_EFFECTS_LEFT_TO_TABLE}`,
    inputSchema: battleLifecycleInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleLifecycleOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.readBattleState]: {
    name: battleToolNames.readBattleState,
    title: "Read Battle State",
    description: "Read the current Battle state.",
    inputSchema: readBattleStateInputSchema,
    annotations: READ_ONLY_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleSessionOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.discoverBattleActs]: {
    name: battleToolNames.discoverBattleActs,
    title: "Discover Battle Acts",
    description:
      "Read the Battle's current checkpoint/frontier and available acts without changing state. Call after start_battle or any Battle mutation to learn whether setup, pending holes, or executable acts are present; copy a returned subject exactly into resolve_battle_act when initialHoles is empty, otherwise use fill_battle_hole. If the frontier contains pending holes or an interrupt decision, finish it before choosing another act.",
    inputSchema: discoverBattleActsInputSchema,
    annotations: READ_ONLY_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleSessionOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.fillBattleHole]: {
    name: battleToolNames.fillBattleHole,
    title: "Fill Battle Hole",
    description: "Fill one hole for a selected battle act subject.",
    inputSchema: fillBattleHoleInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleResolutionOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.resolveBattleAct]: {
    name: battleToolNames.resolveBattleAct,
    title: "Resolve Battle Act",
    description:
      "Execute a currently available Battle act whose initialHoles is empty, using its exact subject from discover_battle_acts. Only a report changes its subject: set inLight of reportLightExposure, memberIds of reportEmanationAuraMembers, insideIds of reportCreatureTypeWardedAreaOccupants and reportSoundlessAreaOccupants or discernedByIds of reportIllusoryImageDiscerners to what the table sees now, since the act holds the last report. Use fill_battle_hole for acts that require input or returned reactions. Do not repeat a successful call blindly; creatureFalls also accepts table-supplied reactionSpellTargetFacts.",
    inputSchema: resolveBattleActInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleResolutionOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.endTurn]: {
    name: battleToolNames.endTurn,
    title: "End Turn",
    description:
      "End the current combatant's turn after all pending fills are resolved. Use actorId for the current actor in the returned Battle state. Continue from the returned frontier with fill_battle_hole when required. Use end_battle to finish the entire Battle.",
    inputSchema: endTurnInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpModelOutputJsonSchema(
      BattleResolutionOutputSchema,
      BATTLE_MODEL_OUTPUT_SCHEMA_OPTIONS,
    ),
  },
  [battleToolNames.cancelBattleAction]: {
    name: battleToolNames.cancelBattleAction,
    title: "Cancel Battle action",
    description:
      "Cancel the selected Battle action and return to the battle as it was before the selection. Use it when an open question has no true answer, for example because no target is in range. It is possible while every accepted input is a choice or a fact, such as a damage type, a target or a position. After an accepted roll or creature movement, a spent resource or an offered Reaction, or once a question tells how the chosen target is defended (a save against a ward such as Sanctuary, the target's save, or Advantage or Disadvantage on the attack roll), complete the action instead. If a die was already rolled for the action, submit it instead of cancelling. A report of a creature in a standing area can be cancelled until it is answered. Other event reports, turn boundaries and Reactions can't be cancelled. On success, read_battle_state returns the refreshed actions.",
    inputSchema: cancelBattleActionInputSchema,
    annotations: DESTRUCTIVE_NON_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpOutputJsonSchema(BattleActionCancelledOutputSchema),
  },
  [battleToolNames.endBattle]: {
    name: battleToolNames.endBattle,
    title: "End Battle",
    description: `Finalize the stored battle session and hand character-owned post-battle facts, including current HP, back to durable character session state. It is possible whenever no question is open and no item in hand owes the d20 for its last charge. ${LASTING_EFFECTS_LEFT_TO_TABLE}`,
    inputSchema: endBattleInputSchema,
    annotations: DESTRUCTIVE_IDEMPOTENT_CLOSED_WORLD_TOOL_ANNOTATIONS,
    outputSchema: mcpOutputJsonSchema(EndBattleOutputSchema),
  },
} as const satisfies Readonly<Record<string, ProtocolToolDefinition>>;
export const battleToolDefinitions = Object.values(battleToolDefinitionsByName);

export function isBattleToolName(name: string): name is BattleToolName {
  return BATTLE_TOOL_NAMES.some((toolName) => toolName === name);
}
