// What the table answers when a question asks about a damage source
// (Retaliation, Hellish Rebuke). A test that writes these facts itself would
// still pass if the engine stopped asking for them.
import type {
  BattleDamageTakenReactionRequest,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";

/** What is true at the table about the creature that deals the damage. */
export type TableDamageSource = {
  /** It is within the range of every Reaction the question asks about. */
  readonly nearSourceId: CombatantId;
  /** The creatures with such a Reaction. A request for another one is an error. */
  readonly reactorIds: readonly CombatantId[];
  readonly reactorSeesSource: boolean;
};

type DamageSourceFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "damageSourceWithinReactionRange" }
>;

/** One fact for each request the question holds, and none it didn't ask for. */
export function damageSourceFactsAsAsked(
  hole: {
    readonly kind: string;
    readonly damageTakenReactionRequests?: readonly BattleDamageTakenReactionRequest[];
  },
  { nearSourceId, reactorIds, reactorSeesSource }: TableDamageSource,
): readonly DamageSourceFact[] {
  const requests = hole.damageTakenReactionRequests;
  if (requests === undefined) {
    throw new Error(`The ${hole.kind} question asks about no damage source.`);
  }
  return requests.map(({ requiresVisibleSource: _asked, ...request }) => {
    if (request.damageSourceId !== nearSourceId) {
      throw new Error(
        `The ${hole.kind} question asks about ${request.damageSourceId}, not ${nearSourceId}.`,
      );
    }
    if (!reactorIds.includes(request.reactorId)) {
      throw new Error(
        `The ${hole.kind} question asks for ${request.reactorId}, not ${reactorIds.join(" or ")}.`,
      );
    }
    return { ...request, reactorCanSeeSource: reactorSeesSource };
  });
}
