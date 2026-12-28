/** Whether an order lists every expected thing exactly once, and nothing else. */
export function listsEachOnce<T>(
  listed: readonly T[],
  expected: readonly T[],
): boolean {
  const remaining = new Set(expected);
  return (
    listed.length === remaining.size &&
    listed.every((entry) => remaining.delete(entry))
  );
}
