import type { McpOutputSchema } from "../schema-codec.ts";

type EndsReactionIfImpossible = { readonly endsReactionIfImpossible?: true };

/** The greatest distance a target can have, unless a greater one is an answer too. */
export function distanceLimit(
  request: EndsReactionIfImpossible,
  maximum: number,
): McpOutputSchema {
  return request.endsReactionIfImpossible === true ? {} : { maximum };
}

export function spellTargetDistance(
  request: EndsReactionIfImpossible & { readonly rangeFeet: number },
): McpOutputSchema {
  return { distanceFeet: distanceLimit(request, request.rangeFeet) };
}
