import {
  prepareCoreReadiedWeaponRoll,
  resolveOpportunityAttackCommand,
} from "../battle-reducer/opportunity-attacks.ts";
import { resolveReadiedReleaseWithWeaponChange } from "../battle-reducer/readied-attack-weapon-change.ts";
import type { BattleResolutionResult } from "../battle-state-execution.ts";
import { resolveOrderedHit } from "../ordered-hit.ts";
import {
  executeCandidateAttack,
  type CandidateAttackRequest,
  type CandidateAttackDefenseReturn,
} from "./candidate-attack-execution.ts";

type Input = Parameters<typeof resolveOpportunityAttackCommand>[0];
type Roll = Extract<
  ReturnType<typeof prepareCoreReadiedWeaponRoll>,
  { tag: "ready" }
>;
type Program<T> = Generator<CandidateAttackRequest, T, unknown>;

// An explicit laboratory dependency; the production dispatcher does not select it.
export function resolveCoreReadiedWeaponAttack(
  input: Input,
): BattleResolutionResult {
  if (input.subject.command !== "releaseReadiedAttack")
    throw new Error("Expected the selected readied weapon subject.");
  return resolveReadiedReleaseWithWeaponChange(
    { ...input, subject: input.subject },
    run,
  );
}

function run(input: Input): BattleResolutionResult {
  let accepted: Roll | undefined;
  let defended: CandidateAttackDefenseReturn | undefined;
  let settled: BattleResolutionResult | undefined;
  function* settle(roll: Roll, hit: boolean): Program<BattleResolutionResult> {
    const result = roll.finish(
      defended?.native.state ?? roll.state,
      defended?.attackHit.roll ?? roll.roll,
      defended?.attackHit.damageReductions ?? [],
      hit,
    );
    if (result.tag === "needsHoles") {
      return roll.complete(
        (yield {
          kind: "awaitNativeWindow",
          result,
          question: ({ input: answered }) =>
            roll.finish(
              answered.state,
              defended?.attackHit.roll ?? roll.roll,
              defended?.attackHit.damageReductions ?? [],
              hit,
              answered.fills,
            ),
        }) as BattleResolutionResult,
      );
    }
    return result;
  }
  const program = resolveOrderedHit<
    CandidateAttackRequest,
    Roll,
    BattleResolutionResult
  >({
    *roll() {
      const prepared = prepareCoreReadiedWeaponRoll(input);
      if (prepared.tag === "result") {
        yield { kind: "return", result: prepared.result };
        throw new Error("A readied weapon roll needs an answer.");
      }
      accepted = prepared;
      return prepared;
    },
    *wouldHit(roll) {
      return (
        (yield {
          kind: "read",
          query: (state) =>
            roll.wouldHit(
              defended === undefined ? roll.state : state,
              defended?.attackHit.roll ?? roll.roll,
            ),
        }) === true
      );
    },
    *defend(roll) {
      const result = roll.defense();
      if (result === null) return;
      defended = (yield {
        kind: "awaitNativeWindow",
        result,
        returns: "attackDefense",
      }) as CandidateAttackDefenseReturn;
    },
    *miss(roll) {
      return yield* settle(roll, false);
    },
    *items(roll) {
      return [
        {
          name: "weapon hit",
          *resolve() {
            settled = yield* settle(roll, true);
          },
        },
      ];
    },
    *order() {
      throw new Error("The selected attack has one native hit procedure.");
    },
    *finish() {
      if (settled === undefined || accepted === undefined)
        throw new Error("The readied weapon hit did not settle.");
      return settled;
    },
  });
  return executeCandidateAttack(program, input.state, () => {
    throw new Error("The weapon's existing damage procedure owns application.");
  });
}
