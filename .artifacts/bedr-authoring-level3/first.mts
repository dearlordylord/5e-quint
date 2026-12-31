import { pool, save, type Plan } from "./library.mts";
const orb = pool("ray", 8);
const extra = pool("aura", 8);
const rider = pool("rider", 6);
export const spells = {
  parts: [
    orb.choose(
      "cast",
      "acid",
      "cold",
      "fire",
      "lightning",
      "poison",
      "thunder",
    ),
    extra.choose("attack", "acid", "cold", "fire", "lightning"),
  ],
  before: [],
  repeatOn: orb.repeatOnPair(),
} satisfies Plan;
export const strike = {
  parts: [],
  before: [rider.pay(1, save("dex", "prone"))],
} satisfies Plan;
