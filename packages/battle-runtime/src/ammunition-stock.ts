// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
// The checks on ammunition facts that the battle codecs share with battle
// initialization. This module imports no reducer, so the codecs can use it
// without an import cycle.
import type {
  BattleAmmunitionKind,
  BattleAmmunitionStock,
} from "./battle-state-execution.ts";
import type {
  CharacterWeaponAttackExecutionWeapon,
  WeaponBonusTemplateMagic,
} from "./character-weapon-execution-schema.ts";

export type AmmunitionStockIssue = {
  readonly ammunition: BattleAmmunitionKind;
  readonly message: string;
};

/** Stocks of the same kind of ammunition with the same magic bonus. */
export function ammunitionStockIssues(
  stocks: readonly BattleAmmunitionStock[],
): readonly AmmunitionStockIssue[] {
  const seen = new Set<string>();
  const issues: AmmunitionStockIssue[] = [];
  for (const { ammunition, magic } of stocks) {
    const stockName =
      magic === undefined ? ammunition : `${ammunition} +${magic.bonus}`;
    if (seen.has(stockName)) {
      issues.push({
        ammunition,
        message: `Duplicate ammunition stock for ammunition kind: ${stockName}`,
      });
    }
    seen.add(stockName);
  }
  return issues;
}

/**
 * What is wrong with the stocks a creature carries. A Stat Block's attack fires
 * its printed ammunition, so a Stat Block creature carries nonmagical stocks
 * only.
 */
export function carriedAmmunitionStockIssues(
  creatureKind: "character" | "statBlock",
  stocks: readonly BattleAmmunitionStock[],
): readonly AmmunitionStockIssue[] {
  const duplicates = ammunitionStockIssues(stocks);
  if (creatureKind === "character") return duplicates;
  return [
    ...duplicates,
    ...stocks.flatMap(({ ammunition, magic }) =>
      magic === undefined
        ? []
        : [
            {
              ammunition,
              message: `A Stat Block creature can't carry magic ammunition: ${ammunition} +${magic.bonus}`,
            },
          ],
    ),
  ];
}

/** Whether a weapon attack's fired magic ammunition fits its weapon. */
export function ammunitionMagicBelongsToWeapon(input: {
  readonly weapon: Pick<CharacterWeaponAttackExecutionWeapon, "properties">;
  readonly ammunitionMagic?: WeaponBonusTemplateMagic;
}): boolean {
  return (
    input.ammunitionMagic === undefined ||
    input.weapon.properties.some((property) => property.kind === "ammunition")
  );
}

/** Why a Stat Block creature whose attacks need these kinds can't carry the stocks, or null. */
export function statBlockAmmunitionStocksIssue(
  requiredKinds: readonly BattleAmmunitionKind[],
  stocks: readonly BattleAmmunitionStock[],
): string | null {
  const [carried] = carriedAmmunitionStockIssues("statBlock", stocks);
  if (carried !== undefined) return carried.message;
  const missing = requiredKinds.find(
    (kind) => !stocks.some(({ ammunition }) => ammunition === kind),
  );
  return missing === undefined
    ? null
    : `Stat Block battle initialization requires an explicit ${missing} ammunition stock.`;
}
