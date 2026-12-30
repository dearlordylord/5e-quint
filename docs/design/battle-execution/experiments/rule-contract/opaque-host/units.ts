// Which Units this experiment plays, and with which scenes.
import { scenes as four } from "./scenes";
import type { UnreadScene } from "./scenes";

export const FOUR = [
  "fighter_second_wind",
  "mastery_topple",
  "aid",
  "entangle",
] as const;
export const units: readonly string[] = [...FOUR];
export const scenes: readonly UnreadScene[] = [...four];
