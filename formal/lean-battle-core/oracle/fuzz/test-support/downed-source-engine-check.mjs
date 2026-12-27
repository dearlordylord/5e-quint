import { isDeepStrictEqual } from "node:util";
import { LawViolation } from "../laws.mjs";

export function checkFreshHordeBreaker(root, records) {
  for (const { input, result } of records) {
    if (result.tag !== "needsHoles") continue;
    if (!isDeepStrictEqual(input.operation.subject, root.reactionSubject)) continue;
    if (!input.operation.fills.some((fill) => fill.kind === "rolledDice")) continue;
    const before = input.session.state.combatants.get(root.actorId);
    const after = result.resolution.session.state.combatants.get(root.actorId);
    if (!(before.hp > 0 && after.hp === 0 && after.standaloneConditions.unconscious)) continue;
    const { frontier } = result;
    if (!isDeepStrictEqual(frontier.replaySubject, root.subject)) continue;
    if (frontier.holes.some((hole) =>
      hole.kind === "unitFeatureDecision" && hole.holeId === "battle:hunters-prey:horde-breaker:decision" ||
      hole.kind === "attackRoll" && hole.holeId === "battle:hunters-prey:horde-breaker:attack-roll")) {
      throw new LawViolation("downed-follow-up-offer", `${root.actorId} is offered a fresh Horde Breaker after ${root.reactionSubject.reactorId}'s accepted Reaction drops it to 0 Hit Points`);
    }
  }
}
