/** Filter only the exact unused-binding diagnostics approved by the discard check. */
export function filterTypedDiscardDiagnostics(diagnostics, exemptions) {
  return diagnostics.filter((diagnostic) => {
    if (
      !["eslint(no-unused-vars)", "dnd(type-only-unused)"].includes(
        diagnostic.code,
      )
    )
      return true;
    const span = diagnostic.labels?.[0]?.span;
    return (
      !span ||
      !exemptions.some(
        (exemption) =>
          exemption.filename === diagnostic.filename &&
          exemption.offset === span.offset &&
          exemption.length === span.length,
      )
    );
  });
}
