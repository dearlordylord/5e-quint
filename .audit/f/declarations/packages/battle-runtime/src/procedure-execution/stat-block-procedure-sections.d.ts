/** The authored procedure sections shared by admission, execution, and joins. */
export declare const STAT_BLOCK_PROCEDURE_SECTIONS: readonly [
  "actions",
  "bonusActions",
  "reactions",
  "legendaryActions",
];
export type StatBlockProcedureSection =
  (typeof STAT_BLOCK_PROCEDURE_SECTIONS)[number];
