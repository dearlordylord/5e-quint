/** Default play fixtures buy ordinary gear, not an unsolicited 50 GP potion.
 * Explicit requests are resolved by each caller before this fallback is used.
 */
export function ordinaryFixtureChoiceOptions(
  holeId: string,
  offered: readonly string[],
): readonly string[] {
  return holeId.endsWith(":c:equipment_purchase")
    ? offered.filter((option) => option !== "potion_of_healing")
    : offered;
}
