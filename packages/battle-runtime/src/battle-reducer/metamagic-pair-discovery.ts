// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-metamagic-options-per-spell
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_OPTIONS_PER_SPELL
import type {
  BattleActDiscoveryCandidate,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleSubjectIdentityKey,
  type BattleSubject,
  type SpellMetamagicSelection,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { metamagicOptionsPerSpell } from "./ongoing-feature-augment.ts";
import {
  spellCastMetamagicPairing,
  type SpellCastMetamagicPairing,
} from "./spells-discovery.ts";

type MetamagicSpellSubject = Extract<
  BattleSubject,
  { readonly tag: "actionSpell" | "bonusActionSpell" }
>;

type SingleOptionSpellSubject = MetamagicSpellSubject & {
  readonly metamagic: readonly [SpellMetamagicSelection];
};

/**
 * The casts that add a second Metamagic option to a discovered single-option
 * cast, for a caster who may use two options on a spell (Sorcery Incarnate
 * during Innate Sorcery). The second option is any other option the caster
 * could add to that spell, so a Quickened cast pairs even once the Magic
 * action is spent, and keeps its Bonus Action. Each pair is kept only when
 * resolution admits it, with the holes resolution asks for first and the
 * holes spell discovery adds to a cast.
 */
export function metamagicPairActCandidates(input: {
  readonly state: BattleState;
  readonly candidates: readonly BattleActDiscoveryCandidate[];
  readonly initialHoles: (
    subject: MetamagicSpellSubject,
  ) => readonly BattleHole[] | null;
}): readonly BattleActDiscoveryCandidate[] {
  const pairings = new Map<CombatantId, SpellCastMetamagicPairing | null>();
  const pairingFor = (actorId: CombatantId) => {
    if (!pairings.has(actorId)) {
      pairings.set(actorId, pairingForCaster(input.state, actorId));
    }
    return pairings.get(actorId) ?? null;
  };
  const subjects = distinctSubjects(
    input.candidates.flatMap((candidate) => {
      const single = singleOptionSpellSubject(candidate.subject);
      const pairing = single === null ? null : pairingFor(single.actorId);
      return single === null || pairing === null
        ? []
        : pairedSubjects(single, pairing);
    }),
  );
  return subjects.flatMap((subject) => {
    const initialHoles = input.initialHoles(subject);
    const pairing = pairingFor(subject.actorId);
    return initialHoles === null || pairing === null
      ? []
      : [pairing.withSpellCastHoles({ subject, initialHoles })];
  });
}

// Spell discovery's pairing facts, for a caster allowed two options.
function pairingForCaster(
  state: BattleState,
  actorId: CombatantId,
): SpellCastMetamagicPairing | null {
  return metamagicOptionsPerSpell(state, state.combatants.get(actorId)) < 2
    ? null
    : spellCastMetamagicPairing(state, actorId);
}

function singleOptionSpellSubject(
  subject: BattleSubject,
): SingleOptionSpellSubject | null {
  if (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") {
    return null;
  }
  const [option, ...rest] = subject.metamagic ?? [];
  return subject.mode.tag === "cast" &&
    option !== undefined &&
    rest.length === 0
    ? { ...subject, metamagic: [option] }
    : null;
}

// The single cast with each other option the caster could add to its spell.
function pairedSubjects(
  single: SingleOptionSpellSubject,
  pairing: SpellCastMetamagicPairing,
): readonly MetamagicSpellSubject[] {
  const [option] = single.metamagic;
  return pairing
    .optionSelections(single.procedureRef)
    .filter((second) => second.effectKind !== option.effectKind)
    .map((second) => ({ ...single, metamagic: [option, second] }));
}

// One subject per pair: the same two options reached from either single cast.
function distinctSubjects(
  subjects: readonly MetamagicSpellSubject[],
): readonly MetamagicSpellSubject[] {
  const byKey = new Map<string, MetamagicSpellSubject>();
  for (const subject of subjects) {
    const key = battleSubjectIdentityKey(subject);
    if (!byKey.has(key)) byKey.set(key, subject);
  }
  return [...byKey.values()];
}
