import { pool } from "./library.mts";
// @ts-expect-error invalid scope
pool("echo", 6).choose("turn", "cold");
// @ts-expect-error invalid damage type
pool("echo", 6).choose("attack", "water");
