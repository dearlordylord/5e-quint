// Which Units this experiment plays, and with which scenes.
import { drawnScenes, probes } from "./drawn-scenes";
import { scenes as four } from "./scenes";
import type { UnreadScene } from "./scenes";

export const FOUR = [
  "fighter_second_wind",
  "mastery_topple",
  "aid",
  "entangle",
] as const;
export const SIX = [
  "feat_savage_attacker",
  "lightning_bolt",
  "tiny_hut",
  "elf_darkvision",
  "fireball",
  "spider_climb",
] as const;
export const units: readonly string[] = [...FOUR, ...SIX];
/** Also published, for a probe. */
export const PROBED = "silence";
export const scenes: readonly UnreadScene[] = [
  ...four,
  ...drawnScenes,
  ...probes,
];
