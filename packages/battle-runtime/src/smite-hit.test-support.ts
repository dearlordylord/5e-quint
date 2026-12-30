// A Longsword hit by a creature with three spells to cast as it lands and
// Savage Attacker, played one answer at a time.
import {
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  simultaneousEffectOrderFill,
  spellSlotInvocationRef,
  triggeredUseDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { ATTACK_HIT_EFFECT_SPELL_USE_LABEL } from "./battle-reducer/attack-hit-effect-spells.ts";
import { huntTable } from "./hunt-reactions-table.test-support.ts";
import {
  divineSmiteUnitId,
  ensnaringStrikeUnitId,
  savageAttackerUnitId,
  searingSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { zeroAbilityWeaponAttack } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { savageAttackerBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export type HitUse =
  | "divine_smite"
  | "searing_smite"
  | "ensnaring_strike"
  | "feat_savage_attacker";

const DAMAGE = "The attack's damage";

/** The hit, up to the first question after its attack roll. */
export function smiteHit(options: {
  readonly saved: boolean;
  readonly bonusActionLeft: boolean;
}) {
  const started = spellBattle({
    preparedSpells: [
      divineSmiteUnitId,
      searingSmiteUnitId,
      ensnaringStrikeUnitId,
    ].map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel: 1, count: 3 }],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    casterUnitRefs: [savageAttackerBattleUnitRef()],
    targetHp: 60,
    targetMaxHp: 60,
  });
  const { state } = started;
  const resources = state.currentTurnResources;
  const session = options.bonusActionLeft
    ? started
    : battleRuntimeSessionForTest({
        ...started,
        state: {
          ...state,
          currentTurnResources: { ...resources, currentHasBonusAction: false },
        },
      });
  const spellRef = (
    id: string,
    procedure: Parameters<typeof spellSlotInvocationRef>[2],
  ) =>
    requireCharacterSpellProcedureRefForTest(
      session,
      spellCasterId,
      spellSlotInvocationRef(id, 1, procedure),
    );
  const refs: Readonly<Record<HitUse, unknown>> = {
    divine_smite: spellRef(divineSmiteUnitId, "afterHitDamage"),
    searing_smite: spellRef(searingSmiteUnitId, "afterHitTimedDamageAndSave"),
    ensnaring_strike: spellRef(
      ensnaringStrikeUnitId,
      "afterHitSaveGatedCondition",
    ),
    feat_savage_attacker: requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      savageAttackerUnitId,
    ),
  };
  const table = huntTable(session, options.saved, false);
  table.attack(spellCasterId, "Longsword", spellTargetId, 18);
  const taken = new Set<HitUse>();
  const questionOf = (use: HitUse) => {
    const hole = table
      .holes()
      .holes.find(
        (asked) =>
          asked.kind === "triggeredUseDecision" && asked.useRef === refs[use],
      );
    if (hole === undefined) throw new Error(`Nobody is asked about ${use}.`);
    return hole;
  };
  return {
    table,
    questionOf,
    /** What is asked now: uses by name, or the kind of another question. */
    asks: (): readonly string[] =>
      table.asks() === "nothing"
        ? []
        : table
            .holes()
            .holes.map((hole) =>
              hole.kind === "triggeredUseDecision"
                ? (Object.entries(refs).find(
                    ([, ref]) => ref === hole.useRef,
                  )?.[0] ?? "another use")
                : hole.kind,
            )
            .sort(),
    /** Ensnaring Strike's turn at the hit, before or after its damage. */
    order: (spellFirst: boolean) =>
      table.answer(
        simultaneousEffectOrderFill(
          table.hole("simultaneousEffectOrder"),
          spellFirst
            ? [ATTACK_HIT_EFFECT_SPELL_USE_LABEL, DAMAGE]
            : [DAMAGE, ATTACK_HIT_EFFECT_SPELL_USE_LABEL],
        ),
      ),
    decide: (use: HitUse, value: "use" | "decline") => {
      table.answer(triggeredUseDecisionFill(questionOf(use), value));
      if (value === "use") taken.add(use);
    },
    failsSave: () => table.save(spellTargetId),
    /** A 1 on every die of the Longsword and of a smite taken. */
    damage: () =>
      table.damage(
        [1],
        ...(taken.has("divine_smite") ? [[1, 1]] : []),
        ...(taken.has("searing_smite") ? [[1]] : []),
      ),
    slotsSpent: () => {
      const { origin } = table.creature(spellCasterId);
      return origin.kind === "character"
        ? (origin.spellcasting?.spellSlots ?? []).reduce(
            (sum, { expended }) => sum + expended,
            0,
          )
        : 0;
    },
    bonusActionLeft: () =>
      table.state().currentTurnResources.currentHasBonusAction,
  };
}
