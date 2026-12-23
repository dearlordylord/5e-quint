// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// Outer presentation projection: this is the sole reducer-adjacent boundary
// allowed to join authored spell identity to a mechanical invocation reference.

import {
  armorOfShadowsSpellInvocationRef,
  scopedCantripSpellInvocationRef,
  scopedSpellAccessFreeCastSpellInvocationRef,
  spellEffectInvocationRef,
  scopedSpellSlotInvocationRef,
  statBlockSpellInvocationRef,
  type SpellInvocationRef,
  type SpellInvocationSourceRef,
} from "../battle-subjects.ts";
import type {
  BattleCreatureState,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type { CantripSpellAccess } from "../procedure-execution/spell-invocation-vocabulary.ts";
import { isCantripSpellAccess } from "../procedure-execution/spell-invocation-vocabulary.ts";
import { Match } from "effect";

type CantripSpellInvocation = Extract<
  SupportedSpellInvocation,
  { readonly access: CantripSpellAccess }
>;
type AuthoredSpellInvocation = Extract<
  SupportedSpellInvocation,
  { readonly access: unknown; readonly spell: unknown }
>;

function isCantripSpellInvocation(
  invocation: AuthoredSpellInvocation,
): invocation is CantripSpellInvocation {
  return isCantripSpellAccess(invocation.access);
}

function invocationSourceRef(
  invocation: AuthoredSpellInvocation,
  caster: BattleCreatureState | undefined,
): SpellInvocationSourceRef {
  const { castingSource } = invocation.spell;
  if (castingSource.tag === "spellAccess")
    return {
      tag: "spellAccess",
      spellAccessRef: castingSource.spellAccessRef,
    };
  return castingSource.tag === "classSpellcasting" &&
    caster?.origin.kind === "character" &&
    (caster.origin.spellcasting?.classSpellcastings.length ?? 0) > 1
    ? { tag: "classSpellcasting", className: castingSource.className }
    : { tag: "classSpellcasting" };
}

export function supportedSpellInvocationRef(
  invocation: AuthoredSpellInvocation,
  caster: BattleCreatureState | undefined,
): SpellInvocationRef {
  return Match.value(invocation).pipe(
    Match.when({ access: { tag: "statBlockCantrip" } }, (value) =>
      statBlockSpellInvocationRef(
        value.spell.id,
        value.access.invocationRef,
        value.procedure,
      ),
    ),
    Match.when({ access: { tag: "statBlockLeveled" } }, (value) =>
      statBlockSpellInvocationRef(
        value.spell.id,
        value.access.invocationRef,
        value.procedure,
      ),
    ),
    Match.when({ access: { tag: "prepared" } }, (value) =>
      Match.value(value.resource).pipe(
        Match.when({ tag: "spellAccessFreeCast" }, (resource) =>
          scopedSpellAccessFreeCastSpellInvocationRef(
            value.spell.id,
            resource.resourcePoolRef,
            value.procedure,
            invocationSourceRef(value, caster),
          ),
        ),
        Match.when({ tag: "spellSlot" }, (resource) =>
          scopedSpellSlotInvocationRef(
            value.spell.id,
            resource.slotLevel,
            value.procedure,
            invocationSourceRef(value, caster),
          ),
        ),
        Match.exhaustive,
      ),
    ),
    Match.when(isCantripSpellInvocation, (value) =>
      scopedCantripSpellInvocationRef(
        value.spell.id,
        value.procedure,
        invocationSourceRef(value, caster),
      ),
    ),
    Match.when({ access: { tag: "armorOfShadows" } }, (value) =>
      armorOfShadowsSpellInvocationRef(value.spell.id),
    ),
    Match.when({ access: { tag: "spellEffect" } }, (value) =>
      Match.value(value.procedure).pipe(
        Match.when("markedDamageRider", () =>
          spellEffectInvocationRef(
            value.spell.id,
            value.access.sourceCombatantId,
            "markedDamageRiderTransfer",
          ),
        ),
        Match.when("objectContactDamageRepeat", () =>
          spellEffectInvocationRef(
            value.spell.id,
            value.access.sourceCombatantId,
            "objectContactDamageRepeat",
          ),
        ),
        Match.when("spatialMeleeSpellAttackProxy", () =>
          spellEffectInvocationRef(
            value.spell.id,
            value.access.sourceCombatantId,
            "spatialMeleeSpellAttackProxy",
          ),
        ),
        Match.when("spellCreatedHeldObjectAttack", () =>
          spellEffectInvocationRef(
            value.spell.id,
            value.access.sourceCombatantId,
            "spellCreatedHeldObjectAttack",
          ),
        ),
        Match.when("spellCreatedHeldObjectReEvoke", () =>
          spellEffectInvocationRef(
            value.spell.id,
            value.access.sourceCombatantId,
            "spellCreatedHeldObjectReEvoke",
          ),
        ),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}
