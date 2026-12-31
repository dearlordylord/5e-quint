// Compile-time record of what a rule author can't state. `tsc` fails here as
// soon as Core gains one of these, which is the time to delete the line.
import { update } from "../../ordered-hit/core";
import type { DamageResult, Hit, Rules, World } from "../../ordered-hit/core";

// @ts-expect-error An author's own state can be written but not read back.
export const ownState = ({ creatures }: World) => creatures.bard.tempHp;
// @ts-expect-error Aid cannot raise the maximum.
export const maximum = update("fighter", (c) => ({ ...c, maxHp: 15 }));
// @ts-expect-error A third failed Death Saving Throw cannot kill.
export const death = update("fighter", (c) => ({ ...c, dead: true }));
// @ts-expect-error No rule runs at a turn boundary.
export const turnStart: Rules = { *turnStart() {} };
// @ts-expect-error No rule runs before Hit Points are lost.
export const beforeDamage: Rules = { *beforeDamage() {} };
// @ts-expect-error No rule runs when Hit Points are regained.
export const healed: Rules = { *healed() {} };
// @ts-expect-error A hit does not say whether it is a Critical Hit.
export const critical = (hit: Hit) => hit.critical;
// @ts-expect-error Damage does not say how much was absorbed.
export const absorbed = (damage: DamageResult) => damage.absorbed;
// @ts-expect-error The world does not say whose turn it is.
export const turnOwner = (world: World) => world.turnOwner;
