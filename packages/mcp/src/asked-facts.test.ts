// The prepared answers of a play each have to be asked for.
import { expect, it } from "vitest";
import {
  type Answer,
  PreparedAnswers,
  ifAsked,
} from "./damage-reaction-prepared-answers.test-support.ts";

it("a play fails with an answer that no question asked for, unless it needn't come", () => {
  const answer: Answer = () => ({ value: "ogre" });
  expect(() => new PreparedAnswers([answer]).expectAllAsked()).toThrow(
    "Nobody asked for answer 1 of 1",
  );
  expect(() =>
    new PreparedAnswers([ifAsked(answer)]).expectAllAsked(),
  ).not.toThrow();
});
