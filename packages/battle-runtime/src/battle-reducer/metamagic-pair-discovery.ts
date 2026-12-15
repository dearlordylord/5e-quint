// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-metamagic-options-per-spell
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_OPTIONS_PER_SPELL
import type {
  BattleActDiscoveryCandidate,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { metamagicOptionsPerSpell } from "./ongoing-feature-augment.ts";

type MetamagicSpellSubject = Extract<
  BattleSubject,
  { readonly tag: "actionSpell" | "bonusActionSpell" }
>;

type SingleOptionSpellAct = {
  readonly subject: MetamagicSpellSubject & {
    readonly metamagic: readonly [
      NonNullable<MetamagicSpellSubject["metamagic"]>[number],
    ];
  };
};

/**
 * The casts that combine two discovered single-option Metamagic casts of one
 * spell, for a caster who may use two options on a spell (Sorcery Incarnate
 * during Innate Sorcery). A Quickened option keeps its Bonus Action cast.
 * Each pair is kept only when resolution admits it, with the holes that
 * resolution asks for first.
 */
export function metamagicPairActCandidates(input: {
  readonly state: BattleState;
  readonly candidates: readonly BattleActDiscoveryCandidate[];
  readonly initialHoles: (
    subject: MetamagicSpellSubject,
  ) => readonly BattleHole[] | null;
}): readonly BattleActDiscoveryCandidate[] {
  const singles = input.candidates.filter(isSingleOptionSpellAct);
  return singles.flatMap((first, index) =>
    singles.slice(index + 1).flatMap((second) => {
      const subject = pairedSubject(input.state, first, second);
      if (subject === null) return [];
      const initialHoles = input.initialHoles(subject);
      return initialHoles === null ? [] : [{ subject, initialHoles }];
    }),
  );
}

function isSingleOptionSpellAct(
  act: BattleActDiscoveryCandidate,
): act is BattleActDiscoveryCandidate & SingleOptionSpellAct {
  const subject = act.subject;
  return (
    (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell") &&
    subject.mode.tag === "cast" &&
    subject.metamagic?.length === 1
  );
}

// The two casts as one, when they are the same spell of a caster allowed two
// options and use different options.
function pairedSubject(
  state: BattleState,
  first: SingleOptionSpellAct,
  second: SingleOptionSpellAct,
): MetamagicSpellSubject | null {
  const [firstOption] = first.subject.metamagic;
  const [secondOption] = second.subject.metamagic;
  if (
    first.subject.actorId !== second.subject.actorId ||
    first.subject.procedureRef !== second.subject.procedureRef ||
    firstOption.effectKind === secondOption.effectKind ||
    metamagicOptionsPerSpell(
      state,
      state.combatants.get(first.subject.actorId),
    ) < 2
  ) {
    return null;
  }
  const base =
    second.subject.tag === "bonusActionSpell" ? second.subject : first.subject;
  return { ...base, metamagic: [firstOption, secondOption] };
}
