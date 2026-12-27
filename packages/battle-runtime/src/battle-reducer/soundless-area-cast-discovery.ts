// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-soundless-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOUNDLESS_AREA
import type {
  BattleActDiscoveryCandidate,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleSubjectIdentityKey,
  type BattleSubject,
} from "../battle-subjects.ts";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { soundlessAreas } from "./soundless-area.ts";
import {
  soundlessAreaPreventsCast,
  subtleCastSelections,
} from "./soundless-area-spellcasting.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./metamagic.ts";
import { spellCastMetamagicPairing } from "./spells-discovery.ts";

type CastSubject = Extract<
  BattleSubject,
  {
    readonly tag:
      | "actionSpell"
      | "bonusActionSpell"
      | "spawnedCompanionTouchSpellProxy";
  }
>;

type ActionSpellSubject = Extract<CastSubject, { readonly tag: "actionSpell" }>;

function isCastSubject(subject: BattleSubject): subject is CastSubject {
  return (
    subject.tag === "actionSpell" ||
    subject.tag === "bonusActionSpell" ||
    subject.tag === "spawnedCompanionTouchSpellProxy"
  );
}

/**
 * The acts a creature inside a soundless area can take. Of its casts that
 * need Subtle Spell there, those that use it stay, each plain cast becomes the
 * same one with it, and the others are left out.
 */
export function actsPossibleInSoundlessAreas(input: {
  readonly state: BattleState;
  readonly candidates: readonly BattleActDiscoveryCandidate[];
  readonly initialHoles: (
    subject: BattleSubject,
  ) => readonly BattleHole[] | null;
}): readonly BattleActDiscoveryCandidate[] {
  const { state, candidates, initialHoles } = input;
  if (soundlessAreas(state).length === 0) return candidates;
  const prevented = new Set(
    candidates.filter(
      ({ subject }) =>
        isCastSubject(subject) && castNeedsSubtleSpell(state, subject),
    ),
  );
  if (prevented.size === 0) return candidates;
  const casting = spellCastMetamagicPairing(state, currentActorId(state));
  const offered = new Set(
    candidates.map(({ subject }) => battleSubjectIdentityKey(subject)),
  );
  return candidates.flatMap((candidate) => {
    if (!prevented.has(candidate)) return [candidate];
    return subtleCastSubjects(state, candidate.subject)
      .filter((subject) => !offered.has(battleSubjectIdentityKey(subject)))
      .flatMap((subject) => {
        // The holes that resolution and spell discovery ask for first.
        const holes = initialHoles(subject);
        return holes === null || casting === null
          ? []
          : [casting.withSpellCastHoles({ subject, initialHoles: holes })];
      });
  });
}

function castNeedsSubtleSpell(
  state: BattleState,
  subject: CastSubject,
): boolean {
  const actor = state.combatants.get(subject.actorId);
  const invocation =
    actor && creatureSpellProcedure(actor, subject.procedureRef);
  return (
    actor !== undefined &&
    invocation !== undefined &&
    (subject.mode.tag === "cast" || subject.mode.tag === "ready") &&
    subject.metamagic?.some(
      ({ effectKind }) => effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
    ) !== true &&
    soundlessAreaPreventsCast({ state, actor, invocation })
  );
}

/** The plain Magic action cast with Subtle Spell, when the caster can add it. */
function subtleCastSubjects(
  state: BattleState,
  subject: BattleSubject,
): readonly ActionSpellSubject[] {
  if (
    subject.tag !== "actionSpell" ||
    subject.mode.tag !== "cast" ||
    subject.metamagic !== undefined
  ) {
    return [];
  }
  const actor = state.combatants.get(subject.actorId);
  const invocation =
    actor && creatureSpellProcedure(actor, subject.procedureRef);
  return actor === undefined || invocation === undefined
    ? []
    : subtleCastSelections({ actor, invocation }).map((metamagic) => ({
        ...subject,
        metamagic,
      }));
}
