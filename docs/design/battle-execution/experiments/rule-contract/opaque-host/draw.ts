// Draws six of the Units that the hand count says need no new law. Written and
// committed before it ran. Shuffle and seed as in third-author/choose.ts, and
// nothing is skipped.
//   draw.ts         the six
//   draw.ts all     the whole pool in its order
import { compileRecord } from "../from-surface/compile";
import { catalog, unitOf } from "../from-surface/records";
import { isLaw } from "./split";

const SEED = 20261231;
/** As in curve.ts: no missing piece of theirs is a law or a gap of Surface. */
export const pool = catalog
  .filter((id) => !compileRecord(unitOf(id)).needs.some(isLaw))
  .toSorted();

function shuffled(items: readonly string[]): readonly string[] {
  let state = SEED >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = [...items];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
export const drawn = shuffled(pool).slice(0, 6);
if (process.argv[1]?.endsWith("draw.ts")) {
  const order = shuffled(pool);
  for (const id of process.argv[2] === "all" ? order : drawn) console.log(id);
  console.log(`${pool.length} in the pool, seed ${SEED}`);
}
