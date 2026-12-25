// The ids in an answer to an attack's target question. The engine reads a fact
// only where its ids match the attack, so a wrong one would lose the feature
// without a word. A fact that the question didn't ask for has nothing to lose.
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleTargetChoiceHole,
} from "@dnd/battle-runtime";

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;
type TargetFact = NonNullable<TargetChoiceFill["spatialFacts"]>[number];
type AttackTargetRequest = NonNullable<BattleTargetChoiceHole["attack"]>;
type AllyOrSightFact = Extract<
  TargetFact,
  {
    readonly kind:
      | "attackerAllyWithin5FeetOfTarget"
      | "attackTargetCannotSeeAttacker";
  }
>;

/** Names the first wrong id among the facts of allies and sight it asked for. */
export function attackTargetFactIdIssue(input: {
  readonly state: BattleRuntimeSession["state"];
  readonly attack: AttackTargetRequest;
  readonly fill: TargetChoiceFill;
}): string | null {
  for (const fact of input.fill.spatialFacts ?? []) {
    const issue =
      isAllyOrSightFact(fact) && asksFor(input.attack, fact)
        ? factIdIssue(input, fact)
        : null;
    if (issue !== null) return issue;
  }
  return null;
}

function isAllyOrSightFact(fact: TargetFact): fact is AllyOrSightFact {
  return (
    fact.kind === "attackerAllyWithin5FeetOfTarget" ||
    fact.kind === "attackTargetCannotSeeAttacker"
  );
}

function asksFor(
  { factRequests }: AttackTargetRequest,
  fact: AllyOrSightFact,
): boolean {
  return factRequests?.some(({ kind }) => kind === fact.kind) ?? false;
}

function factIdIssue(
  {
    state,
    attack: { actorId },
    fill: { value: targetId },
  }: Parameters<typeof attackTargetFactIdIssue>[0],
  fact: AllyOrSightFact,
): string | null {
  if (fact.attackerId !== actorId)
    return `${fact.kind} names attackerId ${fact.attackerId}, but the attacker is ${actorId}.`;
  if (fact.targetId !== targetId)
    return `${fact.kind} names targetId ${fact.targetId}, but the chosen target is ${targetId}.`;
  return fact.kind === "attackerAllyWithin5FeetOfTarget" &&
    !state.combatants.has(fact.allyId)
    ? `${fact.kind} names allyId ${fact.allyId}, which isn't in this battle.`
    : null;
}
