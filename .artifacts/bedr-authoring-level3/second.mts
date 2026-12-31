import { pool, save, type Plan } from "./library.mts";
const echo = pool("echo", 6);
export const second = {
  parts: [echo.choose("attack", "fire", "cold")],
  before: [echo.pay(2, save("str", "prone"), save("dex", "blinded"))],
  repeatOn: echo.repeatOnPair(),
} satisfies Plan;
