export const CHATGPT_CONTEXT_TOOLS = {
  cancel_battle_action: {
    family: "battleFacts",
  },
  provide_battle_input: {
    family: "battleFacts",
    description:
      "Use when the battle is waiting for a player choice, target fact, or dice result after an action has started. Copy the requested holeId from the latest reply, because a question that is asked again has a new one, and submit one matching fill. Return the updated battle or its next input request. Choose offered Reactions through their named tools.",
  },
  create_character_draft: {
    family: "creation",
  },
  create_play_session: {
    family: "sessions",
  },
  delete_saved_play_session: {
    family: "sessions",
  },
  describe_mcp_workflow: {
    family: "catalog",
  },
  get_character_creation_choices: {
    family: "creation",
  },
  apply_character_creation_choices: {
    family: "creation",
  },
  finalize_character: {
    family: "creation",
  },
  inspect_stat_block: {
    family: "catalog",
  },
  inspect_catalog_unit: {
    family: "catalog",
  },
  inspect_character_session: {
    family: "characterReads",
  },
  list_catalog_units: {
    family: "catalog",
  },
  list_characters: {
    family: "characterReads",
  },
  list_saved_play_sessions: {
    family: "sessions",
  },
  list_stat_blocks: {
    family: "catalog",
  },
  read_play_session: {
    family: "sessions",
  },
  roll_dice: {
    family: "dice",
  },
} as const;
