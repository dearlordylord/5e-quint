// What the prototype's types refuse, and what they let through. `tsc` fails
// here when either changes. Nothing here runs.
import * as core from "./core";
import type { Rule } from "./core";
import { heroism, holdPerson } from "./rules";

// @ts-expect-error A rule cannot write the world. It calls a named procedure.
export const write = core.apply;
// @ts-expect-error Heroism needs to know the modifier.
export const factless = core.begin(heroism, { by: "bard", on: "bard" });
export const misspelled = core.begin(heroism, {
  by: "bard",
  on: "bard",
  // @ts-expect-error The fact has another name.
  facts: { modifer: 3 },
});
export const refused: readonly Rule[] = [
  {
    label: "a stage of Core",
    // @ts-expect-error There are no stages to choose from.
    beforeLoss: () => 0,
  },
  {
    label: "something that does not happen",
    // @ts-expect-error The SRD's happenings are a closed list.
    after: { damaged: () => undefined },
  },
  {
    label: "ending someone else's effect",
    after: {
      // @ts-expect-error An occurrence can only end itself.
      turnEnd: (self) => () => self.end(holdPerson),
    },
  },
  {
    label: "the wrong fact for what happened",
    after: {
      // @ts-expect-error Regaining has an amount and no Hit Points lost.
      regained: (_self, { hpLost }) => hpLost,
    },
  },
];

export const accepted: readonly Rule[] = [
  {
    label: "ends whenever anyone at all takes damage",
    ends: (_self, _now, happened) => happened?.kind === "damage",
  },
  {
    label: "an ending the table is asked to order",
    after: { damage: (self) => () => self.end() },
  },
  {
    label: "a cost never paid",
    instead: () =>
      function* () {
        return 1;
      },
  },
  {
    // Core refuses this one when it runs.
    label: "no Hit Point total",
    instead: () =>
      function* () {
        return -3;
      },
  },
];
