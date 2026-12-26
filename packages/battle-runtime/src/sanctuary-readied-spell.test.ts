// spells.md:4709, Sanctuary: "any creature who targets the warded creature
// with an attack roll or a damaging spell must succeed on a Wisdom saving
// throw or either choose a new target or lose the attack or spell."
// A Wizard readies a spell attack for the Skeleton's hit, then releases it at
// a second Skeleton that the Wizard's own Sanctuary wards.
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  damageRollFillWithGroups,
  movementFeet,
  requireHole,
  resolveBattleSubject,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  targetFill,
  wizardId,
  type BattleFill,
} from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";
import { releaseReadiedSpellAfterHit } from "./readied-object-spell.test-support.ts";
import {
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

const wardedId = combatantId("warded-skeleton");
const SPELLS = ["fire_bolt", "ray_of_frost"] as const;

function releasedAtWarded(spell: (typeof SPELLS)[number]) {
  const released = releaseReadiedSpellAfterHit({
    battleIdValue: battleId(`sanctuary-readied-${spell}`),
    spells: {
      cantrips: [spellRecord(spell)],
      preparedSpells: [spellRecord("sanctuary")],
    },
    invocation: cantripSpellInvocationRef(spell, "spellAttackDamage"),
    others: [
      { ...skeletonCreatureInit({ initiative: 5 }), combatantId: wardedId },
    ],
    before: (state) => withSanctuaryOn(state, wardedId, wizardId),
  });
  const { state } = released.releaseStart;
  const targetHole = requireHole(released.releaseStart, "targetChoice");
  const target = targetFill(targetHole, wardedId);
  const resolveWith = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: released.releaseSubject, fills });
  const resolve = (fills: readonly BattleFill[]) =>
    resolveWith([target, ...fills]);
  const ward = requireHole(resolve([]), "targetingSaveInterdictionOutcome");
  return { state, targetHole, resolve, resolveWith, ward };
}

/** The target's facts, with the target 130 feet away: past the spell's range. */
const farFacts = (fill: BattleFill) =>
  (fill.kind === "targetChoice" ? (fill.spatialFacts ?? []) : []).map((fact) =>
    fact.kind === "spellTarget"
      ? { ...fact, distanceFeet: movementFeet(130) }
      : fact,
  );

/** The release is done, and the Skeleton's interrupted attack asks for its damage. */
function afterRelease(result: ReturnType<typeof resolveBattleSubject>) {
  if (result.tag === "invalid") throw new Error(result.message);
  return result.state;
}

const hp = (
  state: ReturnType<typeof releasedAtWarded>["state"],
  id = wardedId,
) => Number(state.combatants.get(id)?.hp);

describe("Sanctuary against a released readied spell attack", () => {
  test.each(SPELLS)(
    "%s asks the Wizard's Wisdom save, and offers the other creatures",
    (spell) => {
      const { ward } = releasedAtWarded(spell);
      expect(ward).toMatchObject({ replacementTargetKind: "attackRoll" });
      expect(ward.choices).toContain(skeletonId);
      expect(ward.choices).not.toContain(wardedId);
    },
  );

  test.each(SPELLS)("%s is lost on a failed save", (spell) => {
    const { state, resolve, ward } = releasedAtWarded(spell);
    const lost = afterRelease(resolve([wardSaveFill(ward, "losesTheAttack")]));
    expect(hp(lost)).toBe(hp(state));
    expect(lost.readiedSpells.has(wizardId)).toBe(false);
    const wizard = lost.combatants.get(wizardId);
    expect(wizard?.concentration).toBeNull();
    expect(wizard?.reactionAvailable).toBe(false);
  });

  test.each(SPELLS)("%s goes on to its roll after a passed save", (spell) => {
    const { resolve, ward } = releasedAtWarded(spell);
    requireHole(resolve([wardSaveFill(ward, "passes")]), "attackRoll");
  });

  test.each(SPELLS)(
    "%s can't move to a creature out of its range, and the question stays",
    (spell) => {
      const { targetHole, resolve, ward } = releasedAtWarded(spell);
      const far = wardSaveFill(ward, {
        newTargetId: skeletonId,
        spatialFacts: farFacts(targetFill(targetHole, skeletonId)),
      });
      expect(resolve([far])).toMatchObject({
        tag: "invalid",
        message: `The spell can't reach ${skeletonId} as its new target: it is out of range or behind Total Cover.`,
      });
      requireHole(resolve([]), "targetingSaveInterdictionOutcome");
    },
  );

  test.each(SPELLS)(
    "%s at a warded creature out of its range asks no save",
    (spell) => {
      const { state, targetHole, resolveWith } = releasedAtWarded(spell);
      const result = resolveWith([
        targetFill(
          targetHole,
          wardedId,
          farFacts(targetFill(targetHole, wardedId)),
        ),
      ]);
      expect(result).not.toMatchObject({
        frontier: {
          holes: [
            expect.objectContaining({
              kind: "targetingSaveInterdictionOutcome",
            }),
          ],
        },
      });
      expect(hp(afterRelease(result))).toBe(hp(state));
    },
  );

  test.each(SPELLS)(
    "%s at a warded creature whose distance the answer leaves out is refused before any save",
    (spell) => {
      const { targetHole, resolveWith } = releasedAtWarded(spell);
      const withoutDistance = (
        targetFill(targetHole, wardedId).spatialFacts ?? []
      ).map((fact) => {
        if (fact.kind !== "spellTarget") return fact;
        const { distanceFeet: _leftOut, ...rest } = fact;
        return rest;
      });
      expect(
        resolveWith([targetFill(targetHole, wardedId, withoutDistance)]),
      ).toMatchObject({ tag: "invalid" });
    },
  );

  test.each(SPELLS)(
    "%s can move to the other Skeleton on a failed save and hit it",
    (spell) => {
      const { state, targetHole, resolve, ward } = releasedAtWarded(spell);
      const moved = wardSaveFill(ward, {
        newTargetId: skeletonId,
        spatialFacts: targetFill(targetHole, skeletonId).spatialFacts ?? [],
      });
      const roll = requireHole(resolve([moved]), "attackRoll");
      const hit = [moved, attackRollFill(roll, { total: 20, naturalD20: 15 })];
      const damage = requireHole(resolve(hit), "rolledDice");
      // The Wizard is level 5: two dice.
      const after = afterRelease(
        resolve([...hit, damageRollFillWithGroups(damage, [[4, 4]])]),
      );
      expect(hp(after, skeletonId)).toBeLessThan(hp(state, skeletonId));
      expect(hp(after)).toBe(hp(state));
      expect(
        resolve([
          wardSaveFill(ward, {
            newTargetId: wardedId,
            spatialFacts: targetFill(targetHole, wardedId).spatialFacts ?? [],
          }),
        ]),
      ).toMatchObject({ tag: "invalid" });
    },
  );
});
