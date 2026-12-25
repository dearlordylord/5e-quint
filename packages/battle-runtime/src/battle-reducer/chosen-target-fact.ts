// The fact that a question asks of the table about its chosen target. The
// question and the check of its answer both read the one request.

/** Whether the table's fact says everything that the request states. */
export function factAnswersRequest<
  Fact extends { readonly kind: string },
  Kind extends Fact["kind"],
>(
  fact: Fact,
  request: { readonly kind: Kind },
): fact is Extract<Fact, { readonly kind: Kind }> {
  const said: Readonly<Record<string, unknown>> = fact;
  return Object.entries(request).every(
    ([field, asked]) => said[field] === asked,
  );
}
