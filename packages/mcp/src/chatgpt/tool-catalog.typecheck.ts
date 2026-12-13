import type { ChatGptDescribedToolName } from "./tool-catalog.ts";

export function checkOwnedToolDescriptions() {
  const described: ChatGptDescribedToolName = "advance_class_level";
  // @ts-expect-error Retained tools use their registered definition's description.
  const retainedBattle: ChatGptDescribedToolName = "start_battle";
  // @ts-expect-error Session tools use their registered definition's description.
  const retainedSession: ChatGptDescribedToolName = "create_play_session";
  return { described, retainedBattle, retainedSession };
}
